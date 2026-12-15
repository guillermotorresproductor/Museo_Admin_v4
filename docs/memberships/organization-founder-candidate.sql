-- MEM-06 candidate. Permanent recognition is separate from time-limited access.
-- Explicit institution-specific configuration only. No dates or policies are seeded.
begin;
create table membership_workflow.founder_policies(
 organization_id uuid not null references public.organizations(id) on delete restrict,
 version text not null check(length(btrim(version)) between 1 and 100),
 inaugural_start date not null,inaugural_end date not null,
 initial_term text not null check(initial_term='annual_from_approval'),
 approved_by uuid not null,approved_at timestamptz not null,
 primary key(organization_id,version),check(inaugural_start<=inaugural_end)
);
create table membership_workflow.founder_policy_selection(
 organization_id uuid primary key,version text not null,
 foreign key(organization_id,version) references membership_workflow.founder_policies(organization_id,version) on delete restrict
);
alter table membership_workflow.applications add column founder_policy_version text,add column founder_intake_date date;
alter table membership_workflow.applications add foreign key(organization_id,founder_policy_version) references membership_workflow.founder_policies(organization_id,version) on delete restrict;
create table membership_workflow.founder_sequences(
 organization_id uuid primary key references public.organizations(id) on delete restrict,last_value bigint not null check(last_value>0)
);
create table membership_workflow.founder_certificates(
 organization_id uuid not null,application_id uuid not null,certificate_number bigint not null check(certificate_number>0),
 plan_code text not null check(plan_code in ('socio-fundador','fundador-distinguido','fundador-patron')),
 recognition_name text not null, policy_version text not null, approved_case_id uuid not null, receipt_revision integer not null,
 recognized_at timestamptz not null, primary key(organization_id,application_id),unique(organization_id,certificate_number),
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict,
 foreign key(organization_id,application_id,receipt_revision) references membership_workflow.verified_receipts(organization_id,application_id,revision) on delete restrict,
 foreign key(organization_id,approved_case_id) references public.executive_cases(organization_id,id) on delete restrict,
 foreign key(organization_id,policy_version) references membership_workflow.founder_policies(organization_id,version) on delete restrict
);
alter table membership_workflow.founder_policies enable row level security;
alter table membership_workflow.founder_policy_selection enable row level security;
alter table membership_workflow.founder_sequences enable row level security;
alter table membership_workflow.founder_certificates enable row level security;
revoke all on membership_workflow.founder_policies,membership_workflow.founder_policy_selection,membership_workflow.founder_sequences,membership_workflow.founder_certificates from public,anon,authenticated,service_role;
create trigger founder_policy_immutable before update or delete on membership_workflow.founder_policies for each row execute function membership_workflow.immutable_benefit_record();
create trigger founder_certificate_immutable before update or delete on membership_workflow.founder_certificates for each row execute function membership_workflow.immutable_benefit_record();
create function membership_workflow.bind_founder_policy() returns trigger language plpgsql security definer set search_path='' as $f$
declare p membership_workflow.founder_policies%rowtype; today date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
begin
 if new.plan_code not in ('socio-fundador','fundador-distinguido','fundador-patron') then return new;end if;
 select b.* into p from membership_workflow.founder_policy_selection s join membership_workflow.founder_policies b using(organization_id,version)
 where s.organization_id=new.organization_id for share of s,b;
 if not found or today not between p.inaugural_start and p.inaugural_end or p.approved_at>clock_timestamp() or not coalesce(public.user_has_organization_permission(p.approved_by,new.organization_id,'executive.case.decide'),false) then raise exception 'FOUNDER_POLICY_NOT_APPROVED';end if;
 new.founder_policy_version:=p.version;new.founder_intake_date:=today;return new;
end $f$;
create trigger bind_founder_policy before insert on membership_workflow.applications for each row execute function membership_workflow.bind_founder_policy();
revoke all on function membership_workflow.bind_founder_policy() from public,anon,authenticated,service_role;
create function membership_workflow.assert_founder_term(p_org uuid,p_app uuid,p_start date,p_end date) returns void language plpgsql security invoker set search_path='' as $f$
declare a membership_workflow.applications%rowtype; p membership_workflow.founder_policies%rowtype;
begin
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app;
 if not found then raise exception 'FOUNDER_POLICY_NOT_APPROVED';end if;
 select * into p from membership_workflow.founder_policies where organization_id=p_org and version=a.founder_policy_version;
 if not found or a.founder_intake_date is null or a.founder_intake_date not between p.inaugural_start and p.inaugural_end or p_start<a.founder_intake_date or p_end is distinct from (p_start+interval '1 year')::date-1 or p.initial_term<>'annual_from_approval' then raise exception 'FOUNDER_POLICY_NOT_APPROVED';end if;
end $f$;
revoke all on function membership_workflow.assert_founder_term(uuid,uuid,date,date) from public,anon,authenticated,service_role;
-- After canonical member transition, inside the existing approval transaction.
-- No second payment, no independently callable issuing command.
create function membership_workflow.issue_founder_certificate() returns trigger language plpgsql security definer set search_path='' as $f$
declare a membership_workflow.applications%rowtype; r membership_workflow.verified_receipts%rowtype; n bigint;
begin
 if not exists(select 1 from membership_workflow.enforced_organizations where organization_id=new.organization_id) then return new;end if;
 if new.plan_code not in ('socio-fundador','fundador-distinguido','fundador-patron') or old.status is distinct from 'Pendiente' or new.status is distinct from 'Activo' then return new;end if;
 select * into a from membership_workflow.applications where organization_id=new.organization_id and member_id=new.id and state='approved';
 if not found or a.executive_case_id is distinct from new.executive_case_id or a.approved_by is null or a.plan_code<>new.plan_code then raise exception 'FOUNDER_APPROVAL_REQUIRED';end if;
 perform membership_workflow.assert_founder_term(a.organization_id,a.id,a.effective_start,a.effective_end);
 select * into r from membership_workflow.verified_receipts where organization_id=a.organization_id and application_id=a.id and revision=a.revision-1;
 if not found or r.amount_cents<>a.expected_cents or r.amount_cents<>new.amount_paid*100 or r.receipt_number is distinct from upper(btrim(new.municipal_receipt_number)) then raise exception 'FOUNDER_RECEIPT_REQUIRED';end if;
 insert into membership_workflow.founder_sequences(organization_id,last_value) values(a.organization_id,1)
 on conflict(organization_id) do update set last_value=membership_workflow.founder_sequences.last_value+1 returning last_value into n;
 insert into membership_workflow.founder_certificates values(a.organization_id,a.id,n,a.plan_code,btrim(new.first_name||' '||new.last_name),a.founder_policy_version,a.executive_case_id,r.revision,a.approved_at);
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by)
 values(a.organization_id,a.member_id,'membership.founder.recognized','success',jsonb_build_object('application_id',a.id,'certificate_number',n),a.approved_by);
 return new;
end $f$;
create trigger founder_recognition after update of status on public.museum_members for each row execute function membership_workflow.issue_founder_certificate();
revoke all on function membership_workflow.issue_founder_certificate() from public,anon,authenticated,service_role;
create function membership_api_private.founder_certificate(p_org uuid,p_app uuid) returns jsonb language plpgsql security definer set search_path='' as $f$
declare c membership_workflow.founder_certificates%rowtype;
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 if not exists(select 1 from membership_workflow.applications where organization_id=p_org and id=p_app) then raise exception 'FORBIDDEN';end if;
 select * into c from membership_workflow.founder_certificates where organization_id=p_org and application_id=p_app;
 if not found then return jsonb_build_object('state','unavailable');end if;
 return jsonb_build_object('state','recognized','certificateNumber','FUND-'||lpad(c.certificate_number::text,greatest(6,length(c.certificate_number::text)),'0'),'recognitionName',c.recognition_name,'planCode',c.plan_code,'recognizedAt',c.recognized_at,'permanentRecognition',true);
end $f$;
revoke all on function membership_api_private.founder_certificate(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.founder_certificate(uuid,uuid) to authenticated;
create function public.membership_founder_certificate(p_org uuid,p_app uuid) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.founder_certificate(p_org,p_app) $f$;
revoke all on function public.membership_founder_certificate(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.membership_founder_certificate(uuid,uuid) to authenticated;
commit;
