create function public.support_delete_app_record(target_museum uuid, target_record uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not instituva_support.has_access(target_museum) then
    raise exception 'Sin autorización de soporte.' using errcode='42501';
  end if;
  delete from public.app_records where museum_id=target_museum and id=target_record;
  return found;
end;
$$;
revoke all on function public.support_delete_app_record(uuid,uuid) from public,anon;
grant execute on function public.support_delete_app_record(uuid,uuid) to authenticated;
