-- MEM-07 restricted renewal finalization candidate. Staging only, explicit term rule.
begin;
alter table membership_workflow.renewal_policies add column activation_rule text check(activation_rule='after_expiration_from_confirmation');
create table membership_workflow.renewal_completions(
 organization_id uuid not null,intent_id uuid not null,application_id uuid not null,member_id uuid not null,
 history_id uuid not null unique,case_id uuid not null unique,decision_id uuid not null,
 source_project text not null check(source_project='lonpdmxdvbxuagqxztig'),source_museum uuid not null,source_actor uuid not null,
 attestation_id uuid not null,movement_id uuid not null,receipt_number text not null,source_reference text not null,
 amount_cents bigint not null check(amount_cents>0),previous_start date not null,previous_expiration date not null,new_start date not null,new_expiration date not null,
 old_member jsonb not null,completed_by uuid not null,completed_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,intent_id),unique(organization_id,application_id,previous_expiration),
 foreign key(organization_id,intent_id) references membership_workflow.renewal_reviews(organization_id,intent_id) on delete restrict,
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict,
 foreign key(organization_id,member_id) references public.museum_members(organization_id,id) on delete restrict,
 foreign key(organization_id,case_id) references public.executive_cases(organization_id,id) on delete restrict,
 check(new_start>previous_expiration and new_expiration=(new_start+interval '1 year')::date-1)
);
alter table membership_workflow.renewal_completions enable row level security;
revoke all on membership_workflow.renewal_completions from public,anon,authenticated,service_role;
create trigger renewal_completion_immutable before update or delete on membership_workflow.renewal_completions for each row execute function membership_workflow.immutable_benefit_record();
-- One financial movement/attestation per initial payment OR renewal, across the two workflows.
create table membership_workflow.finance_claims(
 source_project text not null,source_museum uuid not null,attestation_id uuid not null,movement_id uuid not null,
 source_kind text not null check(source_kind in ('initial','renewal')),source_id uuid not null,
 primary key(source_project,source_museum,attestation_id),unique(source_project,source_museum,movement_id)
);
alter table membership_workflow.finance_claims enable row level security;
revoke all on membership_workflow.finance_claims from public,anon,authenticated,service_role;
insert into membership_workflow.finance_claims select source_project,source_museum,attestation_id,movement_id,'initial',application_id from membership_workflow.finance_links;
create trigger finance_claim_immutable before update or delete on membership_workflow.finance_claims for each row execute function membership_workflow.immutable_benefit_record();
create function membership_workflow.claim_finance_movement() returns trigger language plpgsql security definer set search_path='' as $f$
declare source_kind_value text;source_id_value uuid;
begin
 if tg_table_name='finance_links' then source_kind_value:='initial';source_id_value:=new.application_id;else source_kind_value:='renewal';source_id_value:=new.intent_id;end if;
 begin insert into membership_workflow.finance_claims values(new.source_project,new.source_museum,new.attestation_id,new.movement_id,source_kind_value,source_id_value);
 exception when unique_violation then
 -- Initial link uses INSERT ON CONFLICT DO NOTHING; let exact historical replay reach its existing comparison.
 if tg_table_name='finance_links' and exists(select 1 from membership_workflow.finance_claims f where f.source_project=new.source_project and f.source_museum=new.source_museum and f.attestation_id=new.attestation_id and f.movement_id=new.movement_id and f.source_kind='initial' and f.source_id=new.application_id) then return new;end if;
 raise exception 'FINANCE_MOVEMENT_ALREADY_CLAIMED' using errcode='PT409';
 end;
 return new;
end $f$;
-- AFTER INSERT prevents a speculative initial ON CONFLICT insert from leaving an orphan claim.
create trigger claim_initial_finance after insert on membership_workflow.finance_links for each row execute function membership_workflow.claim_finance_movement();
create trigger claim_renewal_finance after insert on membership_workflow.renewal_completions for each row execute function membership_workflow.claim_finance_movement();
revoke all on function membership_workflow.claim_finance_movement() from public,anon,authenticated,service_role;
-- Exact persisted completion is the only exception to the enrolled member update guard.
create function membership_workflow.renewal_transition_allowed(p_old public.museum_members,p_new public.museum_members)
returns boolean language sql stable security invoker set search_path='' as $f$
 select exists(select 1 from membership_workflow.renewal_completions c join membership_workflow.applications a on a.organization_id=c.organization_id and a.id=c.application_id
 where c.organization_id=p_old.organization_id and c.member_id=p_old.id and c.old_member=to_jsonb(p_old)
 and c.previous_expiration=p_old.expiration_date and c.new_start=p_new.start_date and c.new_expiration=p_new.expiration_date
 and c.completed_by=p_new.updated_by and a.effective_start=c.new_start and a.effective_end=c.new_expiration
 and p_new.status='Activo' and (to_jsonb(p_new)-array['status','updated_by','updated_at','start_date','expiration_date'])=(to_jsonb(p_old)-array['status','updated_by','updated_at','start_date','expiration_date']))
$f$;
revoke all on function membership_workflow.renewal_transition_allowed(public.museum_members,public.museum_members) from public,anon,authenticated,service_role;
create or replace function membership_workflow.guard_member_write()
returns trigger language plpgsql security definer set search_path='' as $$
declare
 old_enforced boolean:=false;
 new_enforced boolean:=false;
 a membership_workflow.applications%rowtype;
begin
 if tg_op<>'INSERT' then
  select exists(select 1 from membership_workflow.enforced_organizations e where e.organization_id=old.organization_id) into old_enforced;
 end if;
 if tg_op<>'DELETE' then
  select exists(select 1 from membership_workflow.enforced_organizations e where e.organization_id=new.organization_id) into new_enforced;
 end if;
 if not old_enforced and not new_enforced then
  if tg_op='DELETE' then return old;end if;
  return new;
 end if;
 if tg_op='DELETE' then raise exception 'MEMBERSHIP_DELETE_BLOCKED';end if;
 if tg_op='INSERT' then
  if new.status is distinct from 'Pendiente' then raise exception 'MEMBERSHIP_WORKFLOW_REQUIRED';end if;
  return new;
 end if;
 if new.organization_id is distinct from old.organization_id or new.id is distinct from old.id then raise exception 'MEMBERSHIP_IDENTITY_IMMUTABLE';end if;
 select * into a from membership_workflow.applications where organization_id=old.organization_id and member_id=old.id;
 if a.state='cancelled' and membership_workflow.cancel_transition_allowed(old.organization_id,a.id,to_jsonb(old),to_jsonb(new)) then return new;end if;
 if a.state='cancelled' then raise exception 'MEMBERSHIP_WORKFLOW_REQUIRED';end if;
 if membership_workflow.consent_projection(to_jsonb(old)) is distinct from membership_workflow.consent_projection(to_jsonb(new)) then
  if a.id is not null and membership_workflow.consent_transition_allowed(old.organization_id,a.id,to_jsonb(old),to_jsonb(new)) then return new;end if;
  raise exception 'CONSENT_WORKFLOW_REQUIRED';
 end if;
 if old.status in ('Activo','Vencido') and new.status='Activo' then
  if membership_workflow.renewal_transition_allowed(old,new) then return new;end if;
 end if;
 if old.status='Pendiente' and new.status='Activo' then
  if a.id is null or a.state<>'approved' or not membership_workflow.member_snapshot_matches(old.organization_id,a.id,a.reviewed_member,to_jsonb(old))
   or new.member_number is distinct from a.assigned_member_number
   or new.executive_case_id is distinct from a.executive_case_id
   or new.updated_by is distinct from a.approved_by
   or new.start_date is distinct from a.effective_start
   or new.expiration_date is distinct from a.effective_end
   or (to_jsonb(new)-array['status','member_number','executive_case_id','updated_by','updated_at','start_date','expiration_date']) is distinct from (to_jsonb(old)-array['status','member_number','executive_case_id','updated_by','updated_at','start_date','expiration_date'])
   then raise exception 'MEMBERSHIP_WORKFLOW_REQUIRED';end if;
  return new;
 end if;
 -- During initial rollout only pending unreviewed edits remain compatible.
 -- Reviewed snapshots and existing active/inactive records need their own governed commands.
 if old.status is distinct from 'Pendiente' or new.status is distinct from 'Pendiente'
  or (a.id is not null and a.state<>'pending_review') then
  raise exception 'MEMBERSHIP_WORKFLOW_REQUIRED';
 end if;
 return new;
end $$;
revoke all on function membership_workflow.guard_member_write() from public,anon,authenticated,service_role;

-- Existing public renewal history is the only completed history table. Enrolled rows require proof.
create function membership_workflow.guard_renewal_history() returns trigger language plpgsql security definer set search_path='' as $f$
begin
 if tg_op<>'INSERT' and exists(select 1 from membership_workflow.enforced_organizations where organization_id=old.organization_id) then raise exception 'RENEWAL_HISTORY_IMMUTABLE';end if;
 if tg_op='DELETE' then return old;end if;
 if exists(select 1 from membership_workflow.enforced_organizations where organization_id=new.organization_id) then
 if tg_op<>'INSERT' or not exists(select 1 from membership_workflow.renewal_completions c where c.organization_id=new.organization_id and c.history_id=new.id and c.member_id=new.member_id and c.previous_expiration=new.previous_expiration_date and c.new_start=new.new_start_date and c.new_expiration=new.new_expiration_date and c.amount_cents=new.amount_paid*100 and c.receipt_number=new.municipal_receipt_number and c.source_reference=new.payment_reference and c.completed_by=new.recorded_by and exists(select 1 from membership_workflow.renewal_intents i where i.organization_id=c.organization_id and i.id=c.intent_id and i.plan_code=new.plan_code)) then raise exception 'RENEWAL_WORKFLOW_REQUIRED';end if;
 end if;
 return new;
end $f$;
create trigger governed_renewal_history before insert or update or delete on public.membership_renewals for each row execute function membership_workflow.guard_renewal_history();
revoke all on function membership_workflow.guard_renewal_history() from public,anon,authenticated,service_role;
-- Source proof MUST be fetched by the staging Edge bridge directly from the native finance RPC.
-- No direct caller proof, no financial posting, no production source.
create function public.service_bridge_membership_finalize_renewal(p_source text,p_museum uuid,p_user uuid,p_intent uuid,p_proof jsonb)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare tenant uuid;actor uuid;n integer;i membership_workflow.renewal_intents%rowtype;a membership_workflow.applications%rowtype;
 m public.museum_members%rowtype;r membership_workflow.renewal_receipts%rowtype;v membership_workflow.renewal_reviews%rowtype;
 c public.executive_cases%rowtype;d public.executive_decisions%rowtype;done membership_workflow.renewal_completions%rowtype;
 aid uuid;mid uuid;hid uuid:=gen_random_uuid();today date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;expiry date;
begin
 if auth.jwt()->>'role' is distinct from 'service_role' or p_source is distinct from 'lonpdmxdvbxuagqxztig' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select count(*),(array_agg(o.organization_id))[1],(array_agg(l.instituva_user_id))[1] into n,tenant,actor
 from public.museo_organization_links o join public.museo_identity_links l on l.museo_project_ref=o.museo_project_ref and l.organization_id=o.organization_id
 where o.museo_project_ref=p_source and o.museum_id=p_museum and o.status='active' and l.museo_user_id=p_user and l.status='active';
 if n<>1 or not exists(select 1 from membership_workflow.enforced_organizations where organization_id=tenant)
 or not exists(select 1 from auth.users where id=actor and deleted_at is null and (banned_until is null or banned_until<=now()))
 or not coalesce(public.user_has_organization_permission(actor,tenant,'finance.read'),false)
 or not coalesce(public.user_has_organization_permission(actor,tenant,'finance.write'),false)
 or not coalesce(public.user_has_organization_permission(actor,tenant,'memberships.manage'),false)
 or not coalesce(public.user_credential_gate_open(actor,tenant),false) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into i from membership_workflow.renewal_intents where organization_id=tenant and id=p_intent;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into a from membership_workflow.applications where organization_id=tenant and id=i.application_id for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into r from membership_workflow.renewal_receipts where organization_id=tenant and intent_id=i.id;
 if not found or r.amount_cents<>i.expected_cents then raise exception 'RECEIPT_NOT_VERIFIED';end if;
 if jsonb_typeof(p_proof) is distinct from 'object' or p_proof->>'state' is distinct from 'attested' or p_proof->>'museumId' is distinct from p_museum::text or p_proof->>'receiptNumber' is distinct from r.receipt_number or p_proof->>'evidenceReference' is distinct from r.source_reference or p_proof->>'currency' is distinct from 'USD' or p_proof->'amountCents' is distinct from to_jsonb(r.amount_cents) then raise exception 'PROOF_MISMATCH';end if;
 begin aid:=(p_proof->>'attestationId')::uuid;mid:=(p_proof->>'movementId')::uuid;exception when invalid_text_representation then raise exception 'PROOF_MISMATCH';end;
 if aid is null or mid is null then raise exception 'PROOF_MISMATCH';end if;
 select * into done from membership_workflow.renewal_completions where organization_id=tenant and intent_id=i.id;
 if found then
 if done.source_project<>p_source or done.source_museum<>p_museum or done.attestation_id<>aid or done.movement_id<>mid then raise exception 'RENEWAL_COMPLETION_CONFLICT' using errcode='PT409';end if;
 return jsonb_build_object('state','renewed','historyId',done.history_id,'startDate',done.new_start,'expirationDate',done.new_expiration);
 end if;
 if a.state<>'approved' or a.plan_code not in ('individual','familiar') or a.plan_code<>i.plan_code or a.member_id<>i.member_id or a.effective_end is distinct from i.previous_expiration_date then raise exception 'TERM_REVIEW_REQUIRED';end if;
 if not exists(select 1 from membership_workflow.renewal_policies p where p.organization_id=tenant and p.plan_code=i.plan_code and p.version=i.policy_version and p.activation_rule='after_expiration_from_confirmation') then raise exception 'RENEWAL_TERM_POLICY_REQUIRED';end if;
 if today<=i.previous_expiration_date then raise exception 'RENEWAL_TERM_NOT_DUE';end if;
 select * into v from membership_workflow.renewal_reviews where organization_id=tenant and intent_id=i.id;
 if not found then raise exception 'EXECUTIVE_APPROVAL_REQUIRED';end if;
 select * into c from public.executive_cases where organization_id=tenant and id=v.case_id and source_resource_type='membership_renewal_intent' and source_resource_id=i.id for share;
 if not found or c.status<>'approved' then raise exception 'EXECUTIVE_APPROVAL_REQUIRED';end if;
 select * into d from public.executive_decisions where organization_id=tenant and executive_case_id=c.id order by created_at desc,id desc limit 1;
 if not found or d.action<>'approve' or d.resulting_status<>'approved' or d.actor_user_id in (i.requested_by,v.reviewed_by,r.verified_by) or d.created_at<v.reviewed_at or d.created_at<r.verified_at or not coalesce(public.user_has_organization_permission(d.actor_user_id,tenant,'executive.case.decide'),false) or not coalesce(public.user_has_organization_permission(r.verified_by,tenant,'memberships.receipt.register'),false) then raise exception 'EXECUTIVE_APPROVAL_REQUIRED';end if;
 select * into m from public.museum_members where organization_id=tenant and id=i.member_id for update;
 if not found or not membership_workflow.member_snapshot_matches(tenant,a.id,i.member_snapshot,to_jsonb(m)) or m.status not in ('Activo','Vencido') or m.expiration_date is distinct from a.effective_end or m.start_date is distinct from a.effective_start then raise exception 'MEMBER_CHANGED';end if;
 if not exists(select 1 from public.membership_plans p where p.organization_id=tenant and p.code=i.plan_code and p.is_active and to_jsonb(p)=i.plan_snapshot) then raise exception 'PLAN_CHANGED';end if;
 expiry:=(today+interval '1 year')::date-1;
 insert into membership_workflow.renewal_completions(organization_id,intent_id,application_id,member_id,history_id,case_id,decision_id,source_project,source_museum,source_actor,attestation_id,movement_id,receipt_number,source_reference,amount_cents,previous_start,previous_expiration,new_start,new_expiration,old_member,completed_by)
 values(tenant,i.id,a.id,m.id,hid,c.id,d.id,p_source,p_museum,p_user,aid,mid,r.receipt_number,r.source_reference,r.amount_cents,m.start_date,m.expiration_date,today,expiry,to_jsonb(m),actor);
 -- Retain original receipt, amount_paid, case, member number and approval revision.
 update membership_workflow.applications set effective_start=today,effective_end=expiry where organization_id=tenant and id=a.id;
 update public.museum_members set start_date=today,expiration_date=expiry,status='Activo',updated_by=actor where organization_id=tenant and id=m.id;
 insert into public.membership_renewals(id,organization_id,member_id,previous_expiration_date,new_start_date,new_expiration_date,plan_code,amount_paid,payment_reference,municipal_receipt_number,recorded_by)
 values(hid,tenant,m.id,i.previous_expiration_date,today,expiry,i.plan_code,r.amount_cents::numeric/100,r.source_reference,r.receipt_number,actor);
 -- Old QR must not silently revive when the member is renewed.
 update membership_workflow.credentials set revoked_by=actor,revoked_at=clock_timestamp() where organization_id=tenant and application_id=a.id and revoked_at is null;
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by)
 values(tenant,m.id,'membership.renewal.completed','success',jsonb_build_object('request_id',i.id,'history_id',hid,'case_id',c.id,'previous_expiration',i.previous_expiration_date,'start_date',today,'expiration_date',expiry),actor);
 return jsonb_build_object('state','renewed','historyId',hid,'startDate',today,'expirationDate',expiry);
end $f$;
revoke all on function public.service_bridge_membership_finalize_renewal(text,uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.service_bridge_membership_finalize_renewal(text,uuid,uuid,uuid,jsonb) to service_role;
create or replace function membership_api_private.renewal_review_state(p_org uuid,p_intent uuid) returns jsonb language plpgsql security definer set search_path='' as $f$
declare i membership_workflow.renewal_intents%rowtype;v membership_workflow.renewal_reviews%rowtype;case_status text;decision record;completion_id uuid;
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 select * into i from membership_workflow.renewal_intents where organization_id=p_org and id=p_intent;
 if not found then raise exception 'FORBIDDEN';end if;
 select history_id into completion_id from membership_workflow.renewal_completions where organization_id=p_org and intent_id=i.id;
 if found then return jsonb_build_object('state','completed','historyId',completion_id);end if;
 select * into v from membership_workflow.renewal_reviews where organization_id=p_org and intent_id=i.id;
 if not found then return jsonb_build_object('state',case when exists(select 1 from membership_workflow.renewal_receipts where organization_id=p_org and intent_id=i.id) then 'receipt_verified' else 'awaiting_receipt' end);end if;
 select c.status into case_status from public.executive_cases c where c.organization_id=p_org and c.id=v.case_id and c.source_resource_type='membership_renewal_intent' and c.source_resource_id=i.id;
 if not found then return jsonb_build_object('state','requires_review');end if;
 if case_status='approved' then
 select d.* into decision from public.executive_decisions d where organization_id=p_org and executive_case_id=v.case_id order by created_at desc,id desc limit 1;
 if not found or decision.action<>'approve' or decision.resulting_status<>'approved' or (decision.actor_user_id is null or decision.actor_user_id in (i.requested_by,v.reviewed_by) or not coalesce(public.user_has_organization_permission(decision.actor_user_id,p_org,'executive.case.decide'),false) or exists(select 1 from membership_workflow.renewal_receipts r where r.organization_id=p_org and r.intent_id=i.id and (r.verified_by=decision.actor_user_id or decision.created_at<r.verified_at))) or decision.created_at<v.reviewed_at then return jsonb_build_object('state','requires_review','caseId',v.case_id);end if;
 return jsonb_build_object('state','approved_awaiting_finance','caseId',v.case_id);
 end if;
 return jsonb_build_object('state',case when case_status in ('returned','rejected','cancelled','completed') then 'requires_review' else 'awaiting_decision' end,'caseId',v.case_id);
end $f$;

create or replace function membership_workflow.renewal_quote(p_org uuid,p_app uuid)
returns jsonb language plpgsql security invoker set search_path='' as $f$
declare a membership_workflow.applications%rowtype;m public.museum_members%rowtype;p public.membership_plans%rowtype;
 policy membership_workflow.renewal_policies%rowtype;i membership_workflow.renewal_intents%rowtype;
 today date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
begin
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into m from public.museum_members where organization_id=p_org and id=a.member_id;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into i from membership_workflow.renewal_intents where organization_id=p_org and application_id=p_app and previous_expiration_date=a.effective_end;
 if found then return jsonb_build_object('state','requested','requestId',i.id,'previousExpirationDate',i.previous_expiration_date,'expectedCents',i.expected_cents,'policyVersion',i.policy_version);end if;
 if a.state<>'approved' or a.plan_code not in ('individual','familiar') or m.plan_code is distinct from a.plan_code
 or m.status not in ('Activo','Vencido') or a.effective_start is null or a.effective_end is null
 or m.start_date is distinct from a.effective_start or m.expiration_date is distinct from a.effective_end then
 return jsonb_build_object('state','blocked','reason','TERM_REVIEW_REQUIRED');end if;
 select b.* into policy from membership_workflow.renewal_policy_selection s join membership_workflow.renewal_policies b using(organization_id,plan_code,version)
 where s.organization_id=p_org and s.plan_code=a.plan_code for share of s,b;
 if not found or policy.activation_rule is distinct from 'after_expiration_from_confirmation' or policy.approved_at>clock_timestamp() or not coalesce(public.user_has_organization_permission(policy.approved_by,p_org,'executive.case.decide'),false) then
 return jsonb_build_object('state','blocked','reason','RENEWAL_POLICY_NOT_APPROVED');end if;
 if a.effective_end>today+policy.lead_days then return jsonb_build_object('state','blocked','reason','OUTSIDE_REVIEW_WINDOW');end if;
 select * into p from public.membership_plans where organization_id=p_org and code=a.plan_code and is_active and billing_period='annual' for share;
 if not found or p.price is null or p.price<=0 or p.price*100<>trunc(p.price*100) or p.price*100>9007199254740991 then return jsonb_build_object('state','blocked','reason','PLAN_NOT_AVAILABLE');end if;
 return jsonb_build_object('state','eligible_for_review','previousExpirationDate',a.effective_end,'expectedCents',(p.price*100)::bigint,'policyVersion',policy.version);
end $f$;

commit;
