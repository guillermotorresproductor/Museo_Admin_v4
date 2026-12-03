-- INSTITUVA AI: expose geofence VERDICT only to authorized directors.
-- Zero coordinates, distances, accuracy, raw evidence, write privileges or bypass RLS.
GRANT SELECT (presence_evidence,presence_method) ON public.attendance_attempts TO instituva_ai_reader;

CREATE OR REPLACE FUNCTION public.instituva_ai_geofence(
  p_employee_id uuid,p_from timestamptz,p_until timestamptz
) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $fn$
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
 SELECT p.museum_id,e.access_profile INTO v_museum,v_role
 FROM public.profiles p
 JOIN public.employees e ON e.profile_id=p.id AND e.museum_id=p.museum_id
 WHERE p.id=v_actor AND p.status IN ('active','activo')
   AND e.status='activo'
   AND e.access_profile IN ('administrador_general','director_ejecutivo')
 LIMIT 1;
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
            a.presence_evidence::jsonb->>'geofence_decision'='direct_geofence'
         THEN 'dentro'
       WHEN a.presence_evidence::jsonb->>'geofence_decision' IN (
         'outside_geofence','out_of_geofence','outside')
         THEN 'fuera'
       ELSE 'sin_evidencia_suficiente'
     END
   ) ORDER BY a.occurred_at
 ),'[]'::jsonb)
 INTO v_events
 FROM (
   SELECT occurred_at,requested_event,result,presence_evidence
   FROM public.attendance_attempts
   WHERE museum_id=v_museum AND employee_id=p_employee_id
     AND occurred_at>=p_from AND occurred_at<p_until
   ORDER BY occurred_at,id LIMIT 51
 ) AS a;
 IF jsonb_array_length(v_events)>50
 THEN RAISE EXCEPTION 'INCOMPLETE_QUERY' USING errcode='22023'; END IF;
 RETURN jsonb_build_object('events',v_events);
END
$fn$;
REVOKE ALL ON FUNCTION public.instituva_ai_geofence(uuid,timestamptz,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT CREATE ON SCHEMA public TO instituva_ai_reader;
GRANT instituva_ai_reader TO postgres;
ALTER FUNCTION public.instituva_ai_geofence(uuid,timestamptz,timestamptz)
 OWNER TO instituva_ai_reader;
REVOKE CREATE ON SCHEMA public FROM instituva_ai_reader;
GRANT EXECUTE ON FUNCTION public.instituva_ai_geofence(uuid,timestamptz,timestamptz)
 TO authenticated;
