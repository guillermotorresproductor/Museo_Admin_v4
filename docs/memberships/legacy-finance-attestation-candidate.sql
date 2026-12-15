-- MEM-04 candidate for museum_id ledger only; never auto-deploy.
begin;
create schema membership_finance_private;
revoke all on schema membership_finance_private from public,anon,authenticated,service_role;
create table membership_finance_private.enrolled_museums(
 museum_id uuid primary key references public.museums(id) on delete restrict
);
create table membership_finance_private.receipt_attestations(
 id uuid primary key default gen_random_uuid(),
 museum_id uuid not null references public.museums(id) on delete restrict,
 movement_id uuid not null references public.finance_movements(id) on delete restrict,
 receipt_number text not null check(length(receipt_number) between 1 and 100 and receipt_number=upper(btrim(receipt_number))),
 evidence_reference text not null check(length(evidence_reference) between 3 and 200),
 receipt_date date not null,
 amount_cents bigint not null check(amount_cents between 1 and 9007199254740991),
 budget_line_id uuid not null,
 occurred_on date not null,
 attested_by uuid not null,
 attested_at timestamptz not null default clock_timestamp(),
 unique(museum_id,receipt_number),
 unique(movement_id),
 unique(museum_id,evidence_reference)
);
alter table membership_finance_private.enrolled_museums enable row level security;
alter table membership_finance_private.receipt_attestations enable row level security;
revoke all on all tables in schema membership_finance_private from public,anon,authenticated,service_role;
-- Internal audit record is immutable, even for accidental privileged updates.
create function membership_finance_private.reject_mutation()
returns trigger language plpgsql set search_path='' as $f$
begin raise exception 'ATTESTATION_IMMUTABLE';end $f$;
create trigger receipt_attestation_immutable before update or delete on membership_finance_private.receipt_attestations
for each row execute function membership_finance_private.reject_mutation();
revoke all on function membership_finance_private.reject_mutation() from public,anon,authenticated,service_role;
-- Existing permissions remain authoritative. Require live native legacy session.
create function membership_finance_private.require_context()
returns uuid language plpgsql security invoker set search_path='' as $f$
declare museum uuid:=public.current_user_museum_id(); actor uuid:=auth.uid(); sid uuid;
begin
 if actor is null or museum is null or auth.jwt()->>'role' is distinct from 'authenticated'
 or not coalesce(public.has_permission('finance.read'),false)
 or not coalesce(public.has_permission('finance.write'),false)
 or not coalesce(public.module_profile_allows('administration'),false)
 or not exists(select 1 from membership_finance_private.enrolled_museums e where e.museum_id=museum) then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 begin sid:=nullif(auth.jwt()->>'session_id','')::uuid;exception when invalid_text_representation then raise exception 'FORBIDDEN' using errcode='42501';end;
 perform 1 from auth.sessions where id=sid and user_id=actor and (not_after is null or not_after>clock_timestamp()) for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 return museum;
end $f$;
revoke all on function membership_finance_private.require_context() from public,anon,authenticated,service_role;
-- Human attestation of independently reviewed official evidence. Not municipal API verification.
-- No writes to finance_movements, finance_records or budget lines.
create function membership_finance_private.attest(p_movement uuid,p_number text,p_reference text,p_date date,p_cents bigint,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $f$
declare museum uuid; m record; a membership_finance_private.receipt_attestations%rowtype;
 number text:=upper(btrim(p_number)); ref text:=btrim(p_reference); result uuid;
begin
 museum:=membership_finance_private.require_context();
 if p_confirm is distinct from true or p_movement is null or number is null or length(number) not between 1 and 100
 or ref is null or length(ref) not between 3 and 200 or p_date is null
 or p_date>(clock_timestamp() at time zone 'America/Puerto_Rico')::date
 or p_cents is null or p_cents not between 1 and 9007199254740991 then raise exception 'INVALID_EVIDENCE';end if;
 select f.id,f.budget_line_id,f.occurred_on,f.amount,f.voided_at,b.record_type into m
 from public.finance_movements f join public.finance_budget_lines b on b.id=f.budget_line_id and b.museum_id=f.museum_id
 where f.id=p_movement and f.museum_id=museum for share of f,b;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if m.voided_at is not null or m.record_type is distinct from 'income' or m.amount*100 is distinct from p_cents::numeric then raise exception 'MOVEMENT_MISMATCH';end if;
 insert into membership_finance_private.receipt_attestations(museum_id,movement_id,receipt_number,evidence_reference,receipt_date,amount_cents,budget_line_id,occurred_on,attested_by)
 values(museum,m.id,number,ref,p_date,p_cents,m.budget_line_id,m.occurred_on,auth.uid())
 on conflict do nothing returning id into result;
 if result is not null then return result;end if;
 select * into a from membership_finance_private.receipt_attestations where museum_id=museum and movement_id=m.id;
 if found and a.receipt_number=number and a.evidence_reference=ref and a.receipt_date=p_date and a.amount_cents=p_cents and a.attested_by=auth.uid() then return a.id;end if;
 raise exception 'ATTESTATION_CONFLICT' using errcode='PT409';
end $f$;
-- Every read rechecks the current ledger. Never silently transfer an attestation to a correction.
create function membership_finance_private.status(p_attestation uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare museum uuid; a membership_finance_private.receipt_attestations%rowtype; valid boolean;
begin
 museum:=membership_finance_private.require_context();
 select * into a from membership_finance_private.receipt_attestations where id=p_attestation and museum_id=museum;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select exists(select 1 from public.finance_movements f join public.finance_budget_lines b on b.id=f.budget_line_id and b.museum_id=f.museum_id
 where f.id=a.movement_id and f.museum_id=museum and f.voided_at is null and b.record_type='income'
 and f.budget_line_id=a.budget_line_id and f.occurred_on=a.occurred_on and f.amount*100=a.amount_cents) into valid;
 return jsonb_build_object('attestationId',a.id,'museumId',a.museum_id,'movementId',a.movement_id,'receiptNumber',a.receipt_number,'receiptDate',a.receipt_date,'evidenceReference',a.evidence_reference,'currency','USD','amountCents',a.amount_cents,'state',case when valid then 'attested' else 'requires_review' end);
end $f$;
revoke all on function membership_finance_private.attest(uuid,text,text,date,bigint,boolean),membership_finance_private.status(uuid) from public,anon,authenticated,service_role;
grant usage on schema membership_finance_private to authenticated;
grant execute on function membership_finance_private.attest(uuid,text,text,date,bigint,boolean),membership_finance_private.status(uuid) to authenticated;
create function public.membership_attest_finance_receipt(p_movement uuid,p_number text,p_reference text,p_date date,p_cents bigint,p_confirm boolean)
returns uuid language sql security invoker set search_path='' as $f$ select membership_finance_private.attest(p_movement,p_number,p_reference,p_date,p_cents,p_confirm) $f$;
create function public.membership_finance_attestation_status(p_attestation uuid)
returns jsonb language sql security invoker set search_path='' as $f$ select membership_finance_private.status(p_attestation) $f$;
revoke all on function public.membership_attest_finance_receipt(uuid,text,text,date,bigint,boolean),public.membership_finance_attestation_status(uuid) from public,anon,authenticated,service_role;
grant execute on function public.membership_attest_finance_receipt(uuid,text,text,date,bigint,boolean),public.membership_finance_attestation_status(uuid) to authenticated;
-- Recover a committed attestation after a lost response, without resubmitting evidence.
create function membership_finance_private.find_attestation(p_movement uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare museum uuid;aid uuid;
begin
 museum:=membership_finance_private.require_context();
 if not exists(select 1 from public.finance_movements f where f.id=p_movement and f.museum_id=museum) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select id into aid from membership_finance_private.receipt_attestations where museum_id=museum and movement_id=p_movement;
 if not found then return jsonb_build_object('state','not_found','movementId',p_movement);end if;
 return membership_finance_private.status(aid);
end $f$;
revoke all on function membership_finance_private.find_attestation(uuid) from public,anon,authenticated,service_role;
grant execute on function membership_finance_private.find_attestation(uuid) to authenticated;
create function public.membership_find_finance_attestation(p_movement uuid)
returns jsonb language sql security invoker set search_path='' as $f$ select membership_finance_private.find_attestation(p_movement) $f$;
revoke all on function public.membership_find_finance_attestation(uuid) from public,anon,authenticated,service_role;
grant execute on function public.membership_find_finance_attestation(uuid) to authenticated;
-- Bounded exact date and amount search. No automatic selection; same-tenant only.
create function membership_finance_private.search_movements(p_date date,p_cents bigint,p_after uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare museum uuid; answer jsonb;
begin
 museum:=membership_finance_private.require_context();
 if p_date is null or p_date>(clock_timestamp() at time zone 'America/Puerto_Rico')::date or p_cents is null or p_cents not between 1 and 9007199254740991 then raise exception 'INVALID_SEARCH';end if;
 with candidates as (
 select m.id as "movementId",m.occurred_on as "occurredOn",p_cents as "amountCents",
 left(coalesce(b.name,''),160) as "budgetLine",left(coalesce(m.description,''),200) as description,
 case when m.voided_at is not null then 'requires_review' when a.id is not null then 'attested' else 'eligible_for_review' end as state
 from public.finance_movements m join public.finance_budget_lines b on b.museum_id=m.museum_id and b.id=m.budget_line_id
 left join membership_finance_private.receipt_attestations a on a.museum_id=m.museum_id and a.movement_id=m.id
 where m.museum_id=museum and m.occurred_on=p_date and m.amount=p_cents::numeric/100 and b.record_type='income'
 and (m.voided_at is null or a.id is not null) and (p_after is null or m.id>p_after)
 order by m.id limit 26
 ), page as (select * from candidates order by "movementId" limit 25)
 select jsonb_build_object('date',p_date,'amountCents',p_cents,'after',p_after,'rows',coalesce((select jsonb_agg(to_jsonb(q) order by q."movementId") from page q),'[]'::jsonb),
 'nextCursor',case when (select count(*) from candidates)>25 then (select "movementId" from page order by "movementId" desc limit 1) else null end) into answer;
 return answer;
end $f$;
revoke all on function membership_finance_private.search_movements(date,bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function membership_finance_private.search_movements(date,bigint,uuid) to authenticated;
create function public.membership_search_finance_movements(p_date date,p_cents bigint,p_after uuid default null)
returns jsonb language sql security invoker set search_path='' as $f$ select membership_finance_private.search_movements(p_date,p_cents,p_after) $f$;
revoke all on function public.membership_search_finance_movements(date,bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function public.membership_search_finance_movements(date,bigint,uuid) to authenticated;
commit;
