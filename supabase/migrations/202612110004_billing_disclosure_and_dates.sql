-- Billing details stay with system.configure. Issue date and billed period are independent.
-- Does not delete invoices, documents, or historical rows, and does not charge Stripe.
begin;

-- Direct table access must not bypass billing disclosure in subscription_snapshot.
-- Operational status and hiring eligibility remain available through the RPC.
alter policy museum_subscriptions_read on public.museum_subscriptions
  using (museum_id = public.current_user_museum_id()
    and public.has_permission('system.configure') is true);

drop function if exists public.subscription_record_stripe_invoice(text, text, text, text, text, text, integer, text, uuid, date, text);
drop function if exists public.subscription_register_manual_invoice(text, integer, date, text, text, text, text, text);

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
  p_period_month date,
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
     or p_subscription_id !~ '^sub_[A-Za-z0-9]+$'
     or p_period_month is null
     or p_period_month <> date_trunc('month', p_period_month)::date then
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
        and other.period_month = p_period_month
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
            sub.plan_code, p_issued_on, v_reconciliation, 'stripe', p_period_month
          ) returning * into saved;
          perform public.subscription_invoice_event(
            saved.museum_id, saved.id, 'stripe_status', 'Evento verificado de Stripe.',
            null,
            jsonb_build_object('status', saved.status, 'issued_on', saved.issued_on, 'period_month', saved.period_month)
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
                period_month = p_period_month,
                updated_at = now()
            where id = existing.id
            returning * into saved;
            perform public.subscription_invoice_event(
              saved.museum_id, saved.id, 'stripe_status', 'Evento verificado de Stripe.',
              jsonb_build_object('status', existing.status, 'issued_on', existing.issued_on, 'period_month', existing.period_month),
              jsonb_build_object('status', saved.status, 'issued_on', saved.issued_on, 'period_month', saved.period_month)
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
  p_issued_on date,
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
  if p_period_month is null or p_period_month <> date_trunc('month', p_period_month)::date
     or p_issued_on is null then
    raise exception 'INVOICE_DATE_INVALID' using errcode = '22023';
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
      m, 'evt_manual' || substr(v_sha, 1, 16), 'pending', p_amount_cents, 'USD', sub.plan_code, p_issued_on,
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
    jsonb_build_object('status', 'pending', 'payment_channel', p_channel, 'issued_on', p_issued_on, 'period_month', p_period_month, 'sha256', v_sha)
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
$$;

comment on function public.instituva_ai_account_context() is
  'Public catalog and caller language for every authorized user. The museum plan is included only with system.configure. Invoices, references, collected amounts, and Stripe identifiers are never returned.';

revoke all on function public.subscription_record_stripe_invoice(text, text, text, text, text, text, integer, text, uuid, date, date, text) from public, anon, authenticated;
grant execute on function public.subscription_record_stripe_invoice(text, text, text, text, text, text, integer, text, uuid, date, date, text) to service_role;
revoke all on function public.subscription_register_manual_invoice(text, integer, date, date, text, text, text, text, text) from public, anon;
grant execute on function public.subscription_register_manual_invoice(text, integer, date, date, text, text, text, text, text) to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
select '202612110004', 'billing_disclosure_and_dates'
where not exists (
  select 1 from supabase_migrations.schema_migrations where version = '202612110004'
);

notify pgrst, 'reload schema';
commit;
