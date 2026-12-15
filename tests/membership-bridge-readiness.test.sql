\set ON_ERROR_STOP on
-- Disposable projection of actual identity mapping tables; no production IDs or users.
create table public.museo_organization_links(museo_project_ref text,museum_id uuid,organization_id uuid,status text);
create table public.museo_identity_links(museo_project_ref text,museo_user_id uuid,instituva_user_id uuid,organization_id uuid,status text);
create table auth.users(id uuid primary key,deleted_at timestamptz,banned_until timestamptz);
\ir ../docs/memberships/organization-bridge-readiness-candidate.sql
begin;
do $test$
declare
 org uuid:='81000000-0000-4000-8000-000000000001';
 museum uuid:='82000000-0000-4000-8000-000000000001';
 actor uuid:='83000000-0000-4000-8000-000000000001';
 source_user uuid:='84000000-0000-4000-8000-000000000001';
 stage text:='lonpdmxdvbxuagqxztig';
 r jsonb;
begin
 if has_function_privilege('anon','public.service_bridge_membership_readiness(text,uuid,uuid)','EXECUTE') or has_function_privilege('authenticated','public.service_bridge_membership_readiness(text,uuid,uuid)','EXECUTE') then raise exception 'PUBLIC_GRANT';end if;
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 r:=public.service_bridge_membership_readiness('production',museum,source_user);
 if r->>'reason'<>'SOURCE_NOT_CERTIFIED' then raise exception 'SOURCE_GATE';end if;
 r:=public.service_bridge_membership_readiness(stage,museum,source_user);
 if r->>'reason'<>'IDENTITY_LINK_REQUIRED' then raise exception 'LINK_GATE';end if;
 insert into public.organizations values(org);
 insert into auth.users values(actor,null,null);
 insert into public.museo_organization_links values(stage,museum,org,'active');
 insert into public.museo_identity_links values(stage,source_user,actor,org,'active');
 r:=public.service_bridge_membership_readiness(stage,museum,source_user);
 if r->>'reason'<>'CENTRAL_PERMISSION_REQUIRED' then raise exception 'PERMISSION_GATE';end if;
 insert into public.test_permissions values(actor,org,'memberships.manage');
 r:=public.service_bridge_membership_readiness(stage,museum,source_user);
 if r->>'reason'<>'WORKFLOW_NOT_ENROLLED' then raise exception 'ENROLLMENT_GATE';end if;
 insert into membership_workflow.enforced_organizations values(org);
 r:=public.service_bridge_membership_readiness(stage,museum,source_user);
 if r->>'state'<>'eligible_for_certification' or (r->>'writeEnabled')::boolean is distinct from false then raise exception 'WRITE_GATE';end if;
 update auth.users set banned_until=now()+interval '1 day' where id=actor;
 r:=public.service_bridge_membership_readiness(stage,museum,source_user);
 if r->>'reason'<>'CENTRAL_PERMISSION_REQUIRED' then raise exception 'BANNED_GATE';end if;
 update auth.users set banned_until=null where id=actor;
 insert into public.museo_identity_links values(stage,source_user,actor,org,'active');
 r:=public.service_bridge_membership_readiness(stage,museum,source_user);
 if r->>'reason'<>'IDENTITY_LINK_REQUIRED' then raise exception 'AMBIGUOUS_LINK_GATE';end if;
 perform set_config('request.jwt.claims','{"role":"authenticated"}',true);
 begin perform public.service_bridge_membership_readiness(stage,museum,source_user);raise exception 'UNAUTHORIZED_GATE';exception when insufficient_privilege then null;end;
end $test$;
rollback;
