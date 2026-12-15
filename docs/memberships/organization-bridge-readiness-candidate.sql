-- Candidate only; never run on museum_id production.
-- A read-only staging compatibility probe, not an enrollment or write authorization.
begin;
create function public.service_bridge_membership_readiness(p_museo_project_ref text,p_museum_id uuid,p_museo_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $readiness$
declare n integer; tenant uuid; actor uuid; enrolled boolean;
begin
 if auth.jwt()->>'role' is distinct from 'service_role' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if p_museo_project_ref is distinct from 'lonpdmxdvbxuagqxztig' or p_museum_id is null or p_museo_user_id is null then
  return jsonb_build_object('state','blocked','reason','SOURCE_NOT_CERTIFIED','writeEnabled',false);
 end if;
 -- Explicit project, museum and user links; never resolve by email or a default organization.
 select count(*) into n from public.museo_organization_links o
 join public.museo_identity_links i on i.museo_project_ref=o.museo_project_ref and i.organization_id=o.organization_id
 where o.museo_project_ref=p_museo_project_ref and o.museum_id=p_museum_id and o.status='active'
 and i.museo_user_id=p_museo_user_id and i.status='active';
 if n<>1 then return jsonb_build_object('state','blocked','reason','IDENTITY_LINK_REQUIRED','writeEnabled',false);end if;
 select o.organization_id,i.instituva_user_id into tenant,actor from public.museo_organization_links o
 join public.museo_identity_links i on i.museo_project_ref=o.museo_project_ref and i.organization_id=o.organization_id
 where o.museo_project_ref=p_museo_project_ref and o.museum_id=p_museum_id and o.status='active'
 and i.museo_user_id=p_museo_user_id and i.status='active';
 if not exists(select 1 from auth.users u where u.id=actor and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now()))
 or not coalesce(public.user_has_organization_permission(actor,tenant,'memberships.manage'),false)
 or not coalesce(public.user_credential_gate_open(actor,tenant),false) then
  return jsonb_build_object('state','blocked','reason','CENTRAL_PERMISSION_REQUIRED','writeEnabled',false);
 end if;
 select exists(select 1 from membership_workflow.enforced_organizations e where e.organization_id=tenant) into enrolled;
 if not enrolled then return jsonb_build_object('state','blocked','reason','WORKFLOW_NOT_ENROLLED','writeEnabled',false);end if;
 -- This probe never authorizes a write, even if all identity checks pass. A separate
 -- native CENTRAL session, release certification and explicit cutover are still required.
 return jsonb_build_object('state','eligible_for_certification','reason','CENTRAL_SESSION_REQUIRED','writeEnabled',false);
end $readiness$;
revoke all on function public.service_bridge_membership_readiness(text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.service_bridge_membership_readiness(text,uuid,uuid) to service_role;
commit;
