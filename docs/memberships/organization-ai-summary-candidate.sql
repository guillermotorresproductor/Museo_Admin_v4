-- MEM-09 candidate: read-only aggregates only, shared with MEM-07 report rules.
begin;
create function membership_workflow.ai_summary(p_org uuid,p_days integer)
returns jsonb language plpgsql security invoker set search_path='' as $f$
declare r jsonb;
begin
 r:=membership_workflow.report_snapshot(p_org,p_days,0,false);
 return jsonb_build_object('scope','governed_membership_applications','asOf',r->'asOf','days',r->'days','total',r->'total','counts',r->'counts','byPlan',r->'byPlan','financialTotalsIncluded',false,'readOnly',true);
end $f$;
revoke all on function membership_workflow.ai_summary(uuid,integer) from public,anon,authenticated,service_role;
create function membership_api_private.ai_summary(p_org uuid,p_days integer)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 return membership_workflow.ai_summary(p_org,p_days);
end $f$;
revoke all on function membership_api_private.ai_summary(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.ai_summary(uuid,integer) to authenticated;
create function public.membership_ai_summary(p_org uuid,p_days integer) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.ai_summary(p_org,p_days) $f$;
revoke all on function public.membership_ai_summary(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.membership_ai_summary(uuid,integer) to authenticated;
-- Only the existing staging bridge may supply the authenticated source identity.
-- No model/user supplied organization selection, no generic query capability.
create function public.service_bridge_membership_ai_summary(p_source text,p_museum uuid,p_user uuid,p_days integer)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare n integer;tenant uuid;actor uuid;
begin
 if auth.jwt()->>'role' is distinct from 'service_role' or p_source is distinct from 'lonpdmxdvbxuagqxztig' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select count(*),(array_agg(o.organization_id))[1],(array_agg(i.instituva_user_id))[1] into n,tenant,actor
 from public.museo_organization_links o join public.museo_identity_links i on i.museo_project_ref=o.museo_project_ref and i.organization_id=o.organization_id
 where o.museo_project_ref=p_source and o.museum_id=p_museum and o.status='active' and i.museo_user_id=p_user and i.status='active';
 if n<>1 or not exists(select 1 from membership_workflow.enforced_organizations where organization_id=tenant)
 or not exists(select 1 from auth.users where id=actor and deleted_at is null and (banned_until is null or banned_until<=now()))
 or not coalesce(public.user_has_organization_permission(actor,tenant,'memberships.manage'),false)
 or not coalesce(public.user_credential_gate_open(actor,tenant),false) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 return membership_workflow.ai_summary(tenant,p_days);
end $f$;
revoke all on function public.service_bridge_membership_ai_summary(text,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.service_bridge_membership_ai_summary(text,uuid,uuid,integer) to service_role;
commit;
