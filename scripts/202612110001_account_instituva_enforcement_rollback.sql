-- Reverses 202612110001 without deleting employees, collections, finance rows, or invoices.
-- Refuses when an institutional invoice or an explicit language preference exists.
-- Restores the seat, plan-change, and snapshot functions from 202612080003 / 202612080001.
-- Does not change a museum plan and does not call Stripe.
begin;

do $refuse_account_rollback$
begin
  if exists (select 1 from public.subscription_invoices) then
    raise exception 'ROLLBACK_REFUSED_INSTITUTIONAL_INVOICE'
      using errcode = 'P0001',
            hint = 'Keep the invoice rows. Use a forward correction; never restore production over subsequent institutional activity.';
  end if;
  if exists (select 1 from public.profiles where preferred_language is not null) then
    raise exception 'ROLLBACK_REFUSED_LANGUAGE_PREFERENCE'
      using errcode = 'P0001',
            hint = 'An explicit language preference exists. Clear only synthetic preferences in an isolated database before reversing.';
  end if;
  if exists (select 1 from public.subscription_legacy_compatibility) then
    raise exception 'ROLLBACK_REFUSED_LEGACY_COMPATIBILITY'
      using errcode = 'P0001',
            hint = 'A compatibility approval exists. Do not drop it from this script.';
  end if;
  if exists (select 1 from public.museums where default_language is distinct from 'es') then
    raise exception 'ROLLBACK_REFUSED_MUSEUM_LANGUAGE'
      using errcode = 'P0001',
            hint = 'A museum default language is not Spanish. Do not drop it from this script.';
  end if;
end
$refuse_account_rollback$;

-- Match optional-table handling in the forward migration. Some museums
-- do not have a dedicated announcements table.
do $rollback_module_triggers$
declare
  item record;
begin
  for item in select * from (values
    ('maintenance_tasks', 'subscription_module_write_guard'),
    ('institutional_announcements', 'subscription_module_write_guard'),
    ('rental_approval_controls', 'subscription_module_write_guard'),
    ('calendar_events', 'subscription_module_write_guard'),
    ('app_records', 'subscription_app_record_rental_guard')
  ) as mapped(tab, trigger_name)
  loop
    if to_regclass('public.' || item.tab) is not null then
      execute format('drop trigger if exists %I on public.%I', item.trigger_name, item.tab);
    end if;
  end loop;
end
$rollback_module_triggers$;
drop function if exists public.subscription_app_record_rental_guard();

drop function if exists public.instituva_ai_account_context();
drop function if exists public.subscription_record_stripe_invoice(text, text, text, text, text, text, integer, text, uuid, date, text);
drop function if exists public.subscription_invoice_reconciliation(text, integer, integer);
drop function if exists public.subscription_module_write_guard();
drop function if exists public.subscription_assert_module(text);
drop function if exists public.subscription_module_decision(uuid, text);
drop function if exists public.language_set_preference(text);

create or replace function public.subscription_assert_employee_seat(p_museum uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  sub public.museum_subscriptions;
  v_limit integer;
  v_active integer;
begin
  if p_museum is null then
    raise exception 'SUBSCRIPTION_NOT_ACTIVE' using errcode = 'P0001';
  end if;
  select * into sub
  from public.museum_subscriptions
  where museum_id = p_museum
  for update;
  if not found then
    raise exception 'SUBSCRIPTION_NOT_ACTIVE' using errcode = 'P0001';
  end if;
  if sub.status = 'legacy_access' then
    return;
  end if;
  if sub.status <> 'active' then
    raise exception 'SUBSCRIPTION_NOT_ACTIVE' using errcode = 'P0001';
  end if;
  if sub.plan_code = 'empresarial' then
    v_limit := sub.custom_employee_limit;
  else
    select employee_limit into v_limit
    from public.subscription_plans
    where code = sub.plan_code;
  end if;
  if v_limit is null then
    raise exception 'EMPLOYEE_LIMIT_UNSET' using errcode = 'P0001';
  end if;
  select count(*)::integer into v_active
  from public.employees
  where museum_id = p_museum and status = 'activo';
  if v_active >= v_limit then
    raise exception 'EMPLOYEE_SEAT_LIMIT' using errcode = 'P0001';
  end if;
end
$$;

create or replace function public.subscription_change_plan(
  p_plan_code text,
  p_custom_employee_limit integer,
  p_custom_monthly_cents integer,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  sub public.museum_subscriptions;
  saved public.museum_subscriptions;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_monthly integer;
  v_custom integer;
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
  select * into sub from public.museum_subscriptions where museum_id = m for update;
  if not found then
    raise exception 'SUBSCRIPTION_NOT_FOUND' using errcode = 'P0001';
  end if;
  if p_plan_code = 'empresarial' then
    if p_custom_monthly_cents is null or p_custom_monthly_cents < 250000 then
      raise exception 'ENTERPRISE_MINIMUM' using errcode = '22023';
    end if;
    if p_custom_employee_limit is not null and p_custom_employee_limit < 1 then
      raise exception 'ENTERPRISE_LIMIT_INVALID' using errcode = '22023';
    end if;
    v_monthly := p_custom_monthly_cents;
    v_custom := p_custom_employee_limit;
  else
    select monthly_amount_cents into v_monthly
    from public.subscription_plans where code = p_plan_code;
    v_custom := null;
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
$$;

create or replace function public.subscription_snapshot()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  sub public.museum_subscriptions;
  v_limit integer;
  v_active integer;
  v_block text;
  v_name text;
  v_catalog jsonb;
begin
  if m is null or auth.uid() is null then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'code', plan.code,
    'display_name', plan.display_name,
    'monthly_amount_cents', plan.monthly_amount_cents,
    'employee_limit', plan.employee_limit,
    'currency', plan.currency
  ) order by plan.monthly_amount_cents), '[]'::jsonb)
  into v_catalog
  from public.subscription_plans plan;
  select count(*)::integer into v_active
  from public.employees
  where museum_id = m and status = 'activo';
  select * into sub from public.museum_subscriptions where museum_id = m;
  if not found then
    return jsonb_build_object(
      'museum_id', m,
      'status', 'unsubscribed',
      'plan_code', null,
      'plan_name', null,
      'monthly_amount_cents', null,
      'employee_limit', null,
      'active_employees', v_active,
      'enforcement', true,
      'hiring_allowed', false,
      'hiring_block_reason', 'SUBSCRIPTION_NOT_ACTIVE',
      'current_period_end', null,
      'stripe_linked', false,
      'catalog', v_catalog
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
    'museum_id', m,
    'status', sub.status,
    'plan_code', sub.plan_code,
    'plan_name', v_name,
    'monthly_amount_cents', sub.monthly_amount_cents,
    'employee_limit', v_limit,
    'active_employees', v_active,
    'enforcement', coalesce(sub.enforcement, false),
    'hiring_allowed', v_block is null,
    'hiring_block_reason', v_block,
    'current_period_end', sub.current_period_end,
    'stripe_linked', sub.stripe_subscription_id is not null,
    'catalog', v_catalog
  );
end
$$;

drop function if exists public.language_preference_explicit();
drop function if exists public.language_resolve();

-- This index was created by 202612110001, not by a historical migration.
drop index if exists public.employees_account_active_museum_idx;

drop table if exists public.subscription_invoices;
drop table if exists public.subscription_legacy_compatibility;
drop table if exists public.subscription_plan_modules;
drop table if exists public.subscription_catalog_release;

alter table public.profiles drop column if exists preferred_language;
alter table public.museums drop column if exists default_language;

delete from supabase_migrations.schema_migrations where version = '202612110001';

notify pgrst, 'reload schema';
commit;
