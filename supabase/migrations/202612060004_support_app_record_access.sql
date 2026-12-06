-- Operational records. All previous conditions still apply to museum staff.
grant usage on schema instituva_support to authenticated;
grant execute on function instituva_support.has_access(uuid) to authenticated;

create function instituva_support.is_technician()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from instituva_support.assignments where user_id = auth.uid());
$$;
revoke all on function instituva_support.is_technician() from public, anon;
grant execute on function instituva_support.is_technician() to authenticated;

create policy support_museum_boundary on public.app_records as restrictive for all to authenticated
using (not instituva_support.is_technician() or instituva_support.has_access(museum_id))
with check (not instituva_support.is_technician() or instituva_support.has_access(museum_id));

-- Extend the module gates, retaining the locally installed predicates.
do $extend$
declare p record; clauses text;
begin
  for p in select * from pg_policies where schemaname='public' and tablename='app_records'
    and permissive='RESTRICTIVE' and policyname in ('module_profile_boundary','module_profile_write','module_profile_update','module_profile_delete')
  loop
    clauses := '';
    if p.qual is not null then clauses := format(' using ((%s) or instituva_support.has_access(museum_id))',p.qual); end if;
    if p.with_check is not null then clauses := clauses || format(' with check ((%s) or instituva_support.has_access(museum_id))',p.with_check); end if;
    execute format('alter policy %I on public.app_records%s',p.policyname,clauses);
  end loop;
end;
$extend$;
create policy support_assigned_museum on public.app_records for all to authenticated
using (instituva_support.has_access(museum_id)) with check (instituva_support.has_access(museum_id));

create table instituva_support.record_changes (
  event_id bigint generated always as identity primary key,
  occurred_at timestamptz not null default clock_timestamp(),
  actor_id uuid not null, museum_id uuid not null, record_id uuid not null,
  module text not null, operation text not null
);
alter table instituva_support.record_changes enable row level security;
revoke all on instituva_support.record_changes from public, authenticated, anon, service_role;
create function instituva_support.audit_app_record()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.app_records;
begin
  if instituva_support.is_technician() then
    if tg_op='DELETE' then r:=old; else r:=new; end if;
    insert into instituva_support.record_changes(actor_id,museum_id,record_id,module,operation)
    values(auth.uid(),r.museum_id,r.id,r.module,tg_op);
  end if;
  return null;
end;
$$;
revoke all on function instituva_support.audit_app_record() from public, authenticated, anon, service_role;
create trigger audit_support_record_changes after insert or update or delete on public.app_records
for each row execute function instituva_support.audit_app_record();
