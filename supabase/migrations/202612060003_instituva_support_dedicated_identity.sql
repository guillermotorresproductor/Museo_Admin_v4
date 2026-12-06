create function instituva_support.require_dedicated_identity()
returns trigger language plpgsql set search_path = '' as $$
begin
  if exists(select 1 from public.profiles where id = new.user_id)
     or exists(select 1 from public.employees where profile_id = new.user_id)
     or exists(select 1 from public.external_accountant_access where user_id = new.user_id) then
    raise exception 'La cuenta de soporte requiere una identidad dedicada.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function instituva_support.require_dedicated_identity() from public, anon, authenticated, service_role;
create trigger require_dedicated_identity before insert or update of user_id on instituva_support.assignments
for each row execute function instituva_support.require_dedicated_identity();
