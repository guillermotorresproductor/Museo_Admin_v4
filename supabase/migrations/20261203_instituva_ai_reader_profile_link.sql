-- Required solely to verify the active employee's linked profile inside the RPC.
GRANT SELECT (profile_id) ON public.employees TO instituva_ai_reader;
