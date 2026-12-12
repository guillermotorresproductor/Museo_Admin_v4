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
CREATE FUNCTION ai_rollout_private.assert_resource(p_table text,p_museum uuid) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE ctx jsonb:=ai_rollout_private.access_context(); codes text[];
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
 WHEN p_table='app_records' THEN ARRAY['forms']
 ELSE NULL END;
 IF codes IS NULL OR EXISTS(SELECT 1 FROM unnest(codes) code WHERE public.subscription_module_decision(p_museum,code) IS NOT NULL) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
END $$;
REVOKE ALL ON FUNCTION ai_rollout_private.assert_resource(text,uuid) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.instituva_ai_access() RETURNS jsonb LANGUAGE sql SECURITY DEFINER STABLE SET search_path='' AS $$ SELECT ai_rollout_private.access_context() $$;
REVOKE ALL ON FUNCTION public.instituva_ai_access() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.instituva_ai_access() TO authenticated;
-- Attach the same gate to the actual SQL reader, without changing its allowlist or query construction.
DO $reader$
DECLARE s text; marker text:='  SELECT * INTO v_resource FROM instituva_ai_internal.resources WHERE table_name=v_table;';
BEGIN
 s:=pg_get_functiondef('public.instituva_ai_read(jsonb)'::regprocedure);
 IF position(marker IN s)=0 THEN RAISE EXCEPTION 'READER_SOURCE_DRIFT'; END IF;
 EXECUTE replace(s,marker,'  PERFORM ai_rollout_private.assert_resource(v_table,v_museum);'||chr(10)||marker);
END $reader$;
REVOKE ALL ON FUNCTION public.instituva_ai_read(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.instituva_ai_read(jsonb) TO authenticated;
GRANT USAGE ON SCHEMA ai_rollout_private TO instituva_ai_reader;
GRANT EXECUTE ON FUNCTION ai_rollout_private.assert_resource(text,uuid) TO instituva_ai_reader;
ALTER FUNCTION public.instituva_ai_read(jsonb) OWNER TO instituva_ai_reader;
