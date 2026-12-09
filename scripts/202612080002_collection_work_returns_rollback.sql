-- Reverses 202612080002_collection_work_returns.sql.
-- Refuses when a return dossier exists, so signatures and history are not dropped.
-- Does not delete collection items, photos, accession files, or employees.
begin;

do $return_rollback_guard$
begin
  if to_regclass('public.collection_return_dossiers') is not null
     and exists (select 1 from public.collection_return_dossiers) then
    raise exception 'ROLLBACK_REFUSED_RETURN_HISTORY' using errcode = 'P0001';
  end if;
end
$return_rollback_guard$;

drop view if exists public.collection_return_knowledge;
drop function if exists public.collection_return_document(uuid);
drop function if exists public.collection_formalize_work_return(uuid, bigint, text, jsonb, text, jsonb);
drop function if exists public.collection_authorize_work_return(uuid, bigint, text);
drop function if exists public.collection_prepare_work_return(uuid, text, text, text, text, text, text, text, text, text, jsonb);
drop function if exists public.collection_update_work_return(uuid, bigint, text, text, text, text, text, text, text, text, jsonb);
drop function if exists public.collection_return_case(uuid);
drop trigger if exists collection_return_authorizations_no_rewrite on public.collection_return_authorizations;
drop function if exists public.collection_return_authorizations_immutable();
drop trigger if exists collection_return_dossier_guard on public.collection_return_dossiers;
drop function if exists public.collection_return_dossier_guard();
drop function if exists public.collection_return_evidence(uuid, uuid, jsonb);
drop function if exists public.collection_return_eligibility(public.collection_accessions);
drop table if exists public.collection_return_authorizations;
alter table public.collection_accession_signatures drop constraint if exists collection_accession_signatures_dossier_fkey;
drop index if exists public.collection_return_dossier_signature;
drop index if exists public.collection_accession_return_signature;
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
alter table public.collection_accession_signatures drop column if exists dossier_id;
create unique index if not exists collection_accession_return_signature
  on public.collection_accession_signatures (accession_id)
  where signature_type = 'devolucion' and status = 'capturada';
drop table if exists public.collection_return_dossiers;
alter table public.collection_number_state drop constraint if exists collection_number_state_return_sequence_check;
alter table public.collection_number_state drop column if exists return_sequence;

delete from supabase_migrations.schema_migrations where version = '202612080002';

notify pgrst, 'reload schema';
commit;
