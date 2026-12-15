-- MEM-05 candidate. Opaque credential, no personal data in QR, no public lookup.
begin;
create table membership_workflow.credentials(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 application_id uuid not null,
 token_hash bytea not null unique,
 issued_by uuid not null,
 issued_at timestamptz not null default clock_timestamp(),
 revoked_by uuid,
 revoked_at timestamptz,
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict,
 check((revoked_at is null)=(revoked_by is null))
);
create unique index credentials_one_live on membership_workflow.credentials(organization_id,application_id) where revoked_at is null;
alter table membership_workflow.credentials enable row level security;
revoke all on membership_workflow.credentials from public,anon,authenticated,service_role;
-- Rotate is deliberate: old QR is invalidated atomically; plaintext is returned once.
create function membership_api_private.issue_credential(p_org uuid,p_app uuid)
returns text language plpgsql security definer set search_path='' as $f$
declare u uuid; a membership_workflow.applications%rowtype; token text; d date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app for update;
 if not found or a.plan_code='mecenas-musical' or a.state<>'approved' or d not between a.effective_start and a.effective_end or not exists(select 1 from public.museum_members m where m.organization_id=p_org and m.id=a.member_id and m.status='Activo' and d between m.start_date and m.expiration_date) then raise exception 'CREDENTIAL_NOT_ELIGIBLE';end if;
 update membership_workflow.credentials set revoked_by=u,revoked_at=clock_timestamp() where organization_id=p_org and application_id=p_app and revoked_at is null;
 token:='IM1-'||replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into membership_workflow.credentials(organization_id,application_id,token_hash,issued_by) values(p_org,p_app,sha256(convert_to(token,'UTF8')),u);
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by)
 values(p_org,a.member_id,'membership.credential.issued','success',jsonb_build_object('application_id',p_app),u);
 return token;
end $f$;
create function membership_api_private.revoke_credential(p_org uuid,p_app uuid)
returns boolean language plpgsql security definer set search_path='' as $f$
declare u uuid; a membership_workflow.applications%rowtype;
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 update membership_workflow.credentials set revoked_by=u,revoked_at=clock_timestamp() where organization_id=p_org and application_id=p_app and revoked_at is null;
 if not found then return false;end if;
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by)
 values(p_org,a.member_id,'membership.credential.revoked','success',jsonb_build_object('application_id',p_app),u);
 return true;
end $f$;
create function membership_api_private.validate_credential(p_org uuid,p_token text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare matched record; d date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 if p_token is null or p_token !~ '^IM1-[0-9a-f]{64}$' then return jsonb_build_object('valid',false);end if;
 select m.member_number,a.effective_end into matched
 from membership_workflow.credentials c join membership_workflow.applications a on a.organization_id=c.organization_id and a.id=c.application_id
 join public.museum_members m on m.organization_id=a.organization_id and m.id=a.member_id
 where c.organization_id=p_org and c.token_hash=sha256(convert_to(p_token,'UTF8')) and c.revoked_at is null
 and a.state='approved' and d between a.effective_start and a.effective_end and m.status='Activo' and d between m.start_date and m.expiration_date;
 if not found then return jsonb_build_object('valid',false);end if;
 return jsonb_build_object('valid',true,'memberNumber',matched.member_number,'expirationDate',matched.effective_end);
end $f$;
revoke all on function membership_api_private.issue_credential(uuid,uuid),membership_api_private.revoke_credential(uuid,uuid),membership_api_private.validate_credential(uuid,text) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.issue_credential(uuid,uuid),membership_api_private.revoke_credential(uuid,uuid),membership_api_private.validate_credential(uuid,text) to authenticated;
create function public.membership_issue_credential(p_org uuid,p_app uuid) returns text language sql security invoker set search_path='' as $f$ select membership_api_private.issue_credential(p_org,p_app) $f$;
create function public.membership_revoke_credential(p_org uuid,p_app uuid) returns boolean language sql security invoker set search_path='' as $f$ select membership_api_private.revoke_credential(p_org,p_app) $f$;
create function public.membership_validate_credential(p_org uuid,p_token text) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.validate_credential(p_org,p_token) $f$;
revoke all on function public.membership_issue_credential(uuid,uuid),public.membership_revoke_credential(uuid,uuid),public.membership_validate_credential(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.membership_issue_credential(uuid,uuid),public.membership_revoke_credential(uuid,uuid),public.membership_validate_credential(uuid,text) to authenticated;
commit;
