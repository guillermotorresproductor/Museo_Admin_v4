-- Candidate facade over the observed staging RPCs, disposable only.
-- Do not retain two exposed write routes. Direct legacy calls are revoked in this rehearsal.
CREATE TABLE module_lab.announcement_requests(
 museum_id uuid NOT NULL, actor_id uuid NOT NULL, request_id uuid NOT NULL,
 announcement_id uuid NOT NULL REFERENCES public.institutional_announcements(id),
 PRIMARY KEY(museum_id,actor_id,request_id), UNIQUE(announcement_id)
);
ALTER TABLE module_lab.announcement_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON module_lab.announcement_requests FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.publish_institutional_announcement(text,text),public.archive_institutional_announcement(uuid),public.mark_institutional_announcement_read(uuid),public.list_institutional_announcements(boolean),public.can_read_institutional_announcements(),public.can_publish_institutional_announcement(),public.linked_employee_blocks_announcements(),public.eligible_institutional_announcement_recipients(uuid),public.protect_institutional_announcement_mutations(),public.write_institutional_announcement_audit(uuid,uuid,text,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION module_lab.announcement_scope(p_write boolean) RETURNS uuid LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE m uuid:=public.current_user_museum_id();
BEGIN
 IF auth.uid() IS NULL OR m IS NULL OR public.subscription_module_decision(m,'announcements') IS NOT NULL
 OR NOT coalesce(CASE WHEN p_write THEN public.can_publish_institutional_announcement() ELSE public.can_read_institutional_announcements() END,false)
 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 RETURN m;
END $$;
REVOKE ALL ON FUNCTION module_lab.announcement_scope(boolean) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION module_lab.publish(p_title text,p_body text,p_request_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m uuid; actor uuid:=auth.uid(); r public.institutional_announcements; t text:=btrim(coalesce(p_title,'')); b text:=btrim(coalesce(p_body,''));
BEGIN
 m:=module_lab.announcement_scope(true);
 IF p_request_id IS NULL OR length(t) NOT BETWEEN 1 AND 160 OR length(b) NOT BETWEEN 1 AND 10000 THEN RAISE EXCEPTION 'INVALID_ANNOUNCEMENT'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-subscription:'||m::text)::bigint);
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-announcement:'||m::text)::bigint);
 m:=module_lab.announcement_scope(true);
 SELECT a.* INTO r FROM module_lab.announcement_requests q JOIN public.institutional_announcements a ON a.id=q.announcement_id
 WHERE q.museum_id=m AND q.actor_id=actor AND q.request_id=p_request_id;
 IF FOUND THEN
  IF r.title<>t OR r.body<>b THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT'; END IF;
  RETURN jsonb_build_object('id',r.id,'replayed',true);
 END IF;
 r:=public.publish_institutional_announcement(t,b);
 INSERT INTO module_lab.announcement_requests VALUES(m,actor,p_request_id,r.id);
 RETURN jsonb_build_object('id',r.id,'replayed',false);
END $$;
CREATE FUNCTION module_lab.list(p_include_archived boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM module_lab.announcement_scope(false);
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'title',a.title,'body',a.body,'published_at',a.published_at,'status',a.status,'read_at',a.read_at,'can_archive',a.can_archive) ORDER BY a.published_at DESC,a.id)
 FROM public.list_institutional_announcements(false) a WHERE a.status='published' OR (p_include_archived IS TRUE AND a.can_archive)), '[]'::jsonb);
END $$;
CREATE FUNCTION module_lab.archive(p_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m uuid; r public.institutional_announcements;
BEGIN
 m:=module_lab.announcement_scope(true);
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-subscription:'||m::text)::bigint);
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-announcement:'||m::text)::bigint);
 m:=module_lab.announcement_scope(true);
 SELECT * INTO r FROM public.institutional_announcements WHERE id=p_id AND museum_id=m FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE='42501'; END IF;
 IF r.status='archived' THEN RETURN jsonb_build_object('id',r.id,'replayed',true); END IF;
 r:=public.archive_institutional_announcement(p_id);
 RETURN jsonb_build_object('id',r.id,'replayed',false);
END $$;
CREATE FUNCTION module_lab.mark_read(p_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m uuid; r public.institutional_announcement_recipients;
BEGIN
 m:=module_lab.announcement_scope(false);
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-subscription:'||m::text)::bigint);
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-announcement:'||m::text)::bigint);
 m:=module_lab.announcement_scope(false);
 SELECT q.* INTO r FROM public.institutional_announcement_recipients q JOIN public.institutional_announcements a ON a.id=q.announcement_id AND a.museum_id=q.museum_id
 WHERE q.announcement_id=p_id AND q.museum_id=m AND q.recipient_user_id=auth.uid() AND a.status='published' FOR UPDATE OF q;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE='42501'; END IF;
 IF r.read_at IS NOT NULL THEN RETURN jsonb_build_object('id',p_id,'replayed',true); END IF;
 r:=public.mark_institutional_announcement_read(p_id);
 RETURN jsonb_build_object('id',p_id,'replayed',false);
END $$;
REVOKE ALL ON FUNCTION module_lab.publish(text,text,uuid),module_lab.list(boolean),module_lab.archive(uuid),module_lab.mark_read(uuid) FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA module_lab TO authenticated;
GRANT EXECUTE ON FUNCTION module_lab.publish(text,text,uuid),module_lab.list(boolean),module_lab.archive(uuid),module_lab.mark_read(uuid) TO authenticated;
-- No exposed direct tables in the lab. Harden actual staging grants/policies and ownership before real migration.
-- Preserve published content even if a privileged fixture process tries to rewrite it.
CREATE FUNCTION module_lab.immutable_notice() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'ANNOUNCEMENT_IMMUTABLE'; END IF;
 IF (to_jsonb(NEW)-ARRAY['status','updated_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','updated_at'])
 OR NOT(OLD.status='published' AND NEW.status='archived') THEN RAISE EXCEPTION 'ANNOUNCEMENT_IMMUTABLE'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION module_lab.immutable_notice() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER lab_immutable_notice BEFORE UPDATE OR DELETE ON public.institutional_announcements FOR EACH ROW EXECUTE FUNCTION module_lab.immutable_notice();
