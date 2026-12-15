-- Candidate for the organization_id architecture only. NOT a deployable migration.
-- CI uses synthetic fixtures; no hosted Supabase database is contacted.
begin;
create schema membership_workflow;
revoke all on schema membership_workflow from public, anon, authenticated, service_role;
-- Composite parent keys prevent a trusted writer from binding an application to another institution.
create unique index membership_workflow_member_tenant_key on public.museum_members(organization_id,id);
create unique index membership_workflow_case_tenant_key on public.executive_cases(organization_id,id);
create table membership_workflow.applications (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete restrict,
 member_id uuid not null,
 request_key text not null check (length(btrim(request_key)) between 1 and 100),
 catalog_version text not null check (length(btrim(catalog_version)) between 1 and 100),
 plan_code text not null,
 expected_cents bigint not null check(expected_cents>=0),
 currency text not null check(currency='USD'),
 state text not null default 'pending_review' check(state in ('pending_review','pending_approval','approved','cancelled')),
 revision integer not null default 1 check(revision>0),
 submitted_by uuid not null,
 reviewed_by uuid,
 reviewed_at timestamptz,
 reviewed_member jsonb,
 executive_case_id uuid,
 approved_by uuid,
 approved_at timestamptz,
 assigned_member_number text,
 effective_start date,
 effective_end date,
 unique(organization_id,id),
 unique(organization_id,request_key),
 unique(member_id),
 unique(executive_case_id),
 foreign key(organization_id,member_id) references public.museum_members(organization_id,id) on delete restrict,
 foreign key(organization_id,executive_case_id) references public.executive_cases(organization_id,id) on delete restrict,
 check(state in ('pending_review','cancelled') or (reviewed_by is not null and reviewed_at is not null and reviewed_member is not null and jsonb_typeof(reviewed_member)='object' and executive_case_id is not null)),
 check(state<>'approved' or (approved_by is not null and approved_at is not null and approved_by<>submitted_by and approved_by<>reviewed_by and assigned_member_number is not null and effective_start is not null and effective_end is not null and effective_end=((effective_start+interval '1 year')::date-1)))
);
create table membership_workflow.beneficiaries (
 organization_id uuid not null,
 application_id uuid not null,
 ordinal integer not null check(ordinal between 1 and 100),
 name text not null check(length(btrim(name)) between 1 and 160),
 kind text not null check(kind in ('adult','minor')),
 family_group integer not null check(family_group between 0 and 100),
 primary key(organization_id,application_id,ordinal),
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict
);
create unique index beneficiaries_no_duplicates on membership_workflow.beneficiaries
 (organization_id,application_id,lower(btrim(name)),kind,family_group);
create table membership_workflow.verified_receipts (
 organization_id uuid not null,
 application_id uuid not null,
 revision integer not null check(revision>0),
 receipt_number text not null check(length(btrim(receipt_number)) between 1 and 100),
 source_reference text not null check(length(btrim(source_reference)) between 1 and 200),
 amount_cents bigint not null check(amount_cents>0),
 currency text not null check(currency='USD'),
 verified_by uuid not null,
 verified_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,application_id,revision),
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict
);
create unique index receipts_no_duplicates on membership_workflow.verified_receipts
 (organization_id,upper(btrim(receipt_number)));
create unique index receipts_source_no_duplicates on membership_workflow.verified_receipts
 (organization_id,source_reference);
create table membership_workflow.number_sequences (
 organization_id uuid not null references public.organizations(id) on delete restrict,
 year integer not null check(year between 1900 and 9999),
 last_value bigint not null check(last_value>0),
 primary key(organization_id,year)
);
alter table membership_workflow.applications enable row level security;
alter table membership_workflow.beneficiaries enable row level security;
alter table membership_workflow.verified_receipts enable row level security;
alter table membership_workflow.number_sequences enable row level security;
revoke all on all tables in schema membership_workflow from public, anon, authenticated, service_role;
-- No API role receives access. This invoker function is a transactional contract for a
-- future restricted backend adapter. The actor/tenant must be derived from its trusted session.
-- Consent withdrawal is a separate, immutable privacy event; original snapshots remain evidence.
create table membership_workflow.consent_withdrawals(
 request_id uuid primary key,organization_id uuid not null,application_id uuid not null,
 actor uuid not null,channels text[] not null,reference text not null,
 before_consent jsonb not null,after_consent jsonb not null,
 recorded_at timestamptz not null,
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict,
 check(cardinality(channels) between 1 and 3)
);
alter table membership_workflow.consent_withdrawals enable row level security;
revoke all on membership_workflow.consent_withdrawals from public,anon,authenticated,service_role;
create function membership_workflow.consent_projection(p jsonb) returns jsonb language sql immutable set search_path='' as $f$
 select jsonb_build_object('email',p->'email_consent','sms',p->'sms_consent','analytics',p->'analytics_consent','changedAt',p->'consent_updated_at')
$f$;
create function membership_workflow.consent_transition_allowed(p_org uuid,p_app uuid,p_old jsonb,p_new jsonb)
returns boolean language sql stable security invoker set search_path='' as $f$
 select (p_old-array['email_consent','sms_consent','analytics_consent','consent_updated_at','updated_at'])=(p_new-array['email_consent','sms_consent','analytics_consent','consent_updated_at','updated_at'])
 and exists(select 1 from membership_workflow.consent_withdrawals e where e.organization_id=p_org and e.application_id=p_app and e.actor=auth.uid()
 and e.before_consent=membership_workflow.consent_projection(p_old) and e.after_consent=membership_workflow.consent_projection(p_new)
 and e.before_consent is distinct from e.after_consent)
$f$;
-- A withdrawal cannot make a previously reviewed financial/identity snapshot invalid.
-- Only monotonic removal of consent, supported by a recorded event newer than the snapshot.
create function membership_workflow.member_snapshot_matches(p_org uuid,p_app uuid,p_snapshot jsonb,p_current jsonb)
returns boolean language sql stable security invoker set search_path='' as $f$
 select coalesce(p_snapshot=p_current or (
 (p_snapshot-array['email_consent','sms_consent','analytics_consent','consent_updated_at','updated_at'])=(p_current-array['email_consent','sms_consent','analytics_consent','consent_updated_at','updated_at'])
 and not exists(select 1 from unnest(array['email_consent','sms_consent','analytics_consent']) k where p_current->k='true'::jsonb and p_snapshot->k is distinct from 'true'::jsonb)
 and exists(select 1 from membership_workflow.consent_withdrawals e where e.organization_id=p_org and e.application_id=p_app and e.after_consent=membership_workflow.consent_projection(p_current)
 and e.recorded_at>coalesce((p_snapshot->>'consent_updated_at')::timestamptz,'-infinity'::timestamptz))
 ),false)
$f$;
revoke all on function membership_workflow.consent_projection(jsonb),membership_workflow.consent_transition_allowed(uuid,uuid,jsonb,jsonb),membership_workflow.member_snapshot_matches(uuid,uuid,jsonb,jsonb) from public,anon,authenticated,service_role;

-- Private append-only lifecycle events: cancellation does not imply a refund.
create table membership_workflow.application_cancellations(
 request_id uuid primary key,organization_id uuid not null,application_id uuid not null unique,
 actor uuid not null,reason text not null,original_revision integer not null,old_member jsonb not null,
 recorded_at timestamptz not null default clock_timestamp(),
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict
);
create table membership_workflow.application_resubmissions(
 request_id uuid primary key,organization_id uuid not null,application_id uuid not null,case_id uuid not null,return_decision_id uuid not null unique,
 actor uuid not null,reference text not null,previous_review_reference text not null,
 recorded_at timestamptz not null default clock_timestamp(),
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict,
 foreign key(organization_id,case_id) references public.executive_cases(organization_id,id) on delete restrict
);
alter table membership_workflow.application_cancellations enable row level security;
alter table membership_workflow.application_resubmissions enable row level security;
revoke all on membership_workflow.application_cancellations,membership_workflow.application_resubmissions from public,anon,authenticated,service_role;
create function membership_workflow.cancel_transition_allowed(p_org uuid,p_app uuid,p_old jsonb,p_new jsonb)
returns boolean language sql stable security invoker set search_path='' as $f$
 select p_old->>'status'='Pendiente' and p_new->>'status'='Inactivo'
 and (p_old-array['status','updated_by','updated_at'])=(p_new-array['status','updated_by','updated_at'])
 and exists(select 1 from membership_workflow.application_cancellations e where e.organization_id=p_org and e.application_id=p_app and e.old_member=p_old and e.actor=auth.uid() and p_new->>'updated_by'=e.actor::text)
$f$;
create function membership_workflow.display_state(p_state text,p_case_status text)
returns text language sql immutable set search_path='' as $f$
 select case when p_state='pending_approval' and p_case_status in ('returned','rejected','cancelled') then p_case_status else p_state end
$f$;
revoke all on function membership_workflow.cancel_transition_allowed(uuid,uuid,jsonb,jsonb),membership_workflow.display_state(text,text) from public,anon,authenticated,service_role;

-- A recorded verification of an independently authorized agreement, not a contract approval.
create table membership_workflow.mecenas_agreement_verifications(
 organization_id uuid not null,application_id uuid not null,request_id uuid not null unique,
 agreement jsonb not null,verification_reference text not null,verified_by uuid not null,
 verified_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,application_id),
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict
);
alter table membership_workflow.mecenas_agreement_verifications enable row level security;
revoke all on membership_workflow.mecenas_agreement_verifications from public,anon,authenticated,service_role;
create function membership_workflow.mecenas_agreement_ready(p_org uuid,p_app uuid,p_payload jsonb,p_cents bigint)
returns boolean language sql stable security invoker set search_path='' as $f$
 select exists(select 1 from membership_workflow.mecenas_agreement_verifications v where v.organization_id=p_org and v.application_id=p_app
 and v.agreement=p_payload->'contact'->'mecenasAgreement' and v.agreement->'amountCents'=to_jsonb(p_cents)
 and coalesce(public.user_has_organization_permission(v.verified_by,p_org,'executive.case.decide'),false)
 and coalesce(public.user_credential_gate_open(v.verified_by,p_org),false))
$f$;
revoke all on function membership_workflow.mecenas_agreement_ready(uuid,uuid,jsonb,bigint) from public,anon,authenticated,service_role;

create function membership_workflow.activate(p_organization uuid,p_actor uuid,p_application uuid,p_revision integer)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
 a membership_workflow.applications%rowtype;
 m public.museum_members%rowtype;
 r membership_workflow.verified_receipts%rowtype;
 c public.executive_cases%rowtype;
 d public.executive_decisions%rowtype;
 n bigint;
 v_year integer;
 v_start date;
 v_end date;
 v_number text;
 v_today date := (clock_timestamp() at time zone 'America/Puerto_Rico')::date;
begin
 if p_actor is null or p_organization is null or not coalesce(public.user_has_organization_permission(p_actor,p_organization,'executive.case.decide'),false) then
  raise exception 'FORBIDDEN';
 end if;
 select * into a from membership_workflow.applications where organization_id=p_organization and id=p_application for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if a.revision is distinct from p_revision then raise exception 'REVISION_CONFLICT'; end if;
 if a.state<>'pending_approval' then raise exception 'INVALID_TRANSITION'; end if;
 if p_actor in (a.submitted_by,a.reviewed_by) then raise exception 'SELF_APPROVAL'; end if;
 if a.plan_code in ('pequenos-melomanos','comunidad-especial') and coalesce((to_jsonb(a)->>'special_eligibility_confirmed')::boolean,false) is not true then raise exception 'SPECIAL_ELIGIBILITY_REQUIRED';end if;
 select * into m from public.museum_members where id=a.member_id and organization_id=p_organization for update;
 if not found or m.status<>'Pendiente' or not membership_workflow.member_snapshot_matches(p_organization,a.id,a.reviewed_member,to_jsonb(m)) then raise exception 'MEMBER_CHANGED'; end if;
 if m.plan_code is distinct from a.plan_code or m.amount_paid*100 is distinct from a.expected_cents then raise exception 'PLAN_OR_AMOUNT_CHANGED'; end if;
 -- This first adapter only supports annual fixed-price ordinary plans. Founder, corporate
 -- and negotiated terms require their own approved policy and benefit adapter.
 if a.plan_code not in ('pequenos-melomanos','comunidad-especial','individual','familiar','amigo-musica','colaborador-cultural','socio-ejecutivo','cortesia-anual','socio-fundador','fundador-distinguido','fundador-patron','patrocinador','corporativo','benefactor','mecenas-musical') then
  raise exception 'PLAN_NOT_ENABLED';
 end if;
 if not exists(select 1 from public.membership_plans p where p.organization_id=p_organization and p.code=a.plan_code and p.is_active and p.billing_period=case when a.plan_code in ('socio-fundador','fundador-distinguido','fundador-patron') then 'one_time' when a.plan_code='mecenas-musical' then 'annual_from' else 'annual' end) then raise exception 'PLAN_NOT_AVAILABLE'; end if;
 if a.plan_code='mecenas-musical' and not membership_workflow.mecenas_agreement_ready(p_organization,a.id,to_jsonb(a)->'submitted_payload',a.expected_cents) then raise exception 'MECENAS_AGREEMENT_REQUIRED';end if;
 if m.start_date is null or m.start_date>v_today then raise exception 'TERM_REVIEW_REQUIRED'; end if;
 if a.plan_code='cortesia-anual' then
  if a.expected_cents<>0 or nullif(btrim(m.municipal_receipt_number),'') is not null then raise exception 'INVALID_COURTESY'; end if;
 else
  select * into r from membership_workflow.verified_receipts where organization_id=p_organization and application_id=a.id and revision=a.revision for update;
  if not found or r.amount_cents<>a.expected_cents or r.currency<>a.currency or not coalesce(public.user_has_organization_permission(r.verified_by,p_organization,'memberships.receipt.register'),false)
  or upper(btrim(r.receipt_number)) is distinct from upper(btrim(m.municipal_receipt_number)) then raise exception 'RECEIPT_NOT_VERIFIED'; end if;
  if exists(select 1 from public.museum_members other where other.organization_id=p_organization and other.id<>m.id and upper(btrim(other.municipal_receipt_number))=upper(btrim(r.receipt_number))) then raise exception 'DUPLICATE_RECEIPT'; end if;
 end if;
 select * into c from public.executive_cases where id=a.executive_case_id and organization_id=p_organization and source_resource_type='museum_member' and source_resource_id=m.id for update;
 if not found or c.status<>'approved' or not coalesce(public.executive_case_approved_for_source(p_organization,'museum_member',m.id),false) then raise exception 'EXECUTIVE_APPROVAL_REQUIRED'; end if;
 select * into d from public.executive_decisions where organization_id=p_organization and executive_case_id=c.id order by created_at desc,id desc limit 1;
 if not found or d.action<>'approve' or d.resulting_status<>'approved' or d.actor_user_id is distinct from p_actor or d.created_at<a.reviewed_at or (r.verified_at is not null and d.created_at<r.verified_at) then raise exception 'EXECUTIVE_APPROVAL_REQUIRED'; end if;
 -- The approved executive decision, not the intake or retry date, starts the annual term.
 v_start:=(d.created_at at time zone 'America/Puerto_Rico')::date;
 if v_start is null or v_start<m.start_date or v_start>v_today then raise exception 'TERM_REVIEW_REQUIRED';end if;
 v_end:=(v_start+interval '1 year')::date-1;
 if v_end<v_today then raise exception 'TERM_REVIEW_REQUIRED';end if;
 if a.plan_code in ('socio-fundador','fundador-distinguido','fundador-patron') then perform membership_workflow.assert_founder_term(p_organization,a.id,v_start,v_end);end if;
 if a.plan_code in ('patrocinador','corporativo','benefactor') then perform membership_workflow.assert_corporate_term(p_organization,a.id,v_start,v_end);end if;
 v_year:=extract(year from v_start)::integer;
 insert into membership_workflow.number_sequences(organization_id,year,last_value) values(p_organization,v_year,1)
 on conflict(organization_id,year) do update set last_value=membership_workflow.number_sequences.last_value+1 returning last_value into n;
 v_number:='MEM-'||v_year||'-'||lpad(n::text,greatest(6,length(n::text)),'0');
 -- Private approval is recorded before the canonical transition; the guard checks it.
 -- Both writes and audit are in the same transaction and roll back together.
 update membership_workflow.applications set state='approved',revision=revision+1,approved_by=p_actor,approved_at=clock_timestamp(),assigned_member_number=v_number,effective_start=v_start,effective_end=v_end where id=a.id and organization_id=p_organization;
 update public.museum_members set member_number=v_number,status='Activo',executive_case_id=c.id,updated_by=p_actor,start_date=v_start,expiration_date=v_end where id=m.id and organization_id=p_organization and status='Pendiente';
 if not found then raise exception 'MEMBER_CHANGED'; end if;
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by)
 values(p_organization,m.id,'membership.workflow.activated','success',jsonb_build_object('application_id',a.id,'revision',a.revision,'decision_id',d.id,'effective_start',v_start,'effective_end',v_end),p_actor);
 return m.id;
end $$;
revoke all on function membership_workflow.activate(uuid,uuid,uuid,integer) from public, anon, authenticated, service_role;
commit;
