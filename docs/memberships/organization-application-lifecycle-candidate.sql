-- No deletion, no refund, no changes to prices/receipt evidence or original review snapshots.
begin;
create function membership_workflow.reject_lifecycle_mutation() returns trigger language plpgsql set search_path='' as $f$
begin raise exception 'LIFECYCLE_HISTORY_IMMUTABLE';end $f$;
create trigger immutable_application_cancellation before update or delete on membership_workflow.application_cancellations for each row execute function membership_workflow.reject_lifecycle_mutation();
create trigger immutable_application_resubmission before update or delete on membership_workflow.application_resubmissions for each row execute function membership_workflow.reject_lifecycle_mutation();
revoke all on function membership_workflow.reject_lifecycle_mutation() from public,anon,authenticated,service_role;
create function membership_api_private.cancel_unpaid(p_org uuid,p_app uuid,p_revision integer,p_request uuid,p_reason text,p_confirm boolean)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare u uuid;a membership_workflow.applications%rowtype;m public.museum_members%rowtype;e membership_workflow.application_cancellations%rowtype;why text:=btrim(p_reason);
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 if p_request is null or p_revision is null or p_confirm is distinct from true or why is null or length(why) not between 3 and 200 then raise exception 'INVALID_CANCELLATION';end if;
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app for update;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into e from membership_workflow.application_cancellations where request_id=p_request;
 if found then
  if e.organization_id<>p_org or e.application_id<>p_app or e.actor<>u or e.reason<>why or e.original_revision<>p_revision then raise exception 'CANCELLATION_CONFLICT' using errcode='PT409';end if;
  return jsonb_build_object('state','cancelled');
 end if;
 if a.revision<>p_revision or a.state<>'pending_review' or a.executive_case_id is not null then raise exception 'CANCELLATION_REVIEW_REQUIRED';end if;
 select * into m from public.museum_members where organization_id=p_org and id=a.member_id for update;
 if not found or m.status<>'Pendiente' or m.amount_paid is distinct from 0::numeric or m.executive_case_id is not null or nullif(btrim(m.municipal_receipt_number),'') is not null
 or exists(select 1 from membership_workflow.verified_receipts where organization_id=p_org and application_id=a.id)
 or not membership_workflow.member_snapshot_matches(p_org,a.id,a.submitted_member,to_jsonb(m)) then raise exception 'CANCELLATION_REVIEW_REQUIRED';end if;
 insert into membership_workflow.application_cancellations(request_id,organization_id,application_id,actor,reason,original_revision,old_member) values(p_request,p_org,a.id,u,why,p_revision,to_jsonb(m));
 update membership_workflow.applications set state='cancelled',revision=revision+1 where id=a.id;
 update public.museum_members set status='Inactivo',updated_by=u where organization_id=p_org and id=m.id;
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by) values(p_org,m.id,'membership.application.cancelled','success',jsonb_build_object('request_id',p_request,'application_id',a.id),u);
 return jsonb_build_object('state','cancelled');
end $f$;
-- Re-review after executive return. Only evidence/reference correction is supported;
-- never reuse a paid receipt for a different application or alter beneficiary/financial data.
create function membership_api_private.resubmit_returned(p_org uuid,p_app uuid,p_request uuid,p_reference text,p_confirm boolean)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare u uuid;a membership_workflow.applications%rowtype;m public.museum_members%rowtype;c public.executive_cases%rowtype;d public.executive_decisions%rowtype;e membership_workflow.application_resubmissions%rowtype;ref text:=btrim(p_reference);
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 perform membership_api_private.require_actor(p_org,'executive.case.submit');
 perform membership_api_private.require_actor(p_org,'executive.case.review');
 if p_request is null or p_confirm is distinct from true or ref is null or length(ref) not between 3 and 200 then raise exception 'INVALID_RESUBMISSION';end if;
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app;
 if not found or a.executive_case_id is null then raise exception 'FORBIDDEN';end if;
 -- Match canonical executive decision's case-first lock order.
 select * into c from public.executive_cases where organization_id=p_org and id=a.executive_case_id for update;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app for update;
 if not found or a.executive_case_id<>c.id then raise exception 'FORBIDDEN';end if;
 select * into e from membership_workflow.application_resubmissions where request_id=p_request;
 if found then
  if e.organization_id<>p_org or e.application_id<>p_app or e.actor<>u or e.reference<>ref then raise exception 'RESUBMISSION_CONFLICT' using errcode='PT409';end if;
  return jsonb_build_object('state',membership_workflow.display_state(a.state,c.status),'caseId',c.id);
 end if;
 if a.state<>'pending_approval' or c.status<>'returned' or a.reviewed_by is distinct from u or c.source_resource_type<>'museum_member' or c.source_resource_id<>a.member_id then raise exception 'RESUBMISSION_REVIEW_REQUIRED';end if;
 select * into d from public.executive_decisions where organization_id=p_org and executive_case_id=c.id order by created_at desc,id desc limit 1;
 if not found or d.action<>'return' or d.resulting_status<>'returned' then raise exception 'RESUBMISSION_REVIEW_REQUIRED';end if;
 select * into m from public.museum_members where organization_id=p_org and id=a.member_id for share;
 if not found or m.status<>'Pendiente' or not membership_workflow.member_snapshot_matches(p_org,a.id,a.reviewed_member,to_jsonb(m))
 or not exists(select 1 from public.membership_plans p where p.organization_id=p_org and p.code=a.plan_code and p.is_active and to_jsonb(p)=a.plan_snapshot)
 or (a.plan_code<>'cortesia-anual' and not exists(select 1 from membership_workflow.verified_receipts r where r.organization_id=p_org and r.application_id=a.id and r.revision=a.revision and r.amount_cents=a.expected_cents and r.receipt_number=m.municipal_receipt_number and coalesce(public.user_has_organization_permission(r.verified_by,p_org,'memberships.receipt.register'),false))) then raise exception 'RESUBMISSION_REVIEW_REQUIRED';end if;
 if ref=a.review_reference then raise exception 'NEW_REVIEW_REFERENCE_REQUIRED';end if;
 insert into membership_workflow.application_resubmissions(request_id,organization_id,application_id,case_id,return_decision_id,actor,reference,previous_review_reference) values(p_request,p_org,a.id,c.id,d.id,u,ref,a.review_reference);
 update membership_workflow.applications set review_reference=ref,reviewed_at=clock_timestamp() where id=a.id;
 if public.submit_executive_case(c.id) is distinct from true or public.mark_executive_case_ready(c.id) is distinct from true then raise exception 'EXECUTIVE_CASE_NOT_READY';end if;
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by) values(p_org,m.id,'membership.application.resubmitted','success',jsonb_build_object('request_id',p_request,'case_id',c.id,'return_decision_id',d.id),u);
 return jsonb_build_object('state','pending_approval','caseId',c.id);
end $f$;
-- Prevent a generic case submit from bypassing the membership-specific re-review.
create function membership_workflow.guard_return_resubmission() returns trigger language plpgsql security definer set search_path='' as $f$
begin
 if old.status='returned' and new.status in ('in_review','ready_for_approval','approved') and old.source_resource_type='museum_member'
 and exists(select 1 from membership_workflow.enforced_organizations where organization_id=old.organization_id) then
  if new.status<>'in_review' or not exists(select 1 from membership_workflow.application_resubmissions e join membership_workflow.applications a on a.organization_id=e.organization_id and a.id=e.application_id where e.organization_id=old.organization_id and e.case_id=old.id and a.executive_case_id=old.id and a.state='pending_approval' and e.actor=auth.uid() and e.reference=a.review_reference and e.return_decision_id=(select d.id from public.executive_decisions d where d.organization_id=old.organization_id and d.executive_case_id=old.id order by d.created_at desc,d.id desc limit 1)) then raise exception 'MEMBERSHIP_RESUBMISSION_REQUIRED';end if;
 end if;
 return new;
end $f$;
create trigger governed_membership_resubmission before update on public.executive_cases for each row execute function membership_workflow.guard_return_resubmission();
revoke all on function membership_workflow.guard_return_resubmission() from public,anon,authenticated,service_role;
revoke all on function membership_api_private.cancel_unpaid(uuid,uuid,integer,uuid,text,boolean),membership_api_private.resubmit_returned(uuid,uuid,uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.cancel_unpaid(uuid,uuid,integer,uuid,text,boolean),membership_api_private.resubmit_returned(uuid,uuid,uuid,text,boolean) to authenticated;
create function public.membership_cancel_unpaid(p_org uuid,p_app uuid,p_revision integer,p_request uuid,p_reason text,p_confirm boolean) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.cancel_unpaid(p_org,p_app,p_revision,p_request,p_reason,p_confirm) $f$;
create function public.membership_resubmit_returned(p_org uuid,p_app uuid,p_request uuid,p_reference text,p_confirm boolean) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.resubmit_returned(p_org,p_app,p_request,p_reference,p_confirm) $f$;
revoke all on function public.membership_cancel_unpaid(uuid,uuid,integer,uuid,text,boolean),public.membership_resubmit_returned(uuid,uuid,uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.membership_cancel_unpaid(uuid,uuid,integer,uuid,text,boolean),public.membership_resubmit_returned(uuid,uuid,uuid,text,boolean) to authenticated;
commit;
