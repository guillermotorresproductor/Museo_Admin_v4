begin;
do $t$ declare u uuid:=gen_random_uuid(); m uuid; begin
select id into strict m from public.museums limit 1;
insert into auth.users(id) values(u); delete from public.user_roles where user_id=u;
update public.profiles set role='instituva_support', museum_id=null,status='inactive' where id=u;
insert into instituva_support.assignments(user_id,museum_id) values(u,m);
perform set_config('request.jwt.claims',json_build_object('sub',u,'aal','aal2','role','authenticated')::text,true);
end $t$;
set local role authenticated;
do $test$
declare result jsonb;
begin
  result:=public.instituva_ai_read('{"table":"attendance_events","operation":"count","fields":["id"]}');
  if result->>'count' is null then raise exception 'expected an authorized count'; end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub',auth.uid(),'aal','aal1','role','authenticated')::text,true);
  begin
    perform public.instituva_ai_read('{"table":"attendance_events","operation":"count","fields":["id"]}');
    raise exception 'unexpected access without MFA';
  exception when insufficient_privilege then null;
  end;
end $test$;
rollback;
