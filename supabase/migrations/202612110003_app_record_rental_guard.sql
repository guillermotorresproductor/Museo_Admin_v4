-- Rental rows stored in app_records follow the same plan decision as the
-- dedicated rental table. The trigger refuses a new write. It does not update
-- or delete an existing row.
begin;

create or replace function public.subscription_app_record_rental_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_module text;
  v_museum uuid;
  v_block text;
begin
  if tg_op = 'DELETE' then
    v_module := old.module;
    v_museum := old.museum_id;
  else
    v_module := new.module;
    v_museum := new.museum_id;
    if tg_op = 'UPDATE' and public.app_record_module(old.module) = 'rentals' then
      v_module := old.module;
      v_museum := old.museum_id;
    end if;
  end if;
  if public.app_record_module(v_module) is distinct from 'rentals' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;
  v_block := public.subscription_module_decision(v_museum, 'rentals');
  if v_block is not null then
    raise exception using message = v_block, errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$$;

revoke all on function public.subscription_app_record_rental_guard() from public, anon, authenticated;

do $app_record_rental_guard$
begin
  if to_regclass('public.app_records') is null then
    return;
  end if;
  drop trigger if exists subscription_app_record_rental_guard on public.app_records;
  create trigger subscription_app_record_rental_guard
    before insert or update or delete on public.app_records
    for each row execute function public.subscription_app_record_rental_guard();
end
$app_record_rental_guard$;

insert into supabase_migrations.schema_migrations (version, name)
select '202612110003', 'app_record_rental_guard'
where not exists (
  select 1 from supabase_migrations.schema_migrations where version = '202612110003'
);

notify pgrst, 'reload schema';
commit;
