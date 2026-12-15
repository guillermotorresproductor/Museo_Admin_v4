-- CANDIDATE ONLY: do not auto-apply. Legacy Museo production shape (museum_id).
-- Based on docs/supabase-membership-municipal-receipt.sql. No row changes.
-- Run only against an isolated production-shaped test database before approval.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '15s';
do $$
begin
 if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='museum_members' and column_name='museum_id')
 or exists (select 1 from information_schema.columns where table_schema='public' and table_name='museum_members' and column_name='organization_id') then
  raise exception 'Wrong schema: legacy museum_id required';
 end if;
end $$;
alter table public.museum_members add column if not exists municipal_receipt_number text;
-- Existing inconsistent records must be reviewed; never silently update them.
create unique index if not exists museum_members_municipal_receipt_unique_idx on public.museum_members (museum_id, btrim(municipal_receipt_number)) where nullif(btrim(municipal_receipt_number),'') is not null;
alter table public.museum_members add constraint museum_members_paid_activation_receipt_check check (
 status <> 'Activo' or plan_code='cortesia-anual' or nullif(btrim(municipal_receipt_number),'') is not null
);
commit;
