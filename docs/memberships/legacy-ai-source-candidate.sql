-- Source identity gate for the existing MMDPR AI bridge; no data changes, no membership rows read.
begin;
create schema membership_ai_private;
revoke all on schema membership_ai_private from public,anon,authenticated,service_role;
grant usage on schema membership_ai_private to authenticated;
create function membership_ai_private.source_context() returns jsonb language plpgsql security definer set search_path='' as $f$
declare u uuid:=auth.uid();s uuid;m uuid;n integer;
begin
 if u is null or auth.jwt()->>'role' is distinct from 'authenticated' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 begin s:=nullif(auth.jwt()->>'session_id','')::uuid;exception when invalid_text_representation then raise exception 'FORBIDDEN' using errcode='42501';end;
 if not exists(select 1 from auth.sessions where id=s and user_id=u and (not_after is null or not_after>clock_timestamp())) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select count(*),(array_agg(p.museum_id))[1] into n,m from public.profiles p join public.employees e on e.profile_id=p.id and e.museum_id=p.museum_id
 where p.id=u and p.status in ('active','activo') and p.role is distinct from 'instituva_support' and e.status='activo'
 and e.access_profile in ('administrador_general','director_ejecutivo','gerente_administrativo','gerente_museografica');
 if n<>1 or m is null or m is distinct from public.current_user_museum_id()
 or not coalesce(public.has_permission('modules.memberships.read'),false)
 or not coalesce(public.module_profile_allows('memberships'),false) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 return jsonb_build_object('userId',u,'museumId',m);
end $f$;
revoke all on function membership_ai_private.source_context() from public,anon,authenticated,service_role;
grant execute on function membership_ai_private.source_context() to authenticated;
create function public.membership_ai_source_context() returns jsonb language sql security invoker set search_path='' as $f$ select membership_ai_private.source_context() $f$;
revoke all on function public.membership_ai_source_context() from public,anon,authenticated,service_role;
grant execute on function public.membership_ai_source_context() to authenticated;
commit;
