-- Remove unused prepared guard only. After enforcement, pause/forward fix; never reopen legacy reader.
BEGIN;
SET LOCAL lock_timeout='5s';
LOCK TABLE ai_rollout_private.control,ai_rollout_private.institutions,ai_rollout_private.fingerprints IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM ai_rollout_private.control WHERE singleton AND state='prepared' AND pilot_museum_id IS NULL)
 OR EXISTS(SELECT 1 FROM ai_rollout_private.institutions)
 OR (SELECT count(*) FROM ai_rollout_private.fingerprints)<>2
 OR EXISTS(SELECT 1 FROM ai_rollout_private.fingerprints f WHERE f.sha256 IS DISTINCT FROM encode(extensions.digest(convert_to(pg_get_functiondef(f.signature::regprocedure),'UTF8'),'sha256'),'hex'))
 THEN RAISE EXCEPTION 'ROLLBACK_REFUSED_PRESERVE_AI_SECURITY'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.instituva_ai_read(p_request jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  
      select (ctx->>'museum_id')::uuid,ctx->>'role' into v_museum,v_role
        from (select public.current_support_context() as ctx) s
       where ctx->>'id'=v_actor::text and ctx->>'role'='instituva_support' and ctx->>'status'='active';
      if not found then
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
  
 end if;
 IF v_museum IS NULL OR v_museum IS DISTINCT FROM public.current_user_museum_id()
  THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
  SELECT * INTO v_resource FROM instituva_ai_internal.resources WHERE table_name=v_table;
  IF NOT FOUND OR (v_resource.sensitive AND v_role NOT IN ('administrador_general','director_ejecutivo','instituva_support'))
  THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
  IF NOT coalesce(public.has_permission(v_resource.permission_code),false)
    OR (v_resource.module_code IS NOT NULL AND
       NOT coalesce(public.module_profile_allows(v_resource.module_code),false))
  THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
  IF v_operation NOT IN ('list','count') THEN RAISE EXCEPTION 'INVALID_QUERY' USING errcode='22023'; END IF;
  IF jsonb_typeof(v_fields) <> 'array' OR jsonb_array_length(v_fields) NOT BETWEEN 1 AND 9
  THEN RAISE EXCEPTION 'INVALID_QUERY' USING errcode='22023'; END IF;
  FOR v_field IN SELECT jsonb_array_elements_text(v_fields) LOOP
    IF v_field<>'museum_id' AND NOT (v_field=ANY(v_resource.allowed_columns))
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
$function$;
CREATE OR REPLACE FUNCTION public.instituva_ai_geofence(p_employee_id uuid, p_from timestamp with time zone, p_until timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 v_actor uuid := coalesce(
   nullif(current_setting('request.jwt.claim.sub',true),''),
   nullif(current_setting('request.jwt.claims',true),'')::jsonb ->> 'sub')::uuid;
 v_museum uuid;
 v_role text;
 v_events jsonb;
BEGIN
 IF v_actor IS NULL OR p_employee_id IS NULL OR p_from IS NULL OR p_until IS NULL
    OR p_from>=p_until OR p_until-p_from>interval '7 days'
 THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
 
      select (ctx->>'museum_id')::uuid,ctx->>'role' into v_museum,v_role
        from (select public.current_support_context() as ctx) s
       where ctx->>'id'=v_actor::text and ctx->>'role'='instituva_support' and ctx->>'status'='active';
      if not found then
SELECT p.museum_id,e.access_profile INTO v_museum,v_role
 FROM public.profiles p
 JOIN public.employees e ON e.profile_id=p.id AND e.museum_id=p.museum_id
 WHERE p.id=v_actor AND p.status IN ('active','activo')
   AND e.status='activo'
   AND e.access_profile IN ('administrador_general','director_ejecutivo')
 LIMIT 1;
 
 end if;
 IF v_museum IS NULL OR v_role IS NULL
    OR v_museum IS DISTINCT FROM public.current_user_museum_id()
    OR NOT coalesce(public.has_permission('attendance.history.read'),false)
    OR NOT coalesce(public.module_profile_allows('administration'),false)
 THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
 IF NOT EXISTS (
   SELECT 1 FROM public.employees
   WHERE id=p_employee_id AND museum_id=v_museum
 ) THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
 SELECT coalesce(jsonb_agg(
   jsonb_build_object(
     'occurred_at',a.occurred_at,
     'requested_event',a.requested_event,
     'result',a.result,
     'geofence_status',CASE
       WHEN a.result='accepted' AND
            a.presence_evidence::jsonb->>'geofence_decision'
              IN ('direct_geofence','accuracy_compensated')
         THEN 'dentro'
       WHEN a.presence_evidence::jsonb->>'geofence_decision'
              IN ('outside_geofence','out_of_geofence','outside')
         THEN 'fuera'
       WHEN a.result='presence_validation_failed'
         AND a.gps_lat BETWEEN -90 AND 90
         AND a.gps_lon BETWEEN -180 AND 180
         AND a.gps_accuracy BETWEEN 0 AND 10000
         AND a.center_lat BETWEEN -90 AND 90
         AND a.center_lon BETWEEN -180 AND 180
         AND a.radius_m BETWEEN 1 AND 10000
         AND (
           6371000*2*asin(least(1,sqrt(
             power(sin(radians(a.gps_lat-a.center_lat)/2),2)
             +cos(radians(a.center_lat))*cos(radians(a.gps_lat))*
              power(sin(radians(a.gps_lon-a.center_lon)/2),2)
           )))
         )>a.radius_m+a.gps_accuracy
         THEN 'fuera'
       ELSE 'sin_evidencia_suficiente'
     END
   ) ORDER BY a.occurred_at
 ),'[]'::jsonb)
 INTO v_events
 FROM (
   SELECT a.occurred_at,a.requested_event,a.result,a.presence_evidence,
     s.latitude AS center_lat,s.longitude AS center_lon,
     s.geofence_radius_meters AS radius_m,
     CASE WHEN (a.presence_evidence::jsonb->>'latitude') ~ '^-?[0-9]+([.][0-9]+)?$'
       THEN (a.presence_evidence::jsonb->>'latitude')::double precision ELSE NULL END AS gps_lat,
     CASE WHEN (a.presence_evidence::jsonb->>'longitude') ~ '^-?[0-9]+([.][0-9]+)?$'
       THEN (a.presence_evidence::jsonb->>'longitude')::double precision ELSE NULL END AS gps_lon,
     CASE WHEN (a.presence_evidence::jsonb->>'accuracy_meters') ~ '^[0-9]+([.][0-9]+)?$'
       THEN (a.presence_evidence::jsonb->>'accuracy_meters')::double precision ELSE NULL END AS gps_accuracy
   FROM public.attendance_attempts a
   LEFT JOIN public.attendance_settings s ON s.museum_id=a.museum_id
   WHERE a.museum_id=v_museum AND a.employee_id=p_employee_id
     AND a.occurred_at>=p_from AND a.occurred_at<p_until
   ORDER BY a.occurred_at,a.id LIMIT 51
 ) AS a;
 IF jsonb_array_length(v_events)>50
 THEN RAISE EXCEPTION 'INCOMPLETE_QUERY' USING errcode='22023'; END IF;
 RETURN jsonb_build_object('events',v_events);
END
$function$;
DROP FUNCTION public.instituva_ai_access();
DROP FUNCTION ai_rollout_private.assert_resource(text,uuid,jsonb);
DROP FUNCTION ai_rollout_private.access_context();
DROP FUNCTION ai_rollout_private.enforcement_state();
DROP TABLE ai_rollout_private.control;
DROP FUNCTION ai_rollout_private.control_guard();
DROP TABLE ai_rollout_private.institutions;
DROP TABLE ai_rollout_private.fingerprints;
DROP SCHEMA ai_rollout_private;
COMMIT;
