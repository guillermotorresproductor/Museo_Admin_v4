-- Disposable local integration: use CENTRAL kernel and existing versioned transaction, never impersonate a museum profile.
ALTER TABLE catalog_lab.binding_approvals DROP CONSTRAINT binding_approvals_actor_id_fkey,DROP CONSTRAINT binding_approvals_approved_by_fkey;
ALTER TABLE catalog_lab.binding_approvals ADD FOREIGN KEY(actor_id) REFERENCES auth.users(id),ADD FOREIGN KEY(approved_by) REFERENCES auth.users(id),ADD COLUMN central_authority boolean NOT NULL DEFAULT false;
CREATE TABLE central_private.binding_grants(user_id uuid REFERENCES central_private.staff(user_id),institution_id uuid REFERENCES public.museums(id),active boolean NOT NULL DEFAULT false,PRIMARY KEY(user_id,institution_id));
ALTER TABLE central_private.binding_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON central_private.binding_grants FROM PUBLIC,anon,authenticated;
CREATE FUNCTION catalog_lab.binding_authorized(m uuid,p_central boolean) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT CASE WHEN p_central THEN central_private.can_read(m,'audit.read') AND EXISTS(SELECT 1 FROM central_private.binding_grants g WHERE g.user_id=auth.uid() AND g.institution_id=m AND g.active)
 ELSE public.current_user_museum_id()=m AND public.has_permission('system.configure') IS TRUE END
$$;
REVOKE ALL ON FUNCTION catalog_lab.binding_authorized(uuid,boolean) FROM PUBLIC,anon,authenticated;
-- Keep both original museum-profile foreign keys. CENTRAL actors have separate typed references.
ALTER TABLE public.subscription_events ADD COLUMN central_actor_id uuid REFERENCES central_private.staff(user_id) ON DELETE RESTRICT,
 ADD CHECK(actor_id IS NULL OR central_actor_id IS NULL);
ALTER TABLE public.audit_logs ADD COLUMN central_actor_id uuid REFERENCES central_private.staff(user_id) ON DELETE RESTRICT,
 ADD CHECK(user_id IS NULL OR central_actor_id IS NULL);
-- Reproduce production audit FK in the reduced fixture.
ALTER TABLE public.audit_logs ADD FOREIGN KEY(user_id) REFERENCES public.profiles(id);
CREATE FUNCTION catalog_lab.attribute_central_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid();
BEGIN
 IF EXISTS(SELECT 1 FROM catalog_lab.transition_permits p JOIN catalog_lab.binding_approvals a ON a.id=p.approval_id WHERE p.museum_id=NEW.museum_id AND p.actor_id=actor AND p.transaction_id=txid_current() AND a.central_authority)
 THEN
  IF TG_TABLE_NAME='subscription_events' THEN
   IF NEW.actor_id IS DISTINCT FROM actor OR NEW.event_type<>'plan_change' THEN RAISE EXCEPTION 'INVALID_CENTRAL_AUDIT'; END IF;
   NEW.central_actor_id:=actor; NEW.actor_id:=NULL;
  ELSE
   IF NEW.user_id IS DISTINCT FROM actor OR NEW.table_name<>'museum_subscriptions' OR NEW.action NOT IN ('subscription_plan_change','subscription_contract_binding') THEN RAISE EXCEPTION 'INVALID_CENTRAL_AUDIT'; END IF;
   NEW.central_actor_id:=actor; NEW.user_id:=NULL;
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION catalog_lab.attribute_central_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER lab_central_subscription_actor BEFORE INSERT ON public.subscription_events FOR EACH ROW EXECUTE FUNCTION catalog_lab.attribute_central_event();
CREATE TRIGGER lab_central_audit_actor BEFORE INSERT ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION catalog_lab.attribute_central_event();

-- Extract one shared plan writer from original RPC; preserve capacity, price, compatibility and audit logic.
DO $core$
DECLARE s text; oldguard text:='  if m is null or public.has_permission(''system.configure'') is not true then'; oldname text:='CREATE OR REPLACE FUNCTION public.subscription_change_plan('; olddecl text:='  m uuid := public.current_user_museum_id();';
BEGIN
 s:=pg_get_functiondef('public.subscription_change_plan(text,integer,integer,text)'::regprocedure);
 IF position(oldname IN s)<>1 OR position(oldguard IN s)=0 OR position(olddecl IN s)=0 OR position('return public.subscription_snapshot();' IN s)=0 THEN RAISE EXCEPTION 'ORIGINAL_WRITER_DRIFT'; END IF;
 s:=replace(s,oldname,'CREATE OR REPLACE FUNCTION catalog_lab.apply_plan_core(p_museum uuid, ');
 s:=replace(s,olddecl,'  m uuid := p_museum;');
 s:=replace(s,oldguard,'  if m is null or auth.uid() is null then');
 s:=replace(s,'return public.subscription_snapshot();','return to_jsonb(saved);');
 EXECUTE s;
END $core$;
REVOKE ALL ON FUNCTION catalog_lab.apply_plan_core(uuid,text,integer,integer,text) FROM PUBLIC,anon,authenticated;
-- Old public route still uses the same core. Bound terms require transition permit in core.
CREATE OR REPLACE FUNCTION public.subscription_change_plan(p_plan_code text,p_custom_employee_limit integer,p_custom_monthly_cents integer,p_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m uuid:=public.current_user_museum_id();
BEGIN
 IF m IS NULL OR public.has_permission('system.configure') IS NOT TRUE THEN RAISE EXCEPTION 'SUBSCRIPTION_FORBIDDEN' USING errcode='42501'; END IF;
 PERFORM catalog_lab.apply_plan_core(m,p_plan_code,p_custom_employee_limit,p_custom_monthly_cents,p_reason);
 RETURN public.subscription_snapshot();
END $$;
CREATE FUNCTION catalog_lab.commit_binding_scoped(p_museum uuid,p_approval uuid,p_request uuid,p_central boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid; m uuid; a catalog_lab.binding_approvals; r catalog_lab.binding_receipts; s public.museum_subscriptions;
 b catalog_lab.contract_release; target catalog_lab.releases; result jsonb; before_value jsonb;
BEGIN
 actor:=catalog_lab.live_actor(); m:=p_museum;
 IF m IS NULL OR p_approval IS NULL OR p_request IS NULL OR catalog_lab.binding_authorized(m,p_central) IS DISTINCT FROM true THEN RAISE EXCEPTION 'CHANGE_FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-subscription:'||m::text)::bigint);
 IF catalog_lab.live_actor()<>actor OR catalog_lab.binding_authorized(m,p_central) IS DISTINCT FROM true THEN RAISE EXCEPTION 'CHANGE_FORBIDDEN' USING ERRCODE='42501'; END IF;
 -- Lock current session and grants in the local authorization fixture.
 PERFORM 1 FROM auth.sessions WHERE id=(auth.jwt()->>'session_id')::uuid AND user_id=actor FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'SESSION_FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_central THEN
  PERFORM 1 FROM central_private.staff st JOIN central_private.institution_grants g ON g.user_id=st.user_id JOIN central_private.binding_grants w ON w.user_id=st.user_id AND w.institution_id=g.institution_id WHERE st.user_id=actor AND st.active AND g.institution_id=m AND g.central_role='ceo' AND g.active AND w.active FOR SHARE OF st,g,w;
  IF NOT FOUND THEN RAISE EXCEPTION 'CHANGE_FORBIDDEN' USING errcode='42501'; END IF;
 END IF;
 SELECT * INTO r FROM catalog_lab.binding_receipts WHERE request_id=p_request;
 IF FOUND THEN
  IF r.approval_id<>p_approval OR r.museum_id<>m OR r.actor_id<>actor THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT'; END IF;
  RETURN r.result||jsonb_build_object('replayed',true);
 END IF;
 SELECT * INTO a FROM catalog_lab.binding_approvals WHERE id=p_approval AND museum_id=m AND actor_id=actor AND central_authority=p_central FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'APPROVAL_REQUIRED' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM catalog_lab.binding_receipts WHERE approval_id=a.id) THEN RAISE EXCEPTION 'APPROVAL_ALREADY_USED'; END IF;
 IF a.valid_until<=clock_timestamp() OR NOT(a.compatibility_verified AND a.contract_verified AND a.billing_verified) THEN RAISE EXCEPTION 'APPROVAL_STALE_OR_UNVERIFIED'; END IF;
 -- Approval issuer is trusted server-side. No client write on approvals.
 IF p_central THEN
  PERFORM 1 FROM central_private.staff st JOIN central_private.institution_grants g ON g.user_id=st.user_id JOIN central_private.binding_grants w ON w.user_id=st.user_id AND w.institution_id=g.institution_id
    WHERE st.user_id IN(actor,a.approved_by) AND st.active AND g.institution_id=m AND g.central_role='ceo' AND g.active AND w.active FOR SHARE OF st,g,w;
  IF (SELECT count(*) FROM central_private.staff st JOIN central_private.institution_grants g ON g.user_id=st.user_id JOIN central_private.binding_grants w ON w.user_id=st.user_id AND w.institution_id=g.institution_id WHERE st.user_id IN(actor,a.approved_by) AND st.active AND g.institution_id=m AND g.central_role='ceo' AND g.active AND w.active)<>2 THEN RAISE EXCEPTION 'APPROVAL_AUTHORITY_REVOKED' USING errcode='42501'; END IF;
 ELSE
 PERFORM 1 FROM public.account_test_configure c JOIN public.profiles p ON p.id=c.user_id WHERE c.user_id IN (actor,a.approved_by) AND p.museum_id=m FOR SHARE OF c,p;
 IF (SELECT count(*) FROM public.account_test_configure c JOIN public.profiles p ON p.id=c.user_id WHERE c.user_id IN(actor,a.approved_by) AND p.museum_id=m)<>2 THEN RAISE EXCEPTION 'APPROVAL_AUTHORITY_REVOKED' USING ERRCODE='42501'; END IF;
 END IF;
 SELECT * INTO target FROM catalog_lab.releases WHERE version=a.target_version AND state='approved' FOR SHARE;
 IF NOT FOUND OR NOT catalog_lab.matrix_matches(a.target_version) OR EXISTS(SELECT 1 FROM catalog_lab.plan_modules pm LEFT JOIN catalog_lab.capability_evidence e USING(version,module_code) WHERE pm.version=a.target_version AND e.verified IS DISTINCT FROM true) THEN RAISE EXCEPTION 'RELEASE_NOT_READY'; END IF;
 SELECT * INTO s FROM public.museum_subscriptions WHERE museum_id=m FOR UPDATE;
 IF NOT FOUND OR s.status<>'active' OR s.updated_at IS DISTINCT FROM a.expected_updated_at OR s.plan_code IS DISTINCT FROM a.expected_plan THEN RAISE EXCEPTION 'STALE_SUBSCRIPTION'; END IF;
 SELECT * INTO b FROM catalog_lab.contract_release WHERE museum_id=m FOR UPDATE;
 IF b.version IS DISTINCT FROM a.expected_version THEN RAISE EXCEPTION 'STALE_CONTRACT_VERSION'; END IF;
 before_value:=jsonb_build_object('plan_code',s.plan_code,'catalog_version',b.version,'monthly_amount_cents',s.monthly_amount_cents,'custom_employee_limit',s.custom_employee_limit);
 IF a.target_plan<>'empresarial' AND (a.target_limit IS NOT NULL OR a.target_cents IS NOT NULL) THEN RAISE EXCEPTION 'INVALID_TERMS'; END IF;
 INSERT INTO catalog_lab.transition_permits VALUES(m,a.id,txid_current(),actor);
 PERFORM catalog_lab.apply_plan_core(m,a.target_plan,a.target_limit,a.target_cents,a.reason);
 INSERT INTO catalog_lab.contract_release(museum_id,version,plan_code,approved_at)
 VALUES(m,a.target_version,a.target_plan,clock_timestamp())
 ON CONFLICT(museum_id) DO UPDATE SET version=excluded.version,plan_code=excluded.plan_code,approved_at=excluded.approved_at;
 result:=jsonb_build_object('museum_id',m,'plan_code',a.target_plan,'catalog_version',a.target_version,'replayed',false);
 PERFORM public.subscription_write_audit(m,'subscription_contract_binding',s.id,before_value,result||jsonb_build_object('approval_id',a.id,'approved_by',a.approved_by,'request_id',p_request,'reason',a.reason));
 DELETE FROM catalog_lab.transition_permits WHERE museum_id=m;
 INSERT INTO catalog_lab.binding_receipts(request_id,approval_id,museum_id,actor_id,result) VALUES(p_request,p_approval,m,actor,result);
 RETURN result;
END $$;

REVOKE ALL ON FUNCTION catalog_lab.commit_binding_scoped(uuid,uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION catalog_lab.commit_binding(p_approval uuid,p_request uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT catalog_lab.commit_binding_scoped(public.current_user_museum_id(),p_approval,p_request,false) $$;
CREATE FUNCTION public.lab_central_commit(p_institution uuid,p_approval uuid,p_request uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT catalog_lab.commit_binding_scoped(p_institution,p_approval,p_request,true) $$;
REVOKE ALL ON FUNCTION public.lab_central_commit(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.lab_central_commit(uuid,uuid,uuid) TO authenticated;
