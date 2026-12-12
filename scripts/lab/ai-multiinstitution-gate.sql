-- Isolated acceptance only. Existing AI reader remains the data authority.
CREATE SCHEMA ai_rollout_private;
REVOKE ALL ON SCHEMA ai_rollout_private FROM PUBLIC,anon,authenticated;
CREATE TABLE ai_rollout_private.institutions(museum_id uuid PRIMARY KEY REFERENCES public.museums(id),mode text NOT NULL CHECK(mode IN ('pilot','contract')),enabled boolean NOT NULL DEFAULT false);
ALTER TABLE ai_rollout_private.institutions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ai_rollout_private.institutions FROM PUBLIC,anon,authenticated;
CREATE FUNCTION ai_rollout_private.access_context() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=auth.uid(); c jsonb:=auth.jwt(); m uuid; r text; s text; support jsonb; rollout ai_rollout_private.institutions;
BEGIN
 IF u IS NULL OR c->>'role' IS DISTINCT FROM 'authenticated' OR c->>'is_anonymous' IS DISTINCT FROM 'false'
 OR coalesce(c->>'session_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 OR coalesce(c->>'exp','') !~ '^[0-9]{1,12}$' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF (c->>'exp')::numeric<=extract(epoch FROM statement_timestamp()) OR NOT EXISTS(SELECT 1 FROM auth.sessions WHERE id=(c->>'session_id')::uuid AND user_id=u AND (not_after IS NULL OR not_after>statement_timestamp())) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 m:=public.current_user_museum_id();
 IF m IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 support:=public.current_support_context();
 IF support->>'id'=u::text AND support->>'museum_id'=m::text AND support->>'role'='instituva_support' AND support->>'status'='active' THEN
  RETURN jsonb_build_object('user_id',u,'museum_id',m,'role','instituva_support','mode','support','read_only',true);
 END IF;
 IF (SELECT count(*) FROM public.employees e JOIN public.profiles p ON p.id=e.profile_id AND p.museum_id=e.museum_id WHERE p.id=u AND p.museum_id=m AND p.status IN ('active','activo') AND e.status='activo' AND e.access_profile IN ('administrador_general','director_ejecutivo','gerente_administrativo','gerente_museografica'))<>1 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT e.access_profile INTO r FROM public.employees e WHERE e.profile_id=u AND e.museum_id=m AND e.status='activo' AND e.access_profile IN ('administrador_general','director_ejecutivo','gerente_administrativo','gerente_museografica');
 SELECT * INTO rollout FROM ai_rollout_private.institutions WHERE museum_id=m AND enabled;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_ENABLED' USING ERRCODE='42501'; END IF;
 IF rollout.mode='contract' AND (NOT EXISTS(SELECT 1 FROM catalog_lab.contract_release WHERE museum_id=m) OR public.subscription_module_decision(m,'instituva_ai') IS NOT NULL) THEN RAISE EXCEPTION 'NOT_ENABLED' USING ERRCODE='42501'; END IF;
 IF rollout.mode='pilot' AND EXISTS(SELECT 1 FROM catalog_lab.contract_release WHERE museum_id=m) AND public.subscription_module_decision(m,'instituva_ai') IS NOT NULL THEN RAISE EXCEPTION 'NOT_ENABLED' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('user_id',u,'museum_id',m,'role',r,'mode',rollout.mode,'contract_bound',EXISTS(SELECT 1 FROM catalog_lab.contract_release WHERE museum_id=m),'read_only',true);
END $$;
REVOKE ALL ON FUNCTION ai_rollout_private.access_context() FROM PUBLIC,anon,authenticated;
-- Every contracted resource is mapped to commercial rights as well as existing RBAC.
CREATE FUNCTION ai_rollout_private.assert_resource(p_table text,p_museum uuid,p_filters jsonb DEFAULT '[]'::jsonb) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE ctx jsonb:=ai_rollout_private.access_context(); codes text[]; scoped_value text; filter_count integer;
BEGIN
 IF ctx->>'museum_id' IS DISTINCT FROM p_museum::text THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF ctx->>'mode'='support' OR (ctx->>'mode'='pilot' AND NOT EXISTS(SELECT 1 FROM catalog_lab.contract_release WHERE museum_id=p_museum)) THEN RETURN; END IF;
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
DECLARE ctx jsonb:=ai_rollout_private.access_context(); m uuid:=(ctx->>'museum_id')::uuid; perms jsonb; rights jsonb;
BEGIN
 SELECT coalesce(jsonb_agg(jsonb_build_array(table_name,coalesce(public.has_permission(permission_code),false),CASE WHEN module_code IS NULL THEN true ELSE coalesce(public.module_profile_allows(module_code),false) END) ORDER BY table_name),'[]'::jsonb) INTO perms FROM instituva_ai_internal.resources;
 SELECT jsonb_agg(jsonb_build_array(code,public.subscription_module_decision(m,code) IS NULL) ORDER BY code) INTO rights
 FROM unnest(ARRAY['dashboard','employee_space','digital_clock','collections','finance','human_resources','inventory','events','forms','instituva_ai','rentals','memberships','ticket_reconciliation','notifications','ushers','maintenance','announcements']) code;
 RETURN ctx||jsonb_build_object('scope_fingerprint',encode(extensions.digest(convert_to(jsonb_build_array(ctx,auth.jwt()->>'session_id',perms,rights,coalesce(public.has_permission('attendance.history.read'),false),coalesce(public.module_profile_allows('administration'),false))::text,'UTF8'),'sha256'),'hex'));
END $$;
REVOKE ALL ON FUNCTION public.instituva_ai_access() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.instituva_ai_access() TO authenticated;
-- Attach the same gate to the actual SQL reader, without changing its allowlist or query construction.
DO $reader$
DECLARE s text; marker text:='  SELECT * INTO v_resource FROM instituva_ai_internal.resources WHERE table_name=v_table;';
BEGIN
 s:=pg_get_functiondef('public.instituva_ai_read(jsonb)'::regprocedure);
 IF position(marker IN s)=0 THEN RAISE EXCEPTION 'READER_SOURCE_DRIFT'; END IF;
 EXECUTE replace(s,marker,'  PERFORM ai_rollout_private.assert_resource(v_table,v_museum,v_filters);'||chr(10)||marker);
END $reader$;
REVOKE ALL ON FUNCTION public.instituva_ai_read(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.instituva_ai_read(jsonb) TO authenticated;
GRANT USAGE ON SCHEMA ai_rollout_private TO instituva_ai_reader;
GRANT EXECUTE ON FUNCTION ai_rollout_private.assert_resource(text,uuid,jsonb) TO instituva_ai_reader;
ALTER FUNCTION public.instituva_ai_read(jsonb) OWNER TO instituva_ai_reader;

-- Geofence is a second direct RPC; enforce the same authority before any location verdict.
DO $geo$
DECLARE s text; marker text:=' IF NOT EXISTS (';
BEGIN
 s:=pg_get_functiondef('public.instituva_ai_geofence(uuid,timestamptz,timestamptz)'::regprocedure);
 IF position(marker IN s)=0 THEN RAISE EXCEPTION 'GEOFENCE_SOURCE_DRIFT'; END IF;
 EXECUTE replace(s,marker,' PERFORM ai_rollout_private.assert_resource(''attendance_attempts'',v_museum,''[]''::jsonb);'||chr(10)||marker);
END $geo$;
REVOKE ALL ON FUNCTION public.instituva_ai_geofence(uuid,timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.instituva_ai_geofence(uuid,timestamptz,timestamptz) TO authenticated;
ALTER FUNCTION public.instituva_ai_geofence(uuid,timestamptz,timestamptz) OWNER TO instituva_ai_reader;
REVOKE CREATE ON SCHEMA public FROM instituva_ai_reader;
REVOKE instituva_ai_reader FROM postgres;
