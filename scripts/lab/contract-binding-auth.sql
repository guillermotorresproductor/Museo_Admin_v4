-- Candidate contractual bridge for disposable integration only. Not a migration.
-- The original subscription RPC remains the sole writer of plan/price/capacity.
CREATE TABLE catalog_lab.binding_approvals(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),museum_id uuid NOT NULL REFERENCES public.museums(id),
 actor_id uuid NOT NULL REFERENCES public.profiles(id),approved_by uuid NOT NULL REFERENCES public.profiles(id),
 expected_updated_at timestamptz NOT NULL,expected_plan text NOT NULL,expected_version text,
 target_version text NOT NULL REFERENCES catalog_lab.releases(version),target_plan text NOT NULL REFERENCES public.subscription_plans(code),
 target_limit integer,target_cents integer,reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),
 valid_until timestamptz NOT NULL,compatibility_verified boolean NOT NULL,contract_verified boolean NOT NULL,billing_verified boolean NOT NULL,
 CHECK(actor_id<>approved_by)
);
CREATE TABLE catalog_lab.binding_receipts(
 request_id uuid PRIMARY KEY,approval_id uuid NOT NULL UNIQUE REFERENCES catalog_lab.binding_approvals(id),
 museum_id uuid NOT NULL,actor_id uuid NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE catalog_lab.transition_permits(
 museum_id uuid PRIMARY KEY,approval_id uuid NOT NULL REFERENCES catalog_lab.binding_approvals(id),
 transaction_id bigint NOT NULL,actor_id uuid NOT NULL
);
ALTER TABLE catalog_lab.binding_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_lab.binding_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_lab.transition_permits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON catalog_lab.binding_approvals,catalog_lab.binding_receipts,catalog_lab.transition_permits FROM PUBLIC,anon,authenticated;
-- A valid signed token is not sufficient after session deletion or expiry.
CREATE FUNCTION catalog_lab.live_actor() RETURNS uuid LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE u uuid:=auth.uid(); sid uuid; exp numeric;
BEGIN
 IF u IS NULL OR auth.jwt()->>'role' IS DISTINCT FROM 'authenticated' OR auth.jwt()->>'aal' IS DISTINCT FROM 'aal2'
 OR coalesce(auth.jwt()->>'is_anonymous','false')<>'false' THEN RAISE EXCEPTION 'SESSION_FORBIDDEN' USING ERRCODE='42501'; END IF;
 BEGIN sid:=(auth.jwt()->>'session_id')::uuid;exp:=(auth.jwt()->>'exp')::numeric; EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'SESSION_FORBIDDEN' USING ERRCODE='42501'; END;
 IF sid IS NULL OR exp IS NULL OR exp<=extract(epoch FROM clock_timestamp())
 OR NOT EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id=sid AND s.user_id=u AND (s.not_after IS NULL OR s.not_after>clock_timestamp()))
 THEN RAISE EXCEPTION 'SESSION_FORBIDDEN' USING ERRCODE='42501'; END IF;
 RETURN u;
END $$;
REVOKE ALL ON FUNCTION catalog_lab.live_actor() FROM PUBLIC,anon,authenticated;
-- Protect bound contracts against direct calls to the old public change RPC.
-- Status changes from billing reconciliation are independent of economic terms.
CREATE FUNCTION catalog_lab.protect_bound_contract() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM catalog_lab.contract_release WHERE museum_id=OLD.museum_id)
 AND (NEW.museum_id,NEW.plan_code,NEW.custom_employee_limit,NEW.monthly_amount_cents,NEW.enforcement)
 IS DISTINCT FROM (OLD.museum_id,OLD.plan_code,OLD.custom_employee_limit,OLD.monthly_amount_cents,OLD.enforcement)
 AND NOT EXISTS(SELECT 1 FROM catalog_lab.transition_permits p WHERE p.museum_id=OLD.museum_id AND p.actor_id=auth.uid() AND p.transaction_id=txid_current())
 THEN RAISE EXCEPTION 'VERSIONED_TRANSITION_REQUIRED' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION catalog_lab.protect_bound_contract() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER lab_protect_bound_contract BEFORE UPDATE ON public.museum_subscriptions FOR EACH ROW EXECUTE FUNCTION catalog_lab.protect_bound_contract();
CREATE FUNCTION catalog_lab.commit_binding(p_approval uuid,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid; m uuid; a catalog_lab.binding_approvals; r catalog_lab.binding_receipts; s public.museum_subscriptions;
 b catalog_lab.contract_release; target catalog_lab.releases; result jsonb; before_value jsonb;
BEGIN
 actor:=catalog_lab.live_actor(); m:=public.current_user_museum_id();
 IF m IS NULL OR p_approval IS NULL OR p_request IS NULL OR public.has_permission('system.configure') IS NOT TRUE THEN RAISE EXCEPTION 'CHANGE_FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-subscription:'||m::text)::bigint);
 IF catalog_lab.live_actor()<>actor OR public.current_user_museum_id() IS DISTINCT FROM m OR public.has_permission('system.configure') IS NOT TRUE THEN RAISE EXCEPTION 'CHANGE_FORBIDDEN' USING ERRCODE='42501'; END IF;
 -- Lock current session and grants in the local authorization fixture.
 PERFORM 1 FROM auth.sessions WHERE id=(auth.jwt()->>'session_id')::uuid AND user_id=actor FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'SESSION_FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM catalog_lab.binding_receipts WHERE request_id=p_request;
 IF FOUND THEN
  IF r.approval_id<>p_approval OR r.museum_id<>m OR r.actor_id<>actor THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT'; END IF;
  RETURN r.result||jsonb_build_object('replayed',true);
 END IF;
 SELECT * INTO a FROM catalog_lab.binding_approvals WHERE id=p_approval AND museum_id=m AND actor_id=actor FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'APPROVAL_REQUIRED' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM catalog_lab.binding_receipts WHERE approval_id=a.id) THEN RAISE EXCEPTION 'APPROVAL_ALREADY_USED'; END IF;
 IF a.valid_until<=clock_timestamp() OR NOT(a.compatibility_verified AND a.contract_verified AND a.billing_verified) THEN RAISE EXCEPTION 'APPROVAL_STALE_OR_UNVERIFIED'; END IF;
 -- Approval issuer is trusted server-side. No client write on approvals.
 PERFORM 1 FROM public.account_test_configure c JOIN public.profiles p ON p.id=c.user_id WHERE c.user_id IN (actor,a.approved_by) AND p.museum_id=m FOR SHARE OF c,p;
 IF (SELECT count(*) FROM public.account_test_configure c JOIN public.profiles p ON p.id=c.user_id WHERE c.user_id IN(actor,a.approved_by) AND p.museum_id=m)<>2 THEN RAISE EXCEPTION 'APPROVAL_AUTHORITY_REVOKED' USING ERRCODE='42501'; END IF;
 SELECT * INTO target FROM catalog_lab.releases WHERE version=a.target_version AND state='approved' FOR SHARE;
 IF NOT FOUND OR NOT catalog_lab.matrix_matches(a.target_version) OR EXISTS(SELECT 1 FROM catalog_lab.plan_modules pm LEFT JOIN catalog_lab.capability_evidence e USING(version,module_code) WHERE pm.version=a.target_version AND e.verified IS DISTINCT FROM true) THEN RAISE EXCEPTION 'RELEASE_NOT_READY'; END IF;
 SELECT * INTO s FROM public.museum_subscriptions WHERE museum_id=m FOR UPDATE;
 IF NOT FOUND OR s.status<>'active' OR s.updated_at IS DISTINCT FROM a.expected_updated_at OR s.plan_code IS DISTINCT FROM a.expected_plan THEN RAISE EXCEPTION 'STALE_SUBSCRIPTION'; END IF;
 SELECT * INTO b FROM catalog_lab.contract_release WHERE museum_id=m FOR UPDATE;
 IF b.version IS DISTINCT FROM a.expected_version THEN RAISE EXCEPTION 'STALE_CONTRACT_VERSION'; END IF;
 before_value:=jsonb_build_object('plan_code',s.plan_code,'catalog_version',b.version,'monthly_amount_cents',s.monthly_amount_cents,'custom_employee_limit',s.custom_employee_limit);
 IF a.target_plan<>'empresarial' AND (a.target_limit IS NOT NULL OR a.target_cents IS NOT NULL) THEN RAISE EXCEPTION 'INVALID_TERMS'; END IF;
 INSERT INTO catalog_lab.transition_permits VALUES(m,a.id,txid_current(),actor);
 PERFORM public.subscription_change_plan(a.target_plan,a.target_limit,a.target_cents,a.reason);
 INSERT INTO catalog_lab.contract_release(museum_id,version,plan_code,approved_at)
 VALUES(m,a.target_version,a.target_plan,clock_timestamp())
 ON CONFLICT(museum_id) DO UPDATE SET version=excluded.version,plan_code=excluded.plan_code,approved_at=excluded.approved_at;
 DELETE FROM catalog_lab.transition_permits WHERE museum_id=m;
 result:=jsonb_build_object('museum_id',m,'plan_code',a.target_plan,'catalog_version',a.target_version,'replayed',false);
 PERFORM public.subscription_write_audit(m,'subscription_contract_binding',s.id,before_value,result||jsonb_build_object('approval_id',a.id,'approved_by',a.approved_by,'request_id',p_request,'reason',a.reason));
 INSERT INTO catalog_lab.binding_receipts(request_id,approval_id,museum_id,actor_id,result) VALUES(p_request,p_approval,m,actor,result);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION catalog_lab.commit_binding(uuid,uuid) FROM PUBLIC,anon,authenticated;
-- Connect existing subscription guards to the versioned decision without changing callers.
-- Preserve the legacy implementation verbatim, except its qualified name.
DO $bridge$
DECLARE original text; versioned text;
BEGIN
 original:=pg_get_functiondef('public.subscription_module_decision(uuid,text)'::regprocedure);
 IF position('CREATE OR REPLACE FUNCTION public.subscription_module_decision(' IN original)<>1 THEN RAISE EXCEPTION 'UNEXPECTED_ORIGINAL_MODULE_DECISION'; END IF;
 EXECUTE replace(original,'CREATE OR REPLACE FUNCTION public.subscription_module_decision(','CREATE OR REPLACE FUNCTION catalog_lab.legacy_module_decision(');
 versioned:=pg_get_functiondef('catalog_lab.module_decision(uuid,text)'::regprocedure);
 IF position('public.subscription_module_decision(p_museum,p_module)' IN versioned)=0 THEN RAISE EXCEPTION 'UNEXPECTED_VERSIONED_FALLBACK'; END IF;
 EXECUTE replace(versioned,'public.subscription_module_decision(p_museum,p_module)','catalog_lab.legacy_module_decision(p_museum,p_module)');
END $bridge$;
REVOKE ALL ON FUNCTION catalog_lab.legacy_module_decision(uuid,text) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.subscription_module_decision(p_museum uuid,p_module text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 -- Newly offered ticket reconciliation has no grandfathered operational right.
 IF p_module='ticket_reconciliation' AND NOT EXISTS(SELECT 1 FROM catalog_lab.contract_release WHERE museum_id=p_museum)
 THEN RETURN 'SUBSCRIPTION_MODULE_BLOCKED'; END IF;
 RETURN catalog_lab.module_decision(p_museum,p_module);
END $$;
REVOKE ALL ON FUNCTION public.subscription_module_decision(uuid,text) FROM PUBLIC,anon,authenticated;

-- Existing direct plan RPC cannot bypass a binding even when economics are unchanged.
-- Preserve every original business check and update; insert the additional guard after the existing lock.
DO $plan_guard$
DECLARE original text; marker text:='  select * into sub from public.museum_subscriptions where museum_id = m for update;';
BEGIN
 original:=pg_get_functiondef('public.subscription_change_plan(text,integer,integer,text)'::regprocedure);
 IF position(marker IN original)=0 THEN RAISE EXCEPTION 'UNEXPECTED_ORIGINAL_PLAN_WRITER'; END IF;
 EXECUTE replace(original,marker,
 '  if exists(select 1 from catalog_lab.contract_release where museum_id=m) and not exists(select 1 from catalog_lab.transition_permits p where p.museum_id=m and p.actor_id=auth.uid() and p.transaction_id=txid_current()) then raise exception ''VERSIONED_TRANSITION_REQUIRED'' using errcode=''42501''; end if;'||chr(10)||marker);
END $plan_guard$;

-- Public wrappers only for this isolated Auth acceptance stack, no exposure of the private schema.
CREATE FUNCTION public.lab_commit_binding(p_approval uuid,p_request uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT catalog_lab.commit_binding(p_approval,p_request) $$;
CREATE FUNCTION public.lab_contract_workspace() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=catalog_lab.live_actor(); m uuid:=public.current_user_museum_id();
BEGIN
 IF m IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('account',catalog_lab.account_projection(),'ai',catalog_lab.ai_projection(),
 'ticket',public.subscription_module_decision(m,'ticket_reconciliation') IS NULL,
 'announcements',public.subscription_module_decision(m,'announcements') IS NULL,
 'ai_entitled',catalog_lab.module_decision(m,'instituva_ai') IS NULL AND EXISTS(SELECT 1 FROM catalog_lab.contract_release WHERE museum_id=m));
END $$;
REVOKE ALL ON FUNCTION public.lab_commit_binding(uuid,uuid),public.lab_contract_workspace() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.lab_commit_binding(uuid,uuid),public.lab_contract_workspace() TO authenticated;
