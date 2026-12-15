-- MEM-07: receipt and executive review of a renewal, distinct from first enrollment.
begin;
alter table membership_workflow.renewal_intents add unique(organization_id,id);
create table membership_workflow.receipt_claims(
 organization_id uuid not null,receipt_number text not null,source_reference text not null,
 source_kind text not null check(source_kind in ('initial','renewal')),source_id uuid not null,
 primary key(organization_id,receipt_number),unique(organization_id,source_reference)
);
alter table membership_workflow.receipt_claims enable row level security;
revoke all on membership_workflow.receipt_claims from public,anon,authenticated,service_role;
-- For an already deployed governed workflow, backfill only its verified receipt claims.
insert into membership_workflow.receipt_claims select organization_id,upper(btrim(receipt_number)),source_reference,'initial',application_id from membership_workflow.verified_receipts;
create trigger receipt_claim_immutable before update or delete on membership_workflow.receipt_claims for each row execute function membership_workflow.immutable_benefit_record();
create table membership_workflow.renewal_receipts(
 organization_id uuid not null,intent_id uuid not null,receipt_number text not null check(length(btrim(receipt_number)) between 1 and 100),
 source_reference text not null check(length(btrim(source_reference)) between 1 and 200),
 amount_cents bigint not null check(amount_cents>0),currency text not null check(currency='USD'),
 verified_by uuid not null,verified_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,intent_id),foreign key(organization_id,intent_id) references membership_workflow.renewal_intents(organization_id,id) on delete restrict
);
create table membership_workflow.renewal_reviews(
 organization_id uuid not null,intent_id uuid not null,case_id uuid not null unique,review_reference text not null,
 reviewed_by uuid not null,reviewed_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,intent_id),foreign key(organization_id,intent_id) references membership_workflow.renewal_receipts(organization_id,intent_id) on delete restrict,
 foreign key(organization_id,case_id) references public.executive_cases(organization_id,id) on delete restrict
);
alter table membership_workflow.renewal_receipts enable row level security;
alter table membership_workflow.renewal_reviews enable row level security;
revoke all on membership_workflow.renewal_receipts,membership_workflow.renewal_reviews from public,anon,authenticated,service_role;
create trigger renewal_receipt_immutable before update or delete on membership_workflow.renewal_receipts for each row execute function membership_workflow.immutable_benefit_record();
create trigger renewal_review_immutable before update or delete on membership_workflow.renewal_reviews for each row execute function membership_workflow.immutable_benefit_record();
create function membership_workflow.claim_receipt() returns trigger language plpgsql security definer set search_path='' as $f$
declare k text; rid uuid;
begin
 if tg_table_name='verified_receipts' then k:='initial';rid:=new.application_id;else k:='renewal';rid:=new.intent_id;end if;
 if exists(select 1 from public.membership_renewals r where r.organization_id=new.organization_id and upper(btrim(r.municipal_receipt_number))=upper(btrim(new.receipt_number))) then raise exception 'DUPLICATE_RECEIPT' using errcode='PT409';end if;
 begin
 insert into membership_workflow.receipt_claims values(new.organization_id,upper(btrim(new.receipt_number)),btrim(new.source_reference),k,rid);
 exception when unique_violation then raise exception 'DUPLICATE_RECEIPT' using errcode='PT409';end;
 return new;
end $f$;
create trigger claim_initial_receipt before insert on membership_workflow.verified_receipts for each row execute function membership_workflow.claim_receipt();
create trigger claim_renewal_receipt before insert on membership_workflow.renewal_receipts for each row execute function membership_workflow.claim_receipt();
revoke all on function membership_workflow.claim_receipt() from public,anon,authenticated,service_role;
create function membership_api_private.renewal_receipt(p_org uuid,p_intent uuid,p_number text,p_source text,p_cents bigint,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $f$
declare u uuid;i membership_workflow.renewal_intents%rowtype;a membership_workflow.applications%rowtype;m public.museum_members%rowtype;r membership_workflow.renewal_receipts%rowtype;
begin
 u:=membership_api_private.require_actor(p_org,'memberships.receipt.register');
 if p_confirm is distinct from true or p_number is null or length(btrim(p_number)) not between 1 and 100 or p_source is null or length(btrim(p_source)) not between 1 and 200 then raise exception 'INVALID_RECEIPT';end if;
 select * into i from membership_workflow.renewal_intents where organization_id=p_org and id=p_intent;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into a from membership_workflow.applications where organization_id=p_org and id=i.application_id for update;
 if not found or p_cents is distinct from i.expected_cents then raise exception 'RECEIPT_NOT_VERIFIED';end if;
 select * into r from membership_workflow.renewal_receipts where organization_id=p_org and intent_id=i.id;
 if found then
 if r.receipt_number is distinct from upper(btrim(p_number)) or r.source_reference is distinct from btrim(p_source) or r.amount_cents is distinct from p_cents then raise exception 'RENEWAL_RECEIPT_CONFLICT' using errcode='PT409';end if;
 return i.id;
 end if;
 select * into m from public.museum_members where organization_id=p_org and id=i.member_id for share;
 if not found or a.state<>'approved' or a.effective_end is distinct from i.previous_expiration_date or to_jsonb(m) is distinct from i.member_snapshot then raise exception 'MEMBER_CHANGED';end if;
 if exists(select 1 from public.museum_members where organization_id=p_org and upper(btrim(municipal_receipt_number))=upper(btrim(p_number))) then raise exception 'DUPLICATE_RECEIPT' using errcode='PT409';end if;
 insert into membership_workflow.renewal_receipts(organization_id,intent_id,receipt_number,source_reference,amount_cents,currency,verified_by) values(p_org,i.id,upper(btrim(p_number)),btrim(p_source),p_cents,'USD',u);
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by) values(p_org,i.member_id,'membership.renewal.receipt_verified','success',jsonb_build_object('request_id',i.id),u);
 return i.id;
end $f$;
create function membership_api_private.review_renewal(p_org uuid,p_intent uuid,p_reference text,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $f$
declare u uuid;i membership_workflow.renewal_intents%rowtype;a membership_workflow.applications%rowtype;m public.museum_members%rowtype;r membership_workflow.renewal_receipts%rowtype;v membership_workflow.renewal_reviews%rowtype;cid uuid;
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 perform membership_api_private.require_actor(p_org,'executive.case.submit');
 perform membership_api_private.require_actor(p_org,'executive.case.review');
 if p_confirm is distinct from true or p_reference is null or length(btrim(p_reference)) not between 3 and 200 then raise exception 'EVIDENCE_REQUIRED';end if;
 select * into i from membership_workflow.renewal_intents where organization_id=p_org and id=p_intent;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into a from membership_workflow.applications where organization_id=p_org and id=i.application_id for update;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into v from membership_workflow.renewal_reviews where organization_id=p_org and intent_id=i.id;
 if found then
 if v.review_reference is distinct from btrim(p_reference) then raise exception 'RENEWAL_REVIEW_CONFLICT' using errcode='PT409';end if;
 return v.case_id;
 end if;
 select * into r from membership_workflow.renewal_receipts where organization_id=p_org and intent_id=i.id;
 if not found or r.amount_cents<>i.expected_cents or not coalesce(public.user_has_organization_permission(r.verified_by,p_org,'memberships.receipt.register'),false) then raise exception 'RECEIPT_NOT_VERIFIED';end if;
 select * into m from public.museum_members where organization_id=p_org and id=i.member_id for share;
 if not found or a.state<>'approved' or a.effective_end is distinct from i.previous_expiration_date or to_jsonb(m) is distinct from i.member_snapshot then raise exception 'MEMBER_CHANGED';end if;
 if not exists(select 1 from public.membership_plans p where p.organization_id=p_org and p.code=i.plan_code and p.is_active and to_jsonb(p)=i.plan_snapshot) then raise exception 'PLAN_CHANGED';end if;
 cid:=public.create_executive_case(p_org,'membership','membership_renewal_intent',i.id,'Revisión de renovación de membresía',null,'normal',null);
 if public.submit_executive_case(cid) is distinct from true or public.mark_executive_case_ready(cid) is distinct from true then raise exception 'EXECUTIVE_CASE_NOT_READY';end if;
 insert into membership_workflow.renewal_reviews(organization_id,intent_id,case_id,review_reference,reviewed_by) values(p_org,i.id,cid,btrim(p_reference),u);
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by) values(p_org,i.member_id,'membership.renewal.reviewed','success',jsonb_build_object('request_id',i.id,'case_id',cid),u);
 return cid;
end $f$;
create function membership_api_private.renewal_review_state(p_org uuid,p_intent uuid) returns jsonb language plpgsql security definer set search_path='' as $f$
declare i membership_workflow.renewal_intents%rowtype;v membership_workflow.renewal_reviews%rowtype;case_status text;decision record;
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 select * into i from membership_workflow.renewal_intents where organization_id=p_org and id=p_intent;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into v from membership_workflow.renewal_reviews where organization_id=p_org and intent_id=i.id;
 if not found then return jsonb_build_object('state',case when exists(select 1 from membership_workflow.renewal_receipts where organization_id=p_org and intent_id=i.id) then 'receipt_verified' else 'awaiting_receipt' end);end if;
 select c.status into case_status from public.executive_cases c where c.organization_id=p_org and c.id=v.case_id and c.source_resource_type='membership_renewal_intent' and c.source_resource_id=i.id;
 if not found then return jsonb_build_object('state','requires_review');end if;
 if case_status='approved' then
 select d.* into decision from public.executive_decisions d where organization_id=p_org and executive_case_id=v.case_id order by created_at desc,id desc limit 1;
 if not found or decision.action<>'approve' or decision.resulting_status<>'approved' or decision.actor_user_id in (i.requested_by,v.reviewed_by) or decision.created_at<v.reviewed_at then return jsonb_build_object('state','requires_review','caseId',v.case_id);end if;
 return jsonb_build_object('state','approved_awaiting_finance','caseId',v.case_id);
 end if;
 return jsonb_build_object('state',case when case_status in ('returned','rejected','cancelled','completed') then 'requires_review' else 'awaiting_decision' end,'caseId',v.case_id);
end $f$;
revoke all on function membership_api_private.renewal_receipt(uuid,uuid,text,text,bigint,boolean),membership_api_private.review_renewal(uuid,uuid,text,boolean),membership_api_private.renewal_review_state(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.renewal_receipt(uuid,uuid,text,text,bigint,boolean),membership_api_private.review_renewal(uuid,uuid,text,boolean),membership_api_private.renewal_review_state(uuid,uuid) to authenticated;
create function public.membership_verify_renewal_receipt(p_org uuid,p_intent uuid,p_number text,p_source text,p_cents bigint,p_confirm boolean) returns uuid language sql security invoker set search_path='' as $f$ select membership_api_private.renewal_receipt(p_org,p_intent,p_number,p_source,p_cents,p_confirm) $f$;
create function public.membership_review_renewal(p_org uuid,p_intent uuid,p_reference text,p_confirm boolean) returns uuid language sql security invoker set search_path='' as $f$ select membership_api_private.review_renewal(p_org,p_intent,p_reference,p_confirm) $f$;
create function public.membership_renewal_review_state(p_org uuid,p_intent uuid) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.renewal_review_state(p_org,p_intent) $f$;
revoke all on function public.membership_verify_renewal_receipt(uuid,uuid,text,text,bigint,boolean),public.membership_review_renewal(uuid,uuid,text,boolean),public.membership_renewal_review_state(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.membership_verify_renewal_receipt(uuid,uuid,text,text,bigint,boolean),public.membership_review_renewal(uuid,uuid,text,boolean),public.membership_renewal_review_state(uuid,uuid) to authenticated;
commit;
