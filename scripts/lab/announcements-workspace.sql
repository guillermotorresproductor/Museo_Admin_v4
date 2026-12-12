-- Laboratory API projection. Existing authoritative functions perform authorization and writes.
-- No browser-supplied museum ID, no direct table grants.
CREATE FUNCTION module_lab.workspace() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM module_lab.announcement_scope(false);
 RETURN jsonb_build_object('can_publish',coalesce(public.can_publish_institutional_announcement(),false),'notices',module_lab.list(true));
END $$;
REVOKE ALL ON FUNCTION module_lab.workspace() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION module_lab.workspace() TO authenticated;
COMMIT;
