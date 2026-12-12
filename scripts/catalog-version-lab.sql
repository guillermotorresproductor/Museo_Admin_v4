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
 version text PRIMARY KEY, state text NOT NULL CHECK(state IN ('candidate','approved','retired'))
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
-- Release activation is deliberately unavailable when any offering lacks verified evidence.
CREATE FUNCTION catalog_lab.release_ready(p_version text)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM catalog_lab.releases WHERE version=p_version AND state='candidate')
 AND EXISTS(SELECT 1 FROM catalog_lab.plan_modules WHERE version=p_version)
 AND NOT EXISTS(SELECT 1 FROM catalog_lab.plan_modules m LEFT JOIN catalog_lab.capability_evidence e USING(version,module_code)
 WHERE m.version=p_version AND e.verified IS DISTINCT FROM true)
$$;
REVOKE ALL ON FUNCTION catalog_lab.release_ready(text) FROM PUBLIC,anon,authenticated;
