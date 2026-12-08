-- Museum subscriptions. Additive and reversible.
-- Does not update employees, collection records, finance rows, or Stripe.
-- Does not assign a commercial plan to museums that already exist.
--
-- Authorized commercial catalog for this implementation:
--   esencial      100000 cents USD / month, 10 employees
--   profesional   160000 cents USD / month, 25 employees
--   empresarial   minimum 250000 cents USD / month, employee limit set per museum
-- Public marketing pages elsewhere still show other prices, employee caps,
-- storage allowances, and AI-agent allowances. Those conflicting limits are
-- not enforced. No grace period is introduced.
begin;

create table if not exists public.subscription_plans (
  code text primary key check (code in ('esencial', 'profesional', 'empresarial')),
  display_name text not null,
  monthly_amount_cents integer not null,
  employee_limit integer,
  currency text not null default 'USD' check (currency = 'USD'),
  check (
    (code = 'esencial' and monthly_amount_cents = 100000 and employee_limit = 10)
    or (code = 'profesional' and monthly_amount_cents = 160000 and employee_limit = 25)
    or (code = 'empresarial' and monthly_amount_cents = 250000 and employee_limit is null)
  )
);

insert into public.subscription_plans (code, display_name, monthly_amount_cents, employee_limit)
values
  ('esencial', 'Esencial', 100000, 10),
  ('profesional', 'Profesional', 160000, 25),
  ('empresarial', 'Empresarial', 250000, null)
on conflict (code) do nothing;

create table if not exists public.museum_subscriptions (
  id uuid primary key default gen_random_uuid(),
  museum_id uuid not null unique references public.museums(id) on delete restrict,
  plan_code text references public.subscription_plans(code),
  status text not null check (status in ('legacy_access', 'active', 'past_due', 'canceled', 'pending')),
  enforcement boolean not null default false,
  custom_employee_limit integer check (custom_employee_limit is null or custom_employee_limit >= 1),
  monthly_amount_cents integer check (monthly_amount_cents is null or monthly_amount_cents >= 0),
  stripe_customer_id text check (stripe_customer_id is null or stripe_customer_id ~ '^cus_[A-Za-z0-9]+$'),
  stripe_subscription_id text check (stripe_subscription_id is null or stripe_subscription_id ~ '^sub_[A-Za-z0-9]+$'),
  current_period_start timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (status = 'legacy_access' and plan_code is null and enforcement = false
      and monthly_amount_cents is null and custom_employee_limit is null
      and stripe_customer_id is null and stripe_subscription_id is null)
    or (status <> 'legacy_access' and plan_code is not null)
  ),
  check (plan_code is distinct from 'empresarial' or monthly_amount_cents is null or monthly_amount_cents >= 250000),
  check (plan_code not in ('esencial', 'profesional') or custom_employee_limit is null)
);

comment on table public.museum_subscriptions is
  'One subscription row per museum. legacy_access preserves museums that predate this catalog. Plan changes never delete employees or institutional records.';

create table if not exists public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  museum_id uuid not null references public.museums(id) on delete restrict,
  subscription_id uuid references public.museum_subscriptions(id) on delete restrict,
  actor_id uuid references public.profiles(id) on delete restrict,
  event_type text not null check (length(btrim(event_type)) between 3 and 80),
  stripe_event_id text unique check (stripe_event_id is null or stripe_event_id ~ '^evt_[A-Za-z0-9]+$'),
  reason text check (reason is null or length(btrim(reason)) between 3 and 2000),
  before_value jsonb,
  after_value jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists subscription_events_museum
  on public.subscription_events (museum_id, created_at desc, id);

create table if not exists public.stripe_webhook_events (
  id text primary key check (id ~ '^evt_[A-Za-z0-9]+$'),
  event_type text not null,
  museum_id uuid references public.museums(id) on delete restrict,
  payload_sha256 text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  result text not null,
  received_at timestamptz not null default now()
);

create or replace function public.subscription_events_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'SUBSCRIPTION_EVENT_IMMUTABLE' using errcode = '42501';
end
$$;

drop trigger if exists subscription_events_no_rewrite on public.subscription_events;
create trigger subscription_events_no_rewrite
  before update or delete on public.subscription_events
  for each row execute function public.subscription_events_immutable();

create or replace function public.stripe_webhook_events_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'STRIPE_EVENT_IMMUTABLE' using errcode = '42501';
  end if;
  if new.id is distinct from old.id
     or new.event_type is distinct from old.event_type
     or new.museum_id is distinct from old.museum_id
     or new.payload_sha256 is distinct from old.payload_sha256
     or new.received_at is distinct from old.received_at
     or old.result is distinct from 'received' then
    raise exception 'STRIPE_EVENT_IMMUTABLE' using errcode = '42501';
  end if;
  return new;
end
$$;

drop trigger if exists stripe_webhook_events_no_rewrite on public.stripe_webhook_events;
create trigger stripe_webhook_events_no_rewrite
  before update or delete on public.stripe_webhook_events
  for each row execute function public.stripe_webhook_events_guard();

create or replace function public.subscription_hiring_block(p_museum uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  sub public.museum_subscriptions;
  v_limit integer;
  v_active integer;
begin
  if p_museum is null then
    return 'SUBSCRIPTION_NOT_ACTIVE';
  end if;
  select * into sub from public.museum_subscriptions where museum_id = p_museum;
  if not found or sub.status = 'legacy_access' or sub.enforcement is not true then
    return null;
  end if;
  if sub.status <> 'active' then
    return 'SUBSCRIPTION_NOT_ACTIVE';
  end if;
  if sub.plan_code = 'empresarial' then
    v_limit := sub.custom_employee_limit;
  else
    select employee_limit into v_limit
    from public.subscription_plans
    where code = sub.plan_code;
  end if;
  if v_limit is null then
    return null;
  end if;
  select count(*)::integer into v_active
  from public.employees
  where museum_id = p_museum and status = 'activo';
  if v_active >= v_limit then
    return 'EMPLOYEE_SEAT_LIMIT';
  end if;
  return null;
end
$$;

create or replace function public.subscription_assert_employee_seat(p_museum uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_block text := public.subscription_hiring_block(p_museum);
begin
  if v_block = 'EMPLOYEE_SEAT_LIMIT' then
    raise exception 'EMPLOYEE_SEAT_LIMIT' using errcode = 'P0001';
  elsif v_block = 'SUBSCRIPTION_NOT_ACTIVE' then
    raise exception 'SUBSCRIPTION_NOT_ACTIVE' using errcode = 'P0001';
  elsif v_block is not null then
    raise exception 'SUBSCRIPTION_NOT_ACTIVE' using errcode = 'P0001';
  end if;
end
$$;

create or replace function public.employees_subscription_seat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and new.status = 'activo' then
    perform public.subscription_assert_employee_seat(new.museum_id);
  elsif tg_op = 'UPDATE' and new.status = 'activo' and old.status is distinct from 'activo' then
    perform public.subscription_assert_employee_seat(new.museum_id);
  end if;
  return new;
end
$$;

drop trigger if exists employees_subscription_seat on public.employees;
create trigger employees_subscription_seat
  before insert or update of status on public.employees
  for each row execute function public.employees_subscription_seat();

create or replace function public.subscription_write_audit(
  p_museum uuid,
  p_action text,
  p_record uuid,
  p_before jsonb,
  p_after jsonb
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_column text;
begin
  select a.attname into actor_column
  from pg_catalog.pg_attribute a
  where a.attrelid = 'public.audit_logs'::regclass
    and not a.attisdropped
    and a.attname in ('user_id', 'actor_user_id')
  order by case a.attname when 'user_id' then 0 else 1 end
  limit 1;
  if actor_column is null then
    raise exception 'AUDIT_SCHEMA_UNAVAILABLE' using errcode = '55000';
  end if;
  execute pg_catalog.format(
    'insert into public.audit_logs (museum_id, %I, action, table_name, record_id, old_value, new_value)
     values ($1, $2, $3, $4, $5, $6, $7)',
    actor_column
  )
  using p_museum, auth.uid(), p_action, 'museum_subscriptions', p_record, p_before, p_after;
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
begin
  if m is null or auth.uid() is null then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
  select * into sub from public.museum_subscriptions where museum_id = m;
  if sub.plan_code = 'empresarial' then
    v_limit := sub.custom_employee_limit;
  elsif sub.plan_code is not null then
    select employee_limit into v_limit from public.subscription_plans where code = sub.plan_code;
  end if;
  select display_name into v_name from public.subscription_plans where code = sub.plan_code;
  select count(*)::integer into v_active from public.employees where museum_id = m and status = 'activo';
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
    'catalog', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'code', plan.code,
        'display_name', plan.display_name,
        'monthly_amount_cents', plan.monthly_amount_cents,
        'employee_limit', plan.employee_limit,
        'currency', plan.currency
      ) order by plan.monthly_amount_cents), '[]'::jsonb)
      from public.subscription_plans plan
    )
  );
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

create or replace function public.subscription_link_stripe(
  p_customer_id text,
  p_subscription_id text,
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
begin
  if m is null or public.has_permission('system.configure') is not true then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
  if v_reason is null or length(v_reason) > 2000 then
    raise exception 'SUBSCRIPTION_REASON_REQUIRED' using errcode = '22023';
  end if;
  if p_customer_id is null or p_customer_id !~ '^cus_[A-Za-z0-9]+$'
     or p_subscription_id is null or p_subscription_id !~ '^sub_[A-Za-z0-9]+$' then
    raise exception 'STRIPE_REFERENCE_INVALID' using errcode = '22023';
  end if;
  select * into sub from public.museum_subscriptions where museum_id = m for update;
  if not found or sub.status = 'legacy_access' or sub.plan_code is null then
    raise exception 'SUBSCRIPTION_PLAN_REQUIRED' using errcode = '22023';
  end if;
  update public.museum_subscriptions
  set stripe_customer_id = p_customer_id,
      stripe_subscription_id = p_subscription_id,
      updated_at = now()
  where museum_id = m
  returning * into saved;
  insert into public.subscription_events (
    museum_id, subscription_id, actor_id, event_type, reason, before_value, after_value
  ) values (
    m, saved.id, auth.uid(), 'stripe_link', v_reason,
    jsonb_build_object('stripe_subscription_id', sub.stripe_subscription_id),
    jsonb_build_object('stripe_subscription_id', saved.stripe_subscription_id)
  );
  perform public.subscription_write_audit(
    m, 'subscription_stripe_link', saved.id,
    jsonb_build_object('linked', sub.stripe_subscription_id is not null),
    jsonb_build_object('linked', true, 'reason', v_reason)
  );
  return public.subscription_snapshot();
end
$$;

create or replace function public.subscription_apply_stripe_event(
  p_event_id text,
  p_event_type text,
  p_museum_id uuid,
  p_subscription_id text,
  p_customer_id text,
  p_status text,
  p_period_start timestamptz,
  p_period_end timestamptz,
  p_payload_sha256 text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
  sub public.museum_subscriptions;
  saved public.museum_subscriptions;
  v_status text;
  v_result text := 'ignored';
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'SUBSCRIPTION_WEBHOOK_FORBIDDEN' using errcode = '42501';
  end if;
  if p_event_id is null or p_event_id !~ '^evt_[A-Za-z0-9]+$'
     or p_payload_sha256 is null or p_payload_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'STRIPE_EVENT_INVALID' using errcode = '22023';
  end if;
  insert into public.stripe_webhook_events (id, event_type, museum_id, payload_sha256, result)
  values (p_event_id, left(coalesce(p_event_type, ''), 120), p_museum_id, p_payload_sha256, 'received')
  on conflict (id) do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return jsonb_build_object('duplicate', true, 'event_id', p_event_id);
  end if;
  if p_event_type in ('customer.subscription.updated', 'customer.subscription.deleted')
     and p_museum_id is not null
     and p_subscription_id ~ '^sub_[A-Za-z0-9]+$' then
    select * into sub
    from public.museum_subscriptions
    where museum_id = p_museum_id and stripe_subscription_id = p_subscription_id
    for update;
    if not found or sub.status = 'legacy_access' then
      v_result := 'ignored_no_subscription';
    else
      v_status := case p_status
        when 'active' then 'active'
        when 'past_due' then 'past_due'
        when 'canceled' then 'canceled'
        when 'unpaid' then 'canceled'
        when 'incomplete_expired' then 'canceled'
        when 'incomplete' then 'pending'
        when 'paused' then 'pending'
        else null
      end;
      if p_event_type = 'customer.subscription.deleted' then
        v_status := 'canceled';
      end if;
      if v_status is null then
        v_result := 'ignored_status';
      else
        update public.museum_subscriptions
        set status = v_status,
            stripe_customer_id = coalesce(stripe_customer_id, case when p_customer_id ~ '^cus_[A-Za-z0-9]+$' then p_customer_id else null end),
            current_period_start = p_period_start,
            current_period_end = p_period_end,
            updated_at = now()
        where id = sub.id
        returning * into saved;
        insert into public.subscription_events (
          museum_id, subscription_id, event_type, stripe_event_id, reason, before_value, after_value
        ) values (
          saved.museum_id, saved.id, 'stripe_status', p_event_id, 'Evento verificado de Stripe.',
          jsonb_build_object('status', sub.status),
          jsonb_build_object('status', saved.status, 'event_type', p_event_type)
        );
        v_result := 'applied';
      end if;
    end if;
  end if;
  update public.stripe_webhook_events set result = v_result where id = p_event_id;
  return jsonb_build_object('duplicate', false, 'result', v_result, 'event_id', p_event_id);
end
$$;

revoke all on public.subscription_plans from public, anon;
revoke all on public.museum_subscriptions from public, anon, authenticated;
revoke all on public.subscription_events from public, anon, authenticated;
revoke all on public.stripe_webhook_events from public, anon, authenticated;
grant select on public.subscription_plans to authenticated;
grant select on public.museum_subscriptions to authenticated;
grant select on public.subscription_events to authenticated;

alter table public.subscription_plans enable row level security;
alter table public.museum_subscriptions enable row level security;
alter table public.subscription_events enable row level security;
alter table public.stripe_webhook_events enable row level security;

drop policy if exists subscription_plans_read on public.subscription_plans;
create policy subscription_plans_read on public.subscription_plans
  for select to authenticated using (true);

drop policy if exists museum_subscriptions_read on public.museum_subscriptions;
create policy museum_subscriptions_read on public.museum_subscriptions
  for select to authenticated using (museum_id = public.current_user_museum_id());

drop policy if exists subscription_events_read on public.subscription_events;
create policy subscription_events_read on public.subscription_events
  for select to authenticated using (
    museum_id = public.current_user_museum_id()
    and public.has_permission('system.configure')
  );

revoke all on function public.stripe_webhook_events_guard() from public, anon, authenticated;
revoke all on function public.subscription_hiring_block(uuid) from public, anon, authenticated;
revoke all on function public.subscription_assert_employee_seat(uuid) from public, anon, authenticated;
revoke all on function public.employees_subscription_seat() from public, anon, authenticated;
revoke all on function public.subscription_write_audit(uuid, text, uuid, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.subscription_snapshot() from public, anon;
revoke all on function public.subscription_change_plan(text, integer, integer, text) from public, anon;
revoke all on function public.subscription_link_stripe(text, text, text) from public, anon;
revoke all on function public.subscription_apply_stripe_event(text, text, uuid, text, text, text, timestamptz, timestamptz, text) from public, anon, authenticated;

grant execute on function public.subscription_snapshot() to authenticated;
grant execute on function public.subscription_change_plan(text, integer, integer, text) to authenticated;
grant execute on function public.subscription_link_stripe(text, text, text) to authenticated;
grant execute on function public.subscription_apply_stripe_event(text, text, uuid, text, text, text, timestamptz, timestamptz, text) to service_role;

create or replace function public.museums_subscription_legacy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.museum_subscriptions (museum_id, status, enforcement)
  values (new.id, 'legacy_access', false)
  on conflict (museum_id) do nothing;
  return new;
end
$$;

drop trigger if exists museums_subscription_legacy on public.museums;
create trigger museums_subscription_legacy
  after insert on public.museums
  for each row execute function public.museums_subscription_legacy();

revoke all on function public.museums_subscription_legacy() from public, anon, authenticated;

insert into public.museum_subscriptions (museum_id, status, enforcement)
select museum.id, 'legacy_access', false
from public.museums museum
where not exists (
  select 1 from public.museum_subscriptions existing where existing.museum_id = museum.id
);

insert into supabase_migrations.schema_migrations (version, name)
select '202612080001', 'museum_subscriptions'
where not exists (
  select 1 from supabase_migrations.schema_migrations where version = '202612080001'
);

notify pgrst, 'reload schema';
commit;
