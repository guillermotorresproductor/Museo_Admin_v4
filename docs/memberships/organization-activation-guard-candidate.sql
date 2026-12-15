-- Candidate only; apply after organization-persistence-candidate.sql in disposable CI.
-- No enrollment by default. Enable only after replacement commands and all tests pass.
begin;
create table membership_workflow.enforced_organizations(
 organization_id uuid primary key references public.organizations(id) on delete restrict
);
alter table membership_workflow.enforced_organizations enable row level security;
revoke all on membership_workflow.enforced_organizations from public,anon,authenticated,service_role;
-- Trigger needs read access to the private proof even for legacy callers. No API grants;
-- hardened search_path, fully qualified names, no dynamic SQL, no privileged writes.
create function membership_workflow.guard_member_write()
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
 if membership_workflow.consent_projection(to_jsonb(old)) is distinct from membership_workflow.consent_projection(to_jsonb(new)) then
  if a.id is not null and membership_workflow.consent_transition_allowed(old.organization_id,a.id,to_jsonb(old),to_jsonb(new)) then return new;end if;
  raise exception 'CONSENT_WORKFLOW_REQUIRED';
 end if;
 if a.state='cancelled' then raise exception 'MEMBERSHIP_WORKFLOW_REQUIRED';end if;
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
create trigger membership_workflow_guard before insert or update or delete on public.museum_members
 for each row execute function membership_workflow.guard_member_write();
commit;
