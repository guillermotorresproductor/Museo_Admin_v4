-- Cuenta INSTITUVA phase: server catalog, quota lock, invoices, language.
-- Does not update museum_subscriptions, employees, collections, finance, or Stripe.
-- Does not assign Esencial. The compatibility table is created empty.
-- Do not apply this file to production until the isolated checks in the report pass.
begin;

-- Bounded lock wait: fail atomically rather than blocking institutional work.
set local lock_timeout = '5s';

do $catalog_guard$
begin
  if not exists (
    select 1 from public.subscription_plans
    where code = 'esencial' and monthly_amount_cents = 100000
      and employee_limit = 10 and currency = 'USD'
  ) or not exists (
    select 1 from public.subscription_plans
    where code = 'profesional' and monthly_amount_cents = 160000
      and employee_limit = 25 and currency = 'USD'
  ) or not exists (
    select 1 from public.subscription_plans
    where code = 'empresarial' and monthly_amount_cents = 250000
      and employee_limit is null and currency = 'USD'
  ) then
    raise exception 'SUBSCRIPTION_CATALOG_MISMATCH' using errcode = 'P0001';
  end if;
end
$catalog_guard$;

-- One institution at a time: accelerate the exact active-seat predicate used
-- by the snapshot, quota check, and transactional plan change. No row rewrite.
create index employees_account_active_museum_idx
  on public.employees (museum_id) where status = 'activo';

create table if not exists public.subscription_catalog_release (
  version text primary key,
  currency text not null check (currency = 'USD'),
  published_on date not null
);

insert into public.subscription_catalog_release (version, currency, published_on)
values ('2026-12-11.1', 'USD', date '2026-12-11')
on conflict (version) do nothing;

create table if not exists public.subscription_plan_modules (
  plan_code text not null references public.subscription_plans(code),
  module_code text not null,
  primary key (plan_code, module_code),
  check (module_code in (
    'dashboard', 'human_resources', 'finance', 'collections', 'inventory',
    'employee_space', 'memberships', 'events', 'notifications', 'forms',
    'rentals', 'ushers', 'maintenance', 'announcements'
  ))
);

insert into public.subscription_plan_modules (plan_code, module_code)
select plan_code, module_code
from (values
  ('esencial', 'dashboard'),
  ('esencial', 'human_resources'),
  ('esencial', 'finance'),
  ('esencial', 'collections'),
  ('esencial', 'inventory'),
  ('esencial', 'employee_space'),
  ('esencial', 'memberships'),
  ('esencial', 'events'),
  ('esencial', 'notifications'),
  ('esencial', 'forms'),
  ('profesional', 'dashboard'),
  ('profesional', 'human_resources'),
  ('profesional', 'finance'),
  ('profesional', 'collections'),
  ('profesional', 'inventory'),
  ('profesional', 'employee_space'),
  ('profesional', 'memberships'),
  ('profesional', 'events'),
  ('profesional', 'notifications'),
  ('profesional', 'forms'),
  ('profesional', 'rentals'),
  ('profesional', 'ushers'),
  ('profesional', 'maintenance'),
  ('profesional', 'announcements'),
  ('empresarial', 'dashboard'),
  ('empresarial', 'human_resources'),
  ('empresarial', 'finance'),
  ('empresarial', 'collections'),
  ('empresarial', 'inventory'),
  ('empresarial', 'employee_space'),
  ('empresarial', 'memberships'),
  ('empresarial', 'events'),
  ('empresarial', 'notifications'),
  ('empresarial', 'forms'),
  ('empresarial', 'rentals'),
  ('empresarial', 'ushers'),
  ('empresarial', 'maintenance'),
  ('empresarial', 'announcements')
) as seed(plan_code, module_code)
on conflict (plan_code, module_code) do nothing;

create table if not exists public.subscription_legacy_compatibility (
  museum_id uuid primary key references public.museums(id) on delete restrict,
  plan_code text not null check (plan_code = 'esencial'),
  approved_at timestamptz not null,
  note text not null check (length(btrim(note)) between 3 and 2000)
);

comment on table public.subscription_legacy_compatibility is
  'Empty until an isolated operational review approves Esencial for one inherited museum. This migration inserts no row.';

create table if not exists public.subscription_invoices (
  id uuid primary key default gen_random_uuid(),
  museum_id uuid not null references public.museums(id) on delete restrict,
  stripe_invoice_id text not null unique check (stripe_invoice_id ~ '^in_[A-Za-z0-9]+$'),
  stripe_event_id text not null check (stripe_event_id ~ '^evt_[A-Za-z0-9]+$'),
  status text not null check (status in ('pending', 'paid', 'voided')),
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null check (currency = 'USD'),
  plan_code text references public.subscription_plans(code),
  issued_on date,
  reconciliation text not null check (reconciliation in ('matched', 'amount_mismatch', 'plan_unknown')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.subscription_invoices is
  'Institutional INSTITUVA invoices. Separate from museum finance. Rows come only from a verified Stripe invoice event. No row is fabricated by this migration.';

create index if not exists subscription_invoices_museum
  on public.subscription_invoices (museum_id, issued_on desc, created_at desc);

alter table public.profiles
  add column if not exists preferred_language text
  check (preferred_language is null or preferred_language in ('es', 'en'));

alter table public.museums
  add column if not exists default_language text not null default 'es'
  check (default_language in ('es', 'en'));

comment on column public.profiles.preferred_language is
  'Explicit user language. Null keeps the museum default. A browser language never writes this column.';

create or replace function public.language_resolve()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when profile.preferred_language in ('es', 'en') then profile.preferred_language
    when museum.default_language in ('es', 'en') then museum.default_language
    else 'es'
  end
  from public.profiles profile
  left join public.museums museum on museum.id = profile.museum_id
  where profile.id = auth.uid();
$$;

create or replace function public.language_preference_explicit()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and preferred_language in ('es', 'en')
  );
$$;

create or replace function public.language_set_preference(p_language text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_language text := nullif(lower(btrim(coalesce(p_language, ''))), '');
begin
  if auth.uid() is null then
    raise exception 'LANGUAGE_FORBIDDEN' using errcode = '42501';
  end if;
  if v_language is not null and v_language not in ('es', 'en') then
    raise exception 'LANGUAGE_UNSUPPORTED' using errcode = '22023';
  end if;
  update public.profiles
  set preferred_language = v_language,
      updated_at = now()
  where id = auth.uid();
  if not found then
    raise exception 'LANGUAGE_FORBIDDEN' using errcode = '42501';
  end if;
  return public.language_resolve();
end
$$;

create or replace function public.subscription_module_decision(p_museum uuid, p_module text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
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
$$;

comment on function public.subscription_module_decision(uuid, text) is
  'Null means the write may continue. legacy_access is the only bypass. RBAC and RLS still apply. Historical rows are not deleted.';

create or replace function public.subscription_assert_module(p_module text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_block text := public.subscription_module_decision(public.current_user_museum_id(), p_module);
begin
  if v_block is not null then
    raise exception using message = v_block, errcode = 'P0001';
  end if;
end
$$;

create or replace function public.subscription_module_write_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_module text := nullif(tg_argv[0], '');
  v_block text;
begin
  if tg_table_name = 'calendar_events' then
    v_module := case new.calendar_type
      when 'general' then 'events'
      when 'ujieres' then 'ushers'
      when 'mantenimiento' then 'maintenance'
      else null
    end;
  end if;
  if v_module is null then
    raise exception 'SUBSCRIPTION_MODULE_BLOCKED' using errcode = 'P0001';
  end if;
  v_block := public.subscription_module_decision(new.museum_id, v_module);
  if v_block is not null then
    raise exception using message = v_block, errcode = 'P0001';
  end if;
  return new;
end
$$;

do $module_triggers$
declare
  item record;
begin
  for item in
    select * from (values
      ('maintenance_tasks', 'maintenance'),
      ('institutional_announcements', 'announcements'),
      ('rental_approval_controls', 'rentals'),
      ('calendar_events', '')
    ) as mapped(tab, module)
  loop
    if to_regclass('public.' || item.tab) is not null then
      execute format('drop trigger if exists subscription_module_write_guard on public.%I', item.tab);
      execute format(
        'create trigger subscription_module_write_guard before insert or update on public.%I for each row execute function public.subscription_module_write_guard(%L)',
        item.tab, item.module
      );
    end if;
  end loop;
end
$module_triggers$;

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
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('instituva-subscription:' || p_museum::text)::bigint);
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
$$;

create or replace function public.subscription_invoice_reconciliation(
  p_plan_code text,
  p_amount integer,
  p_contracted integer
) returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_plan_code is null then 'plan_unknown'
    when p_plan_code = 'esencial' and p_amount = 100000 then 'matched'
    when p_plan_code = 'profesional' and p_amount = 160000 then 'matched'
    when p_plan_code = 'empresarial' and p_amount >= 250000 and p_amount is not distinct from p_contracted then 'matched'
    else 'amount_mismatch'
  end;
$$;

create or replace function public.subscription_record_stripe_invoice(
  p_event_id text,
  p_event_type text,
  p_invoice_id text,
  p_subscription_id text,
  p_customer_id text,
  p_status text,
  p_amount_cents integer,
  p_currency text,
  p_museum_id uuid,
  p_issued_on date,
  p_payload_sha256 text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
  sub public.museum_subscriptions;
  existing public.subscription_invoices;
  v_status text;
  v_result text := 'ignored';
  v_rank integer;
  v_existing_rank integer;
  v_reconciliation text;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'SUBSCRIPTION_WEBHOOK_FORBIDDEN' using errcode = '42501';
  end if;
  if p_event_id is null or p_event_id !~ '^evt_[A-Za-z0-9]+$'
     or p_payload_sha256 is null or p_payload_sha256 !~ '^[0-9a-f]{64}$'
     or p_invoice_id is null or p_invoice_id !~ '^in_[A-Za-z0-9]+$' then
    raise exception 'STRIPE_EVENT_INVALID' using errcode = '22023';
  end if;
  insert into public.stripe_webhook_events (id, event_type, museum_id, payload_sha256, result)
  values (p_event_id, left(coalesce(p_event_type, ''), 120), null, p_payload_sha256, 'received')
  on conflict (id) do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return jsonb_build_object('duplicate', true, 'event_id', p_event_id);
  end if;
  v_status := case
    when p_event_type = 'invoice.paid' and p_status = 'paid' then 'paid'
    when p_event_type = 'invoice.voided' and p_status = 'void' then 'voided'
    when p_event_type = 'invoice.finalized' and p_status in ('open', 'draft') then 'pending'
    else null
  end;
  if v_status is null
     or p_currency is distinct from 'usd'
     or p_amount_cents is null
     or p_amount_cents < 0
     or p_subscription_id is null
     or p_subscription_id !~ '^sub_[A-Za-z0-9]+$' then
    v_result := 'ignored_invoice';
  else
    select * into sub
    from public.museum_subscriptions
    where stripe_subscription_id = p_subscription_id
    for update;
    if not found or sub.status = 'legacy_access' then
      v_result := 'ignored_no_subscription';
    elsif p_museum_id is not null and p_museum_id is distinct from sub.museum_id then
      v_result := 'ignored_museum_mismatch';
    elsif p_customer_id is not null and sub.stripe_customer_id is not null and p_customer_id is distinct from sub.stripe_customer_id then
      v_result := 'ignored_museum_mismatch';
    else
      v_reconciliation := public.subscription_invoice_reconciliation(sub.plan_code, p_amount_cents, sub.monthly_amount_cents);
      select * into existing
      from public.subscription_invoices
      where stripe_invoice_id = p_invoice_id
      for update;
      v_rank := case v_status when 'pending' then 1 when 'paid' then 2 when 'voided' then 3 else 0 end;
      if not found then
        insert into public.subscription_invoices (
          museum_id, stripe_invoice_id, stripe_event_id, status, amount_cents, currency,
          plan_code, issued_on, reconciliation
        ) values (
          sub.museum_id, p_invoice_id, p_event_id, v_status, p_amount_cents, 'USD',
          sub.plan_code, p_issued_on, v_reconciliation
        );
        v_result := 'recorded';
      else
        v_existing_rank := case existing.status when 'pending' then 1 when 'paid' then 2 when 'voided' then 3 else 0 end;
        if existing.museum_id is distinct from sub.museum_id then
          v_result := 'ignored_museum_mismatch';
        elsif v_rank < v_existing_rank then
          v_result := 'ignored_status_regression';
        else
          update public.subscription_invoices
          set status = v_status,
              amount_cents = p_amount_cents,
              stripe_event_id = p_event_id,
              reconciliation = v_reconciliation,
              issued_on = coalesce(p_issued_on, issued_on),
              updated_at = now()
          where id = existing.id;
          v_result := 'recorded';
        end if;
      end if;
    end if;
  end if;
  update public.stripe_webhook_events set result = v_result where id = p_event_id;
  return jsonb_build_object('duplicate', false, 'result', v_result, 'event_id', p_event_id);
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
  v_invoices jsonb;
  v_language text;
begin
  if m is null or auth.uid() is null then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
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
  select coalesce(jsonb_agg(item.payload order by item.issued_on desc nulls last, item.created_at desc), '[]'::jsonb)
  into v_invoices
  from (
    select invoice.issued_on, invoice.created_at, jsonb_build_object(
      'status', invoice.status,
      'amount_cents', invoice.amount_cents,
      'currency', invoice.currency,
      'plan_code', invoice.plan_code,
      'issued_on', invoice.issued_on,
      'reconciliation', invoice.reconciliation,
      'reference', invoice.stripe_invoice_id
    ) as payload
    from public.subscription_invoices invoice
    where invoice.museum_id = m
    order by invoice.issued_on desc nulls last, invoice.created_at desc
    limit 24
  ) item;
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
      'catalog', v_catalog,
      'invoices', v_invoices,
      'language', v_language,
      'language_explicit', public.language_preference_explicit(),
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
    'catalog', v_catalog,
    'invoices', v_invoices,
    'language', v_language,
    'language_explicit', public.language_preference_explicit(),
    'catalog_version', '2026-12-11.1'
  );
end
$$;

create or replace function public.instituva_ai_account_context()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  sub public.museum_subscriptions;
begin
  if m is null or auth.uid() is null then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
  select * into sub from public.museum_subscriptions where museum_id = m;
  return jsonb_build_object(
    'read_only', true,
    'language', coalesce(public.language_resolve(), 'es'),
    'language_explicit', public.language_preference_explicit(),
    'catalog_version', '2026-12-11.1',
    'currency', 'USD',
    'museum_plan_code', sub.plan_code,
    'museum_status', coalesce(sub.status, 'unsubscribed'),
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
$$;

comment on function public.instituva_ai_account_context() is
  'Read-only commercial catalog and the caller language. It does not translate stored records, names, identifiers, or historical documents, and it returns no Stripe secret.';

revoke all on public.subscription_catalog_release from public, anon, authenticated;
revoke all on public.subscription_plan_modules from public, anon;
revoke all on public.subscription_legacy_compatibility from public, anon, authenticated;
revoke all on public.subscription_invoices from public, anon, authenticated;
grant select on public.subscription_plan_modules to authenticated;
grant select on public.subscription_invoices to authenticated;

alter table public.subscription_catalog_release enable row level security;
alter table public.subscription_plan_modules enable row level security;
alter table public.subscription_legacy_compatibility enable row level security;
alter table public.subscription_invoices enable row level security;

drop policy if exists subscription_plan_modules_read on public.subscription_plan_modules;
create policy subscription_plan_modules_read on public.subscription_plan_modules
  for select to authenticated using (true);

drop policy if exists subscription_invoices_read on public.subscription_invoices;
create policy subscription_invoices_read on public.subscription_invoices
  for select to authenticated using (
    museum_id = public.current_user_museum_id()
    and public.has_permission('system.configure')
  );

revoke all on function public.language_resolve() from public, anon;
revoke all on function public.language_preference_explicit() from public, anon;
revoke all on function public.language_set_preference(text) from public, anon;
revoke all on function public.subscription_module_decision(uuid, text) from public, anon, authenticated;
revoke all on function public.subscription_assert_module(text) from public, anon;
revoke all on function public.subscription_module_write_guard() from public, anon, authenticated;
revoke all on function public.subscription_invoice_reconciliation(text, integer, integer) from public, anon, authenticated;
revoke all on function public.subscription_record_stripe_invoice(text, text, text, text, text, text, integer, text, uuid, date, text) from public, anon, authenticated;
revoke all on function public.instituva_ai_account_context() from public, anon;

grant execute on function public.language_resolve() to authenticated;
grant execute on function public.language_preference_explicit() to authenticated;
grant execute on function public.language_set_preference(text) to authenticated;
grant execute on function public.subscription_assert_module(text) to authenticated;
grant execute on function public.subscription_record_stripe_invoice(text, text, text, text, text, text, integer, text, uuid, date, text) to service_role;
grant execute on function public.instituva_ai_account_context() to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
select '202612110001', 'account_instituva_enforcement'
where not exists (
  select 1 from supabase_migrations.schema_migrations where version = '202612110001'
);

notify pgrst, 'reload schema';
commit;
