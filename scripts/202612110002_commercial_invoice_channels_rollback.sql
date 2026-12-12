-- Reverses 202612110002 without deleting an invoice, its original document, or its audit log.
-- Refuses while any commercial invoice, document, or event exists.
-- Restores the Stripe recorder and snapshot from 202612110001 before dropping the channel columns.
-- Does not write Finanzas and does not call Stripe.
begin;

do $refuse_channel_rollback$
begin
  if to_regclass('public.subscription_invoices') is not null and exists (select 1 from public.subscription_invoices) then
    raise exception 'ROLLBACK_REFUSED_INSTITUTIONAL_INVOICE' using errcode = 'P0001';
  end if;
  if to_regclass('public.subscription_invoice_documents') is not null and exists (select 1 from public.subscription_invoice_documents) then
    raise exception 'ROLLBACK_REFUSED_INSTITUTIONAL_INVOICE' using errcode = 'P0001';
  end if;
  if to_regclass('public.subscription_invoice_events') is not null and exists (select 1 from public.subscription_invoice_events) then
    raise exception 'ROLLBACK_REFUSED_INSTITUTIONAL_INVOICE' using errcode = 'P0001';
  end if;
end
$refuse_channel_rollback$;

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

drop trigger if exists subscription_invoice_documents_no_rewrite on public.subscription_invoice_documents;
drop trigger if exists subscription_invoice_events_no_rewrite on public.subscription_invoice_events;
drop function if exists public.subscription_register_manual_invoice(text, integer, date, text, text, text, text, text);
drop function if exists public.subscription_confirm_manual_payment(uuid, text);
drop function if exists public.subscription_void_manual_invoice(uuid, text);
drop function if exists public.subscription_invoice_original(uuid);
drop function if exists public.subscription_invoice_event(uuid, uuid, text, text, jsonb, jsonb);
drop function if exists public.subscription_invoice_documents_immutable();
drop function if exists public.subscription_invoice_events_immutable();
drop table if exists public.subscription_invoice_documents;
drop table if exists public.subscription_invoice_events;
alter table public.subscription_invoices
  drop column if exists payment_channel,
  drop column if exists period_month,
  drop column if exists external_reference,
  drop column if exists document_sha256;
alter table public.subscription_invoices alter column stripe_invoice_id set not null;
delete from supabase_migrations.schema_migrations where version = '202612110002';
commit;
