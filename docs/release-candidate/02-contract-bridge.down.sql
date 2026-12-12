-- Revert unused bridge only. Once any authorization/approval/contract history exists, use a forward correction.
BEGIN;
SET LOCAL lock_timeout='5s';
LOCK TABLE central_private.binding_grants,instituva_contract_private.activation_control,instituva_contract_private.binding_approvals,instituva_contract_private.binding_receipts,instituva_contract_private.transition_permits,instituva_contract_private.contract_release,public.subscription_events,public.audit_logs IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM central_private.binding_grants) OR EXISTS(SELECT 1 FROM instituva_contract_private.activation_control WHERE enabled OR ceo_user_id IS NOT NULL)
 OR EXISTS(SELECT 1 FROM instituva_contract_private.binding_approvals) OR EXISTS(SELECT 1 FROM instituva_contract_private.binding_receipts) OR EXISTS(SELECT 1 FROM instituva_contract_private.transition_permits)
 OR EXISTS(SELECT 1 FROM instituva_contract_private.contract_release) OR EXISTS(SELECT 1 FROM public.subscription_events WHERE central_actor_id IS NOT NULL) OR EXISTS(SELECT 1 FROM public.audit_logs WHERE central_actor_id IS NOT NULL)
 OR (SELECT count(*) FROM instituva_contract_private.bridge_fingerprints)<>4
 OR EXISTS(SELECT 1 FROM instituva_contract_private.bridge_fingerprints f WHERE f.sha256 IS DISTINCT FROM encode(extensions.digest(convert_to(pg_get_functiondef(f.signature::regprocedure),'UTF8'),'sha256'),'hex'))
 THEN RAISE EXCEPTION 'ROLLBACK_REFUSED_PRESERVE_CONTRACT_HISTORY'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.instituva_ai_account_context()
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
CREATE OR REPLACE FUNCTION public.subscription_change_plan(p_plan_code text, p_custom_employee_limit integer, p_custom_monthly_cents integer, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  m uuid := public.current_user_museum_id();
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
  if m is null or public.has_permission('system.configure') is not true then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
  if v_reason is null or length(v_reason) > 2000 then
    raise exception 'SUBSCRIPTION_REASON_REQUIRED' using errcode = '22023';
  end if;
  if p_plan_code not in ('esencial', 'profesional', 'empresarial') then
    raise exception 'SUBSCRIPTION_PLAN_UNKNOWN' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-subscription:' || m::text)::bigint);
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
  return public.subscription_snapshot();
end
$function$;
CREATE OR REPLACE FUNCTION public.subscription_module_decision(p_museum uuid, p_module text)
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
CREATE OR REPLACE FUNCTION public.subscription_snapshot()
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
DROP FUNCTION public.instituva_central_commit_contract(uuid,uuid,uuid);
DROP FUNCTION public.instituva_central_contract_authorization(uuid,text);
DROP TRIGGER instituva_central_subscription_actor ON public.subscription_events;
DROP TRIGGER instituva_central_audit_actor ON public.audit_logs;
DROP TRIGGER instituva_protect_bound_contract ON public.museum_subscriptions;
ALTER TABLE public.subscription_events DROP CONSTRAINT subscription_events_actor_exclusive,DROP COLUMN central_actor_id;
ALTER TABLE public.audit_logs DROP CONSTRAINT audit_logs_actor_exclusive,DROP COLUMN central_actor_id;
DROP FUNCTION instituva_contract_private.commit_binding(uuid,uuid,uuid);
DROP FUNCTION instituva_contract_private.prepare_binding(uuid,text,text,integer,integer,timestamptz,text,text,text[],text,text,text,text,timestamptz,timestamptz);
DROP FUNCTION instituva_contract_private.binding_authorized(uuid);
DROP FUNCTION instituva_contract_private.live_actor();
DROP FUNCTION instituva_contract_private.attribute_central_event();
DROP FUNCTION instituva_contract_private.protect_bound_contract();
DROP FUNCTION instituva_contract_private.account_projection();
DROP FUNCTION instituva_contract_private.ai_projection();
DROP FUNCTION instituva_contract_private.contract_catalog();
DROP FUNCTION instituva_contract_private.module_decision(uuid,text);
DROP FUNCTION instituva_contract_private.apply_plan_core(uuid,text,integer,integer,text);
DROP FUNCTION instituva_contract_private.legacy_module_decision(uuid,text);
DROP FUNCTION instituva_contract_private.legacy_snapshot();
DROP FUNCTION instituva_contract_private.legacy_ai_context();
DROP TABLE instituva_contract_private.transition_permits;
DROP TABLE instituva_contract_private.binding_receipts;
DROP TABLE instituva_contract_private.binding_approvals;
DROP FUNCTION instituva_contract_private.approval_guard();
DROP TABLE instituva_contract_private.activation_control;
DROP TABLE instituva_contract_private.bridge_fingerprints;
DROP TABLE central_private.binding_grants;
COMMIT;
