-- All worker and summary calculations share the same effective events and meal rules.
create function public.attendance_daily_evidence(p_museum uuid,p_date date,p_at timestamptz)
returns table(employee_id uuid,shift_id uuid,complete boolean,net interval,missing text,out_at timestamptz)
language sql stable security definer set search_path='' as $$
  with shifts as (
    select s.* from public.employee_shifts s where s.museum_id=p_museum and s.shift_date=p_date
      and s.status not in ('cancelled','day_off') and not public.attendance_is_excluded(s.id,null)
  ), punches as (
    select s.id,s.employee_id,s.expected_lunch_minutes,
      max(e.occurred_at) filter(where e.event_type='clock_in') cin,
      max(e.occurred_at) filter(where e.event_type='lunch_out') lo,
      max(e.occurred_at) filter(where e.event_type='lunch_in') li,
      max(e.occurred_at) filter(where e.event_type='clock_out') cout,
      exists(select 1 from public.attendance_auto_closures c where c.museum_id=p_museum and c.shift_id=s.id) admin_closed
    from shifts s left join public.attendance_events e on e.shift_id=s.id and e.museum_id=s.museum_id
      and not exists(select 1 from public.attendance_events newer where newer.supersedes_event_id=e.id)
      and not public.attendance_is_excluded(s.id,e.id)
    group by s.id,s.employee_id,s.expected_lunch_minutes
  ), validated as (
    select *, case when cin is null then 'Verificar entrada y asistencia'
      when lo<cin or li<lo or (li is not null and lo is null) or cout<greatest(cin,lo,li) then 'Revisar secuencia'
      when lo is not null and li is null then 'Verificar regreso del almuerzo'
      when lo is null and coalesce(expected_lunch_minutes,60)>0 then 'Verificar ponches de almuerzo'
      when cout is null then 'Verificar salida final' end issue from punches
  )
  select employee_id,id,issue is null,
    case when issue is null or (issue='Verificar salida final' and not admin_closed and p_date=(p_at at time zone 'America/Puerto_Rico')::date)
      then coalesce(cout,p_at)-cin-coalesce(li-lo,interval '0')
      when issue='Verificar regreso del almuerzo' and lo>=cin then lo-cin end,
    issue,cout from validated
$$;
revoke all on function public.attendance_daily_evidence(uuid,date,timestamptz) from public,anon,authenticated,service_role;

-- One inbox item per recipient, employee and workday, including concurrent runs.
alter table public.employee_notifications add column attendance_subject uuid, add column attendance_day date;
create unique index employee_notifications_daily_limit on public.employee_notifications
  (museum_id,recipient_user_id,attendance_subject,attendance_day) where category='attendance_daily_limit';
create function public.deliver_attendance_daily_limits() returns void language plpgsql security definer set search_path='' as $$
declare work_day date := (now() at time zone 'America/Puerto_Rico')::date;
begin
  insert into public.employee_notifications(museum_id,recipient_user_id,title,message,category,attendance_subject,attendance_day)
  select d.museum_id,recipient.profile_id,'Asistencia · límite diario',
    concat_ws(' ',subject.first_name,subject.last_name)||' · '||to_char(d.work_day,'DD/MM/YYYY')||' · '||
    case when d.closed then 'Jornada cerrada. Tiempo neto registrado: '||date_trunc('second',d.net)::text
         when d.net >= interval '8 hours 5 minutes' then 'Alcanzó 8 h 5 min netas según los ponches disponibles. Verificar la jornada.'
         else 'Los ponches cambiaron. Revisar el tiempo neto actualizado.' end,
    'attendance_daily_limit',d.employee_id,d.work_day
  from (
    select days.museum_id,days.day work_day,x.employee_id,sum(x.net) net,bool_and(x.complete) closed
    from (select distinct s.museum_id,s.shift_date as day from public.employee_shifts s
      where s.shift_date between work_day-1 and work_day) days
    cross join lateral public.attendance_daily_evidence(days.museum_id,days.day,now()) x
    group by days.museum_id,days.day,x.employee_id
  ) d
  join public.employees subject on subject.id=d.employee_id and subject.museum_id=d.museum_id
  join public.employees recipient on recipient.museum_id=d.museum_id and recipient.status='activo'
    and recipient.access_profile in ('administrador_general','director_ejecutivo','gerente_administrativo')
  join public.profiles p on p.id=recipient.profile_id and p.museum_id=d.museum_id and p.status in ('active','activo')
  where d.net >= interval '8 hours 5 minutes' or exists (
    select 1 from public.employee_notifications n where n.museum_id=d.museum_id and n.recipient_user_id=recipient.profile_id
      and n.category='attendance_daily_limit' and n.attendance_subject=d.employee_id and n.attendance_day=d.work_day)
  on conflict (museum_id,recipient_user_id,attendance_subject,attendance_day) where category='attendance_daily_limit'
    do update set message=excluded.message where employee_notifications.message is distinct from excluded.message;
end $$;
revoke all on function public.deliver_attendance_daily_limits() from public,anon,authenticated,service_role;

create table public.attendance_brief_visits (
  museum_id uuid not null, user_id uuid not null, opened_on date not null, from_day date not null,
  primary key (museum_id,user_id)
);
alter table public.attendance_brief_visits enable row level security;
revoke all on public.attendance_brief_visits from public,anon,authenticated,service_role;

create function public.attendance_morning_brief() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare museum uuid:=public.current_user_museum_id(); yesterday date:=(now() at time zone 'America/Puerto_Rico')::date-1; first_day date; result jsonb;
begin
  if not exists(select 1 from public.employees e join public.profiles p on p.id=e.profile_id and p.museum_id=e.museum_id
    where p.id=auth.uid() and p.status in ('active','activo') and e.status='activo' and e.museum_id=museum and
      e.access_profile in ('administrador_general','director_ejecutivo','gerente_administrativo')) or
      not coalesce(public.has_permission('attendance.history.read'),false) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  select case when v.opened_on=yesterday+1 then v.from_day else v.opened_on end into first_day
    from public.attendance_brief_visits v where v.museum_id=museum and v.user_id=auth.uid();
  first_day := least(yesterday,coalesce(first_day,yesterday));
  with evidence as materialized (
    select d.work_day,x.* from (select distinct shift_date work_day from public.employee_shifts where museum_id=museum
      and shift_date between first_day and yesterday) d
      cross join lateral public.attendance_daily_evidence(museum,d.work_day,now()) x
  ),
  items as (
    select a.employee_id,a.alert_date as day,a.status='active' pending,
      case a.alert_type when 'late' then 'Entrada tardía' when 'missing_clock_in' then 'Falta entrada'
      when 'missing_clock_out' then 'Falta salida final' when 'early_clock_out' then 'Salida temprana'
      when 'lunch_exceeded' then 'Almuerzo excedido' when 'missing_lunch' then 'Falta ponche de almuerzo'
      when 'inconsistent_sequence' then 'Secuencia de ponches inconsistente' else a.alert_type end detail
    from public.attendance_operational_alerts a where a.museum_id=museum and (a.alert_date between first_day and yesterday or (a.alert_date<yesterday and a.status='active'))
    union all
    select employee_id,work_day,true,missing from evidence ev where missing is not null
      and not (missing='Verificar entrada y asistencia' and exists(select 1 from public.employee_leave_requests l
        where l.museum_id=museum and l.employee_id=ev.employee_id and l.status='approved' and ev.work_day between l.start_date and l.end_date))
    union all
    select r.employee_id,s.shift_date,false,'Ponche corregido' from public.attendance_correction_requests r
      join public.employee_shifts s on s.id=r.shift_id and s.museum_id=r.museum_id
      where r.museum_id=museum and r.status='approved' and s.shift_date between first_day and yesterday
    union all
    select employee_id,work_day,true,'Tiempo neto registrado: '||date_trunc('second',sum(net))::text
      from evidence group by employee_id,work_day having bool_and(complete) and sum(net)>interval '8 hours'
    union all
    select a.employee_id,(a.occurred_at at time zone 'America/Puerto_Rico')::date,not coalesce(bool_and(e.complete),false),
      count(*)||' intento(s) de ponche rechazado(s)' from public.attendance_attempts a
      left join evidence e on e.shift_id=a.shift_id
      where a.museum_id=museum and a.result<>'accepted' and a.occurred_at >= (first_day::timestamp at time zone 'America/Puerto_Rico')
        and a.occurred_at < ((yesterday+1)::timestamp at time zone 'America/Puerto_Rico') group by a.employee_id,(a.occurred_at at time zone 'America/Puerto_Rico')::date
  ), grouped as (
    select i.employee_id,i.day,bool_or(i.pending) pending,string_agg(distinct i.detail,' · ' order by i.detail) details
    from items i group by i.employee_id,i.day
  )
  select coalesce(jsonb_agg(jsonb_build_object('employee_id',e.id,'employee',concat_ws(' ',e.first_name,e.last_name),'day',g.day,
    'pending',g.pending,'details',g.details) order by g.pending desc,g.day desc,e.last_name,e.first_name),'[]') into result
  from grouped g join public.employees e on e.id=g.employee_id and e.museum_id=museum;
  return result;
end $$;
revoke all on function public.attendance_morning_brief() from public,anon,service_role;
grant execute on function public.attendance_morning_brief() to authenticated;
create function public.open_attendance_morning_brief() returns jsonb language plpgsql security definer set search_path='' as $$
declare today date := (now() at time zone 'America/Puerto_Rico')::date; result jsonb;
begin
  insert into public.attendance_brief_visits as v(museum_id,user_id,opened_on,from_day)
    values(public.current_user_museum_id(),auth.uid(),today,today-1)
    on conflict(museum_id,user_id) do update set opened_on=today,from_day=v.opened_on where v.opened_on<today;
  result:=public.attendance_morning_brief();
  return result;
end $$;
revoke all on function public.open_attendance_morning_brief() from public,anon,service_role;
grant execute on function public.open_attendance_morning_brief() to authenticated;
create view public.attendance_brief_cases with (security_barrier=true) as
select (row->>'employee_id')||'/'||(row->>'day') id,public.current_user_museum_id() museum_id,
  row->>'employee' employee_name,(row->>'day')::date work_day,(row->>'pending')::boolean pending,row->>'details' details
from jsonb_array_elements(public.attendance_morning_brief()) row;
revoke all on public.attendance_brief_cases from public,anon,authenticated,service_role;
grant select on public.attendance_brief_cases to instituva_ai_reader;
grant execute on function public.attendance_morning_brief() to instituva_ai_reader;
insert into instituva_ai_internal.resources(table_name,allowed_columns,permission_code,module_code,sensitive)
values ('attendance_brief_cases',array['id','employee_name','work_day','pending','details'],'attendance.history.read',null,false);
select cron.schedule('instituva-attendance-daily-limit','* * * * *','select public.deliver_attendance_daily_limits()');
