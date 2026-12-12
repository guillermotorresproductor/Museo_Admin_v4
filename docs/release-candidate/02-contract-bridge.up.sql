-- REVIEW CANDIDATE: install the tested CENTRAL binding model without activating it.
-- Requires 01-foundation. No real authority, approval, contract or billing change is seeded.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
DO $$ BEGIN
 IF to_regnamespace('instituva_contract_private') IS NULL OR to_regnamespace('central_private') IS NULL
 OR to_regclass('central_private.binding_grants') IS NOT NULL OR to_regprocedure('public.instituva_central_contract_authorization(uuid,text)') IS NOT NULL
 OR to_regprocedure('public.instituva_central_commit_contract(uuid,uuid,uuid)') IS NOT NULL THEN RAISE EXCEPTION 'BRIDGE_PRECONDITION_FAILED'; END IF;
 IF btrim(replace(pg_get_functiondef('public.subscription_change_plan(text,integer,integer,text)'::regprocedure),chr(13),''),E' \n\t') IS DISTINCT FROM 'CREATE OR REPLACE FUNCTION public.subscription_change_plan(p_plan_code text, p_custom_employee_limit integer, p_custom_monthly_cents integer, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''''
AS $function$
declare
  m uuid := public.current_user_museum_id();
  sub public.museum_subscriptions;
  saved public.museum_subscriptions;
  v_reason text := nullif(btrim(coalesce(p_reason, '''')), '''');
  v_monthly integer;
  v_custom integer;
  v_plan_cents integer;
  v_plan_limit integer;
  v_currency text;
  v_target integer;
  v_active integer;
begin
  if m is null or public.has_permission(''system.configure'') is not true then
    raise exception ''SUBSCRIPTION_FORBIDDEN'' using errcode = ''42501'';
  end if;
  if v_reason is null or length(v_reason) > 2000 then
    raise exception ''SUBSCRIPTION_REASON_REQUIRED'' using errcode = ''22023'';
  end if;
  if p_plan_code not in (''esencial'', ''profesional'', ''empresarial'') then
    raise exception ''SUBSCRIPTION_PLAN_UNKNOWN'' using errcode = ''22023'';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(''instituva-subscription:'' || m::text)::bigint);
  select * into sub from public.museum_subscriptions where museum_id = m for update;
  if not found then
    raise exception ''SUBSCRIPTION_NOT_FOUND'' using errcode = ''P0001'';
  end if;
  select plan.monthly_amount_cents, plan.employee_limit, plan.currency
  into v_plan_cents, v_plan_limit, v_currency
  from public.subscription_plans plan
  where plan.code = p_plan_code;
  if not found or v_currency is distinct from ''USD'' then
    raise exception ''SUBSCRIPTION_CATALOG_MISMATCH'' using errcode = ''P0001'';
  end if;
  if (p_plan_code = ''esencial'' and (v_plan_cents is distinct from 100000 or v_plan_limit is distinct from 10))
     or (p_plan_code = ''profesional'' and (v_plan_cents is distinct from 160000 or v_plan_limit is distinct from 25))
     or (p_plan_code = ''empresarial'' and v_plan_cents is distinct from 250000) then
    raise exception ''SUBSCRIPTION_CATALOG_MISMATCH'' using errcode = ''P0001'';
  end if;
  if sub.status = ''legacy_access'' and p_plan_code = ''esencial'' and not exists (
    select 1 from public.subscription_legacy_compatibility compat
    where compat.museum_id = m and compat.plan_code = ''esencial''
  ) then
    raise exception ''LEGACY_PLAN_COMPATIBILITY_REQUIRED'' using errcode = ''P0001'';
  end if;
  if p_plan_code = ''empresarial'' then
    if p_custom_monthly_cents is null or p_custom_monthly_cents < 250000 then
      raise exception ''ENTERPRISE_MINIMUM'' using errcode = ''22023'';
    end if;
    if p_custom_employee_limit is null or p_custom_employee_limit < 1 then
      raise exception ''SUBSCRIPTION_DOWNGRADE_CAPACITY'' using errcode = ''P0001'';
    end if;
    v_monthly := p_custom_monthly_cents;
    v_custom := p_custom_employee_limit;
    v_target := p_custom_employee_limit;
  else
    v_monthly := v_plan_cents;
    v_custom := null;
    v_target := v_plan_limit;
  end if;
  if v_target is null then
    raise exception ''SUBSCRIPTION_DOWNGRADE_CAPACITY'' using errcode = ''P0001'';
  end if;
  perform employee.id
  from public.employees employee
  where employee.museum_id = m and employee.status = ''activo''
  for update;
  select count(*)::integer into v_active
  from public.employees employee
  where employee.museum_id = m and employee.status = ''activo'';
  if v_active > v_target then
    raise exception ''SUBSCRIPTION_DOWNGRADE_CAPACITY'' using errcode = ''P0001'';
  end if;
  update public.museum_subscriptions
  set plan_code = p_plan_code,
      status = ''active'',
      enforcement = true,
      custom_employee_limit = v_custom,
      monthly_amount_cents = v_monthly,
      updated_at = now()
  where museum_id = m
  returning * into saved;
  insert into public.subscription_events (
    museum_id, subscription_id, actor_id, event_type, reason, before_value, after_value
  ) values (
    m, saved.id, auth.uid(), ''plan_change'', v_reason,
    jsonb_build_object(
      ''plan_code'', sub.plan_code, ''status'', sub.status, ''enforcement'', sub.enforcement,
      ''monthly_amount_cents'', sub.monthly_amount_cents, ''custom_employee_limit'', sub.custom_employee_limit
    ),
    jsonb_build_object(
      ''plan_code'', saved.plan_code, ''status'', saved.status, ''enforcement'', saved.enforcement,
      ''monthly_amount_cents'', saved.monthly_amount_cents, ''custom_employee_limit'', saved.custom_employee_limit
    )
  );
  perform public.subscription_write_audit(
    m, ''subscription_plan_change'', saved.id,
    jsonb_build_object(''plan_code'', sub.plan_code, ''status'', sub.status),
    jsonb_build_object(''plan_code'', saved.plan_code, ''status'', saved.status, ''reason'', v_reason)
  );
  return public.subscription_snapshot();
end
$function$' THEN RAISE EXCEPTION 'SOURCE_DRIFT_SUBSCRIPTION_CHANGE_PLAN'; END IF;
 IF btrim(replace(pg_get_functiondef('public.subscription_module_decision(uuid,text)'::regprocedure),chr(13),''),E' \n\t') IS DISTINCT FROM 'CREATE OR REPLACE FUNCTION public.subscription_module_decision(p_museum uuid, p_module text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''''
AS $function$
declare
  sub public.museum_subscriptions;
begin
  if p_museum is null or p_module is null or btrim(p_module) = '''' then
    return ''SUBSCRIPTION_MODULE_BLOCKED'';
  end if;
  select * into sub from public.museum_subscriptions where museum_id = p_museum;
  if not found then
    return ''SUBSCRIPTION_MODULE_BLOCKED'';
  end if;
  if sub.status = ''legacy_access'' then
    return null;
  end if;
  if sub.status <> ''active'' or sub.plan_code is null then
    return ''SUBSCRIPTION_MODULE_BLOCKED'';
  end if;
  if exists (
    select 1 from public.subscription_plan_modules granted
    where granted.plan_code = sub.plan_code and granted.module_code = p_module
  ) then
    return null;
  end if;
  return ''SUBSCRIPTION_MODULE_BLOCKED'';
end
$function$' THEN RAISE EXCEPTION 'SOURCE_DRIFT_SUBSCRIPTION_MODULE_DECISION'; END IF;
 IF btrim(replace(pg_get_functiondef('public.subscription_snapshot()'::regprocedure),chr(13),''),E' \n\t') IS DISTINCT FROM 'CREATE OR REPLACE FUNCTION public.subscription_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''''
AS $function$
declare
  m uuid := public.current_user_museum_id();
  sub public.museum_subscriptions;
  v_limit integer;
  v_active integer;
  v_block text;
  v_name text;
  v_catalog jsonb;
  v_invoices jsonb := ''[]''::jsonb;
  v_language text;
  v_billing boolean;
begin
  if m is null or auth.uid() is null then
    raise exception ''SUBSCRIPTION_FORBIDDEN'' using errcode = ''42501'';
  end if;
  v_billing := public.has_permission(''system.configure'') is true;
  v_language := coalesce(public.language_resolve(), ''es'');
  select coalesce(jsonb_agg(jsonb_build_object(
    ''code'', plan.code,
    ''display_name'', plan.display_name,
    ''monthly_amount_cents'', plan.monthly_amount_cents,
    ''employee_limit'', plan.employee_limit,
    ''currency'', plan.currency,
    ''modules'', coalesce((
      select jsonb_agg(granted.module_code order by granted.module_code)
      from public.subscription_plan_modules granted
      where granted.plan_code = plan.code
    ), ''[]''::jsonb)
  ) order by plan.monthly_amount_cents), ''[]''::jsonb)
  into v_catalog
  from public.subscription_plans plan;
  if v_billing then
    select coalesce(jsonb_agg(item.payload order by item.issued_on desc nulls last, item.created_at desc), ''[]''::jsonb)
    into v_invoices
    from (
      select invoice.issued_on, invoice.created_at, jsonb_build_object(
        ''id'', invoice.id,
        ''status'', invoice.status,
        ''amount_cents'', invoice.amount_cents,
        ''currency'', invoice.currency,
        ''plan_code'', invoice.plan_code,
        ''issued_on'', invoice.issued_on,
        ''period_month'', invoice.period_month,
        ''reconciliation'', invoice.reconciliation,
        ''reference'', coalesce(invoice.stripe_invoice_id, invoice.external_reference),
        ''payment_channel'', invoice.payment_channel,
        ''has_original'', exists (
          select 1 from public.subscription_invoice_documents document
          where document.invoice_id = invoice.id and document.museum_id = invoice.museum_id
        )
      ) as payload
      from public.subscription_invoices invoice
      where invoice.museum_id = m
      order by invoice.issued_on desc nulls last, invoice.created_at desc
      limit 24
    ) item;
  end if;
  select count(*)::integer into v_active
  from public.employees
  where museum_id = m and status = ''activo'';
  select * into sub from public.museum_subscriptions where museum_id = m;
  if not found then
    return jsonb_build_object(
      ''museum_id'', m, ''status'', ''unsubscribed'', ''plan_code'', null, ''plan_name'', null,
      ''monthly_amount_cents'', null, ''employee_limit'', null, ''active_employees'', v_active,
      ''enforcement'', true, ''hiring_allowed'', false, ''hiring_block_reason'', ''SUBSCRIPTION_NOT_ACTIVE'',
      ''current_period_end'', null, ''stripe_linked'', false, ''catalog'', v_catalog,
      ''invoices'', case when v_billing then v_invoices else ''[]''::jsonb end,
      ''billing_visible'', v_billing,
      ''language'', v_language, ''language_explicit'', public.language_preference_explicit(),
      ''catalog_version'', ''2026-12-11.1''
    );
  end if;
  if sub.plan_code = ''empresarial'' then
    v_limit := sub.custom_employee_limit;
  elsif sub.plan_code is not null then
    select employee_limit into v_limit from public.subscription_plans where code = sub.plan_code;
  end if;
  select display_name into v_name from public.subscription_plans where code = sub.plan_code;
  v_block := public.subscription_hiring_block(m);
  return jsonb_build_object(
    ''museum_id'', m, ''status'', sub.status, ''plan_code'', sub.plan_code, ''plan_name'', v_name,
    ''monthly_amount_cents'', case when v_billing then sub.monthly_amount_cents else null end,
    ''employee_limit'', v_limit,
    ''active_employees'', v_active, ''enforcement'', coalesce(sub.enforcement, false),
    ''hiring_allowed'', v_block is null, ''hiring_block_reason'', v_block,
    ''current_period_end'', case when v_billing then sub.current_period_end else null end,
    ''stripe_linked'', case when v_billing then sub.stripe_subscription_id is not null else false end,
    ''catalog'', v_catalog,
    ''invoices'', case when v_billing then v_invoices else ''[]''::jsonb end,
    ''billing_visible'', v_billing,
    ''language'', v_language,
    ''language_explicit'', public.language_preference_explicit(),
    ''catalog_version'', ''2026-12-11.1''
  );
end
$function$' THEN RAISE EXCEPTION 'SOURCE_DRIFT_SUBSCRIPTION_SNAPSHOT'; END IF;
 IF btrim(replace(pg_get_functiondef('public.instituva_ai_account_context()'::regprocedure),chr(13),''),E' \n\t') IS DISTINCT FROM 'CREATE OR REPLACE FUNCTION public.instituva_ai_account_context()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''''
AS $function$
declare
  m uuid := public.current_user_museum_id();
  sub public.museum_subscriptions;
  v_disclosed boolean;
begin
  if m is null or auth.uid() is null then
    raise exception ''SUBSCRIPTION_FORBIDDEN'' using errcode = ''42501'';
  end if;
  v_disclosed := public.has_permission(''system.configure'') is true;
  select * into sub from public.museum_subscriptions where museum_id = m;
  return jsonb_build_object(
    ''read_only'', true,
    ''language'', coalesce(public.language_resolve(), ''es''),
    ''language_explicit'', public.language_preference_explicit(),
    ''catalog_version'', ''2026-12-11.1'',
    ''currency'', ''USD'',
    ''commercial_disclosed'', v_disclosed,
    ''museum_plan_code'', case when v_disclosed then sub.plan_code else null end,
    ''museum_status'', case when v_disclosed then coalesce(sub.status, ''unsubscribed'') else null end,
    ''plans'', coalesce((
      select jsonb_agg(jsonb_build_object(
        ''code'', plan.code,
        ''monthly_amount_cents'', plan.monthly_amount_cents,
        ''employee_limit'', plan.employee_limit,
        ''modules'', coalesce((
          select jsonb_agg(granted.module_code order by granted.module_code)
          from public.subscription_plan_modules granted
          where granted.plan_code = plan.code
        ), ''[]''::jsonb)
      ) order by plan.monthly_amount_cents)
      from public.subscription_plans plan
    ), ''[]''::jsonb)
  );
end
$function$' THEN RAISE EXCEPTION 'SOURCE_DRIFT_INSTITUVA_AI_ACCOUNT_CONTEXT'; END IF;
END $$;
CREATE TABLE central_private.binding_grants(user_id uuid NOT NULL REFERENCES central_private.staff(user_id) ON DELETE RESTRICT,institution_id uuid NOT NULL REFERENCES public.museums(id) ON DELETE RESTRICT,active boolean NOT NULL DEFAULT false,PRIMARY KEY(user_id,institution_id));
ALTER TABLE central_private.binding_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON central_private.binding_grants FROM PUBLIC,anon,authenticated;
CREATE TABLE instituva_contract_private.activation_control(singleton boolean PRIMARY KEY CHECK(singleton),enabled boolean NOT NULL DEFAULT false,ceo_user_id uuid REFERENCES central_private.staff(user_id) ON DELETE RESTRICT,CHECK(NOT enabled OR ceo_user_id IS NOT NULL));
ALTER TABLE instituva_contract_private.activation_control ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON instituva_contract_private.activation_control FROM PUBLIC,anon,authenticated;
INSERT INTO instituva_contract_private.activation_control(singleton,enabled) VALUES(true,false);
CREATE TABLE instituva_contract_private.binding_approvals(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),museum_id uuid NOT NULL REFERENCES public.museums(id),
 actor_id uuid NOT NULL REFERENCES central_private.staff(user_id),approved_by uuid NOT NULL REFERENCES central_private.staff(user_id),
 expected_updated_at timestamptz NOT NULL,expected_plan text NOT NULL,expected_version text,
 target_version text NOT NULL REFERENCES instituva_contract_private.releases(version),target_plan text NOT NULL REFERENCES public.subscription_plans(code),
 target_limit integer,target_cents integer,reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),
 valid_until timestamptz NOT NULL,effective_at timestamptz NOT NULL,approved_at timestamptz NOT NULL DEFAULT clock_timestamp(),revoked_at timestamptz,compatibility_verified boolean NOT NULL,contract_verified boolean NOT NULL,billing_verified boolean NOT NULL,
 contract_evidence_sha256 text NOT NULL CHECK(contract_evidence_sha256 ~ '^[0-9a-f]{64}$'),billing_evidence_sha256 text NOT NULL CHECK(billing_evidence_sha256 ~ '^[0-9a-f]{64}$'),compatibility_evidence_sha256 text NOT NULL CHECK(compatibility_evidence_sha256 ~ '^[0-9a-f]{64}$'),
 required_modules text[] NOT NULL,
 CHECK(actor_id=approved_by), CHECK(valid_until>approved_at), CHECK(revoked_at IS NULL OR revoked_at>=approved_at)
);
CREATE TABLE instituva_contract_private.binding_receipts(
 request_id uuid PRIMARY KEY,approval_id uuid NOT NULL UNIQUE REFERENCES instituva_contract_private.binding_approvals(id),
 museum_id uuid NOT NULL,actor_id uuid NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE instituva_contract_private.transition_permits(
 museum_id uuid PRIMARY KEY,approval_id uuid NOT NULL REFERENCES instituva_contract_private.binding_approvals(id),
 transaction_id bigint NOT NULL,actor_id uuid NOT NULL
);
ALTER TABLE instituva_contract_private.binding_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE instituva_contract_private.binding_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE instituva_contract_private.transition_permits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON instituva_contract_private.binding_approvals,instituva_contract_private.binding_receipts,instituva_contract_private.transition_permits FROM PUBLIC,anon,authenticated;

CREATE FUNCTION instituva_contract_private.approval_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'APPROVAL_HISTORY_IMMUTABLE'; END IF;
 IF (to_jsonb(NEW)-'revoked_at') IS DISTINCT FROM (to_jsonb(OLD)-'revoked_at') OR OLD.revoked_at IS NOT NULL OR NEW.revoked_at IS NULL THEN RAISE EXCEPTION 'APPROVAL_HISTORY_IMMUTABLE'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER approval_guard BEFORE UPDATE OR DELETE ON instituva_contract_private.binding_approvals FOR EACH ROW EXECUTE FUNCTION instituva_contract_private.approval_guard();
REVOKE ALL ON FUNCTION instituva_contract_private.approval_guard() FROM PUBLIC,anon,authenticated;
CREATE FUNCTION instituva_contract_private.binding_authorized(m uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT central_private.can_read(m,'audit.read') AND EXISTS(SELECT 1 FROM instituva_contract_private.activation_control c WHERE c.singleton AND c.ceo_user_id=auth.uid()) AND EXISTS(SELECT 1 FROM central_private.binding_grants g WHERE g.user_id=auth.uid() AND g.institution_id=m AND g.active)
$$;
REVOKE ALL ON FUNCTION instituva_contract_private.binding_authorized(uuid) FROM PUBLIC,anon,authenticated;
ALTER TABLE public.subscription_events ADD COLUMN central_actor_id uuid REFERENCES central_private.staff(user_id) ON DELETE RESTRICT, ADD CONSTRAINT subscription_events_actor_exclusive CHECK(actor_id IS NULL OR central_actor_id IS NULL);
ALTER TABLE public.audit_logs ADD COLUMN central_actor_id uuid REFERENCES central_private.staff(user_id) ON DELETE RESTRICT, ADD CONSTRAINT audit_logs_actor_exclusive CHECK(user_id IS NULL OR central_actor_id IS NULL);
CREATE FUNCTION instituva_contract_private.live_actor() RETURNS uuid LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE u uuid:=auth.uid(); sid uuid; exp numeric;
BEGIN
 IF u IS NULL OR auth.jwt()->>'role' IS DISTINCT FROM 'authenticated' OR auth.jwt()->>'aal' IS DISTINCT FROM 'aal2'
 OR auth.jwt()->>'is_anonymous' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'SESSION_FORBIDDEN' USING ERRCODE='42501'; END IF;
 BEGIN sid:=(auth.jwt()->>'session_id')::uuid;exp:=(auth.jwt()->>'exp')::numeric; EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'SESSION_FORBIDDEN' USING ERRCODE='42501'; END;
 IF sid IS NULL OR exp IS NULL OR exp<=extract(epoch FROM clock_timestamp())
 OR NOT EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id=sid AND s.user_id=u AND (s.not_after IS NULL OR s.not_after>clock_timestamp()))
 THEN RAISE EXCEPTION 'SESSION_FORBIDDEN' USING ERRCODE='42501'; END IF;
 RETURN u;
END $$;
REVOKE ALL ON FUNCTION instituva_contract_private.live_actor() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION instituva_contract_private.attribute_central_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid();
BEGIN
 IF EXISTS(SELECT 1 FROM instituva_contract_private.transition_permits p JOIN instituva_contract_private.binding_approvals a ON a.id=p.approval_id WHERE p.museum_id=NEW.museum_id AND p.actor_id=actor AND p.transaction_id=txid_current())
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
REVOKE ALL ON FUNCTION instituva_contract_private.attribute_central_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER instituva_central_subscription_actor BEFORE INSERT ON public.subscription_events FOR EACH ROW EXECUTE FUNCTION instituva_contract_private.attribute_central_event();
CREATE TRIGGER instituva_central_audit_actor BEFORE INSERT ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION instituva_contract_private.attribute_central_event();


CREATE FUNCTION instituva_contract_private.protect_bound_contract() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  IF EXISTS(SELECT 1 FROM instituva_contract_private.contract_release WHERE museum_id=OLD.museum_id) THEN RAISE EXCEPTION 'BOUND_CONTRACT_DELETE_FORBIDDEN' USING ERRCODE='42501'; END IF;
  RETURN OLD;
 END IF;
 IF EXISTS(SELECT 1 FROM instituva_contract_private.contract_release WHERE museum_id=OLD.museum_id)
 AND (NEW.museum_id,NEW.plan_code,NEW.custom_employee_limit,NEW.monthly_amount_cents,NEW.enforcement)
 IS DISTINCT FROM (OLD.museum_id,OLD.plan_code,OLD.custom_employee_limit,OLD.monthly_amount_cents,OLD.enforcement)
 AND NOT EXISTS(SELECT 1 FROM instituva_contract_private.transition_permits p WHERE p.museum_id=OLD.museum_id AND p.actor_id=auth.uid() AND p.transaction_id=txid_current())
 THEN RAISE EXCEPTION 'VERSIONED_TRANSITION_REQUIRED' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION instituva_contract_private.protect_bound_contract() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER instituva_protect_bound_contract BEFORE UPDATE OR DELETE ON public.museum_subscriptions FOR EACH ROW EXECUTE FUNCTION instituva_contract_private.protect_bound_contract();

CREATE FUNCTION instituva_contract_private.legacy_module_decision(p_museum uuid, p_module text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  sub public.museum_subscriptions;
begin
  if p_museum is null or p_module is null or btrim(p_module) = '' then
    return 'SUBSCRIPTION_MODULE_BLOCKED';
  end if;
  select * into sub from public.museum_subscriptions where museum_id = p_museum;
  if not found then
    return 'SUBSCRIPTION_MODULE_BLOCKED';
  end if;
  if sub.status = 'legacy_access' then
    return null;
  end if;
  if sub.status <> 'active' or sub.plan_code is null then
    return 'SUBSCRIPTION_MODULE_BLOCKED';
  end if;
  if exists (
    select 1 from public.subscription_plan_modules granted
    where granted.plan_code = sub.plan_code and granted.module_code = p_module
  ) then
    return null;
  end if;
  return 'SUBSCRIPTION_MODULE_BLOCKED';
end
$function$;
CREATE FUNCTION instituva_contract_private.legacy_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  m uuid := public.current_user_museum_id();
  sub public.museum_subscriptions;
  v_limit integer;
  v_active integer;
  v_block text;
  v_name text;
  v_catalog jsonb;
  v_invoices jsonb := '[]'::jsonb;
  v_language text;
  v_billing boolean;
begin
  if m is null or auth.uid() is null then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
  v_billing := public.has_permission('system.configure') is true;
  v_language := coalesce(public.language_resolve(), 'es');
  select coalesce(jsonb_agg(jsonb_build_object(
    'code', plan.code,
    'display_name', plan.display_name,
    'monthly_amount_cents', plan.monthly_amount_cents,
    'employee_limit', plan.employee_limit,
    'currency', plan.currency,
    'modules', coalesce((
      select jsonb_agg(granted.module_code order by granted.module_code)
      from public.subscription_plan_modules granted
      where granted.plan_code = plan.code
    ), '[]'::jsonb)
  ) order by plan.monthly_amount_cents), '[]'::jsonb)
  into v_catalog
  from public.subscription_plans plan;
  if v_billing then
    select coalesce(jsonb_agg(item.payload order by item.issued_on desc nulls last, item.created_at desc), '[]'::jsonb)
    into v_invoices
    from (
      select invoice.issued_on, invoice.created_at, jsonb_build_object(
        'id', invoice.id,
        'status', invoice.status,
        'amount_cents', invoice.amount_cents,
        'currency', invoice.currency,
        'plan_code', invoice.plan_code,
        'issued_on', invoice.issued_on,
        'period_month', invoice.period_month,
        'reconciliation', invoice.reconciliation,
        'reference', coalesce(invoice.stripe_invoice_id, invoice.external_reference),
        'payment_channel', invoice.payment_channel,
        'has_original', exists (
          select 1 from public.subscription_invoice_documents document
          where document.invoice_id = invoice.id and document.museum_id = invoice.museum_id
        )
      ) as payload
      from public.subscription_invoices invoice
      where invoice.museum_id = m
      order by invoice.issued_on desc nulls last, invoice.created_at desc
      limit 24
    ) item;
  end if;
  select count(*)::integer into v_active
  from public.employees
  where museum_id = m and status = 'activo';
  select * into sub from public.museum_subscriptions where museum_id = m;
  if not found then
    return jsonb_build_object(
      'museum_id', m, 'status', 'unsubscribed', 'plan_code', null, 'plan_name', null,
      'monthly_amount_cents', null, 'employee_limit', null, 'active_employees', v_active,
      'enforcement', true, 'hiring_allowed', false, 'hiring_block_reason', 'SUBSCRIPTION_NOT_ACTIVE',
      'current_period_end', null, 'stripe_linked', false, 'catalog', v_catalog,
      'invoices', case when v_billing then v_invoices else '[]'::jsonb end,
      'billing_visible', v_billing,
      'language', v_language, 'language_explicit', public.language_preference_explicit(),
      'catalog_version', '2026-12-11.1'
    );
  end if;
  if sub.plan_code = 'empresarial' then
    v_limit := sub.custom_employee_limit;
  elsif sub.plan_code is not null then
    select employee_limit into v_limit from public.subscription_plans where code = sub.plan_code;
  end if;
  select display_name into v_name from public.subscription_plans where code = sub.plan_code;
  v_block := public.subscription_hiring_block(m);
  return jsonb_build_object(
    'museum_id', m, 'status', sub.status, 'plan_code', sub.plan_code, 'plan_name', v_name,
    'monthly_amount_cents', case when v_billing then sub.monthly_amount_cents else null end,
    'employee_limit', v_limit,
    'active_employees', v_active, 'enforcement', coalesce(sub.enforcement, false),
    'hiring_allowed', v_block is null, 'hiring_block_reason', v_block,
    'current_period_end', case when v_billing then sub.current_period_end else null end,
    'stripe_linked', case when v_billing then sub.stripe_subscription_id is not null else false end,
    'catalog', v_catalog,
    'invoices', case when v_billing then v_invoices else '[]'::jsonb end,
    'billing_visible', v_billing,
    'language', v_language,
    'language_explicit', public.language_preference_explicit(),
    'catalog_version', '2026-12-11.1'
  );
end
$function$;
CREATE FUNCTION instituva_contract_private.legacy_ai_context()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  m uuid := public.current_user_museum_id();
  sub public.museum_subscriptions;
  v_disclosed boolean;
begin
  if m is null or auth.uid() is null then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
  v_disclosed := public.has_permission('system.configure') is true;
  select * into sub from public.museum_subscriptions where museum_id = m;
  return jsonb_build_object(
    'read_only', true,
    'language', coalesce(public.language_resolve(), 'es'),
    'language_explicit', public.language_preference_explicit(),
    'catalog_version', '2026-12-11.1',
    'currency', 'USD',
    'commercial_disclosed', v_disclosed,
    'museum_plan_code', case when v_disclosed then sub.plan_code else null end,
    'museum_status', case when v_disclosed then coalesce(sub.status, 'unsubscribed') else null end,
    'plans', coalesce((
      select jsonb_agg(jsonb_build_object(
        'code', plan.code,
        'monthly_amount_cents', plan.monthly_amount_cents,
        'employee_limit', plan.employee_limit,
        'modules', coalesce((
          select jsonb_agg(granted.module_code order by granted.module_code)
          from public.subscription_plan_modules granted
          where granted.plan_code = plan.code
        ), '[]'::jsonb)
      ) order by plan.monthly_amount_cents)
      from public.subscription_plans plan
    ), '[]'::jsonb)
  );
end
$function$;
CREATE FUNCTION instituva_contract_private.apply_plan_core(p_museum uuid, p_plan_code text, p_custom_employee_limit integer, p_custom_monthly_cents integer, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  m uuid := p_museum;
  sub public.museum_subscriptions;
  saved public.museum_subscriptions;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_monthly integer;
  v_custom integer;
  v_plan_cents integer;
  v_plan_limit integer;
  v_currency text;
  v_target integer;
  v_active integer;
begin
  if m is null or auth.uid() is null then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
  if v_reason is null or length(v_reason) > 2000 then
    raise exception 'SUBSCRIPTION_REASON_REQUIRED' using errcode = '22023';
  end if;
  if p_plan_code not in ('esencial', 'profesional', 'empresarial') then
    raise exception 'SUBSCRIPTION_PLAN_UNKNOWN' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-subscription:' || m::text)::bigint);
  IF EXISTS(SELECT 1 FROM instituva_contract_private.contract_release WHERE museum_id=m) AND NOT EXISTS(SELECT 1 FROM instituva_contract_private.transition_permits WHERE museum_id=m AND actor_id=auth.uid() AND transaction_id=txid_current()) THEN RAISE EXCEPTION 'VERSIONED_TRANSITION_REQUIRED' USING ERRCODE='42501'; END IF;
  select * into sub from public.museum_subscriptions where museum_id = m for update;
  if not found then
    raise exception 'SUBSCRIPTION_NOT_FOUND' using errcode = 'P0001';
  end if;
  select plan.monthly_amount_cents, plan.employee_limit, plan.currency
  into v_plan_cents, v_plan_limit, v_currency
  from public.subscription_plans plan
  where plan.code = p_plan_code;
  if not found or v_currency is distinct from 'USD' then
    raise exception 'SUBSCRIPTION_CATALOG_MISMATCH' using errcode = 'P0001';
  end if;
  if (p_plan_code = 'esencial' and (v_plan_cents is distinct from 100000 or v_plan_limit is distinct from 10))
     or (p_plan_code = 'profesional' and (v_plan_cents is distinct from 160000 or v_plan_limit is distinct from 25))
     or (p_plan_code = 'empresarial' and v_plan_cents is distinct from 250000) then
    raise exception 'SUBSCRIPTION_CATALOG_MISMATCH' using errcode = 'P0001';
  end if;
  if sub.status = 'legacy_access' and p_plan_code = 'esencial' and not exists (
    select 1 from public.subscription_legacy_compatibility compat
    where compat.museum_id = m and compat.plan_code = 'esencial'
  ) then
    raise exception 'LEGACY_PLAN_COMPATIBILITY_REQUIRED' using errcode = 'P0001';
  end if;
  if p_plan_code = 'empresarial' then
    if p_custom_monthly_cents is null or p_custom_monthly_cents < 250000 then
      raise exception 'ENTERPRISE_MINIMUM' using errcode = '22023';
    end if;
    if p_custom_employee_limit is null or p_custom_employee_limit < 1 then
      raise exception 'SUBSCRIPTION_DOWNGRADE_CAPACITY' using errcode = 'P0001';
    end if;
    v_monthly := p_custom_monthly_cents;
    v_custom := p_custom_employee_limit;
    v_target := p_custom_employee_limit;
  else
    v_monthly := v_plan_cents;
    v_custom := null;
    v_target := v_plan_limit;
  end if;
  if v_target is null then
    raise exception 'SUBSCRIPTION_DOWNGRADE_CAPACITY' using errcode = 'P0001';
  end if;
  perform employee.id
  from public.employees employee
  where employee.museum_id = m and employee.status = 'activo'
  for update;
  select count(*)::integer into v_active
  from public.employees employee
  where employee.museum_id = m and employee.status = 'activo';
  if v_active > v_target then
    raise exception 'SUBSCRIPTION_DOWNGRADE_CAPACITY' using errcode = 'P0001';
  end if;
  update public.museum_subscriptions
  set plan_code = p_plan_code,
      status = 'active',
      enforcement = true,
      custom_employee_limit = v_custom,
      monthly_amount_cents = v_monthly,
      updated_at = now()
  where museum_id = m
  returning * into saved;
  insert into public.subscription_events (
    museum_id, subscription_id, actor_id, event_type, reason, before_value, after_value
  ) values (
    m, saved.id, auth.uid(), 'plan_change', v_reason,
    jsonb_build_object(
      'plan_code', sub.plan_code, 'status', sub.status, 'enforcement', sub.enforcement,
      'monthly_amount_cents', sub.monthly_amount_cents, 'custom_employee_limit', sub.custom_employee_limit
    ),
    jsonb_build_object(
      'plan_code', saved.plan_code, 'status', saved.status, 'enforcement', saved.enforcement,
      'monthly_amount_cents', saved.monthly_amount_cents, 'custom_employee_limit', saved.custom_employee_limit
    )
  );
  perform public.subscription_write_audit(
    m, 'subscription_plan_change', saved.id,
    jsonb_build_object('plan_code', sub.plan_code, 'status', sub.status),
    jsonb_build_object('plan_code', saved.plan_code, 'status', saved.status, 'reason', v_reason)
  );
  return to_jsonb(saved);
end
$function$;
REVOKE ALL ON FUNCTION instituva_contract_private.legacy_module_decision(uuid,text),instituva_contract_private.legacy_snapshot(),instituva_contract_private.legacy_ai_context(),instituva_contract_private.apply_plan_core(uuid,text,integer,integer,text) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION instituva_contract_private.module_decision(p_museum uuid,p_module text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE s public.museum_subscriptions; b instituva_contract_private.contract_release;
BEGIN
 IF p_museum IS NULL OR p_module IS NULL OR btrim(p_module)='' THEN RETURN 'SUBSCRIPTION_MODULE_BLOCKED'; END IF;
 SELECT * INTO b FROM instituva_contract_private.contract_release WHERE museum_id=p_museum;
 IF NOT FOUND THEN RETURN instituva_contract_private.legacy_module_decision(p_museum,p_module); END IF;
 SELECT * INTO s FROM public.museum_subscriptions WHERE museum_id=p_museum;
 IF NOT FOUND OR s.status<>'active' OR s.plan_code IS DISTINCT FROM b.plan_code THEN RETURN 'SUBSCRIPTION_MODULE_BLOCKED'; END IF;
 IF NOT EXISTS(SELECT 1 FROM instituva_contract_private.releases r WHERE r.version=b.version AND r.state IN ('approved','retired')) THEN RETURN 'SUBSCRIPTION_MODULE_BLOCKED'; END IF;
 IF EXISTS(SELECT 1 FROM instituva_contract_private.plan_modules m JOIN instituva_contract_private.capability_evidence e USING(version,module_code)
 WHERE m.version=b.version AND m.plan_code=b.plan_code AND m.module_code=p_module AND e.verified)
 THEN RETURN NULL; END IF;
 RETURN 'SUBSCRIPTION_MODULE_BLOCKED';
END $$;
REVOKE ALL ON FUNCTION instituva_contract_private.module_decision(uuid,text) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION instituva_contract_private.contract_catalog()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE m uuid:=public.current_user_museum_id(); b instituva_contract_private.contract_release; s public.museum_subscriptions; payload jsonb; result jsonb;
BEGIN
 IF m IS NULL OR auth.uid() IS NULL THEN RAISE EXCEPTION 'SUBSCRIPTION_FORBIDDEN'; END IF;
 SELECT * INTO b FROM instituva_contract_private.contract_release WHERE museum_id=m;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO s FROM public.museum_subscriptions WHERE museum_id=m;
 IF NOT FOUND OR s.plan_code IS DISTINCT FROM b.plan_code THEN RAISE EXCEPTION 'CONTRACT_CATALOG_MISMATCH'; END IF;
 SELECT manifest_text::jsonb INTO payload FROM instituva_contract_private.releases WHERE version=b.version AND state IN ('approved','retired');
 IF NOT FOUND THEN RAISE EXCEPTION 'CONTRACT_CATALOG_MISMATCH'; END IF;
 SELECT jsonb_agg(jsonb_build_object('code',p->>'code','display_name',p->>'name','monthly_amount_cents',(p->>'monthlyCents')::integer,'employee_limit',(p->>'employeeLimit')::integer,'currency','USD','modules',p->'moduleCodes') ORDER BY (p->>'monthlyCents')::integer)
 INTO result FROM jsonb_array_elements(payload->'plans') p;
 RETURN jsonb_build_object('catalog_version',b.version,'catalog_binding_verified',true,'catalog',result);
END $$;
CREATE FUNCTION instituva_contract_private.account_projection() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE old_context jsonb:=instituva_contract_private.legacy_snapshot(); newer jsonb:=instituva_contract_private.contract_catalog();
BEGIN RETURN old_context||coalesce(newer,'{}'::jsonb); END $$;
CREATE FUNCTION instituva_contract_private.ai_projection() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE old_context jsonb:=instituva_contract_private.legacy_ai_context(); newer jsonb:=instituva_contract_private.contract_catalog(); plans jsonb;
BEGIN
 IF newer IS NULL THEN RETURN old_context; END IF;
 SELECT jsonb_agg(p-'display_name'-'currency' ORDER BY (p->>'monthly_amount_cents')::integer) INTO plans FROM jsonb_array_elements(newer->'catalog') p;
 RETURN old_context||jsonb_build_object('catalog_version',newer->>'catalog_version','catalog_binding_verified',true,'plans',plans);
END $$;
REVOKE ALL ON FUNCTION instituva_contract_private.contract_catalog(),instituva_contract_private.account_projection(),instituva_contract_private.ai_projection() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.subscription_change_plan(p_plan_code text,p_custom_employee_limit integer,p_custom_monthly_cents integer,p_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m uuid:=public.current_user_museum_id();
BEGIN
 IF m IS NULL OR public.has_permission('system.configure') IS NOT TRUE THEN RAISE EXCEPTION 'SUBSCRIPTION_FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM instituva_contract_private.activation_control WHERE singleton AND enabled) THEN RAISE EXCEPTION 'CENTRAL_APPROVAL_REQUIRED' USING ERRCODE='42501'; END IF;
 PERFORM instituva_contract_private.apply_plan_core(m,p_plan_code,p_custom_employee_limit,p_custom_monthly_cents,p_reason);
 RETURN public.subscription_snapshot();
END $$;
CREATE OR REPLACE FUNCTION public.subscription_module_decision(p_museum uuid,p_module text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT instituva_contract_private.module_decision(p_museum,p_module) $$;
CREATE OR REPLACE FUNCTION public.subscription_snapshot() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT instituva_contract_private.account_projection() $$;
CREATE OR REPLACE FUNCTION public.instituva_ai_account_context() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT instituva_contract_private.ai_projection() $$;

-- Trusted private evidence preparation, not a contractual approval or public RPC.
-- Caller must independently verify and retain the exact evidence documents before invoking.
CREATE FUNCTION instituva_contract_private.prepare_binding(
 p_museum uuid,p_version text,p_plan text,p_limit integer,p_cents integer,
 p_expected_updated_at timestamptz,p_expected_plan text,p_expected_version text,
 p_required_modules text[],p_contract_sha text,p_billing_sha text,p_compatibility_sha text,
 p_reason text,p_effective_at timestamptz,p_valid_until timestamptz
) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $prepare$
DECLARE actor uuid; s public.museum_subscriptions; b instituva_contract_private.contract_release; capacity integer; price integer; currency_code text; id uuid;
BEGIN
 IF p_museum IS NULL OR p_version IS NULL OR p_plan IS NULL OR p_plan NOT IN ('esencial','profesional','empresarial')
 OR p_required_modules IS NULL OR cardinality(p_required_modules)>100 OR array_position(p_required_modules,NULL) IS NOT NULL
 OR EXISTS(SELECT 1 FROM unnest(p_required_modules) v WHERE v !~ '^[a-z_]{1,60}$')
 OR p_contract_sha IS NULL OR p_contract_sha !~ '^[0-9a-f]{64}$'
 OR p_billing_sha IS NULL OR p_billing_sha !~ '^[0-9a-f]{64}$'
 OR p_compatibility_sha IS NULL OR p_compatibility_sha !~ '^[0-9a-f]{64}$'
 OR nullif(btrim(p_reason),'') IS NULL OR length(p_reason)>2000
 OR p_effective_at IS NULL OR p_valid_until IS NULL OR p_valid_until<=greatest(clock_timestamp(),p_effective_at)
 OR p_valid_until>clock_timestamp()+interval '24 hours'
 THEN RAISE EXCEPTION 'INVALID_VERIFIED_EVIDENCE' USING ERRCODE='22023'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-subscription:'||p_museum::text)::bigint);
 SELECT ceo_user_id INTO actor FROM instituva_contract_private.activation_control WHERE singleton FOR SHARE;
 IF actor IS NULL OR NOT EXISTS(SELECT 1 FROM central_private.staff st JOIN central_private.institution_grants g ON g.user_id=st.user_id JOIN central_private.binding_grants w ON w.user_id=st.user_id AND w.institution_id=g.institution_id WHERE st.user_id=actor AND st.active AND g.institution_id=p_museum AND g.central_role='ceo' AND g.active AND w.active) THEN RAISE EXCEPTION 'CEO_NOT_CONFIGURED' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM instituva_contract_private.releases WHERE version=p_version AND state='approved' FOR SHARE;
 IF NOT FOUND OR NOT instituva_contract_private.matrix_matches(p_version) OR EXISTS(SELECT 1 FROM instituva_contract_private.plan_modules pm LEFT JOIN instituva_contract_private.capability_evidence e USING(version,module_code) WHERE pm.version=p_version AND e.verified IS DISTINCT FROM true) THEN RAISE EXCEPTION 'RELEASE_NOT_READY'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(p_required_modules) req WHERE NOT EXISTS(SELECT 1 FROM instituva_contract_private.plan_modules pm WHERE pm.version=p_version AND pm.plan_code=p_plan AND pm.module_code=req)) THEN RAISE EXCEPTION 'REQUIRED_MODULES_NOT_INCLUDED'; END IF;
 SELECT * INTO s FROM public.museum_subscriptions WHERE museum_id=p_museum FOR UPDATE;
 IF NOT FOUND OR s.status IS DISTINCT FROM 'active' OR s.updated_at IS DISTINCT FROM p_expected_updated_at OR s.plan_code IS DISTINCT FROM p_expected_plan THEN RAISE EXCEPTION 'STALE_SUBSCRIPTION'; END IF;
 SELECT * INTO b FROM instituva_contract_private.contract_release WHERE museum_id=p_museum FOR UPDATE;
 IF b.version IS DISTINCT FROM p_expected_version OR (b.version IS NOT NULL AND b.plan_code IS DISTINCT FROM s.plan_code) THEN RAISE EXCEPTION 'STALE_CONTRACT_VERSION'; END IF;
 SELECT employee_limit,monthly_amount_cents,currency INTO capacity,price,currency_code FROM public.subscription_plans WHERE code=p_plan;
 IF currency_code IS DISTINCT FROM 'USD' OR (p_plan='esencial' AND (price IS DISTINCT FROM 100000 OR capacity IS DISTINCT FROM 10)) OR (p_plan='profesional' AND (price IS DISTINCT FROM 160000 OR capacity IS DISTINCT FROM 25)) OR (p_plan='empresarial' AND price IS DISTINCT FROM 250000) THEN RAISE EXCEPTION 'CATALOG_MISMATCH'; END IF;
 IF p_plan='empresarial' THEN capacity:=p_limit;price:=p_cents;
 ELSIF p_limit IS NOT NULL OR p_cents IS NOT NULL THEN RAISE EXCEPTION 'INVALID_TERMS'; END IF;
 IF capacity IS NULL OR capacity<1 OR price IS NULL OR (p_plan='empresarial' AND price<250000) OR (SELECT count(*) FROM public.employees WHERE museum_id=p_museum AND status='activo')>capacity THEN RAISE EXCEPTION 'TERMS_OR_CAPACITY_BLOCKED'; END IF;
 IF EXISTS(SELECT 1 FROM instituva_contract_private.binding_approvals a WHERE a.museum_id=p_museum AND a.revoked_at IS NULL AND a.valid_until>clock_timestamp() AND NOT EXISTS(SELECT 1 FROM instituva_contract_private.binding_receipts r WHERE r.approval_id=a.id)) THEN RAISE EXCEPTION 'EXISTING_PREPARATION'; END IF;
 INSERT INTO instituva_contract_private.binding_approvals(museum_id,actor_id,approved_by,expected_updated_at,expected_plan,expected_version,target_version,target_plan,target_limit,target_cents,reason,valid_until,effective_at,compatibility_verified,contract_verified,billing_verified,contract_evidence_sha256,billing_evidence_sha256,compatibility_evidence_sha256,required_modules)
 VALUES(p_museum,actor,actor,s.updated_at,s.plan_code,b.version,p_version,p_plan,p_limit,p_cents,p_reason,p_valid_until,p_effective_at,true,true,true,p_contract_sha,p_billing_sha,p_compatibility_sha,p_required_modules) RETURNING binding_approvals.id INTO id;
 RETURN id;
END $prepare$;
REVOKE ALL ON FUNCTION instituva_contract_private.prepare_binding(uuid,text,text,integer,integer,timestamptz,text,text,text[],text,text,text,text,timestamptz,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION instituva_contract_private.commit_binding(p_museum uuid,p_approval uuid,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid; m uuid; a instituva_contract_private.binding_approvals; r instituva_contract_private.binding_receipts; s public.museum_subscriptions;
 b instituva_contract_private.contract_release; target instituva_contract_private.releases; result jsonb; before_value jsonb;
BEGIN
 actor:=instituva_contract_private.live_actor(); m:=p_museum;
 IF m IS NULL OR p_approval IS NULL OR p_request IS NULL OR instituva_contract_private.binding_authorized(m) IS DISTINCT FROM true THEN RAISE EXCEPTION 'CHANGE_FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-subscription:'||m::text)::bigint);
 IF instituva_contract_private.live_actor()<>actor OR instituva_contract_private.binding_authorized(m) IS DISTINCT FROM true THEN RAISE EXCEPTION 'CHANGE_FORBIDDEN' USING ERRCODE='42501'; END IF;
 -- Lock current session and grants in the local authorization fixture.
 PERFORM 1 FROM auth.sessions WHERE id=(auth.jwt()->>'session_id')::uuid AND user_id=actor FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'SESSION_FORBIDDEN' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM central_private.staff st JOIN central_private.institution_grants g ON g.user_id=st.user_id JOIN central_private.binding_grants w ON w.user_id=st.user_id AND w.institution_id=g.institution_id WHERE st.user_id=actor AND st.active AND g.institution_id=m AND g.central_role='ceo' AND g.active AND w.active FOR SHARE OF st,g,w;
  IF NOT FOUND THEN RAISE EXCEPTION 'CHANGE_FORBIDDEN' USING errcode='42501'; END IF;
 PERFORM 1 FROM instituva_contract_private.activation_control WHERE singleton AND enabled AND ceo_user_id=actor FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'ACTIVATION_DISABLED' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM instituva_contract_private.binding_receipts WHERE request_id=p_request;
 IF FOUND THEN
  IF r.approval_id<>p_approval OR r.museum_id<>m OR r.actor_id<>actor THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT'; END IF;
  RETURN r.result||jsonb_build_object('replayed',true);
 END IF;
 SELECT * INTO a FROM instituva_contract_private.binding_approvals WHERE id=p_approval AND museum_id=m AND actor_id=actor FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'APPROVAL_REQUIRED' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM instituva_contract_private.binding_receipts WHERE approval_id=a.id) THEN RAISE EXCEPTION 'APPROVAL_ALREADY_USED'; END IF;
 IF a.revoked_at IS NOT NULL OR a.effective_at>clock_timestamp() OR a.valid_until<=clock_timestamp() OR NOT(a.compatibility_verified AND a.contract_verified AND a.billing_verified) THEN RAISE EXCEPTION 'APPROVAL_STALE_OR_UNVERIFIED'; END IF;
 -- GOV-CEN-002: one designated CEO, verified live session, scoped grant and immutable staged terms.
 IF a.approved_by IS DISTINCT FROM actor THEN RAISE EXCEPTION 'APPROVAL_AUTHORITY_REVOKED' USING errcode='42501'; END IF;
 SELECT * INTO target FROM instituva_contract_private.releases WHERE version=a.target_version AND state='approved' FOR SHARE;
 IF NOT FOUND OR NOT instituva_contract_private.matrix_matches(a.target_version) OR EXISTS(SELECT 1 FROM instituva_contract_private.plan_modules pm LEFT JOIN instituva_contract_private.capability_evidence e USING(version,module_code) WHERE pm.version=a.target_version AND e.verified IS DISTINCT FROM true) THEN RAISE EXCEPTION 'RELEASE_NOT_READY'; END IF;
 SELECT * INTO s FROM public.museum_subscriptions WHERE museum_id=m FOR UPDATE;
 IF NOT FOUND OR s.status<>'active' OR s.updated_at IS DISTINCT FROM a.expected_updated_at OR s.plan_code IS DISTINCT FROM a.expected_plan THEN RAISE EXCEPTION 'STALE_SUBSCRIPTION'; END IF;
 SELECT * INTO b FROM instituva_contract_private.contract_release WHERE museum_id=m FOR UPDATE;
 IF b.version IS DISTINCT FROM a.expected_version THEN RAISE EXCEPTION 'STALE_CONTRACT_VERSION'; END IF;
 before_value:=jsonb_build_object('plan_code',s.plan_code,'catalog_version',b.version,'monthly_amount_cents',s.monthly_amount_cents,'custom_employee_limit',s.custom_employee_limit);
 IF EXISTS(SELECT 1 FROM unnest(a.required_modules) req WHERE NOT EXISTS(SELECT 1 FROM instituva_contract_private.plan_modules pm WHERE pm.version=a.target_version AND pm.plan_code=a.target_plan AND pm.module_code=req)) THEN RAISE EXCEPTION 'REQUIRED_MODULES_NOT_INCLUDED'; END IF;
 IF a.target_plan<>'empresarial' AND (a.target_limit IS NOT NULL OR a.target_cents IS NOT NULL) THEN RAISE EXCEPTION 'INVALID_TERMS'; END IF;
 INSERT INTO instituva_contract_private.transition_permits VALUES(m,a.id,txid_current(),actor);
 PERFORM instituva_contract_private.apply_plan_core(m,a.target_plan,a.target_limit,a.target_cents,a.reason);
 INSERT INTO instituva_contract_private.contract_release(museum_id,version,plan_code,approved_at)
 VALUES(m,a.target_version,a.target_plan,clock_timestamp())
 ON CONFLICT(museum_id) DO UPDATE SET version=excluded.version,plan_code=excluded.plan_code,approved_at=excluded.approved_at;
 result:=jsonb_build_object('museum_id',m,'plan_code',a.target_plan,'catalog_version',a.target_version,'replayed',false);
 PERFORM public.subscription_write_audit(m,'subscription_contract_binding',s.id,before_value,result||jsonb_build_object('approval_id',a.id,'approved_by',a.approved_by,'request_id',p_request,'contract_evidence_sha256',a.contract_evidence_sha256,'billing_evidence_sha256',a.billing_evidence_sha256,'compatibility_evidence_sha256',a.compatibility_evidence_sha256,'confirmation','explicit_contract_commit','confirmed_at',clock_timestamp(),'confirmation_session_id',(auth.jwt()->>'session_id')::uuid,'reason',a.reason));
 DELETE FROM instituva_contract_private.transition_permits WHERE museum_id=m;
 INSERT INTO instituva_contract_private.binding_receipts(request_id,approval_id,museum_id,actor_id,result) VALUES(p_request,p_approval,m,actor,result);
 RETURN result;
END $$;


REVOKE ALL ON FUNCTION instituva_contract_private.commit_binding(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
-- Read-only authorization projection. No approval identifier from browser, no employee records.
CREATE FUNCTION public.instituva_central_contract_authorization(p_institution uuid,p_plan text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a instituva_contract_private.binding_approvals; s public.museum_subscriptions; b instituva_contract_private.contract_release; n integer; capacity integer; price integer; active_count integer;
BEGIN
 IF NOT central_private.can_read(p_institution,'contract.read') OR p_plan NOT IN ('esencial','profesional','empresarial') OR p_plan IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF NOT instituva_contract_private.binding_authorized(p_institution) OR NOT EXISTS(SELECT 1 FROM instituva_contract_private.activation_control WHERE singleton AND enabled) THEN
 RETURN jsonb_build_object('institution_id',p_institution,'plan_code',p_plan,'activation_enabled',false,'blocker','ACTIVATION_DISABLED');
 END IF;
 SELECT * INTO s FROM public.museum_subscriptions WHERE museum_id=p_institution;
 SELECT * INTO b FROM instituva_contract_private.contract_release WHERE museum_id=p_institution;
 SELECT count(*) INTO n FROM instituva_contract_private.binding_approvals x WHERE x.museum_id=p_institution AND x.actor_id=auth.uid() AND x.target_plan=p_plan
 AND x.expected_updated_at=s.updated_at AND x.expected_plan=s.plan_code AND x.expected_version IS NOT DISTINCT FROM b.version
 AND x.revoked_at IS NULL AND x.effective_at<=statement_timestamp() AND x.valid_until>statement_timestamp() AND x.compatibility_verified AND x.contract_verified AND x.billing_verified
 AND NOT EXISTS(SELECT 1 FROM instituva_contract_private.binding_receipts r WHERE r.approval_id=x.id);
 IF n<>1 OR s.status IS DISTINCT FROM 'active' THEN RETURN jsonb_build_object('institution_id',p_institution,'plan_code',p_plan,'activation_enabled',false,'blocker','APPROVAL_REQUIRED'); END IF;
 SELECT * INTO a FROM instituva_contract_private.binding_approvals x WHERE x.museum_id=p_institution AND x.actor_id=auth.uid() AND x.target_plan=p_plan
 AND x.expected_updated_at=s.updated_at AND x.expected_plan=s.plan_code AND x.expected_version IS NOT DISTINCT FROM b.version
 AND x.revoked_at IS NULL AND x.effective_at<=statement_timestamp() AND x.valid_until>statement_timestamp() AND x.compatibility_verified AND x.contract_verified AND x.billing_verified
 AND NOT EXISTS(SELECT 1 FROM instituva_contract_private.binding_receipts r WHERE r.approval_id=x.id);
 IF NOT EXISTS(SELECT 1 FROM instituva_contract_private.releases r WHERE r.version=a.target_version AND r.state='approved')
 OR NOT instituva_contract_private.matrix_matches(a.target_version)
 OR EXISTS(SELECT 1 FROM instituva_contract_private.plan_modules pm LEFT JOIN instituva_contract_private.capability_evidence e USING(version,module_code) WHERE pm.version=a.target_version AND e.verified IS DISTINCT FROM true)
 OR EXISTS(SELECT 1 FROM unnest(a.required_modules) req WHERE NOT EXISTS(SELECT 1 FROM instituva_contract_private.plan_modules pm WHERE pm.version=a.target_version AND pm.plan_code=a.target_plan AND pm.module_code=req))
 OR a.approved_by IS DISTINCT FROM auth.uid()
 THEN RETURN jsonb_build_object('institution_id',p_institution,'plan_code',p_plan,'activation_enabled',false,'blocker','RELEASE_NOT_READY'); END IF;
 SELECT employee_limit,monthly_amount_cents INTO capacity,price FROM public.subscription_plans WHERE code=p_plan;
 IF p_plan='empresarial' THEN capacity:=a.target_limit;price:=a.target_cents; ELSIF a.target_limit IS NOT NULL OR a.target_cents IS NOT NULL THEN capacity:=NULL; END IF;
 SELECT count(*) INTO active_count FROM public.employees WHERE museum_id=p_institution AND status='activo';
 IF capacity IS NULL OR capacity<1 OR active_count>capacity OR price IS NULL OR (p_plan='empresarial' AND price<250000) THEN RETURN jsonb_build_object('institution_id',p_institution,'plan_code',p_plan,'activation_enabled',false,'blocker','TERMS_OR_CAPACITY_BLOCKED'); END IF;
 RETURN jsonb_build_object('institution_id',p_institution,'plan_code',p_plan,'activation_enabled',true,'approval_id',a.id,'catalog_version',a.target_version,'valid_until',a.valid_until,'monthly_cents',price,'employee_limit',capacity,'active_employees',active_count);
END $$;
CREATE FUNCTION public.instituva_central_commit_contract(p_institution uuid,p_approval uuid,p_request uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT instituva_contract_private.commit_binding(p_institution,p_approval,p_request) $$;
REVOKE ALL ON FUNCTION public.instituva_central_contract_authorization(uuid,text),public.instituva_central_commit_contract(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.instituva_central_contract_authorization(uuid,text),public.instituva_central_commit_contract(uuid,uuid,uuid) TO authenticated;
-- Existing RPC grants preserved by CREATE OR REPLACE.
CREATE TABLE instituva_contract_private.bridge_fingerprints(signature text PRIMARY KEY,sha256 text NOT NULL);
ALTER TABLE instituva_contract_private.bridge_fingerprints ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON instituva_contract_private.bridge_fingerprints FROM PUBLIC,anon,authenticated;
INSERT INTO instituva_contract_private.bridge_fingerprints SELECT s,encode(extensions.digest(convert_to(pg_get_functiondef(s::regprocedure),'UTF8'),'sha256'),'hex') FROM unnest(ARRAY['public.subscription_change_plan(text,integer,integer,text)','public.subscription_module_decision(uuid,text)','public.subscription_snapshot()','public.instituva_ai_account_context()']) s;
COMMIT;
