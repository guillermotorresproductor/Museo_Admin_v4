-- REVIEW CANDIDATE: inactive AI rollout guard over existing read-only RPCs. No production activation.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
DO $$ BEGIN
 IF to_regnamespace('instituva_contract_private') IS NULL OR to_regnamespace('ai_rollout_private') IS NOT NULL
 OR to_regprocedure('public.attendance_shift_timezone(uuid)') IS NULL
 OR to_regprocedure('public.instituva_ai_access()') IS NOT NULL OR NOT pg_has_role(current_user,'instituva_ai_reader','MEMBER')
 OR has_schema_privilege('instituva_ai_reader','public','CREATE') THEN RAISE EXCEPTION 'AI_RELEASE_PRECONDITION_FAILED'; END IF;
 IF btrim(replace(pg_get_functiondef('public.instituva_ai_read(jsonb)'::regprocedure),chr(13),''),E' \n\t') IS DISTINCT FROM 'CREATE OR REPLACE FUNCTION public.instituva_ai_read(p_request jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''''
AS $function$
DECLARE
  v_actor uuid := coalesce(nullif(current_setting(''request.jwt.claim.sub'',true),''''),nullif(current_setting(''request.jwt.claims'',true),'''')::jsonb ->> ''sub'')::uuid;
  v_museum uuid;
  v_role text;
  v_resource record;
  v_table text := p_request->>''table'';
  v_operation text := p_request->>''operation'';
  v_fields jsonb := p_request->''fields'';
  v_filters jsonb := coalesce(p_request->''filters'',''[]''::jsonb);
  v_field text;
  v_filter jsonb;
  v_col text;
  v_op text;
  v_val text;
  v_where text := '''';
  v_select text := '''';
  v_stmt text;
  v_limit int;
  v_offset int;
  v_rows jsonb;
  v_count bigint;
BEGIN
  IF v_actor IS NULL OR jsonb_typeof(p_request) <> ''object'' THEN RAISE EXCEPTION ''FORBIDDEN'' USING errcode=''42501''; END IF;
  
      select (ctx->>''museum_id'')::uuid,ctx->>''role'' into v_museum,v_role
        from (select public.current_support_context() as ctx) s
       where ctx->>''id''=v_actor::text and ctx->>''role''=''instituva_support'' and ctx->>''status''=''active'';
      if not found then
IF (SELECT count(*) FROM public.employees e JOIN public.profiles p
        ON p.id=e.profile_id AND p.museum_id=e.museum_id
       WHERE p.id=v_actor AND p.status IN (''activo'',''active'') AND e.status=''activo''
         AND e.access_profile IN (''administrador_general'',''director_ejecutivo'',''gerente_administrativo'',''gerente_museografica''))<>1
  THEN RAISE EXCEPTION ''FORBIDDEN'' USING errcode=''42501''; END IF;
  SELECT p.museum_id,e.access_profile INTO v_museum,v_role
    FROM public.profiles p JOIN public.employees e ON p.id=e.profile_id AND p.museum_id=e.museum_id
   WHERE p.id=v_actor AND p.status IN (''activo'',''active'') AND e.status=''activo''
     AND e.access_profile IN (''administrador_general'',''director_ejecutivo'',''gerente_administrativo'',''gerente_museografica'')
   LIMIT 1;
  
 end if;
 IF v_museum IS NULL OR v_museum IS DISTINCT FROM public.current_user_museum_id()
  THEN RAISE EXCEPTION ''FORBIDDEN'' USING errcode=''42501''; END IF;
  SELECT * INTO v_resource FROM instituva_ai_internal.resources WHERE table_name=v_table;
  IF NOT FOUND OR (v_resource.sensitive AND v_role NOT IN (''administrador_general'',''director_ejecutivo'',''instituva_support''))
  THEN RAISE EXCEPTION ''FORBIDDEN'' USING errcode=''42501''; END IF;
  IF NOT coalesce(public.has_permission(v_resource.permission_code),false)
    OR (v_resource.module_code IS NOT NULL AND
       NOT coalesce(public.module_profile_allows(v_resource.module_code),false))
  THEN RAISE EXCEPTION ''FORBIDDEN'' USING errcode=''42501''; END IF;
  IF v_operation NOT IN (''list'',''count'') THEN RAISE EXCEPTION ''INVALID_QUERY'' USING errcode=''22023''; END IF;
  IF jsonb_typeof(v_fields) <> ''array'' OR jsonb_array_length(v_fields) NOT BETWEEN 1 AND 9
  THEN RAISE EXCEPTION ''INVALID_QUERY'' USING errcode=''22023''; END IF;
  FOR v_field IN SELECT jsonb_array_elements_text(v_fields) LOOP
    IF v_field<>''museum_id'' AND NOT (v_field=ANY(v_resource.allowed_columns))
    THEN RAISE EXCEPTION ''INVALID_QUERY'' USING errcode=''22023''; END IF;
    v_select := v_select || CASE WHEN v_select<>'''' THEN '','' ELSE '''' END || format(''%I'',v_field);
  END LOOP;
  IF jsonb_typeof(v_filters)<>''array'' OR jsonb_array_length(v_filters)>6
  THEN RAISE EXCEPTION ''INVALID_QUERY'' USING errcode=''22023''; END IF;
  FOR v_filter IN SELECT value FROM jsonb_array_elements(v_filters) LOOP
    IF jsonb_typeof(v_filter)<>''object'' THEN RAISE EXCEPTION ''INVALID_QUERY'' USING errcode=''22023''; END IF;
    v_col:=v_filter->>''column'';
    v_op:=v_filter->>''operator'';
    v_val:=v_filter->>''value'';
    IF v_col IS NULL OR v_col=''museum_id'' OR NOT (v_col=ANY(v_resource.allowed_columns))
      OR v_op NOT IN (''eq'',''gt'',''gte'',''lt'',''lte'',''ilike'')
      OR v_val IS NULL OR length(v_val) NOT BETWEEN 1 AND 120
    THEN RAISE EXCEPTION ''INVALID_QUERY'' USING errcode=''22023''; END IF;
    v_where:=v_where || format('' AND %I %s %L'',v_col,
      CASE v_op WHEN ''eq'' THEN ''='' WHEN ''gt'' THEN ''>'' WHEN ''gte'' THEN ''>=''
                WHEN ''lt'' THEN ''<'' WHEN ''lte'' THEN ''<='' ELSE ''ILIKE'' END,v_val);
  END LOOP;
  -- ''notifications.read.self'' must never expose colleagues'' notifications.
  IF v_table=''employee_notifications'' THEN
    v_where:=v_where || format('' AND recipient_user_id=%L'',v_actor);
  END IF;
  IF v_operation=''count'' THEN
    v_stmt:=format(''SELECT count(*) FROM public.%I WHERE museum_id=$1%s'',v_table,v_where);
    EXECUTE v_stmt USING v_museum INTO v_count;
    RETURN jsonb_build_object(''count'',v_count);
  END IF;
  IF (p_request->>''limit'') !~ ''^[0-9]{1,3}$'' OR (p_request->>''offset'') !~ ''^[0-9]{1,4}$''
  THEN RAISE EXCEPTION ''INVALID_QUERY'' USING errcode=''22023''; END IF;
  v_limit:=(p_request->>''limit'')::int;
  v_offset:=(p_request->>''offset'')::int;
  IF v_limit NOT BETWEEN 1 AND 100 OR v_offset NOT BETWEEN 0 AND 3000
  THEN RAISE EXCEPTION ''INVALID_QUERY'' USING errcode=''22023''; END IF;
  v_stmt:=format(
    ''SELECT coalesce(jsonb_agg(to_jsonb(x)),''''[]''''::jsonb) FROM
     (SELECT %s FROM public.%I WHERE museum_id=$1%s ORDER BY id LIMIT $2 OFFSET $3) x'',
    v_select,v_table,v_where
  );
  EXECUTE v_stmt USING v_museum,v_limit,v_offset INTO v_rows;
  RETURN jsonb_build_object(''rows'',v_rows);
END
$function$' OR (SELECT pg_get_userbyid(proowner) FROM pg_proc WHERE oid='public.instituva_ai_read(jsonb)'::regprocedure)<>'instituva_ai_reader' THEN RAISE EXCEPTION 'AI_READER_SOURCE_DRIFT'; END IF;
 IF btrim(replace(pg_get_functiondef('public.instituva_ai_geofence(uuid,timestamptz,timestamptz)'::regprocedure),chr(13),''),E' \n\t') IS DISTINCT FROM 'CREATE OR REPLACE FUNCTION public.instituva_ai_geofence(p_employee_id uuid, p_from timestamp with time zone, p_until timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''''
AS $function$
DECLARE
 v_actor uuid := coalesce(
   nullif(current_setting(''request.jwt.claim.sub'',true),''''),
   nullif(current_setting(''request.jwt.claims'',true),'''')::jsonb ->> ''sub'')::uuid;
 v_museum uuid;
 v_role text;
 v_events jsonb;
BEGIN
 IF v_actor IS NULL OR p_employee_id IS NULL OR p_from IS NULL OR p_until IS NULL
    OR p_from>=p_until OR p_until-p_from>interval ''7 days''
 THEN RAISE EXCEPTION ''FORBIDDEN'' USING errcode=''42501''; END IF;
 
      select (ctx->>''museum_id'')::uuid,ctx->>''role'' into v_museum,v_role
        from (select public.current_support_context() as ctx) s
       where ctx->>''id''=v_actor::text and ctx->>''role''=''instituva_support'' and ctx->>''status''=''active'';
      if not found then
SELECT p.museum_id,e.access_profile INTO v_museum,v_role
 FROM public.profiles p
 JOIN public.employees e ON e.profile_id=p.id AND e.museum_id=p.museum_id
 WHERE p.id=v_actor AND p.status IN (''active'',''activo'')
   AND e.status=''activo''
   AND e.access_profile IN (''administrador_general'',''director_ejecutivo'')
 LIMIT 1;
 
 end if;
 IF v_museum IS NULL OR v_role IS NULL
    OR v_museum IS DISTINCT FROM public.current_user_museum_id()
    OR NOT coalesce(public.has_permission(''attendance.history.read''),false)
    OR NOT coalesce(public.module_profile_allows(''administration''),false)
 THEN RAISE EXCEPTION ''FORBIDDEN'' USING errcode=''42501''; END IF;
 IF NOT EXISTS (
   SELECT 1 FROM public.employees
   WHERE id=p_employee_id AND museum_id=v_museum
 ) THEN RAISE EXCEPTION ''FORBIDDEN'' USING errcode=''42501''; END IF;
 SELECT coalesce(jsonb_agg(
   jsonb_build_object(
     ''occurred_at'',a.occurred_at,
     ''requested_event'',a.requested_event,
     ''result'',a.result,
     ''geofence_status'',CASE
       WHEN a.result=''accepted'' AND
            a.presence_evidence::jsonb->>''geofence_decision''
              IN (''direct_geofence'',''accuracy_compensated'')
         THEN ''dentro''
       WHEN a.presence_evidence::jsonb->>''geofence_decision''
              IN (''outside_geofence'',''out_of_geofence'',''outside'')
         THEN ''fuera''
       WHEN a.result=''presence_validation_failed''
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
         THEN ''fuera''
       ELSE ''sin_evidencia_suficiente''
     END
   ) ORDER BY a.occurred_at
 ),''[]''::jsonb)
 INTO v_events
 FROM (
   SELECT a.occurred_at,a.requested_event,a.result,a.presence_evidence,
     s.latitude AS center_lat,s.longitude AS center_lon,
     s.geofence_radius_meters AS radius_m,
     CASE WHEN (a.presence_evidence::jsonb->>''latitude'') ~ ''^-?[0-9]+([.][0-9]+)?$''
       THEN (a.presence_evidence::jsonb->>''latitude'')::double precision ELSE NULL END AS gps_lat,
     CASE WHEN (a.presence_evidence::jsonb->>''longitude'') ~ ''^-?[0-9]+([.][0-9]+)?$''
       THEN (a.presence_evidence::jsonb->>''longitude'')::double precision ELSE NULL END AS gps_lon,
     CASE WHEN (a.presence_evidence::jsonb->>''accuracy_meters'') ~ ''^[0-9]+([.][0-9]+)?$''
       THEN (a.presence_evidence::jsonb->>''accuracy_meters'')::double precision ELSE NULL END AS gps_accuracy
   FROM public.attendance_attempts a
   LEFT JOIN public.attendance_settings s ON s.museum_id=a.museum_id
   WHERE a.museum_id=v_museum AND a.employee_id=p_employee_id
     AND a.occurred_at>=p_from AND a.occurred_at<p_until
   ORDER BY a.occurred_at,a.id LIMIT 51
 ) AS a;
 IF jsonb_array_length(v_events)>50
 THEN RAISE EXCEPTION ''INCOMPLETE_QUERY'' USING errcode=''22023''; END IF;
 RETURN jsonb_build_object(''events'',v_events);
END
$function$' OR (SELECT pg_get_userbyid(proowner) FROM pg_proc WHERE oid='public.instituva_ai_geofence(uuid,timestamptz,timestamptz)'::regprocedure)<>'instituva_ai_reader' THEN RAISE EXCEPTION 'AI_READER_SOURCE_DRIFT'; END IF;
END $$;
CREATE SCHEMA ai_rollout_private;
REVOKE ALL ON SCHEMA ai_rollout_private FROM PUBLIC,anon,authenticated;
CREATE TABLE ai_rollout_private.institutions(museum_id uuid PRIMARY KEY REFERENCES public.museums(id),mode text NOT NULL CHECK(mode IN ('pilot','contract')),enabled boolean NOT NULL DEFAULT false);
ALTER TABLE ai_rollout_private.institutions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ai_rollout_private.institutions FROM PUBLIC,anon,authenticated;
CREATE TABLE ai_rollout_private.control(singleton boolean PRIMARY KEY CHECK(singleton),state text NOT NULL CHECK(state IN('prepared','enforced','paused')),pilot_museum_id uuid REFERENCES public.museums(id) ON DELETE RESTRICT);
ALTER TABLE ai_rollout_private.control ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ai_rollout_private.control FROM PUBLIC,anon,authenticated;
INSERT INTO ai_rollout_private.control VALUES(true,'prepared',NULL);
CREATE UNIQUE INDEX ai_one_pilot ON ai_rollout_private.institutions(mode) WHERE mode='pilot';
CREATE FUNCTION ai_rollout_private.control_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'ROLLOUT_HISTORY_IMMUTABLE'; END IF;
 IF OLD.state<>'prepared' AND (NEW.state='prepared' OR NEW.pilot_museum_id IS DISTINCT FROM OLD.pilot_museum_id) THEN RAISE EXCEPTION 'ROLLOUT_CANNOT_REOPEN_LEGACY'; END IF;
 IF OLD.state='prepared' AND NEW.state='paused' THEN RAISE EXCEPTION 'ROLLOUT_TRANSITION_BLOCKED'; END IF;
 IF OLD.state='prepared' AND NEW.state='enforced' AND NOT EXISTS(SELECT 1 FROM ai_rollout_private.institutions WHERE museum_id=NEW.pilot_museum_id AND mode='pilot' AND enabled) THEN RAISE EXCEPTION 'PILOT_SCOPE_REQUIRED'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER ai_control_guard BEFORE UPDATE OR DELETE ON ai_rollout_private.control FOR EACH ROW EXECUTE FUNCTION ai_rollout_private.control_guard();
REVOKE ALL ON FUNCTION ai_rollout_private.control_guard() FROM PUBLIC,anon,authenticated;
CREATE FUNCTION ai_rollout_private.enforcement_state() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT coalesce((SELECT state FROM ai_rollout_private.control WHERE singleton),'paused') $$;
REVOKE ALL ON FUNCTION ai_rollout_private.enforcement_state() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION ai_rollout_private.access_context() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=auth.uid(); c jsonb:=auth.jwt(); m uuid; r text; s text; support jsonb; rollout ai_rollout_private.institutions;
BEGIN
 IF ai_rollout_private.enforcement_state()<>'enforced' THEN RAISE EXCEPTION 'NOT_ENABLED' USING ERRCODE='42501'; END IF;
 IF u IS NULL OR c->>'role' IS DISTINCT FROM 'authenticated' OR c->>'is_anonymous' IS DISTINCT FROM 'false'
 OR coalesce(c->>'session_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 OR coalesce(c->>'exp','') !~ '^[0-9]{1,12}$' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF (c->>'exp')::numeric<=extract(epoch FROM statement_timestamp()) OR NOT EXISTS(SELECT 1 FROM auth.sessions WHERE id=(c->>'session_id')::uuid AND user_id=u AND (not_after IS NULL OR not_after>statement_timestamp())) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 m:=public.current_user_museum_id();
 IF m IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 support:=public.current_support_context();
 IF EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=u AND p.role='instituva_support') THEN
  IF c->>'aal' IS DISTINCT FROM 'aal2' OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=u AND p.status IN ('active','activo'))
   OR support->>'id' IS DISTINCT FROM u::text OR support->>'museum_id' IS DISTINCT FROM m::text
   OR support->>'role' IS DISTINCT FROM 'instituva_support' OR support->>'status' IS DISTINCT FROM 'active'
  THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  r:='instituva_support';
 ELSE
 IF (SELECT count(*) FROM public.employees e JOIN public.profiles p ON p.id=e.profile_id AND p.museum_id=e.museum_id WHERE p.id=u AND p.museum_id=m AND p.status IN ('active','activo') AND e.status='activo' AND e.access_profile IN ('administrador_general','director_ejecutivo','gerente_administrativo','gerente_museografica'))<>1 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT e.access_profile INTO r FROM public.employees e WHERE e.profile_id=u AND e.museum_id=m AND e.status='activo' AND e.access_profile IN ('administrador_general','director_ejecutivo','gerente_administrativo','gerente_museografica');
 END IF;
 SELECT * INTO rollout FROM ai_rollout_private.institutions WHERE museum_id=m AND enabled;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_ENABLED' USING ERRCODE='42501'; END IF;
 IF rollout.mode='pilot' AND NOT EXISTS(SELECT 1 FROM ai_rollout_private.control WHERE singleton AND pilot_museum_id=m) THEN RAISE EXCEPTION 'NOT_ENABLED' USING ERRCODE='42501'; END IF;
 IF rollout.mode='contract' AND (NOT EXISTS(SELECT 1 FROM instituva_contract_private.contract_release WHERE museum_id=m) OR public.subscription_module_decision(m,'instituva_ai') IS NOT NULL) THEN RAISE EXCEPTION 'NOT_ENABLED' USING ERRCODE='42501'; END IF;
 IF rollout.mode='pilot' AND EXISTS(SELECT 1 FROM instituva_contract_private.contract_release WHERE museum_id=m) AND public.subscription_module_decision(m,'instituva_ai') IS NOT NULL THEN RAISE EXCEPTION 'NOT_ENABLED' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('user_id',u,'museum_id',m,'role',r,'mode',CASE WHEN r='instituva_support' THEN 'support' ELSE rollout.mode END,'knowledge_scope',CASE WHEN rollout.mode='pilot' AND NOT EXISTS(SELECT 1 FROM instituva_contract_private.contract_release WHERE museum_id=m) THEN 'pilot' ELSE 'collective' END,'contract_bound',EXISTS(SELECT 1 FROM instituva_contract_private.contract_release WHERE museum_id=m),'read_only',true);
END $$;
REVOKE ALL ON FUNCTION ai_rollout_private.access_context() FROM PUBLIC,anon,authenticated;
-- Every contracted resource is mapped to commercial rights as well as existing RBAC.
CREATE FUNCTION ai_rollout_private.assert_resource(p_table text,p_museum uuid,p_filters jsonb DEFAULT '[]'::jsonb) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE ctx jsonb:=ai_rollout_private.access_context(); codes text[]; scoped_value text; filter_count integer;
BEGIN
 IF ctx->>'museum_id' IS DISTINCT FROM p_museum::text THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF ctx->>'mode'='support' OR (ctx->>'mode'='pilot' AND NOT EXISTS(SELECT 1 FROM instituva_contract_private.contract_release WHERE museum_id=p_museum)) THEN RETURN; END IF;
 codes:=CASE
 WHEN p_table IN ('employees','employee_compensation','employee_budget_assignments','employee_leave_requests') THEN ARRAY['human_resources']
 WHEN p_table LIKE 'attendance_%' OR p_table IN ('employee_shifts','employee_time_entries') THEN ARRAY['digital_clock','human_resources']
 WHEN p_table LIKE 'finance_%' THEN ARRAY['finance']
 WHEN p_table LIKE 'collection_%' THEN ARRAY['collections']
 WHEN p_table='inventory_items' THEN ARRAY['inventory']
 WHEN p_table='calendar_events' THEN ARRAY['events','ushers','maintenance']
 WHEN p_table='maintenance_tasks' THEN ARRAY['maintenance']
 WHEN p_table IN ('usher_shifts','usher_shift_audit') THEN ARRAY['ushers']
 WHEN p_table='institutional_announcements' THEN ARRAY['announcements']
 WHEN p_table='employee_notifications' THEN ARRAY['notifications']
 WHEN p_table='app_records' THEN NULL
 ELSE NULL END;
 -- Mixed-resource reads require an exact server-validated partition filter.
 IF p_table IN ('calendar_events','app_records') THEN
   IF jsonb_typeof(p_filters) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
   SELECT count(*),min(v->>'value') INTO filter_count,scoped_value FROM jsonb_array_elements(p_filters) v
    WHERE v->>'column'=CASE WHEN p_table='calendar_events' THEN 'calendar_type' ELSE 'module' END AND v->>'operator'='eq';
   IF filter_count<>1 THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
   codes:=CASE WHEN p_table='calendar_events' THEN CASE scoped_value WHEN 'general' THEN ARRAY['events'] WHEN 'ujieres' THEN ARRAY['ushers'] WHEN 'mantenimiento' THEN ARRAY['maintenance'] ELSE NULL END
    ELSE CASE scoped_value WHEN 'calendario_general' THEN ARRAY['events'] WHEN 'calendario_ujieres' THEN ARRAY['ushers'] WHEN 'calendario_obras' THEN ARRAY['maintenance'] WHEN 'renta_espacios' THEN ARRAY['rentals'] WHEN 'recibos_prestamo' THEN ARRAY['collections'] WHEN 'notificaciones' THEN ARRAY['notifications'] ELSE NULL END END;
 END IF;
 IF codes IS NULL OR EXISTS(SELECT 1 FROM unnest(codes) code WHERE public.subscription_module_decision(p_museum,code) IS NOT NULL) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
END $$;
REVOKE ALL ON FUNCTION ai_rollout_private.assert_resource(text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
-- Digest the current effective authorization, not private records. Binds ephemeral history and final response.
CREATE FUNCTION public.instituva_ai_access() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path='' AS $$
DECLARE ctx jsonb:=ai_rollout_private.access_context(); m uuid:=(ctx->>'museum_id')::uuid; perms jsonb; rights jsonb; tz text;
BEGIN
 -- Reuse the existing attendance setting, never a user-selected institution or timezone.
 BEGIN
  tz:=public.attendance_shift_timezone(m);
 EXCEPTION WHEN SQLSTATE 'P0001' THEN
  IF SQLERRM IS DISTINCT FROM 'SHIFT_TIMEZONE_NOT_CONFIGURED' THEN RAISE; END IF;
  tz:=NULL;
 END;
 IF tz IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=tz) THEN tz:=NULL; END IF;
 ctx:=ctx||jsonb_build_object('institution_timezone',tz);
 SELECT coalesce(jsonb_agg(jsonb_build_array(table_name,coalesce(public.has_permission(permission_code),false),CASE WHEN module_code IS NULL THEN true ELSE coalesce(public.module_profile_allows(module_code),false) END) ORDER BY table_name),'[]'::jsonb) INTO perms FROM instituva_ai_internal.resources;
 SELECT jsonb_agg(jsonb_build_array(code,public.subscription_module_decision(m,code) IS NULL) ORDER BY code) INTO rights
 FROM unnest(ARRAY['dashboard','employee_space','digital_clock','collections','finance','human_resources','inventory','events','forms','instituva_ai','rentals','memberships','ticket_reconciliation','notifications','ushers','maintenance','announcements']) code;
 RETURN ctx||jsonb_build_object('scope_fingerprint',encode(extensions.digest(convert_to(jsonb_build_array(ctx,auth.jwt()->>'session_id',perms,rights,coalesce(public.has_permission('attendance.history.read'),false),coalesce(public.module_profile_allows('administration'),false))::text,'UTF8'),'sha256'),'hex'));
END $$;
REVOKE ALL ON FUNCTION public.instituva_ai_access() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.instituva_ai_access() TO authenticated;

GRANT USAGE ON SCHEMA ai_rollout_private TO instituva_ai_reader;
GRANT EXECUTE ON FUNCTION ai_rollout_private.enforcement_state(),ai_rollout_private.assert_resource(text,uuid,jsonb) TO instituva_ai_reader;
-- Preserve original owner and EXECUTE ACLs; no new table privileges.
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
  IF ai_rollout_private.enforcement_state()<>'prepared' THEN PERFORM ai_rollout_private.assert_resource(v_table,v_museum,v_filters); END IF;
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
 IF ai_rollout_private.enforcement_state()<>'prepared' THEN PERFORM ai_rollout_private.assert_resource('attendance_attempts',v_museum,'[]'::jsonb); END IF;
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
CREATE TABLE ai_rollout_private.fingerprints(signature text PRIMARY KEY,sha256 text NOT NULL);
ALTER TABLE ai_rollout_private.fingerprints ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ai_rollout_private.fingerprints FROM PUBLIC,anon,authenticated;
INSERT INTO ai_rollout_private.fingerprints SELECT s,encode(extensions.digest(convert_to(pg_get_functiondef(s::regprocedure),'UTF8'),'sha256'),'hex') FROM unnest(ARRAY['public.instituva_ai_read(jsonb)','public.instituva_ai_geofence(uuid,timestamptz,timestamptz)']) s;
COMMIT;
