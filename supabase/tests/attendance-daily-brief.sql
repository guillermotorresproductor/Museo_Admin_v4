-- Run in staging inside BEGIN/ROLLBACK.
do $test$
declare manager uuid; museum uuid; subject uuid; shift uuid; attempt uuid; actor_role text; rows jsonb;
  yesterday date:=(now() at time zone 'America/Puerto_Rico')::date-1;
  start_at timestamptz; punch record; expected integer;
begin
  select e.profile_id,e.museum_id into strict manager,museum from public.employees e join public.profiles p on p.id=e.profile_id
    where e.status='activo' and p.status in ('active','activo') and e.access_profile='director_ejecutivo' limit 1;
  perform set_config('request.jwt.claim.sub',manager::text,true);
  start_at:=(yesterday+time '08:00') at time zone 'America/Puerto_Rico';
  insert into public.employees(museum_id, first_name,last_name,email,access_profile,status)
    values(museum,'Prueba','Resumen','brief-'||gen_random_uuid()||'@example.invalid','tecnico_produccion','activo') returning id into subject;
  insert into public.employee_shifts(museum_id,employee_id,starts_at,ends_at,status,created_by,shift_date,expected_lunch_minutes)
    values(museum,subject,start_at,start_at+interval '9 hours','scheduled',manager,yesterday,60) returning id into shift;
  for punch in select * from (values ('clock_in',interval '0'),('lunch_out',interval '4 hours'),('lunch_in',interval '5 hours'),('clock_out',interval '9 hours 4 minutes 59 seconds')) p(kind,delta) loop
    insert into public.attendance_attempts(museum_id,employee_id,shift_id,actor_user_id,requested_event,result,occurred_at)
      values(museum,subject,shift,manager,punch.kind,'accepted',start_at+punch.delta) returning id into attempt;
    insert into public.attendance_events(museum_id,employee_id,shift_id,attempt_id,event_type,occurred_at,classification,settings_version,created_by)
      values(museum,subject,shift,attempt,punch.kind,start_at+punch.delta,'standard',1,manager);
  end loop;
  perform public.deliver_attendance_daily_limits();
  if exists(select 1 from public.employee_notifications where attendance_subject=subject) then raise exception 'Alert below threshold'; end if;
  insert into public.attendance_attempts(museum_id,employee_id,shift_id,actor_user_id,requested_event,result)
    values(museum,subject,shift,manager,'clock_out','accepted') returning id into attempt;
  insert into public.attendance_events(museum_id,employee_id,shift_id,attempt_id,event_type,occurred_at,classification,settings_version,created_by,supersedes_event_id)
    select museum,subject,shift,attempt,'clock_out',start_at+interval '9 hours 5 minutes','standard',1,manager,id
    from public.attendance_events where shift_id=shift and event_type='clock_out';
  rows:=public.open_attendance_morning_brief();
  if not exists(select 1 from jsonb_array_elements(rows) x where x->>'employee_id'=subject::text and x->>'details' like '%08:05:00%') then raise exception 'Digest did not report 8:05 net'; end if;
  select count(distinct e.profile_id) into expected from public.employees e join public.profiles p on p.id=e.profile_id and p.museum_id=e.museum_id where e.museum_id=museum and e.status='activo'
    and p.status in ('active','activo') and e.access_profile in ('administrador_general','director_ejecutivo','gerente_administrativo');
  perform public.deliver_attendance_daily_limits();
  perform public.deliver_attendance_daily_limits();
  if expected=0 or (select count(*) from public.employee_notifications where attendance_subject=subject)<>expected then raise exception 'Recipient or duplicate error'; end if;
end $test$;
