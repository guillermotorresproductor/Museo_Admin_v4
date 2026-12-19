-- Observed production SQL definition only. Disposable fixture, no data.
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
