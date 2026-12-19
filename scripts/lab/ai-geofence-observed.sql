-- Observed production definition only, isolated integration. No operational data.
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
