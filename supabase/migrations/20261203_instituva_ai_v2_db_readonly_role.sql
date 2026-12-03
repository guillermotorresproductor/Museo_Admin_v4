-- INSTITUVA AI v2: exclusive NOLOGIN database principal, SELECT-only columns,
-- with museum-scoped RLS and independent authenticated read RPC.
-- Compatible with staging and production; grants only on tables that actually exist.
DO $do$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='instituva_ai_reader') THEN
   CREATE ROLE instituva_ai_reader NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
 END IF;
END $do$;
-- Role is created with least privilege; do not ALTER superuser flags.
GRANT USAGE ON SCHEMA public TO instituva_ai_reader;
CREATE SCHEMA IF NOT EXISTS instituva_ai_internal;
REVOKE ALL ON SCHEMA instituva_ai_internal FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA instituva_ai_internal TO instituva_ai_reader;
CREATE TABLE IF NOT EXISTS instituva_ai_internal.resources(
  table_name text PRIMARY KEY,
  allowed_columns text[] NOT NULL,
  permission_code text NOT NULL,
  module_code text,
  sensitive boolean NOT NULL
);
REVOKE ALL ON instituva_ai_internal.resources FROM PUBLIC,anon,authenticated;
GRANT SELECT ON instituva_ai_internal.resources TO instituva_ai_reader;
INSERT INTO instituva_ai_internal.resources(table_name,allowed_columns,permission_code,module_code,sensitive)
SELECT v.table_name,v.allowed_columns,v.permission_code,v.module_code,v.sensitive
FROM (VALUES
('employees', ARRAY['id','first_name','last_name','department','position','status','access_profile','hire_date']::text[], 'employees.read.all', 'administration', true),
('attendance_events', ARRAY['id','employee_id','shift_id','event_type','occurred_at','classification','supersedes_event_id']::text[], 'attendance.history.read', 'administration', true),
('attendance_attempts', ARRAY['id','employee_id','shift_id','requested_event','occurred_at','result','reason_code']::text[], 'attendance.history.read', 'administration', true),
('attendance_correction_requests', ARRAY['id','employee_id','shift_id','requested_event_type','requested_occurred_at','status','requested_at','decided_at']::text[], 'attendance.history.read', 'administration', true),
('attendance_exclusions', ARRAY['id','employee_id','shift_id','event_id','scope','action','acted_at']::text[], 'attendance.history.read', 'administration', true),
('attendance_operational_alerts', ARRAY['id','employee_id','shift_id','alert_date','alert_type','detected_at','status','resolved_at','resolution_type']::text[], 'attendance.history.read', 'administration', true),
('attendance_overtime_reviews', ARRAY['id','employee_id','shift_id','additional_minutes','status','approved_minutes','decided_at']::text[], 'attendance.history.read', 'administration', true),
('attendance_schedule_rules', ARRAY['id','employee_id','weekdays','starts_local','ends_local','effective_from','effective_until','shift_type','active']::text[], 'attendance.history.read', 'administration', true),
('attendance_schedule_exceptions', ARRAY['id','employee_id','exception_date','exception_type','shift_type']::text[], 'attendance.history.read', 'administration', true),
('employee_shifts', ARRAY['id','employee_id','shift_date','starts_at','ends_at','status','shift_type','expected_lunch_minutes']::text[], 'attendance.history.read', 'administration', true),
('employee_time_entries', ARRAY['id','employee_id','clock_in','clock_out','excluded_at']::text[], 'attendance.history.read', 'administration', true),
('employee_leave_requests', ARRAY['id','employee_id','start_date','end_date','leave_type','status']::text[], 'attendance.history.read', 'administration', true),
('employee_compensation', ARRAY['id','employee_id','compensation_type','hourly_rate','salary_amount','effective_from']::text[], 'compensation.read', 'administration', true),
('employee_budget_assignments', ARRAY['id','employee_id','budget_line_id','effective_from','effective_until']::text[], 'finance.read', 'administration', true),
('finance_records', ARRAY['id','record_type','category','concept','month','year','amount']::text[], 'finance.read', 'administration', true),
('finance_checks', ARRAY['id','payment_type','status','check_date','payee_name','amount','invoice_reference']::text[], 'finance.read', 'administration', true),
('finance_documents', ARRAY['id','status','vendor_name','invoice_number','invoice_date','total','payment_method']::text[], 'finance.read', 'administration', true),
('finance_movements', ARRAY['id','occurred_on','amount','description','voided_at']::text[], 'finance.read', 'administration', true),
('finance_budget_lines', ARRAY['id','record_type','category','name','counts_in_operating_balance']::text[], 'finance.read', 'administration', true),
('finance_check_invoice_matches', ARRAY['id','check_id','document_id','amount','released_at']::text[], 'finance.read', 'administration', true),
('inventory_items', ARRAY['id','asset_tag','name','category','quantity','condition','location','status','brand','model','record_type']::text[], 'modules.inventory.read', 'inventory', true),
('collection_items', ARRAY['id','accession_number','title','category','location','condition','status']::text[], 'collections.read', 'collections', true),
('collection_history', ARRAY['id','item_id','occurred_at','action','reason']::text[], 'collections.read', 'collections', true),
('collection_photos', ARRAY['id','item_id','caption','created_at']::text[], 'collections.read', 'collections', true),
('calendar_events', ARRAY['id','title','calendar_type','event_date','start_time','end_time','status','location']::text[], 'modules.calendar.read', 'calendar', false),
('maintenance_tasks', ARRAY['id','area','task','task_date','status','record_type']::text[], 'modules.maintenance.read', 'maintenance', false),
('usher_shifts', ARRAY['id','employee_id','shift_date','starts_at','ends_at','area']::text[], 'modules.ushers.read', 'ushers', true),
('usher_shift_audit', ARRAY['id','shift_id','action','created_at']::text[], 'modules.ushers.read', 'ushers', true),
('institutional_announcements', ARRAY['id','title','status','published_at','created_at']::text[], 'modules.announcements.read', 'announcements', false),
('employee_notifications', ARRAY['id','title','category','read_at','created_at']::text[], 'notifications.read.self', NULL, true),
('app_records', ARRAY['id','module','record_key','created_at','updated_at']::text[], 'modules.documents.read', 'documents', true)
) AS v(table_name,allowed_columns,permission_code,module_code,sensitive)
WHERE to_regclass(format('public.%I',v.table_name)) IS NOT NULL
ON CONFLICT(table_name) DO UPDATE
 SET allowed_columns=excluded.allowed_columns, permission_code=excluded.permission_code,
     module_code=excluded.module_code,sensitive=excluded.sensitive;
-- Required solely to verify the active employee's linked profile inside the RPC.
GRANT SELECT (profile_id) ON public.employees TO instituva_ai_reader;
-- Grant only whitelisted columns of existing resources; never table-wide privileges.
GRANT SELECT (id,museum_id,status) ON public.profiles TO instituva_ai_reader;
DO $policy$
DECLARE v record; v_columns text;
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND
    tablename='profiles' AND policyname='instituva_ai_reader_museum_select') THEN
   CREATE POLICY instituva_ai_reader_museum_select ON public.profiles
     FOR SELECT TO instituva_ai_reader USING (museum_id=public.current_user_museum_id());
 END IF;
 FOR v IN SELECT * FROM instituva_ai_internal.resources LOOP
   SELECT string_agg(format('%I',x),',') INTO v_columns
     FROM (SELECT DISTINCT x FROM unnest(array_prepend('museum_id',
       array_prepend('id',v.allowed_columns))) AS x) cols;
   EXECUTE format('GRANT SELECT (%s) ON public.%I TO instituva_ai_reader',
     v_columns,v.table_name);
   IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND
     tablename=v.table_name AND policyname='instituva_ai_reader_museum_select') THEN
     EXECUTE format('CREATE POLICY instituva_ai_reader_museum_select ON public.%I
         FOR SELECT TO instituva_ai_reader
         USING (museum_id=public.current_user_museum_id())',v.table_name);
   END IF;
 END LOOP;
END
$policy$;
GRANT EXECUTE ON FUNCTION public.current_user_museum_id() TO instituva_ai_reader;
GRANT EXECUTE ON FUNCTION public.has_permission(text) TO instituva_ai_reader;
GRANT EXECUTE ON FUNCTION public.module_profile_allows(text) TO instituva_ai_reader;

-- Signature is visible to authenticated clients; execution is separately authorized
-- by current JWT identity, active employment, profile, permissions and RLS.
CREATE OR REPLACE FUNCTION public.instituva_ai_read(p_request jsonb)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE
  v_actor uuid := coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb ->> 'sub')::uuid;
  v_museum uuid;
  v_role text;
  v_resource record;
  v_table text := p_request->>'table';
  v_operation text := p_request->>'operation';
  v_fields jsonb := p_request->'fields';
  v_filters jsonb := coalesce(p_request->'filters','[]'::jsonb);
  v_field text;
  v_filter jsonb;
  v_col text;
  v_op text;
  v_val text;
  v_where text := '';
  v_select text := '';
  v_stmt text;
  v_limit int;
  v_offset int;
  v_rows jsonb;
  v_count bigint;
BEGIN
  IF v_actor IS NULL OR jsonb_typeof(p_request) <> 'object' THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
  IF (SELECT count(*) FROM public.employees e JOIN public.profiles p
        ON p.id=e.profile_id AND p.museum_id=e.museum_id
       WHERE p.id=v_actor AND p.status IN ('activo','active') AND e.status='activo'
         AND e.access_profile IN ('administrador_general','director_ejecutivo','gerente_administrativo','gerente_museografica'))<>1
  THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
  SELECT p.museum_id,e.access_profile INTO v_museum,v_role
    FROM public.profiles p JOIN public.employees e ON p.id=e.profile_id AND p.museum_id=e.museum_id
   WHERE p.id=v_actor AND p.status IN ('activo','active') AND e.status='activo'
     AND e.access_profile IN ('administrador_general','director_ejecutivo','gerente_administrativo','gerente_museografica')
   LIMIT 1;
  IF v_museum IS NULL OR v_museum IS DISTINCT FROM public.current_user_museum_id()
  THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
  SELECT * INTO v_resource FROM instituva_ai_internal.resources WHERE table_name=v_table;
  IF NOT FOUND OR (v_resource.sensitive AND v_role NOT IN ('administrador_general','director_ejecutivo'))
  THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
  IF NOT coalesce(public.has_permission(v_resource.permission_code),false)
    OR (v_resource.module_code IS NOT NULL AND
       NOT coalesce(public.module_profile_allows(v_resource.module_code),false))
  THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
  IF v_operation NOT IN ('list','count') THEN RAISE EXCEPTION 'INVALID_QUERY' USING errcode='22023'; END IF;
  IF jsonb_typeof(v_fields) <> 'array' OR jsonb_array_length(v_fields) NOT BETWEEN 1 AND 8
  THEN RAISE EXCEPTION 'INVALID_QUERY' USING errcode='22023'; END IF;
  FOR v_field IN SELECT jsonb_array_elements_text(v_fields) LOOP
    IF NOT (v_field=ANY(v_resource.allowed_columns))
    THEN RAISE EXCEPTION 'INVALID_QUERY' USING errcode='22023'; END IF;
    v_select := v_select || CASE WHEN v_select<>'' THEN ',' ELSE '' END || format('%I',v_field);
  END LOOP;
  IF jsonb_typeof(v_filters)<>'array' OR jsonb_array_length(v_filters)>6
  THEN RAISE EXCEPTION 'INVALID_QUERY' USING errcode='22023'; END IF;
  FOR v_filter IN SELECT value FROM jsonb_array_elements(v_filters) LOOP
    IF jsonb_typeof(v_filter)<>'object' THEN RAISE EXCEPTION 'INVALID_QUERY' USING errcode='22023'; END IF;
    v_col:=v_filter->>'column';
    v_op:=v_filter->>'operator';
    v_val:=v_filter->>'value';
    IF v_col IS NULL OR v_col='museum_id' OR NOT (v_col=ANY(v_resource.allowed_columns))
      OR v_op NOT IN ('eq','gt','gte','lt','lte','ilike')
      OR v_val IS NULL OR length(v_val) NOT BETWEEN 1 AND 120
    THEN RAISE EXCEPTION 'INVALID_QUERY' USING errcode='22023'; END IF;
    v_where:=v_where || format(' AND %I %s %L',v_col,
      CASE v_op WHEN 'eq' THEN '=' WHEN 'gt' THEN '>' WHEN 'gte' THEN '>='
                WHEN 'lt' THEN '<' WHEN 'lte' THEN '<=' ELSE 'ILIKE' END,v_val);
  END LOOP;
  -- 'notifications.read.self' must never expose colleagues' notifications.
  IF v_table='employee_notifications' THEN
    v_where:=v_where || format(' AND recipient_user_id=%L',v_actor);
  END IF;
  IF v_operation='count' THEN
    v_stmt:=format('SELECT count(*) FROM public.%I WHERE museum_id=$1%s',v_table,v_where);
    EXECUTE v_stmt USING v_museum INTO v_count;
    RETURN jsonb_build_object('count',v_count);
  END IF;
  IF (p_request->>'limit') !~ '^[0-9]{1,3}$' OR (p_request->>'offset') !~ '^[0-9]{1,4}$'
  THEN RAISE EXCEPTION 'INVALID_QUERY' USING errcode='22023'; END IF;
  v_limit:=(p_request->>'limit')::int;
  v_offset:=(p_request->>'offset')::int;
  IF v_limit NOT BETWEEN 1 AND 100 OR v_offset NOT BETWEEN 0 AND 3000
  THEN RAISE EXCEPTION 'INVALID_QUERY' USING errcode='22023'; END IF;
  v_stmt:=format(
    'SELECT coalesce(jsonb_agg(to_jsonb(x)),''[]''::jsonb) FROM
     (SELECT %s FROM public.%I WHERE museum_id=$1%s ORDER BY id LIMIT $2 OFFSET $3) x',
    v_select,v_table,v_where
  );
  EXECUTE v_stmt USING v_museum,v_limit,v_offset INTO v_rows;
  RETURN jsonb_build_object('rows',v_rows);
END
$fn$;
REVOKE ALL ON FUNCTION public.instituva_ai_read(jsonb) FROM PUBLIC,anon,authenticated,service_role;
-- Temporary privilege only while transferring function ownership; revoked below.
GRANT CREATE ON SCHEMA public TO instituva_ai_reader;
GRANT instituva_ai_reader TO postgres;
ALTER FUNCTION public.instituva_ai_read(jsonb) OWNER TO instituva_ai_reader;
REVOKE CREATE ON SCHEMA public FROM instituva_ai_reader;
GRANT EXECUTE ON FUNCTION public.instituva_ai_read(jsonb) TO authenticated;
