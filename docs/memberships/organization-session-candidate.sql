-- Candidate only, private server identity resolution; no API role grants.
-- Caller must already have verified the access token with Supabase Auth. Session and
-- user are then bound again in PostgreSQL; p_organization is trusted server context.
begin;
create function membership_workflow.resolve_activation_session(p_session uuid,p_user uuid,p_organization uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select p_session is not null and p_user is not null and p_organization is not null
 and exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and (s.not_after is null or s.not_after>now()))
 and coalesce(public.user_has_organization_permission(p_user,p_organization,'executive.case.decide'),false)
 and coalesce(public.user_credential_gate_open(p_user,p_organization),false)
$$;
revoke all on function membership_workflow.resolve_activation_session(uuid,uuid,uuid) from public,anon,authenticated,service_role;
commit;
