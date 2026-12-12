-- Laboratory only: not a migration, not imported by runtime, no exposed RPC.
-- Execute only after the existing incremental synthetic fixture.
BEGIN;
DO $$ BEGIN
 IF current_database()<>'account_incremental_synthetic' OR (SELECT count(*) FROM public.museums)<>2
 OR to_regclass('public.account_test_configure') IS NULL THEN RAISE EXCEPTION 'REFUSE_NON_SYNTHETIC_DATABASE'; END IF;
END $$;
CREATE SCHEMA catalog_lab;
REVOKE ALL ON SCHEMA catalog_lab FROM PUBLIC,anon,authenticated;
CREATE TABLE catalog_lab.releases(
 version text PRIMARY KEY, state text NOT NULL CHECK(state IN ('candidate','approved','retired')),
 manifest_text text NOT NULL, manifest_sha256 text NOT NULL CHECK(manifest_sha256=encode(extensions.digest(convert_to(manifest_text,'UTF8'),'sha256'),'hex')),
 CHECK((manifest_text::jsonb->>'version')=version), CHECK((manifest_text::jsonb->>'currency')='USD')
);
CREATE TABLE catalog_lab.plan_modules(
 version text REFERENCES catalog_lab.releases(version), plan_code text REFERENCES public.subscription_plans(code),
 module_code text NOT NULL, PRIMARY KEY(version,plan_code,module_code)
);
CREATE TABLE catalog_lab.contract_release(
 museum_id uuid PRIMARY KEY REFERENCES public.museums(id), version text NOT NULL REFERENCES catalog_lab.releases(version),
 plan_code text NOT NULL REFERENCES public.subscription_plans(code), approved_at timestamptz NOT NULL
);
CREATE TABLE catalog_lab.capability_evidence(
 version text REFERENCES catalog_lab.releases(version), module_code text, verified boolean NOT NULL DEFAULT false,
 PRIMARY KEY(version,module_code)
);
ALTER TABLE catalog_lab.releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_lab.plan_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_lab.contract_release ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_lab.capability_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA catalog_lab FROM PUBLIC,anon,authenticated;
-- Internal decision only. No SECURITY DEFINER and no user-facing API.
-- Existing legacy paths unchanged. Explicit binding cannot fall back to a newer grant.
CREATE FUNCTION catalog_lab.module_decision(p_museum uuid,p_module text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE s public.museum_subscriptions; b catalog_lab.contract_release;
BEGIN
 IF p_museum IS NULL OR p_module IS NULL OR btrim(p_module)='' THEN RETURN 'SUBSCRIPTION_MODULE_BLOCKED'; END IF;
 SELECT * INTO b FROM catalog_lab.contract_release WHERE museum_id=p_museum;
 IF NOT FOUND THEN RETURN public.subscription_module_decision(p_museum,p_module); END IF;
 SELECT * INTO s FROM public.museum_subscriptions WHERE museum_id=p_museum;
 IF NOT FOUND OR s.status<>'active' OR s.plan_code IS DISTINCT FROM b.plan_code THEN RETURN 'SUBSCRIPTION_MODULE_BLOCKED'; END IF;
 IF NOT EXISTS(SELECT 1 FROM catalog_lab.releases r WHERE r.version=b.version AND r.state IN ('approved','retired')) THEN RETURN 'SUBSCRIPTION_MODULE_BLOCKED'; END IF;
 IF EXISTS(SELECT 1 FROM catalog_lab.plan_modules m JOIN catalog_lab.capability_evidence e USING(version,module_code)
 WHERE m.version=b.version AND m.plan_code=b.plan_code AND m.module_code=p_module AND e.verified)
 THEN RETURN NULL; END IF;
 RETURN 'SUBSCRIPTION_MODULE_BLOCKED';
END $$;
REVOKE ALL ON FUNCTION catalog_lab.module_decision(uuid,text) FROM PUBLIC,anon,authenticated;
-- Exact relational equality with pinned manifest; no partial release.
CREATE FUNCTION catalog_lab.matrix_matches(p_version text)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 WITH manifest AS (SELECT manifest_text::jsonb AS payload FROM catalog_lab.releases WHERE version=p_version),
 expected AS (
 SELECT p->>'code' AS plan_code,m AS module_code
 FROM manifest CROSS JOIN LATERAL jsonb_array_elements(payload->'plans') p
 CROSS JOIN LATERAL jsonb_array_elements_text(p->'moduleCodes') m
 ), actual AS (SELECT plan_code,module_code FROM catalog_lab.plan_modules WHERE version=p_version)
 SELECT EXISTS(SELECT 1 FROM manifest)
 AND (SELECT count(*) FROM expected)=44
 AND (SELECT count(*) FROM actual)=44
 AND NOT EXISTS((SELECT * FROM expected EXCEPT SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected))
 AND NOT EXISTS(
 SELECT 1 FROM manifest CROSS JOIN LATERAL jsonb_array_elements(payload->'plans') p
 LEFT JOIN public.subscription_plans live ON live.code=p->>'code'
 WHERE live.code IS NULL OR live.currency IS DISTINCT FROM 'USD'
 OR live.monthly_amount_cents IS DISTINCT FROM (p->>'monthlyCents')::integer
 OR live.employee_limit IS DISTINCT FROM (p->>'employeeLimit')::integer
 )
$$;
REVOKE ALL ON FUNCTION catalog_lab.matrix_matches(text) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION catalog_lab.release_ready(p_version text)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM catalog_lab.releases WHERE version=p_version AND state='candidate')
 AND catalog_lab.matrix_matches(p_version)
 AND NOT EXISTS(SELECT 1 FROM catalog_lab.plan_modules m LEFT JOIN catalog_lab.capability_evidence e USING(version,module_code)
 WHERE m.version=p_version AND e.verified IS DISTINCT FROM true)
 AND NOT EXISTS(SELECT 1 FROM catalog_lab.capability_evidence e WHERE e.version=p_version
 AND NOT EXISTS(SELECT 1 FROM catalog_lab.plan_modules m WHERE m.version=e.version AND m.module_code=e.module_code))
$$;
REVOKE ALL ON FUNCTION catalog_lab.release_ready(text) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION catalog_lab.release_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'RELEASE_IMMUTABLE'; END IF;
 IF TG_OP='INSERT' THEN
   IF NEW.state<>'candidate' THEN RAISE EXCEPTION 'RELEASE_APPROVAL_REQUIRED'; END IF;
   RETURN NEW;
 END IF;
 IF NEW.version IS DISTINCT FROM OLD.version OR NEW.manifest_text IS DISTINCT FROM OLD.manifest_text
 OR NEW.manifest_sha256 IS DISTINCT FROM OLD.manifest_sha256 THEN RAISE EXCEPTION 'RELEASE_IMMUTABLE'; END IF;
 IF NEW.state=OLD.state THEN RETURN NEW; END IF;
 IF OLD.state='candidate' AND NEW.state='approved' AND catalog_lab.release_ready(OLD.version) THEN RETURN NEW; END IF;
 IF OLD.state='approved' AND NEW.state='retired' THEN RETURN NEW; END IF;
 RAISE EXCEPTION 'RELEASE_TRANSITION_BLOCKED';
END $$;
CREATE TRIGGER release_guard BEFORE INSERT OR UPDATE OR DELETE ON catalog_lab.releases FOR EACH ROW EXECUTE FUNCTION catalog_lab.release_guard();
CREATE FUNCTION catalog_lab.matrix_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v text; st text;
BEGIN
 IF TG_OP='UPDATE' AND NEW.version IS DISTINCT FROM OLD.version THEN RAISE EXCEPTION 'RELEASE_IMMUTABLE'; END IF;
 v:=CASE WHEN TG_OP='DELETE' THEN OLD.version ELSE NEW.version END;
 SELECT state INTO st FROM catalog_lab.releases WHERE version=v FOR UPDATE;
 IF st IS DISTINCT FROM 'candidate' THEN RAISE EXCEPTION 'RELEASE_IMMUTABLE'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER matrix_guard BEFORE INSERT OR UPDATE OR DELETE ON catalog_lab.plan_modules FOR EACH ROW EXECUTE FUNCTION catalog_lab.matrix_guard();
-- Serialize readiness evidence changes with approval on the release row.
-- Operational capability loss is independent from immutable contractual rights.
CREATE FUNCTION catalog_lab.evidence_lock()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v text;
BEGIN
 IF TG_OP='UPDATE' AND (NEW.version IS DISTINCT FROM OLD.version OR NEW.module_code IS DISTINCT FROM OLD.module_code) THEN RAISE EXCEPTION 'EVIDENCE_IDENTITY_IMMUTABLE'; END IF;
 v:=CASE WHEN TG_OP='DELETE' THEN OLD.version ELSE NEW.version END;
 PERFORM 1 FROM catalog_lab.releases WHERE version=v FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'UNKNOWN_RELEASE'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER evidence_lock BEFORE INSERT OR UPDATE OR DELETE ON catalog_lab.capability_evidence FOR EACH ROW EXECUTE FUNCTION catalog_lab.evidence_lock();
REVOKE ALL ON FUNCTION catalog_lab.evidence_lock() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION catalog_lab.release_guard(),catalog_lab.matrix_guard() FROM PUBLIC,anon,authenticated;

-- Both projections derive one exact contractual catalogue; no mutation or new grants.
-- Existing RPCs provide authorization, disclosure, billing and language, not browser claims.
CREATE FUNCTION catalog_lab.contract_catalog()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE m uuid:=public.current_user_museum_id(); b catalog_lab.contract_release; s public.museum_subscriptions; payload jsonb; result jsonb;
BEGIN
 IF m IS NULL OR auth.uid() IS NULL THEN RAISE EXCEPTION 'SUBSCRIPTION_FORBIDDEN'; END IF;
 SELECT * INTO b FROM catalog_lab.contract_release WHERE museum_id=m;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO s FROM public.museum_subscriptions WHERE museum_id=m;
 IF NOT FOUND OR s.status<>'active' OR s.plan_code IS DISTINCT FROM b.plan_code THEN RAISE EXCEPTION 'CONTRACT_CATALOG_MISMATCH'; END IF;
 SELECT manifest_text::jsonb INTO payload FROM catalog_lab.releases WHERE version=b.version AND state IN ('approved','retired');
 IF NOT FOUND OR NOT catalog_lab.matrix_matches(b.version) THEN RAISE EXCEPTION 'CONTRACT_CATALOG_MISMATCH'; END IF;
 SELECT jsonb_agg(jsonb_build_object('code',p->>'code','display_name',p->>'name','monthly_amount_cents',(p->>'monthlyCents')::integer,'employee_limit',(p->>'employeeLimit')::integer,'currency','USD','modules',p->'moduleCodes') ORDER BY (p->>'monthlyCents')::integer)
 INTO result FROM jsonb_array_elements(payload->'plans') p;
 RETURN jsonb_build_object('catalog_version',b.version,'catalog',result);
END $$;
CREATE FUNCTION catalog_lab.account_projection() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE old_context jsonb:=public.subscription_snapshot(); newer jsonb:=catalog_lab.contract_catalog();
BEGIN RETURN old_context||coalesce(newer,'{}'::jsonb); END $$;
CREATE FUNCTION catalog_lab.ai_projection() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE old_context jsonb:=public.instituva_ai_account_context(); newer jsonb:=catalog_lab.contract_catalog(); plans jsonb;
BEGIN
 IF newer IS NULL THEN RETURN old_context; END IF;
 SELECT jsonb_agg(p-'display_name'-'currency' ORDER BY (p->>'monthly_amount_cents')::integer) INTO plans FROM jsonb_array_elements(newer->'catalog') p;
 RETURN old_context||jsonb_build_object('catalog_version',newer->>'catalog_version','plans',plans);
END $$;
REVOKE ALL ON FUNCTION catalog_lab.contract_catalog(),catalog_lab.account_projection(),catalog_lab.ai_projection() FROM PUBLIC,anon,authenticated;
