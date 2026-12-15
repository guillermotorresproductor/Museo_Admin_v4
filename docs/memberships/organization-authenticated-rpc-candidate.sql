-- Candidate only. Authenticated PostgREST RPC, no privileged browser credentials.
-- The privileged implementation is private, has no arbitrary actor/tenant argument,
-- reads verified JWT claims via auth helpers, and delegates to the atomic session wrapper.
begin;
create schema membership_api_private;
revoke all on schema membership_api_private from public,anon,authenticated,service_role;
create function membership_api_private.activate(p_application uuid,p_revision integer)
returns uuid language plpgsql security definer set search_path='' as $activate$
declare
 actor uuid:=auth.uid();
 sid uuid;
 tenant uuid;
begin
 if actor is null or auth.jwt()->>'role' is distinct from 'authenticated' then raise exception 'FORBIDDEN';end if;
 begin
  sid:=nullif(auth.jwt()->>'session_id','')::uuid;
 exception when invalid_text_representation then raise exception 'FORBIDDEN';end;
 if sid is null or p_application is null or p_revision is null or p_revision<1 then raise exception 'FORBIDDEN';end if;
 -- The application identifies its institution. No caller-supplied tenant or actor.
 select a.organization_id into tenant
 from membership_workflow.applications a
 join membership_workflow.enforced_organizations e on e.organization_id=a.organization_id
 where a.id=p_application;
 -- Deliberately identical error for missing, unenrolled and unauthorized applications.
 if tenant is null or not coalesce(membership_workflow.resolve_activation_session(sid,actor,tenant),false) then raise exception 'FORBIDDEN';end if;
 return membership_workflow.activate_verified(sid,actor,tenant,p_application,p_revision);
end $activate$;
revoke all on function membership_api_private.activate(uuid,integer) from public,anon,authenticated,service_role;
grant usage on schema membership_api_private to authenticated;
grant execute on function membership_api_private.activate(uuid,integer) to authenticated;
-- Private schema must not be listed in PostgREST exposed schemas.
create function public.membership_activate_approved(p_application uuid,p_revision integer)
returns uuid language sql security invoker set search_path='' as $wrapper$
 select membership_api_private.activate(p_application,p_revision)
$wrapper$;
revoke all on function public.membership_activate_approved(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.membership_activate_approved(uuid,integer) to authenticated;
commit;
