\set ON_ERROR_STOP on
-- Separate source schema fixture; all setup and tests rolled back.
begin;
create table public.profiles(id uuid primary key,museum_id uuid,status text,role text);
create table public.employees(profile_id uuid,museum_id uuid,status text,access_profile text);
create table public.test_ai_membership_permission(user_id uuid primary key,museum_id uuid,can_read boolean,module_allowed boolean);
create or replace function public.current_user_museum_id() returns uuid language sql stable security definer set search_path='' as $f$ select museum_id from public.test_ai_membership_permission where user_id=auth.uid() $f$;
create or replace function public.has_permission(text) returns boolean language sql stable security definer set search_path='' as $f$ select $1='modules.memberships.read' and can_read from public.test_ai_membership_permission where user_id=auth.uid() $f$;
create or replace function public.module_profile_allows(text) returns boolean language sql stable security definer set search_path='' as $f$ select $1='memberships' and module_allowed from public.test_ai_membership_permission where user_id=auth.uid() $f$;
-- Install candidate without its enclosing transaction, using a generated file.
\ir .membership-ai-source-body.sql
do $test$
declare u uuid:=gen_random_uuid(); m uuid:=gen_random_uuid();other uuid:=gen_random_uuid();s uuid:=gen_random_uuid();result jsonb;
begin
 insert into public.profiles values(u,m,'activo','director_ejecutivo');
 insert into public.employees values(u,m,'activo','director_ejecutivo');
 insert into public.test_ai_membership_permission values(u,m,true,true);
 insert into auth.sessions values(s,u,null);
 if has_function_privilege('anon','public.membership_ai_source_context()','EXECUTE') or has_function_privilege('service_role','public.membership_ai_source_context()','EXECUTE') then raise exception 'EXCESS_GRANT';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'session_id',s,'role','authenticated')::text,true);
 set local role authenticated;
 result:=public.membership_ai_source_context();
 if result is distinct from jsonb_build_object('userId',u,'museumId',m) then raise exception 'WRONG_CONTEXT';end if;
 reset role;
 update public.test_ai_membership_permission set can_read=false where user_id=u;
 set local role authenticated;
 begin perform public.membership_ai_source_context();raise exception 'PERMISSION_BYPASS';exception when insufficient_privilege then null;end;
 reset role;
 update public.test_ai_membership_permission set can_read=true,module_allowed=false where user_id=u;
 set local role authenticated;
 begin perform public.membership_ai_source_context();raise exception 'MODULE_BYPASS';exception when insufficient_privilege then null;end;
 reset role;
 update public.test_ai_membership_permission set module_allowed=true,museum_id=other where user_id=u;
 set local role authenticated;
 begin perform public.membership_ai_source_context();raise exception 'TENANT_BYPASS';exception when insufficient_privilege then null;end;
 reset role;
 update public.test_ai_membership_permission set museum_id=m where user_id=u;
 update public.profiles set role='instituva_support' where id=u;
 set local role authenticated;
 begin perform public.membership_ai_source_context();raise exception 'SUPPORT_BYPASS';exception when insufficient_privilege then null;end;
 reset role;
 update public.profiles set role='director_ejecutivo' where id=u;
 insert into public.employees values(u,m,'activo','director_ejecutivo');
 set local role authenticated;
 begin perform public.membership_ai_source_context();raise exception 'AMBIGUITY_BYPASS';exception when insufficient_privilege then null;end;
 reset role;
 delete from public.employees where profile_id=u;
 insert into public.employees values(u,m,'activo','director_ejecutivo');
 delete from auth.sessions where id=s;
 set local role authenticated;
 begin perform public.membership_ai_source_context();raise exception 'REVOKED_SESSION_BYPASS';exception when insufficient_privilege then null;end;
 reset role;
end $test$;
rollback;
