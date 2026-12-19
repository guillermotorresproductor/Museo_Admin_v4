-- Lab only. Persistent settlement identity and explicit review before using original finance RPC.
-- First posting scope is deliberately sale-only; refund/fee accounting remains blocked.
CREATE TABLE ticket_lab.accounts(
 provider text NOT NULL,provider_account text NOT NULL,museum_id uuid NOT NULL REFERENCES public.museums(id),
 enabled boolean NOT NULL DEFAULT false, PRIMARY KEY(provider,provider_account)
);
CREATE TABLE ticket_lab.entitlements(museum_id uuid PRIMARY KEY REFERENCES public.museums(id),enabled boolean NOT NULL);
CREATE TABLE ticket_lab.line_map(museum_id uuid NOT NULL,category text NOT NULL CHECK(category IN ('adult','child','tablet')),budget_line_id uuid NOT NULL REFERENCES public.finance_budget_lines(id),PRIMARY KEY(museum_id,category),UNIQUE(museum_id,budget_line_id));
CREATE TABLE ticket_lab.batches(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),museum_id uuid NOT NULL REFERENCES public.museums(id),provider text NOT NULL,provider_account text NOT NULL,
 settlement_id text NOT NULL,settlement_date date NOT NULL,reported_cents bigint NOT NULL CHECK(reported_cents>0),
 normalized_events jsonb NOT NULL, evidence_sha256 text NOT NULL CHECK(evidence_sha256 ~ '^[0-9a-f]{64}$'),
 UNIQUE(provider,provider_account,settlement_id),FOREIGN KEY(provider,provider_account) REFERENCES ticket_lab.accounts(provider,provider_account)
);
CREATE TABLE ticket_lab.events(
 provider text NOT NULL,provider_account text NOT NULL,event_id text NOT NULL,batch_id uuid NOT NULL REFERENCES ticket_lab.batches(id),
 category text NOT NULL CHECK(category IN ('adult','child','tablet')),amount_cents bigint NOT NULL CHECK(amount_cents BETWEEN 1 AND 1000000000),
 occurred_on date NOT NULL,finance_key uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,PRIMARY KEY(provider,provider_account,event_id)
);
CREATE TABLE ticket_lab.approvals(
 batch_id uuid PRIMARY KEY REFERENCES ticket_lab.batches(id),museum_id uuid NOT NULL REFERENCES public.museums(id),reviewer_id uuid NOT NULL REFERENCES public.profiles(id),
 deposit_reference text NOT NULL, deposit_cents bigint NOT NULL, checked_manual_overlap boolean NOT NULL CHECK(checked_manual_overlap),
 approved_at timestamptz NOT NULL DEFAULT now(),UNIQUE(museum_id,deposit_reference)
);
CREATE TABLE ticket_lab.receipts(batch_id uuid PRIMARY KEY REFERENCES ticket_lab.batches(id),actor_id uuid NOT NULL REFERENCES public.profiles(id),movements jsonb NOT NULL,posted_at timestamptz NOT NULL DEFAULT now());
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['accounts','entitlements','line_map','batches','events','approvals','receipts'] LOOP EXECUTE format('ALTER TABLE ticket_lab.%I ENABLE ROW LEVEL SECURITY',t); END LOOP; END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA ticket_lab FROM PUBLIC,anon,authenticated;
-- This synthetic entitlement row stands in for future approved versioned rights. Original module 'finance' must still permit.
CREATE FUNCTION ticket_lab.scope(p_post boolean) RETURNS uuid LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE m uuid:=public.current_user_museum_id();
BEGIN
 IF auth.uid() IS NULL OR m IS NULL OR public.subscription_module_decision(m,'finance') IS NOT NULL
 OR NOT EXISTS(SELECT 1 FROM ticket_lab.entitlements WHERE museum_id=m AND enabled)
 OR NOT EXISTS(SELECT 1 FROM public.museum_subscriptions WHERE museum_id=m AND status='active' AND plan_code IN ('profesional','empresarial'))
 OR NOT coalesce(public.has_permission('finance.read'),false)
 OR (p_post AND NOT coalesce(public.has_permission('finance.write'),false))
 OR NOT coalesce(public.module_profile_allows('administration'),false)
 THEN RAISE EXCEPTION 'TICKET_FORBIDDEN' USING ERRCODE='42501'; END IF;
 RETURN m;
END $$;
-- No client EXECUTE. In production this boundary needs authenticated provider receipt, validated schema,
-- signed provenance, and provider-account grant. Here only a trusted fixture owner can call it.
CREATE FUNCTION ticket_lab.ingest(p_provider text,p_account text,p_settlement text,p_date date,p_cents bigint,p_events jsonb,p_digest text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE a ticket_lab.accounts; existing ticket_lab.batches; saved ticket_lab.batches; e jsonb; canonical jsonb; total bigint:=0; n integer;
BEGIN
 SELECT * INTO a FROM ticket_lab.accounts WHERE provider=p_provider AND provider_account=p_account AND enabled FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'PROVIDER_NOT_AUTHORIZED'; END IF;
 IF p_settlement IS NULL OR p_settlement !~ '^[A-Za-z0-9_.:-]{1,120}$' OR p_date IS NULL OR p_cents IS NULL OR p_cents<=0 OR p_digest IS NULL OR p_digest !~ '^[0-9a-f]{64}$' OR jsonb_typeof(p_events) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_BATCH'; END IF;
 n:=jsonb_array_length(p_events);
 IF n NOT BETWEEN 1 AND 10000 THEN RAISE EXCEPTION 'INVALID_BATCH'; END IF;
 FOR e IN SELECT value FROM jsonb_array_elements(p_events) LOOP
  IF jsonb_typeof(e) IS DISTINCT FROM 'object' OR NOT(e ?& ARRAY['id','kind','category','amount_cents','occurred_on'])
   OR (e-ARRAY['id','kind','category','amount_cents','occurred_on'])<>'{}'::jsonb
   OR jsonb_typeof(e->'id') IS DISTINCT FROM 'string' OR e->>'id' !~ '^[A-Za-z0-9_.:-]{1,120}$'
   OR e->>'kind' IS DISTINCT FROM 'sale' OR coalesce(e->>'category','') NOT IN ('adult','child','tablet')
   OR jsonb_typeof(e->'amount_cents') IS DISTINCT FROM 'number' OR e->>'amount_cents' !~ '^[1-9][0-9]{0,9}$'
   OR (e->>'amount_cents')::bigint>1000000000 OR coalesce(e->>'occurred_on','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
  THEN RAISE EXCEPTION 'UNSUPPORTED_OR_INVALID_EVENT'; END IF;
  IF (e->>'occurred_on')::date>p_date THEN RAISE EXCEPTION 'INVALID_DATE'; END IF;
  total:=total+(e->>'amount_cents')::bigint;
 END LOOP;
 IF (SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(p_events))<>n THEN RAISE EXCEPTION 'DUPLICATE_EVENT_IN_BATCH'; END IF;
 IF total<>p_cents THEN RAISE EXCEPTION 'SETTLEMENT_MISMATCH'; END IF;
 SELECT jsonb_agg(value ORDER BY value->>'id') INTO canonical FROM jsonb_array_elements(p_events);
 SELECT * INTO existing FROM ticket_lab.batches WHERE provider=p_provider AND provider_account=p_account AND settlement_id=p_settlement;
 IF FOUND THEN
  IF existing.museum_id<>a.museum_id OR existing.settlement_date<>p_date OR existing.reported_cents<>p_cents OR existing.normalized_events<>canonical OR existing.evidence_sha256<>p_digest THEN RAISE EXCEPTION 'SETTLEMENT_CONFLICT'; END IF;
  RETURN jsonb_build_object('id',existing.id,'replayed',true);
 END IF;
 IF EXISTS(SELECT 1 FROM ticket_lab.events v JOIN jsonb_array_elements(canonical) e ON v.event_id=e.value->>'id' WHERE v.provider=p_provider AND v.provider_account=p_account) THEN RAISE EXCEPTION 'EVENT_ALREADY_IMPORTED'; END IF;
 INSERT INTO ticket_lab.batches(museum_id,provider,provider_account,settlement_id,settlement_date,reported_cents,normalized_events,evidence_sha256) VALUES(a.museum_id,p_provider,p_account,p_settlement,p_date,p_cents,canonical,p_digest) RETURNING * INTO saved;
 INSERT INTO ticket_lab.events(provider,provider_account,event_id,batch_id,category,amount_cents,occurred_on) SELECT p_provider,p_account,value->>'id',saved.id,value->>'category',(value->>'amount_cents')::bigint,(value->>'occurred_on')::date FROM jsonb_array_elements(canonical);
 RETURN jsonb_build_object('id',saved.id,'replayed',false);
END $$;
CREATE FUNCTION ticket_lab.approve(p_batch uuid,p_deposit_reference text,p_deposit_cents bigint,p_checked_manual_overlap boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m uuid; b ticket_lab.batches; a ticket_lab.approvals;
BEGIN
 m:=ticket_lab.scope(false);
 SELECT * INTO b FROM ticket_lab.batches WHERE id=p_batch AND museum_id=m FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE='42501'; END IF;
 m:=ticket_lab.scope(false);
 IF p_deposit_reference IS NULL OR p_deposit_reference !~ '^[A-Za-z0-9_.:-]{1,120}$' OR p_deposit_cents IS DISTINCT FROM b.reported_cents OR p_checked_manual_overlap IS DISTINCT FROM true THEN RAISE EXCEPTION 'DEPOSIT_OR_MANUAL_REVIEW_REQUIRED'; END IF;
 SELECT * INTO a FROM ticket_lab.approvals WHERE batch_id=b.id;
 IF FOUND THEN
  IF a.reviewer_id<>auth.uid() OR a.deposit_reference<>p_deposit_reference OR a.deposit_cents<>p_deposit_cents THEN RAISE EXCEPTION 'APPROVAL_CONFLICT'; END IF;
  RETURN jsonb_build_object('id',b.id,'replayed',true);
 END IF;
 INSERT INTO ticket_lab.approvals(batch_id,museum_id,reviewer_id,deposit_reference,deposit_cents,checked_manual_overlap) VALUES(b.id,m,auth.uid(),p_deposit_reference,p_deposit_cents,true);
 RETURN jsonb_build_object('id',b.id,'replayed',false);
END $$;
CREATE FUNCTION ticket_lab.post(p_batch uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m uuid; b ticket_lab.batches; a ticket_lab.approvals; r ticket_lab.receipts; e ticket_lab.events; line uuid; move jsonb; ids jsonb:='[]'::jsonb;
BEGIN
 m:=ticket_lab.scope(true);
 -- Original subscription lock shared with plan/capacity mutations. Provider account and mapping are checked again.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-subscription:'||m::text)::bigint);
 m:=ticket_lab.scope(true);
 SELECT * INTO b FROM ticket_lab.batches WHERE id=p_batch AND museum_id=m FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM ticket_lab.receipts WHERE batch_id=b.id;
 IF FOUND THEN RETURN jsonb_build_object('id',b.id,'replayed',true,'movements',r.movements); END IF;
 SELECT * INTO a FROM ticket_lab.approvals WHERE batch_id=b.id;
 IF NOT FOUND OR a.reviewer_id=auth.uid() OR a.deposit_cents<>b.reported_cents OR NOT a.checked_manual_overlap THEN RAISE EXCEPTION 'INDEPENDENT_APPROVAL_REQUIRED'; END IF;
 PERFORM 1 FROM ticket_lab.accounts WHERE provider=b.provider AND provider_account=b.provider_account AND museum_id=m AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'PROVIDER_NOT_AUTHORIZED'; END IF;
 PERFORM 1 FROM ticket_lab.entitlements WHERE museum_id=m AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'TICKET_FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM ticket_lab.finance_grants WHERE user_id=auth.uid() AND can_review AND can_post FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'TICKET_FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM ticket_lab.finance_grants g JOIN public.profiles p ON p.id=g.user_id WHERE g.user_id=a.reviewer_id AND g.can_review AND p.museum_id=m FOR SHARE OF g,p;
 IF NOT FOUND OR a.museum_id<>m THEN RAISE EXCEPTION 'REVIEW_AUTHORITY_REVOKED'; END IF;
 FOR e IN SELECT * FROM ticket_lab.events WHERE batch_id=b.id ORDER BY event_id LOOP
  SELECT l.id INTO line FROM ticket_lab.line_map map JOIN public.finance_budget_lines l ON l.id=map.budget_line_id AND l.museum_id=map.museum_id WHERE map.museum_id=m AND map.category=e.category AND l.record_type='income' FOR SHARE OF map,l;
  IF NOT FOUND THEN RAISE EXCEPTION 'BUDGET_MAPPING_REQUIRED'; END IF;
  move:=public.post_finance_movement(line,e.occurred_on,e.amount_cents::numeric/100,'Ticket settlement '||b.id::text||' / '||e.event_id,e.finance_key);
  IF move->>'museum_id' IS DISTINCT FROM m::text OR move->>'idempotency_key' IS DISTINCT FROM e.finance_key::text OR move->>'voided_at' IS NOT NULL THEN RAISE EXCEPTION 'FINANCE_RECEIPT_INVALID'; END IF;
  ids:=ids||jsonb_build_array(move->>'id');
 END LOOP;
 IF jsonb_array_length(ids)<>jsonb_array_length(b.normalized_events) THEN RAISE EXCEPTION 'INCOMPLETE_POSTING'; END IF;
 INSERT INTO ticket_lab.receipts(batch_id,actor_id,movements) VALUES(b.id,auth.uid(),ids);
 RETURN jsonb_build_object('id',b.id,'replayed',false,'movements',ids);
END $$;
REVOKE ALL ON FUNCTION ticket_lab.scope(boolean),ticket_lab.ingest(text,text,text,date,bigint,jsonb,text),ticket_lab.approve(uuid,text,bigint,boolean),ticket_lab.post(uuid) FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA ticket_lab TO authenticated;
GRANT EXECUTE ON FUNCTION ticket_lab.approve(uuid,text,bigint,boolean),ticket_lab.post(uuid) TO authenticated;
-- Preserve the original engine rather than replace it. These grants are fixture-only.
REVOKE ALL ON FUNCTION public.finance_movement_require_museum(),public.finance_movement_assert_line(uuid,uuid),public.finance_movement_validate_amount(numeric),public.finance_movement_validate_description(text),public.finance_movement_payload(public.finance_movements,uuid),public.finance_movement_same_economics(public.finance_movements,uuid,date,numeric,text),public.finance_movement_audit(uuid,text,uuid,jsonb,jsonb),public.post_finance_movement(uuid,date,numeric,text,uuid) FROM PUBLIC,anon,authenticated;
INSERT INTO ticket_lab.accounts VALUES('fixture','acct-a','11111111-1111-4111-8111-111111111111',true),('fixture','acct-b','22222222-2222-4222-8222-222222222222',true);
INSERT INTO ticket_lab.entitlements VALUES('11111111-1111-4111-8111-111111111111',true),('22222222-2222-4222-8222-222222222222',true);
INSERT INTO ticket_lab.line_map VALUES('11111111-1111-4111-8111-111111111111','adult','40000000-0000-4000-8000-000000000001'),('11111111-1111-4111-8111-111111111111','child','40000000-0000-4000-8000-000000000002'),('11111111-1111-4111-8111-111111111111','tablet','40000000-0000-4000-8000-000000000003');
