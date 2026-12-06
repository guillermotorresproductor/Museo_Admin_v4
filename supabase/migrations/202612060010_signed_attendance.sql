-- Retain existing shift, exclusion, payroll and explicit-deny checks.
do $patch$
declare f regprocedure; src text; revised text;
begin
  foreach f in array array['public.has_permission(text)'::regprocedure,
    'public.list_attendance_correction_authorizers()'::regprocedure,
    'public.correct_shift_attendance_punches(uuid,text,text,uuid,jsonb)'::regprocedure]
  loop
    src := replace(pg_get_functiondef(f),E'\r\n',E'\n');
    if f='public.has_permission(text)'::regprocedure then
      revised := regexp_replace(src, ' -- punch_correction_governance_20261028:[^;]+;\s*end if;', '');
      if revised=src and position('punch_correction_governance_20261028' in src)>0 then raise exception 'Unexpected manager denial'; end if;
      revised := regexp_replace(revised,
        '(-- attendance_punches_correct:.*?and public.current_employee_module_profile\(\) in \()(?:''administrador_general'',''director_ejecutivo''|''gerente_administrativo'',''director_ejecutivo'')\)',
        '\1''administrador_general'',''director_ejecutivo'',''gerente_administrativo'')');
      if position('and public.current_employee_module_profile() in (''administrador_general'',''director_ejecutivo'',''gerente_administrativo'')' in revised)=0 then raise exception 'Permission grant missing'; end if;
    else
      src := replace(src,'e.access_profile in (''director_ejecutivo'',''gerente_administrativo'')','e.access_profile in (''administrador_general'',''director_ejecutivo'')');
      revised := replace(src,'e.access_profile in (''administrador_general'',''director_ejecutivo'')',
        '(e.profile_id = auth.uid() or (instituva_support.assigned_museum() = museum and e.access_profile in (''administrador_general'',''director_ejecutivo''))) and e.access_profile in (''administrador_general'',''director_ejecutivo'',''gerente_administrativo'')');
      if f='public.list_attendance_correction_authorizers()'::regprocedure then
        revised := replace(revised,'''name'', trim(','''role'', e.access_profile, ''name'', trim(');
      end if;
    end if;
    if revised=src then raise exception 'Unexpected definition of %',f; end if;
    execute revised;
  end loop;
end $patch$;

-- The server resolves the identity for every signature, never from a display name.
create or replace function public.attendance_signed_actor(p_museum uuid,p_target uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare e public.employees; selected text;
begin
  if p_museum=instituva_support.assigned_museum() then
    return jsonb_build_object('user_id',auth.uid(),'role','instituva_support','name',public.current_support_context()->>'full_name');
  end if;
  select emp.* into strict e from public.employees emp
    join public.profiles p on p.id=emp.profile_id and p.museum_id=emp.museum_id
   where p.id=auth.uid() and p.status in ('active','activo') and emp.status='activo'
     and emp.museum_id=p_museum and p_museum=public.current_user_museum_id();
  selected := nullif(current_setting('request.headers',true),'')::jsonb->>'x-instituva-editor-role';
  if e.access_profile not in ('administrador_general','director_ejecutivo','gerente_administrativo')
     or e.access_profile is null or selected is distinct from e.access_profile then
    raise exception 'Confirme su cargo para firmar esta edición.' using errcode='42501';
  end if;
  if e.access_profile='gerente_administrativo' and exists(select 1 from public.employees t where t.id=p_target and t.profile_id=auth.uid() and t.museum_id=p_museum) then
    raise exception 'El gerente no puede editar sus propios ponches.' using errcode='42501';
  end if;
  return jsonb_build_object('user_id',auth.uid(),'employee_id',e.id,'role',e.access_profile,'name',concat_ws(' ',e.first_name,e.last_name));
end $$;
revoke all on function public.attendance_signed_actor(uuid,uuid) from public,anon,authenticated;

alter table public.attendance_correction_requests add column editor_signature jsonb;
create function public.sign_attendance_correction() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status='approved' and (tg_op='INSERT' or old.status is distinct from 'approved') then
    if new.decided_by is distinct from auth.uid() then raise exception 'La identidad del editor no coincide.'; end if;
    new.editor_signature := public.attendance_signed_actor(new.museum_id,new.employee_id);
  elsif tg_op='UPDATE' then
    new.editor_signature := old.editor_signature;
  else new.editor_signature := null;
  end if;
  return new;
end $$;
revoke all on function public.sign_attendance_correction() from public,anon,authenticated;
create trigger sign_attendance_correction before insert or update on public.attendance_correction_requests
for each row execute function public.sign_attendance_correction();

create function public.sign_schedule_audit() returns trigger
language plpgsql security definer set search_path='' as $$
declare signature jsonb;
begin
  signature := public.attendance_signed_actor(new.museum_id);
  if coalesce(to_jsonb(new)->>'user_id',to_jsonb(new)->>'actor_user_id') is distinct from signature->>'user_id' then
    raise exception 'La identidad del editor no coincide.';
  end if;
  new.new_value := coalesce(new.new_value,'{}') || jsonb_build_object('editor_signature',signature);
  return new;
end $$;
revoke all on function public.sign_schedule_audit() from public,anon,authenticated;
create trigger sign_schedule_audit before insert on public.audit_logs for each row
when (new.action in ('SHIFT_SCHEDULED','SHIFT_CANCELLED','SHIFT_HOURS_CHANGED','SHIFT_DAY_OFF','SCHEDULE_WEEK_DRAFT_SAVED','SCHEDULE_WEEK_DISCARDED','SCHEDULE_WEEK_PUBLISHED')
and public.current_employee_module_profile() in ('administrador_general','director_ejecutivo','gerente_administrativo'))
execute function public.sign_schedule_audit();

-- Administrative exclusions also affect payroll. Prevent self-exclusion or self-restoration.
alter table public.attendance_exclusions add column editor_signature jsonb;
create or replace function public.sign_manager_exclusion() returns trigger language plpgsql security definer set search_path='' as $$
begin
  new.editor_signature := public.attendance_signed_actor(new.museum_id,new.employee_id);
  return new;
end $$;
revoke all on function public.sign_manager_exclusion() from public,anon,authenticated;
create trigger sign_manager_exclusion before insert on public.attendance_exclusions for each row
when (public.current_employee_module_profile() in ('administrador_general','director_ejecutivo','gerente_administrativo'))
execute function public.sign_manager_exclusion();

-- Historical rows retain their real editor identity. Never infer a historical role from a current appointment.
create view public.attendance_edit_report with (security_barrier=true) as
select r.id,r.museum_id,s.shift_date,concat_ws(' ',t.first_name,t.last_name) employee_name,
  coalesce(r.editor_signature->>'name',concat_ws(' ',a.first_name,a.last_name)) editor_name,
  r.editor_signature->>'role' editor_role,r.decided_by editor_user_id,
  r.decided_at edited_at,r.requested_event_type event_type,orig.occurred_at original_time,
  fixed.occurred_at corrected_time,coalesce(r.correction_explanation,r.decision_reason,r.reason) reason,
  r.requested_by requester_user_id,
  case when orig.event_type=fixed.event_type then
    extract(epoch from fixed.occurred_at-orig.occurred_at) *
      case when fixed.event_type in ('clock_in','lunch_in') then -1 else 1 end
  end interval_change_seconds
from public.attendance_correction_requests r
join public.employee_shifts s on s.id=r.shift_id and s.museum_id=r.museum_id
join public.employees t on t.id=r.employee_id and t.museum_id=r.museum_id
join public.attendance_events fixed on fixed.id=r.corrected_event_id and fixed.museum_id=r.museum_id
left join public.attendance_events orig on orig.id=r.original_event_id and orig.museum_id=r.museum_id
left join public.employees a on a.profile_id=r.decided_by and a.museum_id=r.museum_id
where r.status='approved' and r.museum_id=public.current_user_museum_id()
  and exists(select 1 from public.employees e join public.profiles p on p.id=e.profile_id and p.museum_id=e.museum_id
    where p.id=auth.uid() and p.status in ('active','activo') and e.status='activo' and e.museum_id=r.museum_id
      and e.access_profile in ('administrador_general','director_ejecutivo'))
  and public.has_permission('attendance.history.read');
revoke all on public.attendance_edit_report from public,anon,authenticated,service_role;
grant select on public.attendance_edit_report to instituva_ai_reader;
insert into instituva_ai_internal.resources(table_name,allowed_columns,permission_code,module_code,sensitive)
values ('attendance_edit_report',string_to_array('id,shift_date,employee_name,editor_name,editor_role,editor_user_id,edited_at,event_type,original_time,corrected_time,reason,requester_user_id,interval_change_seconds',','),'attendance.history.read','administration',true);
