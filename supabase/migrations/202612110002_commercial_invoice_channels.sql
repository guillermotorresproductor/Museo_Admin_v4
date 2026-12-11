-- Commercial invoices: Stripe, or an institutional invoice paid by check or transfer.
-- Same catalog. Original documents stay immutable. One open period cannot be billed twice.
-- Does not write museum finance tables and does not call Stripe.
begin;

alter table public.subscription_invoices
  alter column stripe_invoice_id drop not null;

alter table public.subscription_invoices
  add column if not exists payment_channel text not null default 'stripe'
  check (payment_channel in ('stripe', 'check', 'transfer'));

alter table public.subscription_invoices
  add column if not exists period_month date,
  add column if not exists external_reference text,
  add column if not exists document_sha256 text;

alter table public.subscription_invoices
  drop constraint if exists subscription_invoices_channel_shape;

alter table public.subscription_invoices
  add constraint subscription_invoices_channel_shape check (
    (
      payment_channel = 'stripe'
      and stripe_invoice_id is not null
      and external_reference is null
      and document_sha256 is null
    )
    or (
      payment_channel in ('check', 'transfer')
      and stripe_invoice_id is null
      and external_reference is not null
      and document_sha256 ~ '^[0-9a-f]{64}$'
    )
  );

alter table public.subscription_invoices
  drop constraint if exists subscription_invoices_period_month;

alter table public.subscription_invoices
  add constraint subscription_invoices_period_month check (
    period_month is null or period_month = date_trunc('month', period_month)::date
  );

create unique index if not exists subscription_invoices_open_period
  on public.subscription_invoices (museum_id, period_month)
  where status <> 'voided' and period_month is not null;

create unique index if not exists subscription_invoices_document_sha
  on public.subscription_invoices (museum_id, document_sha256)
  where document_sha256 is not null;

create unique index if not exists subscription_invoices_external_reference
  on public.subscription_invoices (museum_id, payment_channel, external_reference)
  where external_reference is not null;

create table if not exists public.subscription_invoice_documents (
  invoice_id uuid primary key references public.subscription_invoices(id) on delete restrict,
  museum_id uuid not null references public.museums(id) on delete restrict,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  original_bytes bytea not null check (octet_length(original_bytes) between 1 and 1500000),
  media_type text not null check (media_type in ('application/pdf', 'image/jpeg', 'image/png')),
  original_filename text not null check (position('/' in original_filename) = 0 and position(chr(92) in original_filename) = 0 and length(original_filename) between 1 and 180),
  created_at timestamptz not null default now()
);

comment on table public.subscription_invoice_documents is
  'Original commercial invoice file. Immutable. Not a museum finance document.';

create table if not exists public.subscription_invoice_events (
  id uuid primary key default gen_random_uuid(),
  museum_id uuid not null references public.museums(id) on delete restrict,
  invoice_id uuid not null references public.subscription_invoices(id) on delete restrict,
  actor_id uuid references public.profiles(id) on delete restrict,
  event_type text not null check (event_type in ('recorded', 'payment_confirmed', 'voided', 'stripe_status')),
  reason text,
  before_value jsonb,
  after_value jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists subscription_invoice_events_museum
  on public.subscription_invoice_events (museum_id, created_at desc, id);

create or replace function public.subscription_invoice_documents_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'INVOICE_DOCUMENT_IMMUTABLE' using errcode = '42501';
end
$$;

drop trigger if exists subscription_invoice_documents_no_rewrite on public.subscription_invoice_documents;
create trigger subscription_invoice_documents_no_rewrite
  before update or delete on public.subscription_invoice_documents
  for each row execute function public.subscription_invoice_documents_immutable();

create or replace function public.subscription_invoice_events_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'INVOICE_EVENT_IMMUTABLE' using errcode = '42501';
end
$$;

drop trigger if exists subscription_invoice_events_no_rewrite on public.subscription_invoice_events;
create trigger subscription_invoice_events_no_rewrite
  before update or delete on public.subscription_invoice_events
  for each row execute function public.subscription_invoice_events_immutable();

create or replace function public.subscription_invoice_event(
  p_museum uuid,
  p_invoice uuid,
  p_type text,
  p_reason text,
  p_before jsonb,
  p_after jsonb
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.subscription_invoice_events (
    museum_id, invoice_id, actor_id, event_type, reason, before_value, after_value
  ) values (
    p_museum, p_invoice, auth.uid(), p_type, p_reason, p_before, p_after
  );
end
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
  saved public.subscription_invoices;
  v_status text;
  v_result text := 'ignored';
  v_rank integer;
  v_existing_rank integer;
  v_reconciliation text;
  v_period date;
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
  v_period := date_trunc('month', coalesce(p_issued_on, (timezone('America/Puerto_Rico', now()))::date))::date;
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
    elsif exists (
      select 1 from public.subscription_invoices other
      where other.museum_id = sub.museum_id
        and other.period_month = v_period
        and other.status <> 'voided'
        and other.stripe_invoice_id is distinct from p_invoice_id
    ) then
      v_result := 'duplicate_period';
    else
      v_reconciliation := public.subscription_invoice_reconciliation(sub.plan_code, p_amount_cents, sub.monthly_amount_cents);
      select * into existing
      from public.subscription_invoices
      where stripe_invoice_id = p_invoice_id
      for update;
      v_rank := case v_status when 'pending' then 1 when 'paid' then 2 when 'voided' then 3 else 0 end;
      begin
        if not found then
          insert into public.subscription_invoices (
            museum_id, stripe_invoice_id, stripe_event_id, status, amount_cents, currency,
            plan_code, issued_on, reconciliation, payment_channel, period_month
          ) values (
            sub.museum_id, p_invoice_id, p_event_id, v_status, p_amount_cents, 'USD',
            sub.plan_code, p_issued_on, v_reconciliation, 'stripe', v_period
          ) returning * into saved;
          perform public.subscription_invoice_event(
            saved.museum_id, saved.id, 'stripe_status', 'Evento verificado de Stripe.',
            null,
            jsonb_build_object('status', saved.status, 'payment_channel', 'stripe', 'period_month', saved.period_month)
          );
          v_result := 'recorded';
        else
          v_existing_rank := case existing.status when 'pending' then 1 when 'paid' then 2 when 'voided' then 3 else 0 end;
          if existing.museum_id is distinct from sub.museum_id or existing.payment_channel is distinct from 'stripe' then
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
                period_month = v_period,
                updated_at = now()
            where id = existing.id
            returning * into saved;
            perform public.subscription_invoice_event(
              saved.museum_id, saved.id, 'stripe_status', 'Evento verificado de Stripe.',
              jsonb_build_object('status', existing.status),
              jsonb_build_object('status', saved.status, 'payment_channel', 'stripe')
            );
            v_result := 'recorded';
          end if;
        end if;
      exception when unique_violation then
        v_result := 'duplicate_period';
      end;
    end if;
  end if;
  update public.stripe_webhook_events set result = v_result where id = p_event_id;
  return jsonb_build_object('duplicate', false, 'result', v_result, 'event_id', p_event_id);
end
$$;

create or replace function public.subscription_register_manual_invoice(
  p_channel text,
  p_amount_cents integer,
  p_period_month date,
  p_external_reference text,
  p_filename text,
  p_media_type text,
  p_original_base64 text,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  sub public.museum_subscriptions;
  saved public.subscription_invoices;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_reference text := nullif(btrim(coalesce(p_external_reference, '')), '');
  v_filename text := nullif(btrim(coalesce(p_filename, '')), '');
  v_bytes bytea;
  v_sha text;
  v_reconciliation text;
begin
  if m is null or public.has_permission('system.configure') is not true then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
  if p_channel not in ('check', 'transfer') then
    raise exception 'SUBSCRIPTION_CHANNEL_FORBIDDEN' using errcode = '22023';
  end if;
  if v_reason is null or length(v_reason) > 2000 or v_reference is null or length(v_reference) > 80 then
    raise exception 'SUBSCRIPTION_REASON_REQUIRED' using errcode = '22023';
  end if;
  if v_filename is null or length(v_filename) > 180 or position('/' in v_filename) > 0 or position(chr(92) in v_filename) > 0 then
    raise exception 'INVOICE_DOCUMENT_INVALID' using errcode = '22023';
  end if;
  if p_media_type not in ('application/pdf', 'image/jpeg', 'image/png') then
    raise exception 'INVOICE_DOCUMENT_INVALID' using errcode = '22023';
  end if;
  if p_period_month is null or p_period_month <> date_trunc('month', p_period_month)::date then
    raise exception 'INVOICE_PERIOD_INVALID' using errcode = '22023';
  end if;
  begin
    v_bytes := decode(p_original_base64, 'base64');
  exception when others then
    raise exception 'INVOICE_DOCUMENT_INVALID' using errcode = '22023';
  end;
  if v_bytes is null or octet_length(v_bytes) < 1 or octet_length(v_bytes) > 1500000 then
    raise exception 'INVOICE_DOCUMENT_INVALID' using errcode = '22023';
  end if;
  v_sha := encode(extensions.digest(v_bytes, 'sha256'), 'hex');
  select * into sub from public.museum_subscriptions where museum_id = m for update;
  if not found or sub.status <> 'active' or sub.plan_code is null then
    raise exception 'SUBSCRIPTION_PLAN_REQUIRED' using errcode = 'P0001';
  end if;
  v_reconciliation := public.subscription_invoice_reconciliation(sub.plan_code, p_amount_cents, sub.monthly_amount_cents);
  if v_reconciliation is distinct from 'matched' then
    raise exception 'SUBSCRIPTION_CATALOG_MISMATCH' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.subscription_invoices other
    where other.museum_id = m and other.period_month = p_period_month and other.status <> 'voided'
  ) then
    raise exception 'SUBSCRIPTION_INVOICE_DUPLICATE' using errcode = 'P0001';
  end if;
  begin
    insert into public.subscription_invoices (
      museum_id, stripe_event_id, status, amount_cents, currency, plan_code, issued_on,
      reconciliation, payment_channel, period_month, external_reference, document_sha256
    ) values (
      m, 'evt_manual' || substr(v_sha, 1, 16), 'pending', p_amount_cents, 'USD', sub.plan_code, p_period_month,
      'matched', p_channel, p_period_month, v_reference, v_sha
    ) returning * into saved;
  exception when unique_violation then
    raise exception 'SUBSCRIPTION_INVOICE_DUPLICATE' using errcode = 'P0001';
  end;
  insert into public.subscription_invoice_documents (
    invoice_id, museum_id, sha256, original_bytes, media_type, original_filename
  ) values (
    saved.id, m, v_sha, v_bytes, p_media_type, v_filename
  );
  perform public.subscription_invoice_event(
    m, saved.id, 'recorded', v_reason, null,
    jsonb_build_object('status', 'pending', 'payment_channel', p_channel, 'period_month', p_period_month, 'sha256', v_sha)
  );
  return public.subscription_snapshot();
end
$$;

create or replace function public.subscription_confirm_manual_payment(
  p_invoice_id uuid,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  invoice public.subscription_invoices;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_sha text;
begin
  if m is null or public.has_permission('system.configure') is not true then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
  if v_reason is null or length(v_reason) > 2000 then
    raise exception 'SUBSCRIPTION_REASON_REQUIRED' using errcode = '22023';
  end if;
  select * into invoice
  from public.subscription_invoices
  where id = p_invoice_id and museum_id = m
  for update;
  if not found then
    raise exception 'SUBSCRIPTION_INVOICE_NOT_FOUND' using errcode = 'P0001';
  end if;
  if invoice.payment_channel not in ('check', 'transfer') then
    raise exception 'SUBSCRIPTION_CHANNEL_FORBIDDEN' using errcode = '22023';
  end if;
  if invoice.status is distinct from 'pending' then
    raise exception 'SUBSCRIPTION_INVOICE_STATE' using errcode = 'P0001';
  end if;
  select sha256 into v_sha
  from public.subscription_invoice_documents
  where invoice_id = invoice.id and museum_id = m and sha256 = invoice.document_sha256;
  if v_sha is null then
    raise exception 'INVOICE_DOCUMENT_INVALID' using errcode = 'P0001';
  end if;
  update public.subscription_invoices
  set status = 'paid', updated_at = now()
  where id = invoice.id;
  perform public.subscription_invoice_event(
    m, invoice.id, 'payment_confirmed', v_reason,
    jsonb_build_object('status', 'pending', 'sha256', v_sha),
    jsonb_build_object('status', 'paid', 'sha256', v_sha, 'payment_channel', invoice.payment_channel)
  );
  return public.subscription_snapshot();
end
$$;

create or replace function public.subscription_void_manual_invoice(
  p_invoice_id uuid,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  invoice public.subscription_invoices;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if m is null or public.has_permission('system.configure') is not true then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
  if v_reason is null or length(v_reason) > 2000 then
    raise exception 'SUBSCRIPTION_REASON_REQUIRED' using errcode = '22023';
  end if;
  select * into invoice
  from public.subscription_invoices
  where id = p_invoice_id and museum_id = m
  for update;
  if not found then
    raise exception 'SUBSCRIPTION_INVOICE_NOT_FOUND' using errcode = 'P0001';
  end if;
  if invoice.payment_channel not in ('check', 'transfer') then
    raise exception 'SUBSCRIPTION_CHANNEL_FORBIDDEN' using errcode = '22023';
  end if;
  if invoice.status not in ('pending', 'paid') then
    raise exception 'SUBSCRIPTION_INVOICE_STATE' using errcode = 'P0001';
  end if;
  update public.subscription_invoices
  set status = 'voided', updated_at = now()
  where id = invoice.id;
  perform public.subscription_invoice_event(
    m, invoice.id, 'voided', v_reason,
    jsonb_build_object('status', invoice.status, 'sha256', invoice.document_sha256),
    jsonb_build_object('status', 'voided', 'sha256', invoice.document_sha256)
  );
  return public.subscription_snapshot();
end
$$;

create or replace function public.subscription_invoice_original(p_invoice_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  document public.subscription_invoice_documents;
begin
  if m is null or public.has_permission('system.configure') is not true then
    raise exception 'SUBSCRIPTION_FORBIDDEN' using errcode = '42501';
  end if;
  select * into document
  from public.subscription_invoice_documents
  where invoice_id = p_invoice_id and museum_id = m;
  if not found then
    raise exception 'SUBSCRIPTION_INVOICE_NOT_FOUND' using errcode = 'P0001';
  end if;
  return jsonb_build_object(
    'invoice_id', document.invoice_id,
    'sha256', document.sha256,
    'media_type', document.media_type,
    'original_filename', document.original_filename,
    'original_base64', encode(document.original_bytes, 'base64')
  );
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
      'reference', coalesce(invoice.stripe_invoice_id, invoice.external_reference),
      'payment_channel', invoice.payment_channel,
      'period_month', invoice.period_month,
      'document_sha256', invoice.document_sha256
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
      'museum_id', m, 'status', 'unsubscribed', 'plan_code', null, 'plan_name', null,
      'monthly_amount_cents', null, 'employee_limit', null, 'active_employees', v_active,
      'enforcement', true, 'hiring_allowed', false, 'hiring_block_reason', 'SUBSCRIPTION_NOT_ACTIVE',
      'current_period_end', null, 'stripe_linked', false, 'catalog', v_catalog, 'invoices', v_invoices,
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
    'monthly_amount_cents', sub.monthly_amount_cents, 'employee_limit', v_limit,
    'active_employees', v_active, 'enforcement', coalesce(sub.enforcement, false),
    'hiring_allowed', v_block is null, 'hiring_block_reason', v_block,
    'current_period_end', sub.current_period_end, 'stripe_linked', sub.stripe_subscription_id is not null,
    'catalog', v_catalog, 'invoices', v_invoices, 'language', v_language,
    'language_explicit', public.language_preference_explicit(), 'catalog_version', '2026-12-11.1'
  );
end
$$;

comment on table public.subscription_invoices is
  'Commercial INSTITUVA invoices. Stripe, check, and transfer share one catalog and one open period. Separate from museum finance.';

revoke all on public.subscription_invoice_documents from public, anon, authenticated;
revoke all on public.subscription_invoice_events from public, anon, authenticated;
grant select on public.subscription_invoice_documents to authenticated;
grant select on public.subscription_invoice_events to authenticated;

alter table public.subscription_invoice_documents enable row level security;
alter table public.subscription_invoice_events enable row level security;

drop policy if exists subscription_invoice_documents_read on public.subscription_invoice_documents;
create policy subscription_invoice_documents_read on public.subscription_invoice_documents
  for select to authenticated using (
    museum_id = public.current_user_museum_id() and public.has_permission('system.configure')
  );

drop policy if exists subscription_invoice_events_read on public.subscription_invoice_events;
create policy subscription_invoice_events_read on public.subscription_invoice_events
  for select to authenticated using (
    museum_id = public.current_user_museum_id() and public.has_permission('system.configure')
  );

revoke all on function public.subscription_invoice_documents_immutable() from public, anon, authenticated;
revoke all on function public.subscription_invoice_events_immutable() from public, anon, authenticated;
revoke all on function public.subscription_invoice_event(uuid, uuid, text, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.subscription_register_manual_invoice(text, integer, date, text, text, text, text, text) from public, anon;
revoke all on function public.subscription_confirm_manual_payment(uuid, text) from public, anon;
revoke all on function public.subscription_void_manual_invoice(uuid, text) from public, anon;
revoke all on function public.subscription_invoice_original(uuid) from public, anon;

grant execute on function public.subscription_register_manual_invoice(text, integer, date, text, text, text, text, text) to authenticated;
grant execute on function public.subscription_confirm_manual_payment(uuid, text) to authenticated;
grant execute on function public.subscription_void_manual_invoice(uuid, text) to authenticated;
grant execute on function public.subscription_invoice_original(uuid) to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
select '202612110002', 'commercial_invoice_channels'
where not exists (
  select 1 from supabase_migrations.schema_migrations where version = '202612110002'
);

notify pgrst, 'reload schema';
commit;

