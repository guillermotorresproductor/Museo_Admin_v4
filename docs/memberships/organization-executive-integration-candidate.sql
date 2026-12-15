-- Candidate: only for the inspected executive approval function revision.
begin;
do $check$
begin
 if md5(pg_get_functiondef('public.apply_executive_case_approval_effects(public.executive_cases)'::regprocedure)) <> 'a1a55d0f737954ccfaabec2eff0743e1' then raise exception 'EXECUTIVE_FUNCTION_VERSION_MISMATCH';end if;
end $check$;
create function membership_workflow.apply_approved_case(p_org uuid,p_case uuid,p_member uuid)
returns void language plpgsql security invoker set search_path='' as $effect$
declare a membership_workflow.applications%rowtype; u uuid; s uuid;
begin
 u:=membership_api_private.require_actor(p_org,'executive.case.decide');
 s:=(auth.jwt()->>'session_id')::uuid;
 select * into a from membership_workflow.applications where organization_id=p_org and member_id=p_member and executive_case_id=p_case;
 if not found or a.state<>'pending_approval' then raise exception 'MEMBERSHIP_WORKFLOW_REQUIRED';end if;
 perform membership_workflow.activate_verified(s,u,p_org,a.id,a.revision);
end $effect$;
revoke all on function membership_workflow.apply_approved_case(uuid,uuid,uuid) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.apply_executive_case_approval_effects(target_case executive_cases)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  request_row public.rental_space_requests%rowtype;
  member_row public.museum_members%rowtype;
begin
  if target_case.status <> 'approved' then
    return;
  end if;

  if target_case.case_type_code = 'rental'
     and target_case.source_resource_type = 'rental_space_request'
     and target_case.source_resource_id is not null then
    select * into request_row
    from public.rental_space_requests
    where id = target_case.source_resource_id
      and organization_id = target_case.organization_id;

    if request_row.id is not null then
      insert into public.rental_approval_controls (organization_id, request_key)
      values (target_case.organization_id, request_row.request_key)
      on conflict (organization_id, request_key) do nothing;

      update public.rental_approval_controls
      set
        approval_status = 'Aprobada',
        approved_at = coalesce(approved_at, now()),
        updated_at = now()
      where organization_id = target_case.organization_id
        and request_key = request_row.request_key;
    end if;
  elsif target_case.case_type_code = 'membership'
        and target_case.source_resource_type = 'museum_member'
        and target_case.source_resource_id is not null then
    -- Only enrolled institutions use the new atomic activation.
    if exists(select 1 from membership_workflow.enforced_organizations e where e.organization_id=target_case.organization_id) then
      perform membership_workflow.apply_approved_case(target_case.organization_id,target_case.id,target_case.source_resource_id);
      return;
    end if;

    select * into member_row
    from public.museum_members
    where id = target_case.source_resource_id
      and organization_id = target_case.organization_id
    for update;

    if member_row.id is not null
       and member_row.status <> 'Activo'
       and (
         member_row.plan_code = 'cortesia-anual'
         or nullif(btrim(member_row.municipal_receipt_number), '') is not null
       ) then
      update public.museum_members
      set status = 'Activo', updated_at = now()
      where id = member_row.id;

      insert into public.membership_audit_logs (
        organization_id, member_id, action, result, details, performed_by
      )
      values (
        target_case.organization_id,
        member_row.id,
        'membership.activated.executive_approval',
        'success',
        jsonb_build_object('executive_case_id', target_case.id),
        null
      );
    end if;
  end if;
end;
$function$;
-- For enrolled organizations activation is part of the canonical executive decision.
-- The former standalone RPC is now an authorized confirmation/read, never a second write.
create or replace function membership_api_private.activate(p_application uuid,p_revision integer)
returns uuid language plpgsql security definer set search_path='' as $confirm$
declare a membership_workflow.applications%rowtype;
begin
 select * into a from membership_workflow.applications where id=p_application;
 if not found then raise exception 'FORBIDDEN';end if;
 perform membership_api_private.require_actor(a.organization_id,'executive.case.decide');
 if a.state<>'approved' or a.revision<>p_revision+1 then raise exception 'INVALID_TRANSITION';end if;
 return a.member_id;
end $confirm$;
-- The effects helper is internal to decide_executive_case, not a public command.
revoke all on function public.apply_executive_case_approval_effects(public.executive_cases) from public,anon,authenticated,service_role;
commit;
