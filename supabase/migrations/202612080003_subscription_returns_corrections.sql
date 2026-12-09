-- Corrections to 202612080001 and 202612080002. Does not edit those files.
-- Does not delete employees, works, signatures, photos, or formalized dossiers.
-- Does not charge Stripe and does not convert an existing legacy_access row.
--
-- Governing rules applied here:
--   Existing museums keep the legacy_access row created by 202612080001.
--   A museum inserted after this migration receives status unsubscribed.
--     That row enforces the catalog and blocks hiring. It is not legacy_access.
--   Only legacy_access skips the employee cap. A missing row fails closed.
--   Seat checks lock the museum subscription row, then count active employees.
--   Empresarial without a contracted employee number does not mean unlimited seats.
--   A museum-owned work is not disposed of here. Baja Museográfica is the
--     institutional process and is not implemented by this module.
--   system.configure remains a technical permission. It does not authorize a return.
--   A formalized dossier is corrected by an append-only note. The original
--     document, signatures, and evidence stay in place.
--   A partial delivery names one component. It cannot repeat that component,
--     cannot follow a formalized complete return, and cannot close the accession.
--   INSTITUVA AI is not registered here and the institutional knowledge bank
--     is not changed. That integration is a separate decision.
begin;

do $subscription_constraints$
declare
  constraint_name text;
begin
  for constraint_name in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.museum_subscriptions'::regclass
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) like '%legacy_access%'
  loop
    execute format('alter table public.museum_subscriptions drop constraint %I', constraint_name);
  end loop;
end
$subscription_constraints$;

alter table public.museum_subscriptions
  add constraint museum_subscriptions_status_check
  check (status in ('legacy_access', 'unsubscribed', 'active', 'past_due', 'canceled', 'pending'));

alter table public.museum_subscriptions
  add constraint museum_subscriptions_shape_check
  check (
    (status = 'legacy_access' and plan_code is null and enforcement = false
      and monthly_amount_cents is null and custom_employee_limit is null
      and stripe_customer_id is null and stripe_subscription_id is null)
    or (status = 'unsubscribed' and plan_code is null and enforcement = true
      and monthly_amount_cents is null and custom_employee_limit is null
      and stripe_customer_id is null and stripe_subscription_id is null)
    or (status not in ('legacy_access', 'unsubscribed') and plan_code is not null)
  );

alter table public.museum_subscriptions
  add column if not exists last_stripe_event_at timestamptz;

create unique index if not exists museum_subscriptions_stripe_subscription_unique
  on public.museum_subscriptions (stripe_subscription_id)
  where stripe_subscription_id is not null;

comment on column public.museum_subscriptions.last_stripe_event_at is
  'Created time of the last Stripe event applied to this row. An older event is ignored.';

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
  if not found then
    return 'SUBSCRIPTION_NOT_ACTIVE';
  end if;
  if sub.status = 'legacy_access' then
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
    return 'EMPLOYEE_LIMIT_UNSET';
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

comment on function public.subscription_assert_employee_seat(uuid) is
  'Serializes hires, reactivations, imports, and direct status writes on one museum. session_replication_role=replica can bypass triggers and is not a client path.';

create or replace function public.museums_subscription_legacy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.museum_subscriptions (museum_id, status, enforcement)
  values (new.id, 'unsubscribed', true)
  on conflict (museum_id) do nothing;
  return new;
end
$$;

comment on function public.museums_subscription_legacy() is
  'Historical name. Museums created after 202612080003 are unsubscribed, not legacy_access. The 202612080001 backfill of museums that already existed is left unchanged.';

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

drop function if exists public.subscription_apply_stripe_event(text, text, uuid, text, text, text, timestamptz, timestamptz, text);

create function public.subscription_apply_stripe_event(
  p_event_id text,
  p_event_type text,
  p_museum_id uuid,
  p_subscription_id text,
  p_customer_id text,
  p_status text,
  p_period_start timestamptz,
  p_period_end timestamptz,
  p_payload_sha256 text,
  p_event_created timestamptz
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
     and p_subscription_id ~ '^sub_[A-Za-z0-9]+$' then
    select * into sub
    from public.museum_subscriptions
    where stripe_subscription_id = p_subscription_id
    for update;
    if not found or sub.status = 'legacy_access' then
      v_result := 'ignored_no_subscription';
    elsif p_museum_id is null or p_museum_id is distinct from sub.museum_id then
      v_result := 'ignored_museum_mismatch';
    elsif p_event_created is not null
      and sub.last_stripe_event_at is not null
      and p_event_created < sub.last_stripe_event_at then
      v_result := 'out_of_order';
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
            last_stripe_event_at = coalesce(p_event_created, last_stripe_event_at),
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

revoke all on function public.subscription_apply_stripe_event(text, text, uuid, text, text, text, timestamptz, timestamptz, text, timestamptz) from public, anon, authenticated;
grant execute on function public.subscription_apply_stripe_event(text, text, uuid, text, text, text, timestamptz, timestamptz, text, timestamptz) to service_role;

alter table public.collection_return_dossiers
  add column if not exists delivered_component text;

do $return_component_backfill$
begin
  if exists (
    select 1
    from public.collection_return_dossiers
    where scope = 'parcial'
      and (delivered_component is null or length(btrim(delivered_component)) not between 3 and 300)
  ) then
    raise exception 'RETURN_COMPONENT_BACKFILL_REQUIRED' using errcode = '55000';
  end if;
  if exists (
    select 1
    from public.collection_return_dossiers
    where scope = 'completa' and delivered_component is not null
  ) then
    raise exception 'RETURN_COMPONENT_BACKFILL_REQUIRED' using errcode = '55000';
  end if;
end
$return_component_backfill$;

do $return_component_check$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'collection_return_dossiers_component_check'
  ) then
    alter table public.collection_return_dossiers
      add constraint collection_return_dossiers_component_check
      check (
        (scope = 'completa' and delivered_component is null)
        or (scope = 'parcial' and delivered_component is not null and length(btrim(delivered_component)) between 3 and 300)
      );
  end if;
end
$return_component_check$;

create unique index if not exists collection_return_component_once
  on public.collection_return_dossiers (accession_id, lower(btrim(delivered_component)))
  where scope = 'parcial' and delivered_component is not null;

create table if not exists public.collection_return_corrections (
  id uuid primary key default gen_random_uuid(),
  museum_id uuid not null references public.museums(id) on delete restrict,
  dossier_id uuid not null references public.collection_return_dossiers(id) on delete restrict,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  actor_name text not null check (length(btrim(actor_name)) between 1 and 300),
  reason text not null check (length(btrim(reason)) between 3 and 2000),
  correction_note text not null check (length(btrim(correction_note)) between 3 and 10000),
  created_at timestamptz not null default now()
);

create index if not exists collection_return_corrections_dossier
  on public.collection_return_corrections (dossier_id, created_at, id);

comment on table public.collection_return_corrections is
  'Append-only correction of a formalized return. It does not rewrite the dossier, its signatures, or its evidence.';

create or replace function public.collection_return_corrections_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'RETURN_CORRECTION_IMMUTABLE' using errcode = '42501';
end
$$;

drop trigger if exists collection_return_corrections_no_rewrite on public.collection_return_corrections;
create trigger collection_return_corrections_no_rewrite
  before update or delete on public.collection_return_corrections
  for each row execute function public.collection_return_corrections_immutable();

do $return_correction_event$
declare
  cname text;
begin
  select con.conname into cname
  from pg_constraint con
  where con.conrelid = 'public.collection_accession_events'::regclass
    and con.contype = 'c'
    and pg_get_constraintdef(con.oid) like '%expediente_creado%';
  if cname is not null then
    execute format('alter table public.collection_accession_events drop constraint %I', cname);
  end if;
  alter table public.collection_accession_events
    add constraint collection_accession_events_action_check
    check (action in (
      'expediente_creado', 'expediente_corregido', 'firma_registrada', 'firmas_revocadas', 'formalizado',
      'pieza_recibida', 'ubicacion_inicial', 'devolucion', 'devolucion_parcial', 'autorizacion_devolucion',
      'correccion_devolucion', 'cierre', 'vinculo_pieza', 'anexo'
    ));
end
$return_correction_event$;

create or replace function public.collection_return_eligibility(p_acc public.collection_accessions)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_acc.ownership_status = 'museo' then 'none'
    when p_acc.modality = 'prestamo_temporal'
      and p_acc.ownership_status in ('pendiente', 'externa')
      and p_acc.status = 'recibido'
      and p_acc.contract_snapshot is not null then 'ordinaria'
    when p_acc.modality in ('donacion_permanente', 'catalogacion_directa')
      and p_acc.ownership_status in ('pendiente', 'externa')
      and p_acc.status = 'recibido' then 'custodia'
    else 'none'
  end
$$;

create or replace function public.collection_return_case(p_accession_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  acc public.collection_accessions;
  item public.collection_items;
  museum_name text;
  v_procedure text;
  v_complete boolean;
  v_blocked text;
begin
  if m is null or public.collection_can_read() is not true then
    raise exception 'COLLECTION_FORBIDDEN' using errcode = '42501';
  end if;
  select * into acc from public.collection_accessions where id = p_accession_id and museum_id = m;
  if not found then
    raise exception 'ACCESSION_NOT_FOUND' using errcode = '42501';
  end if;
  select * into item from public.collection_items where id = acc.collection_item_id and museum_id = m;
  select name into museum_name from public.museums where id = m;
  v_procedure := public.collection_return_eligibility(acc);
  v_complete := exists (
    select 1 from public.collection_return_dossiers dossier
    where dossier.accession_id = acc.id and dossier.scope = 'completa' and dossier.status = 'formalizada'
  );
  v_blocked := case
    when acc.ownership_status = 'museo' then 'RETURN_DISPOSITION_FORBIDDEN'
    when v_complete then 'DUPLICATE_RETURN'
    when v_procedure = 'none' then 'RETURN_NOT_READY'
    else null
  end;
  return jsonb_build_object(
    'museum_name', museum_name,
    'eligible_procedure', case when v_blocked is null then v_procedure else 'none' end,
    'blocked_reason', v_blocked,
    'accession', jsonb_build_object(
      'id', acc.id, 'file_number', acc.file_number, 'modality', acc.modality, 'status', acc.status,
      'ownership_status', acc.ownership_status, 'custody_status', acc.custody_status,
      'party_name', acc.party_name, 'party_entity', acc.party_entity,
      'started_on', acc.started_on, 'physical_condition', acc.physical_condition,
      'collection_item_id', acc.collection_item_id, 'version', acc.version,
      'contract_recorded', acc.contract_snapshot is not null
    ),
    'item', case when item.id is null then null else jsonb_build_object(
      'id', item.id, 'museum_id', item.museum_id, 'accession_number', item.accession_number,
      'title', item.title, 'description', item.description, 'status', item.status,
      'version', item.version, 'custody', item.details->>'custody', 'owner', item.details->>'owner'
    ) end,
    'dossiers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', dossier.id, 'file_number', dossier.file_number, 'scope', dossier.scope,
        'procedure', dossier.procedure, 'status', dossier.status, 'version', dossier.version,
        'reason', dossier.reason, 'condition', dossier.condition, 'notes', dossier.notes,
        'place', dossier.place, 'returned_on', dossier.returned_on,
        'delivered_component', dossier.delivered_component,
        'receiver_name', dossier.receiver_name, 'receiver_capacity', dossier.receiver_capacity,
        'evidence', dossier.evidence, 'formalized_at', dossier.formalized_at
      ) order by dossier.created_at)
      from public.collection_return_dossiers dossier
      where dossier.accession_id = acc.id and dossier.museum_id = m
    ), '[]'::jsonb),
    'corrections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', correction.id, 'dossier_id', correction.dossier_id, 'actor_name', correction.actor_name,
        'reason', correction.reason, 'note', correction.correction_note, 'created_at', correction.created_at
      ) order by correction.created_at)
      from public.collection_return_corrections correction
      join public.collection_return_dossiers dossier on dossier.id = correction.dossier_id
      where dossier.accession_id = acc.id and correction.museum_id = m
    ), '[]'::jsonb)
  );
end
$$;

drop function if exists public.collection_prepare_work_return(uuid, text, text, text, text, text, text, text, text, text, jsonb);

create function public.collection_prepare_work_return(
  p_accession_id uuid,
  p_scope text,
  p_procedure text,
  p_reason text,
  p_condition text,
  p_notes text,
  p_place text,
  p_returned_on text,
  p_receiver_name text,
  p_receiver_capacity text,
  p_component text,
  p_evidence jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  acc public.collection_accessions;
  v_date date;
  v_today date;
  v_seq integer;
  v_year integer;
  v_file text;
  saved public.collection_return_dossiers;
  v_evidence jsonb;
  v_eligible text;
  v_component text := nullif(btrim(coalesce(p_component, '')), '');
begin
  if m is null or public.collection_can_write() is not true then
    raise exception 'COLLECTION_FORBIDDEN' using errcode = '42501';
  end if;
  if p_scope not in ('completa', 'parcial') or p_procedure not in ('ordinaria', 'custodia') then
    raise exception 'RETURN_PROCEDURE_INVALID' using errcode = '22023';
  end if;
  select * into acc from public.collection_accessions where id = p_accession_id and museum_id = m for update;
  if not found or acc.collection_item_id is null then
    raise exception 'ACCESSION_NOT_FOUND' using errcode = '42501';
  end if;
  if acc.ownership_status = 'museo' then
    raise exception 'RETURN_DISPOSITION_FORBIDDEN' using errcode = '42501';
  end if;
  v_eligible := public.collection_return_eligibility(acc);
  if v_eligible = 'none' then
    raise exception 'RETURN_NOT_READY' using errcode = '22023';
  end if;
  if p_procedure <> v_eligible then
    if v_eligible = 'ordinaria' then
      raise exception 'RETURN_USE_ORDINARY' using errcode = '22023';
    end if;
    raise exception 'RETURN_NOT_ORDINARY' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.collection_return_dossiers dossier
    where dossier.accession_id = acc.id and dossier.status <> 'formalizada'
  ) then
    raise exception 'RETURN_DOSSIER_OPEN' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.collection_return_dossiers dossier
    where dossier.accession_id = acc.id and dossier.scope = 'completa' and dossier.status = 'formalizada'
  ) then
    raise exception 'DUPLICATE_RETURN' using errcode = '22023';
  end if;
  if p_scope = 'parcial' then
    if v_component is null or length(v_component) not between 3 and 300 then
      raise exception 'RETURN_COMPONENT_REQUIRED' using errcode = '22023';
    end if;
    if exists (
      select 1 from public.collection_return_dossiers other
      where other.accession_id = acc.id
        and other.scope = 'parcial'
        and lower(btrim(other.delivered_component)) = lower(v_component)
    ) then
      raise exception 'DUPLICATE_COMPONENT' using errcode = '22023';
    end if;
  elsif v_component is not null then
    raise exception 'RETURN_COMPONENT_COMPLETE' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_reason, ''))) not between 3 and 2000 then
    raise exception 'RETURN_REASON_REQUIRED' using errcode = '22023';
  end if;
  if btrim(coalesce(p_condition, '')) not in ('Excelente', 'Buena', 'Regular', 'Mala', 'Requiere evaluación') then
    raise exception 'RETURN_CONDITION_REQUIRED' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_notes, ''))) not between 3 and 10000 then
    raise exception 'RETURN_NOTES_REQUIRED' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_place, ''))) not between 1 and 300 then
    raise exception 'RETURN_PLACE_REQUIRED' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_receiver_name, ''))) not between 1 and 300
     or p_receiver_capacity not in ('propietario', 'representante_autorizado') then
    raise exception 'RETURN_RECEIVER_REQUIRED' using errcode = '22023';
  end if;
  v_date := public.collection_intake_date(p_returned_on);
  if v_date is null then
    raise exception 'RETURN_DATE_REQUIRED' using errcode = '22023';
  end if;
  if acc.started_on is not null and v_date < acc.started_on then
    raise exception 'RETURN_DATE_BEFORE_INTAKE' using errcode = '22023';
  end if;
  v_today := (now() at time zone 'America/Puerto_Rico')::date;
  if v_date > v_today then
    raise exception 'RETURN_DATE_IN_FUTURE' using errcode = '22023';
  end if;
  v_evidence := public.collection_return_evidence(m, acc.collection_item_id, p_evidence);
  insert into public.collection_number_state (museum_id, inventory_sequence, ingress_sequence, return_sequence)
  values (m, 0, 0, 0)
  on conflict (museum_id) do nothing;
  update public.collection_number_state
  set return_sequence = return_sequence + 1, updated_at = now()
  where museum_id = m and return_sequence < 9999
  returning return_sequence into v_seq;
  if v_seq is null then
    raise exception 'RETURN_SEQUENCE_EXHAUSTED' using errcode = '22023';
  end if;
  v_year := extract(year from (now() at time zone 'America/Puerto_Rico'))::integer;
  v_file := 'DEV-' || v_year::text || '-' || lpad(v_seq::text, 4, '0');
  insert into public.collection_return_dossiers (
    museum_id, accession_id, collection_item_id, file_number, scope, procedure, status,
    reason, condition, notes, place, returned_on, receiver_name, receiver_capacity,
    delivered_component, evidence, created_by, updated_by
  ) values (
    m, acc.id, acc.collection_item_id, v_file, p_scope, p_procedure, 'preparacion',
    btrim(p_reason), btrim(p_condition), btrim(p_notes), btrim(p_place), v_date,
    btrim(p_receiver_name), p_receiver_capacity, v_component, v_evidence, auth.uid(), auth.uid()
  ) returning * into saved;
  return public.collection_return_case(acc.id) || jsonb_build_object('dossier', to_jsonb(saved));
end
$$;

drop function if exists public.collection_update_work_return(uuid, bigint, text, text, text, text, text, text, text, text, jsonb);

create function public.collection_update_work_return(
  p_id uuid,
  p_expected_version bigint,
  p_scope text,
  p_reason text,
  p_condition text,
  p_notes text,
  p_place text,
  p_returned_on text,
  p_receiver_name text,
  p_receiver_capacity text,
  p_component text,
  p_evidence jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  dossier public.collection_return_dossiers;
  acc public.collection_accessions;
  saved public.collection_return_dossiers;
  v_date date;
  v_today date;
  v_evidence jsonb;
  v_component text := nullif(btrim(coalesce(p_component, '')), '');
begin
  if m is null or public.collection_can_write() is not true then
    raise exception 'COLLECTION_FORBIDDEN' using errcode = '42501';
  end if;
  select * into dossier from public.collection_return_dossiers where id = p_id and museum_id = m for update;
  if not found then
    raise exception 'RETURN_DOSSIER_NOT_FOUND' using errcode = '42501';
  end if;
  if dossier.status <> 'preparacion' then
    raise exception 'RETURN_DOSSIER_IMMUTABLE' using errcode = '42501';
  end if;
  if p_expected_version is distinct from dossier.version then
    raise exception 'VERSION_CONFLICT' using errcode = '40001';
  end if;
  if p_scope not in ('completa', 'parcial') or dossier.procedure not in ('ordinaria', 'custodia') then
    raise exception 'RETURN_PROCEDURE_INVALID' using errcode = '22023';
  end if;
  select * into acc from public.collection_accessions where id = dossier.accession_id and museum_id = m for update;
  if acc.ownership_status = 'museo' then
    raise exception 'RETURN_DISPOSITION_FORBIDDEN' using errcode = '42501';
  end if;
  if public.collection_return_eligibility(acc) <> dossier.procedure then
    raise exception 'RETURN_NOT_READY' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.collection_return_dossiers other
    where other.accession_id = dossier.accession_id and other.id <> dossier.id
      and other.scope = 'completa' and other.status = 'formalizada'
  ) then
    raise exception 'DUPLICATE_RETURN' using errcode = '22023';
  end if;
  if p_scope = 'parcial' then
    if v_component is null or length(v_component) not between 3 and 300 then
      raise exception 'RETURN_COMPONENT_REQUIRED' using errcode = '22023';
    end if;
    if exists (
      select 1 from public.collection_return_dossiers other
      where other.accession_id = dossier.accession_id and other.id <> dossier.id
        and other.scope = 'parcial'
        and lower(btrim(other.delivered_component)) = lower(v_component)
    ) then
      raise exception 'DUPLICATE_COMPONENT' using errcode = '22023';
    end if;
  elsif v_component is not null then
    raise exception 'RETURN_COMPONENT_COMPLETE' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_reason, ''))) not between 3 and 2000 then
    raise exception 'RETURN_REASON_REQUIRED' using errcode = '22023';
  end if;
  if btrim(coalesce(p_condition, '')) not in ('Excelente', 'Buena', 'Regular', 'Mala', 'Requiere evaluación') then
    raise exception 'RETURN_CONDITION_REQUIRED' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_notes, ''))) not between 3 and 10000 then
    raise exception 'RETURN_NOTES_REQUIRED' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_place, ''))) not between 1 and 300 then
    raise exception 'RETURN_PLACE_REQUIRED' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_receiver_name, ''))) not between 1 and 300
     or p_receiver_capacity not in ('propietario', 'representante_autorizado') then
    raise exception 'RETURN_RECEIVER_REQUIRED' using errcode = '22023';
  end if;
  v_date := public.collection_intake_date(p_returned_on);
  if v_date is null then
    raise exception 'RETURN_DATE_REQUIRED' using errcode = '22023';
  end if;
  if acc.started_on is not null and v_date < acc.started_on then
    raise exception 'RETURN_DATE_BEFORE_INTAKE' using errcode = '22023';
  end if;
  v_today := (now() at time zone 'America/Puerto_Rico')::date;
  if v_date > v_today then
    raise exception 'RETURN_DATE_IN_FUTURE' using errcode = '22023';
  end if;
  v_evidence := public.collection_return_evidence(m, dossier.collection_item_id, p_evidence);
  update public.collection_return_dossiers
  set scope = p_scope,
      reason = btrim(p_reason),
      condition = btrim(p_condition),
      notes = btrim(p_notes),
      place = btrim(p_place),
      returned_on = v_date,
      receiver_name = btrim(p_receiver_name),
      receiver_capacity = p_receiver_capacity,
      delivered_component = v_component,
      evidence = v_evidence,
      version = version + 1,
      updated_by = auth.uid(),
      updated_at = now()
  where id = dossier.id
  returning * into saved;
  return public.collection_return_case(saved.accession_id) || jsonb_build_object('dossier', to_jsonb(saved));
end
$$;

create or replace function public.collection_authorize_work_return(
  p_id uuid,
  p_expected_version bigint,
  p_note text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  dossier public.collection_return_dossiers;
  saved public.collection_return_dossiers;
  acc public.collection_accessions;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_actor text;
begin
  if m is null then
    raise exception 'COLLECTION_FORBIDDEN' using errcode = '42501';
  end if;
  if public.has_permission('collections.sign.director') is not true then
    raise exception 'RETURN_AUTHORIZATION_FORBIDDEN' using errcode = '42501';
  end if;
  if v_note is not null and (length(v_note) < 3 or length(v_note) > 2000) then
    raise exception 'RETURN_NOTES_TOO_LONG' using errcode = '22023';
  end if;
  select * into dossier from public.collection_return_dossiers where id = p_id and museum_id = m for update;
  if not found then
    raise exception 'RETURN_DOSSIER_NOT_FOUND' using errcode = '42501';
  end if;
  if dossier.status = 'formalizada' then
    raise exception 'RETURN_DOSSIER_IMMUTABLE' using errcode = '42501';
  end if;
  if dossier.procedure not in ('ordinaria', 'custodia') then
    raise exception 'RETURN_DISPOSITION_FORBIDDEN' using errcode = '42501';
  end if;
  select * into acc from public.collection_accessions where id = dossier.accession_id and museum_id = m for update;
  if acc.ownership_status = 'museo' then
    raise exception 'RETURN_DISPOSITION_FORBIDDEN' using errcode = '42501';
  end if;
  if p_expected_version is distinct from dossier.version then
    raise exception 'VERSION_CONFLICT' using errcode = '40001';
  end if;
  insert into public.collection_return_authorizations (
    museum_id, dossier_id, authorizer_id, permission_used, note
  ) values (
    m, dossier.id, auth.uid(), 'collections.sign.director', v_note
  ) on conflict (dossier_id, authorizer_id, permission_used) do nothing;
  if dossier.status = 'preparacion' then
    update public.collection_return_dossiers
    set status = 'autorizada', version = version + 1, updated_by = auth.uid(), updated_at = now()
    where id = dossier.id
    returning * into saved;
  else
    update public.collection_return_dossiers
    set version = version + 1, updated_by = auth.uid(), updated_at = now()
    where id = dossier.id
    returning * into saved;
  end if;
  v_actor := coalesce(nullif(btrim((select full_name from public.profiles where id = auth.uid() and museum_id = m)), ''), 'Director del Museo');
  insert into public.collection_accession_events (
    museum_id, accession_id, item_id, actor_id, actor_name, action, reason, before_value, after_value
  ) values (
    m, saved.accession_id, saved.collection_item_id, auth.uid(), v_actor, 'autorizacion_devolucion',
    coalesce(v_note, 'Autorización del Director del Museo.'),
    jsonb_build_object('status', dossier.status),
    jsonb_build_object('status', saved.status, 'permission_used', 'collections.sign.director')
  );
  return public.collection_return_case(saved.accession_id) || jsonb_build_object('dossier', to_jsonb(saved));
end
$$;

create or replace function public.collection_formalize_work_return(
  p_id uuid,
  p_expected_version bigint,
  p_museum_method text,
  p_museum_visual jsonb,
  p_receiver_method text,
  p_receiver_visual jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  dossier public.collection_return_dossiers;
  saved public.collection_return_dossiers;
  acc public.collection_accessions;
  item public.collection_items;
  museum_signature public.collection_accession_signatures;
  v_actor text;
  v_title text;
  v_method_museum text := btrim(coalesce(p_museum_method, ''));
  v_method_receiver text := btrim(coalesce(p_receiver_method, ''));
  v_visual jsonb;
  v_hash text;
  v_return jsonb;
  v_receiver_signature uuid;
  v_custody text := 'Fuera de custodia del museo. La titularidad no se modifica por esta devolución.';
begin
  if m is null or public.collection_can_write() is not true then
    raise exception 'COLLECTION_FORBIDDEN' using errcode = '42501';
  end if;
  select * into dossier from public.collection_return_dossiers where id = p_id and museum_id = m for update;
  if not found then
    raise exception 'RETURN_DOSSIER_NOT_FOUND' using errcode = '42501';
  end if;
  if dossier.status = 'formalizada' then
    return public.collection_return_case(dossier.accession_id) || jsonb_build_object('dossier', to_jsonb(dossier), 'idempotent', true);
  end if;
  if dossier.status <> 'autorizada' then
    raise exception 'RETURN_AUTHORIZATION_REQUIRED' using errcode = '22023';
  end if;
  if p_expected_version is distinct from dossier.version then
    raise exception 'VERSION_CONFLICT' using errcode = '40001';
  end if;
  select * into acc from public.collection_accessions where id = dossier.accession_id and museum_id = m for update;
  if not found or acc.ownership_status = 'museo' or dossier.procedure not in ('ordinaria', 'custodia') then
    raise exception 'RETURN_DISPOSITION_FORBIDDEN' using errcode = '42501';
  end if;
  if public.collection_return_eligibility(acc) <> dossier.procedure then
    raise exception 'RETURN_NOT_READY' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.collection_return_dossiers other
    where other.accession_id = acc.id and other.id <> dossier.id
      and other.scope = 'completa' and other.status = 'formalizada'
  ) then
    raise exception 'DUPLICATE_RETURN' using errcode = '22023';
  end if;
  if dossier.scope = 'parcial' and (
    dossier.delivered_component is null
    or length(btrim(dossier.delivered_component)) not between 3 and 300
  ) then
    raise exception 'RETURN_COMPONENT_REQUIRED' using errcode = '22023';
  end if;
  if dossier.scope = 'parcial' and exists (
    select 1 from public.collection_return_dossiers other
    where other.accession_id = acc.id and other.id <> dossier.id
      and other.scope = 'parcial'
      and lower(btrim(other.delivered_component)) = lower(btrim(dossier.delivered_component))
  ) then
    raise exception 'DUPLICATE_COMPONENT' using errcode = '22023';
  end if;
  select * into item from public.collection_items where id = dossier.collection_item_id and museum_id = m for update;
  if not found then
    raise exception 'ITEM_NOT_FOUND' using errcode = '42501';
  end if;
  v_actor := nullif(btrim((select full_name from public.profiles where id = auth.uid() and museum_id = m)), '');
  select position into v_title
  from public.employees
  where museum_id = m and profile_id = auth.uid() and status = 'activo'
    and length(btrim(position)) between 1 and 300
  order by created_at
  limit 1;
  if v_actor is null or v_title is null then
    raise exception 'MUSEUM_TITLE_REQUIRED' using errcode = '22023';
  end if;
  if v_method_museum not in ('wacom-stu-540', 'pointer', 'touch', 'stylus', 'mouse')
     or v_method_receiver not in ('wacom-stu-540', 'pointer', 'touch', 'stylus', 'mouse') then
    raise exception 'INVALID_CAPTURE_METHOD' using errcode = '22023';
  end if;
  v_visual := public.collection_signature_visual(p_museum_visual);
  v_hash := public.collection_contract_digest(concat_ws(E'\n',
    'devolucion-museo', dossier.id::text, dossier.file_number, item.accession_number,
    dossier.returned_on::text, dossier.condition, dossier.place, v_actor, v_title,
    coalesce(dossier.delivered_component, '')
  ));
  insert into public.collection_accession_signatures (
    museum_id, accession_id, dossier_id, signer_name, signer_role, signature_type, signed_at,
    capture_method, visual, integrity, content_hash, status, created_by
  ) values (
    m, acc.id, dossier.id, v_actor, 'representante_museo', 'devolucion', now(),
    v_method_museum, v_visual, v_visual->'integrity', v_hash, 'capturada', auth.uid()
  ) returning * into museum_signature;
  if dossier.procedure = 'ordinaria' and dossier.scope = 'completa' then
    v_return := public.collection_return_accession(
      acc.id, acc.version, dossier.returned_on::text, dossier.condition, dossier.notes,
      dossier.receiver_name, v_method_receiver, p_receiver_visual
    );
    v_receiver_signature := (v_return->'signature'->>'id')::uuid;
  else
    v_visual := public.collection_signature_visual(p_receiver_visual);
    v_hash := public.collection_contract_digest(concat_ws(E'\n',
      'devolucion-receptor', dossier.id::text, dossier.file_number, item.accession_number,
      dossier.returned_on::text, dossier.receiver_name, dossier.receiver_capacity,
      coalesce(dossier.delivered_component, '')
    ));
    insert into public.collection_accession_signatures (
      museum_id, accession_id, dossier_id, signer_name, signer_role, signature_type, signed_at,
      capture_method, visual, integrity, content_hash, status, created_by
    ) values (
      m, acc.id, dossier.id, dossier.receiver_name, 'receptor_devolucion', 'devolucion', now(),
      v_method_receiver, v_visual, v_visual->'integrity', v_hash, 'capturada', auth.uid()
    ) returning id into v_receiver_signature;
    insert into public.collection_accession_events (
      museum_id, accession_id, item_id, actor_id, actor_name, action, reason, before_value, after_value
    ) values (
      m, acc.id, item.id, auth.uid(), v_actor,
      case when dossier.scope = 'parcial' then 'devolucion_parcial' else 'devolucion' end,
      case
        when dossier.procedure = 'custodia' and dossier.scope = 'completa' then 'Devolución de custodia formalizada. La titularidad externa no se transfiere al museo ni se elimina.'
        else 'Devolución parcial registrada. La custodia del conjunto permanece hasta la entrega completa.'
      end,
      jsonb_build_object('ownership_status', acc.ownership_status, 'custody_status', acc.custody_status, 'status', acc.status),
      jsonb_build_object(
        'dossier_id', dossier.id, 'procedure', dossier.procedure, 'scope', dossier.scope,
        'delivered_component', dossier.delivered_component,
        'ownership_status', acc.ownership_status, 'custody_status', acc.custody_status,
        'returned_on', dossier.returned_on, 'place', dossier.place
      )
    );
  end if;
  if dossier.scope = 'completa' then
    update public.collection_items
    set details = jsonb_set(details, '{custody}', to_jsonb(v_custody), true),
        version = version + 1,
        updated_at = now(),
        updated_by = auth.uid()
    where id = item.id and museum_id = m and status = item.status and accession_number = item.accession_number;
    insert into public.collection_history (
      museum_id, item_id, actor_id, actor_name, action, reason, before_value, after_value
    ) values (
      m, item.id, auth.uid(), v_actor, 'devolucion_custodia', dossier.reason,
      jsonb_build_object('custody', item.details->>'custody', 'status', item.status, 'accession_number', item.accession_number),
      jsonb_build_object('custody', v_custody, 'status', item.status, 'accession_number', item.accession_number, 'dossier_id', dossier.id, 'ownership_unchanged', true)
    );
  end if;
  update public.collection_return_dossiers
  set status = 'formalizada',
      formalized_at = now(),
      museum_representative_name = v_actor,
      museum_representative_title = btrim(v_title),
      museum_signature_id = museum_signature.id,
      receiver_signature_id = v_receiver_signature,
      version = version + 1,
      updated_by = auth.uid(),
      updated_at = now()
  where id = dossier.id and museum_id = m
  returning * into saved;
  if saved.scope = 'parcial' and exists (
    select 1 from public.collection_accessions current_acc
    where current_acc.id = acc.id
      and (
        current_acc.status is distinct from acc.status
        or current_acc.custody_status is distinct from acc.custody_status
        or current_acc.ownership_status is distinct from acc.ownership_status
        or current_acc.returned_on is distinct from acc.returned_on
      )
  ) then
    raise exception 'PARTIAL_RETURN_MUST_NOT_CLOSE' using errcode = '42501';
  end if;
  if saved.scope = 'parcial' and exists (
    select 1 from public.collection_items current_item
    where current_item.id = item.id
      and (
        current_item.status is distinct from item.status
        or current_item.accession_number is distinct from item.accession_number
        or current_item.details->>'custody' is distinct from item.details->>'custody'
      )
  ) then
    raise exception 'PARTIAL_RETURN_MUST_NOT_CLOSE' using errcode = '42501';
  end if;
  return public.collection_return_case(saved.accession_id) || jsonb_build_object('dossier', to_jsonb(saved), 'idempotent', false);
end
$$;

create function public.collection_correct_work_return(
  p_id uuid,
  p_reason text,
  p_note text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  dossier public.collection_return_dossiers;
  v_actor text;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_note text := btrim(coalesce(p_note, ''));
  v_id uuid;
begin
  if m is null or public.collection_can_write() is not true then
    raise exception 'COLLECTION_FORBIDDEN' using errcode = '42501';
  end if;
  if length(v_reason) not between 3 and 2000 or length(v_note) not between 3 and 10000 then
    raise exception 'RETURN_CORRECTION_REQUIRED' using errcode = '22023';
  end if;
  select * into dossier
  from public.collection_return_dossiers
  where id = p_id and museum_id = m
  for update;
  if not found then
    raise exception 'RETURN_DOSSIER_NOT_FOUND' using errcode = '42501';
  end if;
  if dossier.status <> 'formalizada' then
    raise exception 'RETURN_DOCUMENT_NOT_READY' using errcode = '22023';
  end if;
  v_actor := nullif(btrim((select full_name from public.profiles where id = auth.uid() and museum_id = m)), '');
  if v_actor is null then
    raise exception 'MUSEUM_TITLE_REQUIRED' using errcode = '22023';
  end if;
  insert into public.collection_return_corrections (
    museum_id, dossier_id, actor_id, actor_name, reason, correction_note
  ) values (
    m, dossier.id, auth.uid(), v_actor, v_reason, v_note
  ) returning id into v_id;
  insert into public.collection_accession_events (
    museum_id, accession_id, item_id, actor_id, actor_name, action, reason, before_value, after_value
  ) values (
    m, dossier.accession_id, dossier.collection_item_id, auth.uid(), v_actor, 'correccion_devolucion', v_reason,
    jsonb_build_object('file_number', dossier.file_number, 'formalized_at', dossier.formalized_at, 'original_preserved', true),
    jsonb_build_object('correction_id', v_id, 'note', v_note, 'original_preserved', true)
  );
  insert into public.collection_history (
    museum_id, item_id, actor_id, actor_name, action, reason, before_value, after_value
  ) values (
    m, dossier.collection_item_id, auth.uid(), v_actor, 'correccion_devolucion', v_reason,
    jsonb_build_object('dossier_id', dossier.id, 'file_number', dossier.file_number, 'original_preserved', true),
    jsonb_build_object('correction_id', v_id, 'note', v_note, 'original_preserved', true)
  );
  return public.collection_return_case(dossier.accession_id) || jsonb_build_object('correction_id', v_id);
end
$$;

create or replace function public.collection_return_document(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m uuid := public.current_user_museum_id();
  dossier public.collection_return_dossiers;
  acc public.collection_accessions;
  item public.collection_items;
  museum_name text;
begin
  if m is null or public.collection_can_read() is not true then
    raise exception 'COLLECTION_FORBIDDEN' using errcode = '42501';
  end if;
  select * into dossier from public.collection_return_dossiers where id = p_id and museum_id = m;
  if not found or dossier.status <> 'formalizada' then
    raise exception 'RETURN_DOCUMENT_NOT_READY' using errcode = '22023';
  end if;
  select * into acc from public.collection_accessions where id = dossier.accession_id and museum_id = m;
  select * into item from public.collection_items where id = dossier.collection_item_id and museum_id = m;
  select name into museum_name from public.museums where id = m;
  return jsonb_build_object(
    'museum_name', museum_name,
    'dossier', to_jsonb(dossier) - 'evidence',
    'evidence', dossier.evidence,
    'ingress_file_number', acc.file_number,
    'modality', acc.modality,
    'ownership_status', acc.ownership_status,
    'ingress_custody_status', acc.custody_status,
    'party_name', acc.party_name,
    'party_entity', acc.party_entity,
    'inventory_number', item.accession_number,
    'title', item.title,
    'description', item.description,
    'work_status', item.status,
    'work_custody', item.details->>'custody',
    'ownership_unchanged', true,
    'signatures', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', signature.id, 'signer_name', signature.signer_name, 'signer_role', signature.signer_role,
        'signed_at', signature.signed_at, 'visual', signature.visual
      ) order by signature.signed_at)
      from public.collection_accession_signatures signature
      where signature.museum_id = m
        and signature.status = 'capturada'
        and signature.id in (dossier.museum_signature_id, dossier.receiver_signature_id)
    ), '[]'::jsonb),
    'corrections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', correction.id, 'actor_name', correction.actor_name, 'reason', correction.reason,
        'note', correction.correction_note, 'created_at', correction.created_at
      ) order by correction.created_at)
      from public.collection_return_corrections correction
      where correction.dossier_id = dossier.id and correction.museum_id = m
    ), '[]'::jsonb)
  );
end
$$;

create or replace view public.collection_return_knowledge
with (security_invoker = true) as
select
  dossier.museum_id,
  dossier.id as return_id,
  dossier.file_number as return_file_number,
  dossier.status as return_status,
  dossier.scope,
  dossier.procedure,
  dossier.reason,
  dossier.condition,
  dossier.place,
  dossier.returned_on,
  dossier.formalized_at,
  dossier.receiver_name,
  dossier.receiver_capacity,
  accession.file_number as ingress_file_number,
  accession.modality,
  accession.ownership_status,
  accession.custody_status as ingress_custody_status,
  accession.status as ingress_status,
  item.accession_number,
  item.title,
  item.description,
  item.details->>'custody' as work_custody,
  item.status as work_status,
  dossier.delivered_component
from public.collection_return_dossiers dossier
join public.collection_accessions accession
  on accession.id = dossier.accession_id and accession.museum_id = dossier.museum_id
join public.collection_items item
  on item.id = dossier.collection_item_id and item.museum_id = dossier.museum_id
where dossier.status = 'formalizada';

comment on view public.collection_return_knowledge is
  'Read-only return facts for one museum. It exposes no signature image and grants no write.';

revoke all on public.collection_return_corrections from public, anon, authenticated;
grant select on public.collection_return_corrections to authenticated;
grant select on public.collection_return_knowledge to authenticated;

alter table public.collection_return_corrections enable row level security;

drop policy if exists collection_return_corrections_read on public.collection_return_corrections;
create policy collection_return_corrections_read on public.collection_return_corrections
  for select to authenticated
  using (museum_id = public.current_user_museum_id() and public.collection_can_read());

revoke all on function public.collection_return_corrections_immutable() from public, anon, authenticated;
revoke all on function public.collection_prepare_work_return(uuid, text, text, text, text, text, text, text, text, text, text, jsonb) from public, anon;
revoke all on function public.collection_update_work_return(uuid, bigint, text, text, text, text, text, text, text, text, text, jsonb) from public, anon;
revoke all on function public.collection_correct_work_return(uuid, text, text) from public, anon;

grant execute on function public.collection_prepare_work_return(uuid, text, text, text, text, text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.collection_update_work_return(uuid, bigint, text, text, text, text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.collection_authorize_work_return(uuid, bigint, text) to authenticated;
grant execute on function public.collection_formalize_work_return(uuid, bigint, text, jsonb, text, jsonb) to authenticated;
grant execute on function public.collection_correct_work_return(uuid, text, text) to authenticated;
grant execute on function public.collection_return_document(uuid) to authenticated;
grant execute on function public.collection_return_case(uuid) to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
select '202612080003', 'subscription_returns_corrections'
where not exists (
  select 1 from supabase_migrations.schema_migrations where version = '202612080003'
);

notify pgrst, 'reload schema';
commit;
