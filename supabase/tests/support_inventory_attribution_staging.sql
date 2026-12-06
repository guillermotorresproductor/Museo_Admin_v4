begin;
do $t$ declare u uuid:=gen_random_uuid(); m uuid; begin
select id into strict m from public.museums limit 1;
insert into auth.users(id) values(u); delete from public.user_roles where user_id=u;
update public.profiles set role='instituva_support', museum_id=null,status='inactive' where id=u;
insert into instituva_support.assignments(user_id,museum_id) values(u,m);
perform set_config('request.jwt.claims',json_build_object('sub',u,'aal','aal2','role','authenticated')::text,true);
end $t$;
set local role authenticated;
do $t$ declare r public.inventory_items; begin
if public.current_user_museum_id() is null or not public.has_permission('inventory.manage') then raise exception 'no context'; end if;
r:=public.inventory_create(jsonb_build_object('asset_tag','TEST-'||auth.uid(),'name','Equipo ficticio','category','Equipo','condition','buena','location','Prueba','status','activo'));
if r.created_by<>auth.uid() or r.museum_id<>public.current_user_museum_id() then raise exception 'attribution failed'; end if;
r:=public.inventory_archive(r.id,r.version);
if r.archived_by is distinct from auth.uid() then raise exception 'archive failed'; end if;
end $t$;
reset role;
do $t$ begin
if exists(select 1 from public.employees where profile_id=auth.uid()) then raise exception 'HR link'; end if;
update instituva_support.assignments set revoked_at=clock_timestamp() where user_id=auth.uid();
if public.has_permission('inventory.manage') or public.current_user_museum_id() is not null then raise exception 'revocation failed'; end if;
end $t$;
rollback;
