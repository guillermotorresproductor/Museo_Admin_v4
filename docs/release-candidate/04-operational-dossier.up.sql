-- Candidate for the operational database AFTER foundation and contract bridge.
-- No new tables or privileges on business tables. Never run automatically on hosted.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE FUNCTION public.instituva_central_dossier(p_region text,p_institution uuid DEFAULT NULL,p_after uuid DEFAULT NULL,p_code text DEFAULT NULL,p_limit integer DEFAULT 26)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $dossier$
DECLARE m public.museums; s public.museum_subscriptions; b instituva_contract_private.contract_release; perm text; payload jsonb; ver text; modules jsonb; plans jsonb; seats integer; used integer; invoice_status text; evt record;
BEGIN
 IF p_region='directory' THEN
  IF p_institution IS NOT NULL OR p_limit IS NULL OR p_limit NOT BETWEEN 2 AND 51 OR (p_code IS NOT NULL AND p_code !~ '^[A-Z0-9-]{1,40}$') THEN RAISE EXCEPTION 'INVALID_QUERY' USING ERRCODE='22023'; END IF;
  RETURN coalesce((SELECT jsonb_agg(q.payload ORDER BY q.id) FROM (
   SELECT x.id,jsonb_build_object('id',x.id,'code',upper(x.id::text),'name',x.name,'domain',NULL,'country',nullif(x.country,''),'status','unverified') payload
   FROM public.museums x WHERE (p_after IS NULL OR x.id>p_after) AND (p_code IS NULL OR upper(x.id::text)=p_code)
    AND central_private.can_read(x.id,'institution.read') ORDER BY x.id LIMIT p_limit
  ) q),'[]'::jsonb);
 END IF;
 IF p_institution IS NULL OR p_after IS NOT NULL OR p_code IS NOT NULL THEN RAISE EXCEPTION 'INVALID_QUERY' USING ERRCODE='22023'; END IF;
 perm:=CASE p_region WHEN 'general' THEN 'institution.read' WHEN 'capacity' THEN 'institution.read' WHEN 'contract' THEN 'contract.read' WHEN 'features' THEN 'contract.read' WHEN 'review' THEN 'contract.read' WHEN 'billing' THEN 'billing.read' WHEN 'integrations' THEN 'technical.read' WHEN 'audit' THEN 'audit.read' ELSE NULL END;
 IF perm IS NULL THEN RAISE EXCEPTION 'INVALID_QUERY' USING ERRCODE='22023'; END IF;
 IF NOT coalesce(central_private.can_read(p_institution,perm),false) THEN RETURN '[]'::jsonb; END IF;
 SELECT * INTO m FROM public.museums WHERE id=p_institution;
 IF NOT FOUND THEN RETURN '[]'::jsonb; END IF;
 IF p_region='general' THEN
  payload:=jsonb_build_object('id',m.id,'code',upper(m.id::text),'name',m.name,'domain',NULL,'country',nullif(m.country,''),'status','unverified');
 ELSIF p_region='integrations' THEN
  payload:=jsonb_build_object('institution_id',m.id,'ticketing',NULL,'sensors',NULL,'service_status',NULL,'backup_status',NULL);
 ELSIF p_region='audit' THEN
  SELECT e.event_type,e.created_at INTO evt FROM public.subscription_events e WHERE e.museum_id=m.id ORDER BY e.created_at DESC,e.id DESC LIMIT 1;
  payload:=jsonb_build_object('institution_id',m.id,'last_event',evt.event_type,'last_event_at',evt.created_at);
 ELSE
  SELECT * INTO s FROM public.museum_subscriptions WHERE museum_id=m.id;
  IF s.plan_code='empresarial' THEN seats:=s.custom_employee_limit;
  ELSIF s.plan_code IS NOT NULL THEN SELECT employee_limit INTO seats FROM public.subscription_plans WHERE code=s.plan_code; END IF;
  IF p_region='capacity' THEN
   SELECT count(*)::integer INTO used FROM public.employees WHERE museum_id=m.id AND status='activo';
   payload:=jsonb_build_object('institution_id',m.id,'active_employees',used,'employee_limit',seats);
  ELSIF p_region='contract' THEN
   payload:=jsonb_build_object('institution_id',m.id,'plan_code',s.plan_code,'subscription_status',coalesce(s.status,'unsubscribed'),'contract_reference',NULL,'contact_email',NULL,'starts_on',NULL,'ends_on',NULL);
  ELSIF p_region='billing' THEN
   SELECT i.status INTO invoice_status FROM public.subscription_invoices i WHERE i.museum_id=m.id ORDER BY i.issued_on DESC NULLS LAST,i.created_at DESC,i.id DESC LIMIT 1;
   payload:=jsonb_build_object('institution_id',m.id,'monthly_cents',s.monthly_amount_cents,'currency','USD','invoice_status',invoice_status);
  ELSE
   SELECT * INTO b FROM instituva_contract_private.contract_release WHERE museum_id=m.id;
   IF FOUND THEN
    IF b.plan_code IS DISTINCT FROM s.plan_code OR NOT EXISTS(SELECT 1 FROM instituva_contract_private.releases r WHERE r.version=b.version AND r.state IN ('approved','retired')) THEN RAISE EXCEPTION 'CONTRACT_CATALOG_MISMATCH'; END IF;
    ver:=b.version;
    SELECT coalesce(jsonb_agg(pm.module_code ORDER BY pm.module_code),'[]'::jsonb) INTO modules FROM instituva_contract_private.plan_modules pm WHERE pm.version=ver AND pm.plan_code=s.plan_code;
    SELECT jsonb_agg(jsonb_build_object('code',p->>'code','currency','USD','monthly_cents',(p->>'monthlyCents')::integer,'employee_limit',(p->>'employeeLimit')::integer,'module_codes',p->'moduleCodes') ORDER BY p->>'code') INTO plans FROM instituva_contract_private.releases r CROSS JOIN LATERAL jsonb_array_elements(r.manifest_text::jsonb->'plans') p WHERE r.version=ver;
   ELSE
    SELECT CASE WHEN count(*)=1 THEN min(version) END INTO ver FROM public.subscription_catalog_release;
    IF ver IS NULL THEN RAISE EXCEPTION 'CATALOG_UNVERIFIED'; END IF;
    SELECT coalesce(jsonb_agg(pm.module_code ORDER BY pm.module_code),'[]'::jsonb) INTO modules FROM public.subscription_plan_modules pm WHERE pm.plan_code=s.plan_code;
    SELECT jsonb_agg(jsonb_build_object('code',p.code,'currency',p.currency,'monthly_cents',p.monthly_amount_cents,'employee_limit',p.employee_limit,'module_codes',(SELECT coalesce(jsonb_agg(pm.module_code ORDER BY pm.module_code),'[]'::jsonb) FROM public.subscription_plan_modules pm WHERE pm.plan_code=p.code)) ORDER BY p.code) INTO plans FROM public.subscription_plans p;
   END IF;
   IF p_region='features' THEN
    IF s.plan_code IS NULL THEN RETURN '[]'::jsonb; END IF;
    payload:=jsonb_build_object('institution_id',m.id,'catalog_version',ver,'module_codes',modules);
   ELSE
    SELECT count(*)::integer INTO used FROM public.employees WHERE museum_id=m.id AND status='activo';
    -- No authoritative contract/compatibility evidence has been approved. Never infer it.
    payload:=jsonb_build_object('institution_id',m.id,'subscription_status',coalesce(s.status,'unsubscribed'),'plan_code',s.plan_code,'active_employees',used,'employee_limit',seats,'current_modules',modules,'required_modules',NULL,'catalog_version',ver,'catalog_plans',plans,'legacy_compatibility_approved',false,'contract_reviewed',false,'enterprise_contract_verified',false,'enterprise_monthly_cents',NULL,'enterprise_employee_limit',NULL);
   END IF;
  END IF;
 END IF;
 RETURN jsonb_build_array(payload);
END;
$dossier$;
REVOKE ALL ON FUNCTION public.instituva_central_dossier(text,uuid,uuid,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.instituva_central_dossier(text,uuid,uuid,text,integer) TO authenticated;
COMMIT;
