-- Candidate only. Minimal authenticated administrative status; no bulk personal data.
begin;
create function membership_api_private.request_status(p_app uuid)
returns jsonb language plpgsql security definer set search_path='' as $status$
declare a membership_workflow.applications%rowtype; m public.museum_members%rowtype;
begin
 select * into a from membership_workflow.applications where id=p_app;
 if not found then raise exception 'FORBIDDEN';end if;
 perform membership_api_private.require_actor(a.organization_id,'memberships.manage');
 select * into m from public.museum_members where organization_id=a.organization_id and id=a.member_id;
 if not found then raise exception 'FORBIDDEN';end if;
 return jsonb_build_object('applicationId',a.id,'revision',a.revision,'state',membership_workflow.display_state(a.state,(select c.status from public.executive_cases c where c.organization_id=a.organization_id and c.id=a.executive_case_id)),'planCode',a.plan_code,
 'expectedCents',a.expected_cents,'currency',a.currency,'paidCents',(m.amount_paid*100)::bigint,
 'receiptVerified',exists(select 1 from membership_workflow.verified_receipts r where r.organization_id=a.organization_id and r.application_id=a.id and r.amount_cents=a.expected_cents),
 'executiveCaseId',a.executive_case_id,
 'memberNumber',case when a.state='approved' then m.member_number else null end,
 'startDate',case when a.state='approved' then a.effective_start else null end,
 'expirationDate',case when a.state='approved' then a.effective_end else null end);
end $status$;
revoke all on function membership_api_private.request_status(uuid) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.request_status(uuid) to authenticated;
create function public.membership_request_status(p_app uuid)
returns jsonb language sql security invoker set search_path='' as $wrapper$
 select membership_api_private.request_status(p_app)
$wrapper$;
revoke all on function public.membership_request_status(uuid) from public,anon,authenticated,service_role;
grant execute on function public.membership_request_status(uuid) to authenticated;
commit;
