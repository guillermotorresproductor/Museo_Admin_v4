-- Laboratory API projection. Existing authoritative functions perform authorization and writes.
-- No browser-supplied museum ID, no direct table grants.
CREATE FUNCTION module_lab.workspace() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM module_lab.announcement_scope(false);
 RETURN jsonb_build_object('can_publish',coalesce(public.can_publish_institutional_announcement(),false),'notices',coalesce((SELECT jsonb_agg(n.value||jsonb_build_object('can_mark_read',EXISTS(SELECT 1 FROM public.institutional_announcement_recipients r WHERE r.announcement_id=(n.value->>'id')::uuid AND r.museum_id=public.current_user_museum_id() AND r.recipient_user_id=auth.uid())) ORDER BY n.ordinality) FROM jsonb_array_elements(module_lab.list(true)) WITH ORDINALITY n(value,ordinality)), '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION module_lab.workspace() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION module_lab.workspace() TO authenticated;
COMMIT;
