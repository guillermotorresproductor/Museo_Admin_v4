-- Staging fixture. Execute in a transaction followed by ROLLBACK.
do $gov$
declare
  actor uuid;
  museum uuid;
  employee uuid;
  other_user uuid;
  other_employee uuid;
  subject uuid;
  authorizer uuid;
  gerente_listed uuid;
  subject_shift uuid := 'e6280000-0000-4000-8000-000000000001';
  own_shift uuid := 'e6280000-0000-4000-8000-000000000002';
  request_shift uuid := 'e6280000-0000-4000-8000-000000000003';
  event_id uuid := 'e6280000-0000-4000-8000-000000000021';
  start_at timestamptz := date_trunc('day', now()) - interval '3 days' + interval '12 hours';
  end_at timestamptz := date_trunc('day', now()) - interval '3 days' + interval '20 hours';
  old_punch timestamptz := date_trunc('day', now()) - interval '3 days' + interval '13 hours';
  new_punch timestamptz := date_trunc('day', now()) - interval '3 days' + interval '12 hours';
  before_events integer;
  audits_before integer;
  audits_after integer;
  request_id uuid;
  src text;
  deny_at integer;
  allow_at integer;
begin
  alter table public.employees disable trigger protect_employee_module_profile;
  select e.profile_id, e.museum_id, e.id into actor, museum, employee
  from public.employees e
  join public.profiles p on p.id = e.profile_id and p.museum_id = e.museum_id
  where e.status = 'activo' and p.status in ('active','activo')
  order by e.created_at
  limit 1;
  if actor is null then raise exception 'FIXTURE_ACTOR'; end if;
  select e.profile_id, e.id into other_user, other_employee
  from public.employees e
  join public.profiles p on p.id = e.profile_id and p.museum_id = e.museum_id
  where e.museum_id = museum and e.status = 'activo' and p.status in ('active','activo') and e.profile_id <> actor
  order by e.created_at
  limit 1;
  if other_user is null then raise exception 'FIXTURE_SECOND_ACTOR'; end if;

  insert into public.employees(museum_id, first_name, last_name, email, access_profile, status)
  values (museum, 'Gobernanza', 'Sujeto', 'punch-governance-subject-' || gen_random_uuid()::text || '@example.invalid', 'tecnico_produccion', 'activo')
  returning id into subject;
  insert into public.employees(museum_id, first_name, last_name, email, access_profile, status)
  values (museum, 'Gobernanza', 'Autoriza', 'punch-governance-authorizer-' || gen_random_uuid()::text || '@example.invalid', 'director_ejecutivo', 'activo')
  returning id into authorizer;
  insert into public.employees(museum_id, first_name, last_name, email, access_profile, status)
  values (museum, 'Gobernanza', 'Gerente', 'punch-governance-gerente-' || gen_random_uuid()::text || '@example.invalid', 'gerente_administrativo', 'activo')
  returning id into gerente_listed;
  insert into public.attendance_settings(museum_id, version)
  values (museum, 1) on conflict (museum_id) do nothing;

  insert into public.employee_shifts(id, museum_id, employee_id, starts_at, ends_at, status, created_by)
  values (subject_shift, museum, subject, start_at, end_at, 'scheduled', actor);
  insert into public.attendance_attempts(id, museum_id, employee_id, shift_id, actor_user_id, requested_event, result)
  values ('e6280000-0000-4000-8000-000000000011', museum, subject, subject_shift, actor, 'clock_in', 'accepted');
  insert into public.attendance_events(id, museum_id, employee_id, shift_id, attempt_id, event_type, occurred_at, classification, settings_version, created_by)
  values (event_id, museum, subject, subject_shift, 'e6280000-0000-4000-8000-000000000011', 'clock_in', old_punch, 'late', 1, actor);
  insert into public.employee_time_entries(museum_id, employee_id, clock_in, clock_out, source, sync_status, created_by)
  values (museum, subject, old_punch, null, 'instituva', 'not_configured', actor);
  insert into public.employee_shifts(id, museum_id, employee_id, starts_at, ends_at, status, created_by)
  values (own_shift, museum, employee, start_at, end_at, 'scheduled', actor);

  perform set_config('request.jwt.claim.sub', actor::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', actor, 'role', 'authenticated')::text, true);


  update public.employees set access_profile='gerente_administrativo' where id=employee;
  if not public.has_permission('attendance.punches.correct') then raise exception 'Manager grant missing'; end if;
  if jsonb_array_length(public.list_attendance_correction_authorizers())<>1 then raise exception 'Signer ambiguity'; end if;
  perform set_config('request.headers','{"x-instituva-editor-role":"director_ejecutivo"}',true);
  begin
    perform public.correct_shift_attendance_punches(subject_shift,'missed_clock_in',null,employee,jsonb_build_array(
      jsonb_build_object('event_type','clock_in','occurred_at',new_punch,'expected_event_id',event_id)));
    raise exception 'Wrong signature allowed';
  exception when insufficient_privilege then null; end;
  perform set_config('request.headers','{"x-instituva-editor-role":"gerente_administrativo"}',true);
  begin
    perform public.correct_shift_attendance_punches(own_shift,'missed_clock_in',null,employee,jsonb_build_array(
      jsonb_build_object('event_type','clock_in','occurred_at',new_punch)));
    raise exception 'Own punch accepted';
  exception when insufficient_privilege then null; end;
  insert into public.attendance_correction_requests(museum_id,employee_id,shift_id,requested_event_type,requested_occurred_at,reason,status,requested_by)
    values(museum,employee,own_shift,'clock_in',new_punch,'Verificación de prueba','pending',other_user) returning id into request_id;
  begin
    perform public.decide_attendance_correction(request_id,'approved','Revisión de prueba');
    raise exception 'Own approval accepted';
  exception when insufficient_privilege then null; end;
  perform public.attendance_write_shift_audit(museum,'SHIFT_HOURS_CHANGED',subject_shift,'{}','{}');
  if not exists(select 1 from public.audit_logs where record_id=subject_shift and new_value->'editor_signature'->>'role'='gerente_administrativo') then raise exception 'Schedule signature missing'; end if;
  perform public.correct_shift_attendance_punches(subject_shift,'missed_clock_in',null,employee,jsonb_build_array(
    jsonb_build_object('event_type','clock_in','occurred_at',new_punch,'expected_event_id',event_id)));
  if not exists(select 1 from public.attendance_correction_requests where shift_id=subject_shift and editor_signature->>'user_id'=actor::text and editor_signature->>'role'='gerente_administrativo') then raise exception 'Signature missing'; end if;
  if exists(select 1 from public.attendance_edit_report where shift_date=start_at::date) then raise exception 'Manager could read audit'; end if;
  update public.employees set access_profile='director_ejecutivo' where id=employee;
  if not exists(select 1 from public.attendance_edit_report where editor_user_id=actor and original_time=old_punch and corrected_time=new_punch and editor_role='gerente_administrativo') then raise exception 'Audit detail missing'; end if;
  if jsonb_array_length(public.instituva_ai_read(jsonb_build_object('table','attendance_edit_report','operation','list','fields',jsonb_build_array('editor_role','original_time','corrected_time'),
    'filters',jsonb_build_array(jsonb_build_object('column','employee_name','operator','eq','value','Gobernanza Sujeto')),'limit',10,'offset',0))->'rows')<1 then raise exception 'AI reader could not resolve audited change'; end if;
end $gov$;
