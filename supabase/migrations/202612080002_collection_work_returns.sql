-- Official work-return dossier for the existing accession file.
-- Does not delete works, photos, signatures, QR data, or history.
-- Does not change ownership. A complete temporary loan still uses
-- collection_return_accession. Other modalities do not rewrite the
-- loan-only accession status.
-- Deposito and prestamo permanente are not modalities in this catalog.
begin;

alter table public.collection_number_state
  add column if not exists return_sequence integer not null default 0;

do $return_sequence_check$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'collection_number_state_return_sequence_check'
  ) then
    alter table public.collection_number_state
      add constraint collection_number_state_return_sequence_check
      check (return_sequence between 0 and 9999);
  end if;
end
$return_sequence_check$;

create table if not exists public.collection_return_dossiers (
  id uuid primary key default gen_random_uuid(),
  museum_id uuid not null references public.museums(id) on delete restrict,
  accession_id uuid not null references public.collection_accessions(id) on delete restrict,
  collection_item_id uuid not null references public.collection_items(id) on delete restrict,
  file_number text not null check (file_number ~ '^DEV-[0-9]{4}-[0-9]{4}$'),
  scope text not null check (scope in ('completa', 'parcial')),
  procedure text not null check (procedure in ('ordinaria', 'custodia', 'extraordinaria')),
  status text not null check (status in ('preparacion', 'autorizada', 'formalizada')),
  reason text not null check (length(btrim(reason)) between 3 and 2000),
  condition text not null check (condition in ('Excelente', 'Buena', 'Regular', 'Mala', 'Requiere evaluación')),
  notes text not null check (length(btrim(notes)) between 3 and 10000),
  place text not null check (length(btrim(place)) between 1 and 300),
  returned_on date not null,
  receiver_name text not null check (length(btrim(receiver_name)) between 1 and 300),
  receiver_capacity text not null check (receiver_capacity in ('propietario', 'representante_autorizado')),
  evidence jsonb not null default '[]'::jsonb check (jsonb_typeof(evidence) = 'array' and octet_length(evidence::text) <= 20000),
  museum_representative_name text check (museum_representative_name is null or length(btrim(museum_representative_name)) between 1 and 300),
  museum_representative_title text check (museum_representative_title is null or length(btrim(museum_representative_title)) between 1 and 300),
  museum_signature_id uuid,
  receiver_signature_id uuid,
  formalized_at timestamptz,
  version bigint not null default 1,
  created_by uuid not null references public.profiles(id) on delete restrict,
  updated_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (museum_id, file_number),
  foreign key (museum_id, accession_id) references public.collection_accessions (museum_id, id) on delete restrict,
  check ((status <> 'formalizada' and formalized_at is null) or (status = 'formalizada' and formalized_at is not null))
);

create unique index if not exists collection_return_one_open_dossier
  on public.collection_return_dossiers (accession_id)
  where status <> 'formalizada';

create unique index if not exists collection_return_one_complete
  on public.collection_return_dossiers (accession_id)
  where scope = 'completa' and status = 'formalizada';

create index if not exists collection_return_dossiers_item
  on public.collection_return_dossiers (museum_id, collection_item_id);

comment on table public.collection_return_dossiers is
  'Return of custody. It does not transfer or erase ownership, and a formalized dossier cannot be rewritten.';

create table if not exists public.collection_return_authorizations (
  id uuid primary key default gen_random_uuid(),
  museum_id uuid not null references public.museums(id) on delete restrict,
  dossier_id uuid not null references public.collection_return_dossiers(id) on delete restrict,
  authorizer_id uuid not null references public.profiles(id) on delete restrict,
  permission_used text not null check (permission_used in ('collections.sign.director', 'system.configure')),
  note text check (note is null or length(btrim(note)) between 3 and 2000),
  created_at timestamptz not null default now(),
  unique (dossier_id, authorizer_id, permission_used)
);

alter table public.collection_accession_signatures
  add column if not exists dossier_id uuid;

do $return_signature_link$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'collection_accession_signatures_dossier_fkey'
  ) then
    alter table public.collection_accession_signatures
      add constraint collection_accession_signatures_dossier_fkey
      foreign key (dossier_id) references public.collection_return_dossiers(id) on delete restrict;
  end if;
end
$return_signature_link$;

drop index if exists public.collection_accession_return_signature;
create unique index collection_accession_return_signature
  on public.collection_accession_signatures (accession_id)
  where signature_type = 'devolucion' and status = 'capturada' and dossier_id is null;

create unique index if not exists collection_return_dossier_signature
  on public.collection_accession_signatures (dossier_id, signer_role)
  where signature_type = 'devolucion' and status = 'capturada' and dossier_id is not null;

do $return_event_actions$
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
      'cierre', 'vinculo_pieza', 'anexo'
    ));
end
$return_event_actions$;

create or replace function public.collection_signature_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op <> 'UPDATE' then
    raise exception 'SIGNATURE_IMMUTABLE' using errcode = '42501';
  end if;
  if old.signature_type = 'contractual'
     and old.status = 'capturada'
     and new.status = 'revocada'
     and new.id is not distinct from old.id
     and new.museum_id is not distinct from old.museum_id
     and new.accession_id is not distinct from old.accession_id
     and new.dossier_id is not distinct from old.dossier_id
     and new.signer_name is not distinct from old.signer_name
     and new.signer_role is not distinct from old.signer_role
     and new.signed_at is not distinct from old.signed_at
     and new.capture_method is not distinct from old.capture_method
     and new.visual is not distinct from old.visual
     and new.integrity is not distinct from old.integrity
     and new.content_hash is not distinct from old.content_hash
     and new.created_by is not distinct from old.created_by
     and new.created_at is not distinct from old.created_at
     and new.signature_type is not distinct from old.signature_type
  then
    return new;
  end if;
  raise exception 'SIGNATURE_IMMUTABLE' using errcode = '42501';
end
$$;

create or replace function public.collection_return_eligibility(p_acc public.collection_accessions)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_acc.modality = 'prestamo_temporal'
      and p_acc.ownership_status in ('pendiente', 'externa')
      and p_acc.status = 'recibido'
      and p_acc.contract_snapshot is not null then 'ordinaria'
    when p_acc.modality in ('donacion_permanente', 'catalogacion_directa')
      and p_acc.ownership_status in ('pendiente', 'externa')
      and p_acc.status = 'recibido' then 'custodia'
    when p_acc.ownership_status = 'museo'
      and p_acc.status in ('formalizado', 'recibido') then 'extraordinaria'
    else 'none'
  end
$$;

create or replace function public.collection_return_evidence(
  p_museum uuid,
  p_item uuid,
  p_evidence jsonb
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_evidence jsonb := coalesce(p_evidence, '[]'::jsonb);
  v_item jsonb;
  v_path text;
  v_caption text;
  v_clean jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(v_evidence) <> 'array' or jsonb_array_length(v_evidence) > 8 then
    raise exception 'RETURN_EVIDENCE_INVALID' using errcode = '22023';
  end if;
  for v_item in select value from jsonb_array_elements(v_evidence) loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'RETURN_EVIDENCE_INVALID' using errcode = '22023';
    end if;
    v_path := btrim(coalesce(v_item->>'path', ''));
    v_caption := btrim(coalesce(v_item->>'caption', ''));
    if v_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
       or split_part(v_path, '/', 1) <> p_museum::text
       or split_part(v_path, '/', 2) <> p_item::text
       or length(v_caption) > 1000
       or not exists (
         select 1 from storage.objects
         where bucket_id = 'collection-photos' and name = v_path
       ) then
      raise exception 'RETURN_EVIDENCE_INVALID' using errcode = '22023';
    end if;
    v_clean := v_clean || jsonb_build_array(jsonb_build_object('path', v_path, 'caption', v_caption));
  end loop;
  return v_clean;
end
$$;

create or replace function public.collection_return_dossier_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or old.status = 'formalizada' then
    raise exception 'RETURN_DOSSIER_IMMUTABLE' using errcode = '42501';
  end if;
  if new.id is distinct from old.id
     or new.museum_id is distinct from old.museum_id
     or new.accession_id is distinct from old.accession_id
     or new.collection_item_id is distinct from old.collection_item_id
     or new.file_number is distinct from old.file_number
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception 'RETURN_DOSSIER_IMMUTABLE' using errcode = '42501';
  end if;
  if new.status = 'formalizada' and old.status <> 'autorizada' then
    raise exception 'RETURN_AUTHORIZATION_REQUIRED' using errcode = '22023';
  end if;
  if old.status = 'autorizada' and new.status = 'preparacion' then
    raise exception 'RETURN_DOSSIER_IMMUTABLE' using errcode = '42501';
  end if;
  return new;
end
$$;

drop trigger if exists collection_return_dossier_guard on public.collection_return_dossiers;
create trigger collection_return_dossier_guard
  before update or delete on public.collection_return_dossiers
  for each row execute function public.collection_return_dossier_guard();

create or replace function public.collection_return_authorizations_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'RETURN_AUTHORIZATION_IMMUTABLE' using errcode = '42501';
end
$$;

drop trigger if exists collection_return_authorizations_no_rewrite on public.collection_return_authorizations;
create trigger collection_return_authorizations_no_rewrite
  before update or delete on public.collection_return_authorizations
  for each row execute function public.collection_return_authorizations_immutable();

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
  return jsonb_build_object(
    'museum_name', museum_name,
    'eligible_procedure', case when v_complete then 'none' else v_procedure end,
    'blocked_reason', case when v_complete then 'DUPLICATE_RETURN' when v_procedure = 'none' then 'RETURN_NOT_READY' else null end,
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
        'receiver_name', dossier.receiver_name, 'receiver_capacity', dossier.receiver_capacity,
        'evidence', dossier.evidence, 'formalized_at', dossier.formalized_at
      ) order by dossier.created_at)
      from public.collection_return_dossiers dossier
      where dossier.accession_id = acc.id and dossier.museum_id = m
    ), '[]'::jsonb)
  );
end
$$;

create or replace function public.collection_prepare_work_return(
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
begin
  if m is null or public.collection_can_write() is not true then
    raise exception 'COLLECTION_FORBIDDEN' using errcode = '42501';
  end if;
  if p_scope not in ('completa', 'parcial') or p_procedure not in ('ordinaria', 'custodia', 'extraordinaria') then
    raise exception 'RETURN_PROCEDURE_INVALID' using errcode = '22023';
  end if;
  select * into acc from public.collection_accessions where id = p_accession_id and museum_id = m for update;
  if not found or acc.collection_item_id is null then
    raise exception 'ACCESSION_NOT_FOUND' using errcode = '42501';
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
  if p_scope = 'completa' and exists (
    select 1 from public.collection_return_dossiers dossier
    where dossier.accession_id = acc.id and dossier.scope = 'completa' and dossier.status = 'formalizada'
  ) then
    raise exception 'DUPLICATE_RETURN' using errcode = '22023';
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
    reason, condition, notes, place, returned_on, receiver_name, receiver_capacity, evidence,
    created_by, updated_by
  ) values (
    m, acc.id, acc.collection_item_id, v_file, p_scope, p_procedure, 'preparacion',
    btrim(p_reason), btrim(p_condition), btrim(p_notes), btrim(p_place), v_date,
    btrim(p_receiver_name), p_receiver_capacity, v_evidence, auth.uid(), auth.uid()
  ) returning * into saved;
  return public.collection_return_case(acc.id) || jsonb_build_object('dossier', to_jsonb(saved));
end
$$;

create or replace function public.collection_update_work_return(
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
  if p_scope not in ('completa', 'parcial') then
    raise exception 'RETURN_PROCEDURE_INVALID' using errcode = '22023';
  end if;
  select * into acc from public.collection_accessions where id = dossier.accession_id and museum_id = m;
  if public.collection_return_eligibility(acc) <> dossier.procedure then
    raise exception 'RETURN_NOT_READY' using errcode = '22023';
  end if;
  if p_scope = 'completa' and exists (
    select 1 from public.collection_return_dossiers other
    where other.accession_id = dossier.accession_id and other.id <> dossier.id
      and other.scope = 'completa' and other.status = 'formalizada'
  ) then
    raise exception 'DUPLICATE_RETURN' using errcode = '22023';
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
  v_permission text;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_actor text;
  v_ready boolean;
begin
  if m is null then
    raise exception 'COLLECTION_FORBIDDEN' using errcode = '42501';
  end if;
  if public.has_permission('collections.sign.director') then
    v_permission := 'collections.sign.director';
  elsif public.has_permission('system.configure') then
    v_permission := 'system.configure';
  else
    raise exception 'RETURN_AUTHORIZATION_FORBIDDEN' using errcode = '42501';
  end if;
  if v_note is not null and length(v_note) > 2000 then
    raise exception 'RETURN_NOTES_TOO_LONG' using errcode = '22023';
  end if;
  select * into dossier from public.collection_return_dossiers where id = p_id and museum_id = m for update;
  if not found then
    raise exception 'RETURN_DOSSIER_NOT_FOUND' using errcode = '42501';
  end if;
  if dossier.status = 'formalizada' then
    raise exception 'RETURN_DOSSIER_IMMUTABLE' using errcode = '42501';
  end if;
  if p_expected_version is distinct from dossier.version then
    raise exception 'VERSION_CONFLICT' using errcode = '40001';
  end if;
  insert into public.collection_return_authorizations (
    museum_id, dossier_id, authorizer_id, permission_used, note
  ) values (
    m, dossier.id, auth.uid(), v_permission, v_note
  ) on conflict (dossier_id, authorizer_id, permission_used) do nothing;
  v_ready := exists (
    select 1 from public.collection_return_authorizations authz
    where authz.dossier_id = dossier.id and authz.permission_used = 'collections.sign.director'
  ) and (
    dossier.procedure <> 'extraordinaria'
    or exists (
      select 1
      from public.collection_return_authorizations director
      join public.collection_return_authorizations technical
        on technical.dossier_id = director.dossier_id
       and technical.permission_used = 'system.configure'
       and technical.authorizer_id <> director.authorizer_id
      where director.dossier_id = dossier.id
        and director.permission_used = 'collections.sign.director'
    )
  );
  if v_ready and dossier.status = 'preparacion' then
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
  v_actor := coalesce(nullif(btrim((select full_name from public.profiles where id = auth.uid() and museum_id = m)), ''), 'Autorizador');
  insert into public.collection_accession_events (
    museum_id, accession_id, item_id, actor_id, actor_name, action, reason, after_value
  ) values (
    m, saved.accession_id, saved.collection_item_id, auth.uid(), v_actor, 'autorizacion_devolucion',
    'Autorización registrada para la devolución. No transfiere titularidad.',
    jsonb_build_object('dossier_id', saved.id, 'permission_used', v_permission, 'status', saved.status)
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
  if not found or public.collection_return_eligibility(acc) <> dossier.procedure then
    raise exception 'RETURN_NOT_READY' using errcode = '22023';
  end if;
  if dossier.scope = 'completa' and exists (
    select 1 from public.collection_return_dossiers other
    where other.accession_id = acc.id and other.id <> dossier.id
      and other.scope = 'completa' and other.status = 'formalizada'
  ) then
    raise exception 'DUPLICATE_RETURN' using errcode = '22023';
  end if;
  if acc.ownership_status = 'museo' and dossier.procedure <> 'extraordinaria' then
    raise exception 'RETURN_NOT_ORDINARY' using errcode = '22023';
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
    dossier.returned_on::text, dossier.condition, dossier.place, v_actor, v_title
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
      dossier.returned_on::text, dossier.receiver_name, dossier.receiver_capacity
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
      case dossier.procedure
        when 'extraordinaria' then 'Devolución extraordinaria formalizada. La titularidad del museo no se transfiere ni se elimina.'
        when 'custodia' then 'Devolución de custodia formalizada. La titularidad externa no se transfiere al museo ni se elimina.'
        else 'Devolución parcial registrada. La custodia del conjunto permanece hasta la entrega completa.'
      end,
      jsonb_build_object('ownership_status', acc.ownership_status, 'custody_status', acc.custody_status, 'status', acc.status),
      jsonb_build_object(
        'dossier_id', dossier.id, 'procedure', dossier.procedure, 'scope', dossier.scope,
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
  if saved.procedure = 'extraordinaria' and exists (
    select 1 from public.collection_accessions current
    where current.id = saved.accession_id and current.ownership_status is distinct from acc.ownership_status
  ) then
    raise exception 'OWNERSHIP_UNCHANGED' using errcode = '42501';
  end if;
  return public.collection_return_case(saved.accession_id) || jsonb_build_object('dossier', to_jsonb(saved), 'idempotent', false);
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
  item.status as work_status
from public.collection_return_dossiers dossier
join public.collection_accessions accession
  on accession.id = dossier.accession_id and accession.museum_id = dossier.museum_id
join public.collection_items item
  on item.id = dossier.collection_item_id and item.museum_id = dossier.museum_id
where dossier.status = 'formalizada';

comment on view public.collection_return_knowledge is
  'Read-only return facts for institutional consultation. It exposes no signature image and grants no write.';

revoke all on public.collection_return_dossiers from public, anon, authenticated;
revoke all on public.collection_return_authorizations from public, anon, authenticated;
revoke all on public.collection_return_knowledge from public, anon;
grant select on public.collection_return_dossiers to authenticated;
grant select on public.collection_return_authorizations to authenticated;
grant select on public.collection_return_knowledge to authenticated;

alter table public.collection_return_dossiers enable row level security;
alter table public.collection_return_authorizations enable row level security;

drop policy if exists collection_return_dossiers_read on public.collection_return_dossiers;
create policy collection_return_dossiers_read on public.collection_return_dossiers
  for select to authenticated
  using (museum_id = public.current_user_museum_id() and public.collection_can_read());

drop policy if exists collection_return_authorizations_read on public.collection_return_authorizations;
create policy collection_return_authorizations_read on public.collection_return_authorizations
  for select to authenticated
  using (museum_id = public.current_user_museum_id() and public.collection_can_read());

revoke all on function public.collection_return_eligibility(public.collection_accessions) from public, anon, authenticated;
revoke all on function public.collection_return_evidence(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.collection_return_dossier_guard() from public, anon, authenticated;
revoke all on function public.collection_return_authorizations_immutable() from public, anon, authenticated;
revoke all on function public.collection_return_case(uuid) from public, anon;
revoke all on function public.collection_prepare_work_return(uuid, text, text, text, text, text, text, text, text, text, jsonb) from public, anon;
revoke all on function public.collection_update_work_return(uuid, bigint, text, text, text, text, text, text, text, text, jsonb) from public, anon;
revoke all on function public.collection_authorize_work_return(uuid, bigint, text) from public, anon;
revoke all on function public.collection_formalize_work_return(uuid, bigint, text, jsonb, text, jsonb) from public, anon;
revoke all on function public.collection_return_document(uuid) from public, anon;

grant execute on function public.collection_return_case(uuid) to authenticated;
grant execute on function public.collection_prepare_work_return(uuid, text, text, text, text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.collection_update_work_return(uuid, bigint, text, text, text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.collection_authorize_work_return(uuid, bigint, text) to authenticated;
grant execute on function public.collection_formalize_work_return(uuid, bigint, text, jsonb, text, jsonb) to authenticated;
grant execute on function public.collection_return_document(uuid) to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
select '202612080002', 'collection_work_returns'
where not exists (
  select 1 from supabase_migrations.schema_migrations where version = '202612080002'
);

notify pgrst, 'reload schema';
commit;
