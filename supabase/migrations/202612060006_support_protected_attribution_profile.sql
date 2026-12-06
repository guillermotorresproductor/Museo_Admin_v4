-- A support profile is an attribution record. Museum membership lives only
-- in the private assignment table. Existing museum profiles retain their rules.
do $migration$
declare c record;
begin
  if exists(select 1 from pg_attribute where attrelid='public.profiles'::regclass and attname='museum_id' and attnotnull) then
    alter table public.profiles alter column museum_id drop not null;
    alter table public.profiles add constraint museum_profile_requires_museum
      check (museum_id is not null or role='instituva_support');
  end if;
  for c in select conname, pg_get_expr(conbin,conrelid) as expr from pg_constraint
    where conrelid='public.profiles'::regclass and contype='c'
      and conkey=array[(select attnum from pg_attribute where attrelid='public.profiles'::regclass and attname='role')]::smallint[]
  loop
    execute format('alter table public.profiles drop constraint %I, add constraint %I check ((%s) or role=%L)',c.conname,c.conname,c.expr,'instituva_support');
  end loop;
end;
$migration$;
alter table public.profiles add constraint support_profile_is_institutional
  check (role <> 'instituva_support' or (museum_id is null and status in ('inactive','inactivo')));

create function instituva_support.protect_profile()
returns trigger language plpgsql set search_path='' as $$
begin
  if (tg_op <> 'INSERT' and old.role='instituva_support') or
     (tg_op <> 'DELETE' and new.role='instituva_support') then
    if current_user <> 'postgres' or auth.uid() is not null then
      raise exception 'Perfil administrado por INSTITUVA.' using errcode='42501';
    end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
create trigger protect_support_profile before insert or update or delete on public.profiles
for each row execute function instituva_support.protect_profile();

create or replace function instituva_support.require_dedicated_identity()
returns trigger language plpgsql set search_path='' as $$
begin
  if not exists(select 1 from public.profiles where id=new.user_id and role='instituva_support')
    or exists(select 1 from public.employees where profile_id=new.user_id)
    or exists(select 1 from public.external_accountant_access where user_id=new.user_id)
  then raise exception 'La cuenta requiere un perfil técnico dedicado.' using errcode='23514'; end if;
  return new;
end;
$$;

create function instituva_support.prevent_employee_link()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from public.profiles where id=new.profile_id and role='instituva_support') then
    raise exception 'Un técnico de INSTITUVA no es empleado del museo.' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function instituva_support.prevent_employee_link() from public, anon, authenticated, service_role;
create trigger prevent_support_employee_link before insert or update of profile_id on public.employees
for each row execute function instituva_support.prevent_employee_link();

create function instituva_support.assigned_museum()
returns uuid language sql stable security definer set search_path='' as $$
  select case when count(*)=1 then (array_agg(a.museum_id))[1] end
  from instituva_support.assignments a join public.profiles p on p.id=a.user_id
  where p.role='instituva_support' and a.user_id=auth.uid()
    and instituva_support.has_access(a.museum_id)
$$;
revoke all on function instituva_support.assigned_museum() from public, anon, authenticated, service_role;

-- Keep deployed museum-specific resolver bodies and existing function OIDs.
do $resolvers$
declare original text; marker text := E'\nbegin'; changed text;
begin
  select pg_get_functiondef('public.current_user_museum_id()'::regprocedure) into original;
  select replace(original,prosrc,format('select coalesce(instituva_support.assigned_museum(), (%s))',rtrim(btrim(prosrc),';')))
    into changed from pg_proc where oid='public.current_user_museum_id()'::regprocedure and prolang=(select oid from pg_language where lanname='sql');
  if changed is null or changed=original then raise exception 'Unknown museum resolver'; end if;
  execute changed;
  select pg_get_functiondef('public.has_permission(text)'::regprocedure) into original;
  changed:=replace(original,marker,marker || E'\n if instituva_support.is_technician() then\n return instituva_support.assigned_museum() is not null and exists(select 1 from public.permissions where code=requested_permission);\n end if;');
  if changed=original then raise exception 'Unknown permission resolver'; end if;
  execute changed;
end;
$resolvers$;
