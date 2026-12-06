-- The read-only role may resolve the authenticated technician's assignment.
grant execute on function public.current_support_context() to instituva_ai_reader;

-- Preserve each deployed reader's existing catalog, filters, ownership and grants.
do $migration$
declare
  target regprocedure;
  original text;
  revised text;
  first_guard text;
  last_guard text;
  start_at integer;
  end_at integer;
begin
  foreach target in array array['public.instituva_ai_read(jsonb)'::regprocedure,
      'public.instituva_ai_geofence(uuid,timestamptz,timestamptz)'::regprocedure] loop
    original := pg_get_functiondef(target);
    if target = 'public.instituva_ai_read(jsonb)'::regprocedure then
      first_guard := 'IF (SELECT count(*) FROM public.employees';
      last_guard := 'IF v_museum IS NULL OR v_museum IS DISTINCT';
    else
      first_guard := 'SELECT p.museum_id,e.access_profile INTO v_museum,v_role';
      last_guard := 'IF v_museum IS NULL OR v_role IS NULL';
    end if;
    start_at := strpos(original,first_guard);
    end_at := strpos(original,last_guard);
    if start_at = 0 or end_at <= start_at then
      raise exception 'Unexpected AI reader definition: %',target;
    end if;
    revised := left(original,start_at-1) || $branch$
      select (ctx->>'museum_id')::uuid,ctx->>'role' into v_museum,v_role
        from (select public.current_support_context() as ctx) s
       where ctx->>'id'=v_actor::text and ctx->>'role'='instituva_support' and ctx->>'status'='active';
      if not found then
$branch$ || substring(original from start_at for end_at-start_at) || E'\n end if;\n ' || substring(original from end_at);
    if target = 'public.instituva_ai_read(jsonb)'::regprocedure then
      if strpos(revised,'v_role NOT IN (''administrador_general'',''director_ejecutivo'')')=0 then
        raise exception 'Unexpected sensitive resource guard';
      end if;
      revised := replace(revised,'v_role NOT IN (''administrador_general'',''director_ejecutivo'')',
        'v_role NOT IN (''administrador_general'',''director_ejecutivo'',''instituva_support'')');
    end if;
    execute revised;
  end loop;
end
$migration$;
