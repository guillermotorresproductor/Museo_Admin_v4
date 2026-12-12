// Builds a focused incremental test, not a full INSTITUVA reconstruction.
// Only for a disposable database: account_incremental_synthetic.
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
const migrations = [
  '202612110001_account_instituva_enforcement',
  '202612110002_commercial_invoice_channels',
  '202612110003_app_record_rental_guard',
  '202612110004_billing_disclosure_and_dates'
];
const body = sql => {
  if ((sql.match(/^begin;$/gmi)||[]).length!==1 || (sql.match(/^commit;$/gmi)||[]).length!==1 || !/^commit;\s*$/mi.test(sql)) throw Error('UNEXPECTED_TRANSACTION_BOUNDARIES');
  return sql.replace(/^begin;$/mi,'').replace(/^commit;$/mi,'');
};
const baseline = read('supabase/migrations/202612080003_subscription_returns_corrections.sql');
const end = baseline.indexOf('alter table public.collection_return_dossiers');
const start = baseline.indexOf('do $subscription_constraints$');
if(start<0||end<=start) throw Error('BASELINE_SUBSCRIPTION_SECTION_MISSING');
const fixture = `
do $$ begin if current_database() <> 'account_incremental_synthetic' or to_regclass('public.employees') is not null then raise exception 'REFUSE_NON_SYNTHETIC_DATABASE'; end if; end $$;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
grant usage on schema auth to authenticated;
create schema extensions;
create extension pgcrypto with schema extensions;
create schema supabase_migrations;
create table supabase_migrations.schema_migrations(version text primary key, name text);
create table public.museums(id uuid primary key, name text not null);
create table public.profiles(id uuid primary key, museum_id uuid not null references public.museums(id), updated_at timestamptz default now());
create table public.employees(id uuid primary key default gen_random_uuid(), museum_id uuid not null references public.museums(id), status text not null check(status in ('activo','inactivo')));
create table public.audit_logs(id bigint generated always as identity primary key, museum_id uuid, user_id uuid, action text, table_name text, record_id uuid, old_value jsonb, new_value jsonb);
create table public.maintenance_tasks(id uuid primary key default gen_random_uuid(), museum_id uuid not null);
create table public.rental_approval_controls(id uuid primary key default gen_random_uuid(), museum_id uuid not null);
create table public.calendar_events(id uuid primary key default gen_random_uuid(), museum_id uuid not null, calendar_type text not null check(calendar_type in ('general','mantenimiento','ujieres')));
create table public.app_records(id uuid primary key default gen_random_uuid(), museum_id uuid not null, module text not null);
-- Intentionally omit optional institutional_announcements, absent in current production.
-- Explicit test doubles for existing authorization primitives; not production auth implementations.
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create function auth.role() returns text language sql stable as $$select coalesce(nullif(current_setting('test.role',true),''),'authenticated')$$;
create function public.current_user_museum_id() returns uuid language sql stable security definer set search_path='' as $$select museum_id from public.profiles where id=auth.uid()$$;
create function public.has_permission(requested_permission text) returns boolean language sql stable as $$select requested_permission='system.configure' and current_setting('test.configure',true)='yes'$$;
create function public.app_record_module(module_name text) returns text language sql immutable as $$select module_name$$;
insert into public.museums values ('11111111-1111-4111-8111-111111111111','Synthetic A'),('22222222-2222-4222-8222-222222222222','Synthetic B');
insert into public.profiles(id,museum_id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111'),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222');
insert into public.employees(museum_id,status) select '11111111-1111-4111-8111-111111111111','activo' from generate_series(1,21);
`;
const forward = migrations.map(n=>body(read('supabase/migrations/'+n+'.sql'))).join('\n');
const reverse = [...migrations].reverse().map(n=>body(read('scripts/'+n+'_rollback.sql'))).join('\n');
const checks = `
set test.uid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set test.configure='yes';
do $$ declare snap jsonb; begin
  snap:=public.subscription_snapshot();
  if snap->>'status'<>'legacy_access' or (snap->>'active_employees')::int<>21 or snap->>'catalog_version'<>'2026-12-11.1' then raise exception 'LEGACY_OR_CATALOG_CHANGED'; end if;
  begin perform public.subscription_change_plan('esencial',null,null,'Synthetic test'); raise exception 'UNEXPECTED_SUCCESS'; exception when others then if sqlerrm<>'LEGACY_PLAN_COMPATIBILITY_REQUIRED' then raise; end if; end;
  if public.subscription_module_decision('11111111-1111-4111-8111-111111111111','rentals') is not null then raise exception 'LEGACY_MODULE_BLOCKED'; end if;
end $$;
-- Separate statements emulate the setter RPC and subsequent independent read RPC.
do $$ declare resolved text; begin
  resolved:=public.language_set_preference('en');
  if resolved is distinct from 'en' then raise exception 'LANGUAGE_SETTER_RETURNED_%',resolved; end if;
end $$;
do $$ begin
  if public.language_resolve() is distinct from 'en' or not public.language_preference_explicit() then raise exception 'LANGUAGE_NOT_PERSISTED'; end if;
end $$;
select public.language_set_preference(null);
-- Change and billing only within a rolled-back synthetic transaction.
begin;
select public.subscription_change_plan('profesional',null,null,'Synthetic authorized contract');
select public.subscription_register_manual_invoice('check',160000,date '2026-11-01',date '2026-12-11','SYNTHETIC-001','test.pdf','application/pdf',encode(convert_to('synthetic fixture','UTF8'),'base64'),'Synthetic invoice');
do $$ declare snap jsonb; invoice uuid; begin
  snap:=public.subscription_snapshot();
  if jsonb_array_length(snap->'invoices')<>1 or snap->'invoices'->0->>'period_month'<>'2026-11-01' then raise exception 'INVOICE_NOT_VISIBLE_OR_WRONG_PERIOD'; end if;
  invoice:=(snap->'invoices'->0->>'id')::uuid;
  if public.subscription_invoice_original(invoice)->>'original_filename'<>'test.pdf' then raise exception 'ORIGINAL_NOT_VISIBLE'; end if;
  begin perform public.subscription_register_manual_invoice('transfer',160000,date '2026-11-01',date '2026-12-12','SYNTHETIC-002','other.pdf','application/pdf',encode(convert_to('other fixture','UTF8'),'base64'),'Synthetic duplicate'); raise exception 'UNEXPECTED_SUCCESS'; exception when others then if sqlerrm<>'SUBSCRIPTION_INVOICE_DUPLICATE' then raise; end if; end;
  perform set_config('test.configure','no',true);
  if jsonb_array_length(public.subscription_snapshot()->'invoices')<>0 or (public.instituva_ai_account_context()->>'commercial_disclosed')::boolean then raise exception 'BILLING_DISCLOSURE'; end if;
  begin perform public.subscription_invoice_original(invoice); raise exception 'UNEXPECTED_SUCCESS'; exception when sqlstate '42501' then null; end;
  perform set_config('test.uid','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
  perform set_config('test.configure','yes',true);
  begin perform public.subscription_invoice_original(invoice); raise exception 'UNEXPECTED_SUCCESS'; exception when others then if sqlerrm<>'SUBSCRIPTION_INVOICE_NOT_FOUND' then raise; end if; end;
end $$;
-- Exercise PostgreSQL RLS under the actual database role, not the table owner.
-- Identity and permissions remain synthetic; no real employee credentials.
set local role authenticated;
set local test.uid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local test.configure='no';
do $$ begin
  if current_user <> 'authenticated' then raise exception 'RLS_ROLE_NOT_ACTIVE'; end if;
  if (select count(*) from public.museum_subscriptions)<>0 or (select count(*) from public.subscription_invoices)<>0 or (select count(*) from public.subscription_invoice_documents)<>0 or (select count(*) from public.subscription_invoice_events)<>0 then raise exception 'DIRECT_COMMERCIAL_DISCLOSURE'; end if;
  if (select count(*) from public.subscription_plans)<>3 then raise exception 'PUBLIC_CATALOG_UNAVAILABLE'; end if;
  if public.subscription_snapshot()->>'status'<>'active' or public.subscription_snapshot()->>'monthly_amount_cents' is not null or jsonb_array_length(public.subscription_snapshot()->'invoices')<>0 then raise exception 'OPERATIONAL_SNAPSHOT_OR_PRIVACY'; end if;
  if (public.instituva_ai_account_context()->>'commercial_disclosed')::boolean then raise exception 'AI_COMMERCIAL_DISCLOSURE'; end if;
end $$;
set local test.configure='yes';
do $$ begin
  if (select count(*) from public.museum_subscriptions)<>1 or (select count(*) from public.subscription_invoices)<>1 or (select count(*) from public.subscription_invoice_documents)<>1 or (select count(*) from public.subscription_invoice_events)<>1 then raise exception 'AUTHORIZED_OWN_MUSEUM_ACCESS'; end if;
  if exists(select 1 from public.museum_subscriptions where museum_id='22222222-2222-4222-8222-222222222222') then raise exception 'CROSS_MUSEUM_SUBSCRIPTION'; end if;
end $$;
set local test.uid='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
do $$ begin
  if (select count(*) from public.museum_subscriptions)<>1 or exists(select 1 from public.museum_subscriptions where museum_id='11111111-1111-4111-8111-111111111111') or (select count(*) from public.subscription_invoices)<>0 or (select count(*) from public.subscription_invoice_documents)<>0 or (select count(*) from public.subscription_invoice_events)<>0 then raise exception 'CROSS_MUSEUM_BILLING'; end if;
end $$;
reset role;
rollback;
`;
const verify = `
do $$ begin
  if (select count(*) from public.employees)<>21 or (select count(*) from public.museum_subscriptions where status='legacy_access')<>2
     or to_regclass('public.subscription_invoices') is not null or to_regclass('public.employees_account_active_museum_idx') is not null
     or exists(select 1 from supabase_migrations.schema_migrations where version between '202612110001' and '202612110004')
     or to_regprocedure('public.subscription_snapshot()') is null
     or exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='preferred_language')
  then raise exception 'INCREMENTAL_ROLLBACK_FAILED'; end if;
end $$;
select 'PASS: exact four incremental migrations and reverse order 004/003/002/001; legacy access and 21 employees preserved; invoice, actual PostgreSQL authenticated-role RLS and permissions tested with synthetic identities' as result;
`;
const bootstrap = ['\\set ON_ERROR_STOP on',fixture,read('supabase/migrations/202612080001_museum_subscriptions.sql'),'begin;',baseline.slice(start,end),'commit;','begin;',forward,'commit;'];
const http = process.argv.includes('--http-after-rollback');
const httpFixture = `
-- Run only after the exact rollback verified above. All rows are synthetic.
do $$ begin
  if current_database() <> 'account_incremental_synthetic'
     or to_regclass('public.subscription_invoices') is not null
     or (select count(*) from public.employees)<>21
     or (select count(*) from public.museums)<>2
  then raise exception 'HTTP_FIXTURE_REFUSED'; end if;
end $$;
`;
const httpAuth = `
-- Test PostgREST with a non-superuser login and signed JWT claims.
-- Permissions come from synthetic server-side rows, not client-controlled metadata.
create role account_test_authenticator noinherit login password 'synthetic-http-only';
grant anon, authenticated to account_test_authenticator;
create table public.account_test_configure (user_id uuid primary key references public.profiles(id));
insert into public.account_test_configure values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
insert into public.profiles(id,museum_id) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','11111111-1111-4111-8111-111111111111');
create or replace function auth.uid() returns uuid language sql stable as $jwt$select nullif(coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub',current_setting('test.uid',true)),'')::uuid$jwt$;
create or replace function auth.role() returns text language sql stable as $jwt$select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','anon')$jwt$;
create or replace function public.has_permission(requested_permission text) returns boolean language sql stable security definer set search_path='' as $jwt$select requested_permission='system.configure' and exists(select 1 from public.account_test_configure where user_id=auth.uid())$jwt$;
set test.uid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select public.subscription_change_plan('profesional',null,null,'Synthetic HTTP contract');
select public.subscription_register_manual_invoice('check',160000,date '2026-11-01',date '2026-12-11','HTTP-SYNTHETIC-001','test.pdf','application/pdf',encode(convert_to('synthetic fixture','UTF8'),'base64'),'Synthetic HTTP invoice');
reset test.uid;
select 'PASS: synthetic JWT HTTP fixture ready' as result;
`;
// Real local Auth path reuses the exact migration bootstrap without replacing auth.uid/role.
const realAuth=process.argv.includes('--real-auth-bootstrap');
const realFixture=()=> {
 let s=fixture.replace("current_database() <> 'account_incremental_synthetic'","current_database() <> 'postgres' OR to_regclass('auth.sessions') IS NULL");
 s=s.split('\n').filter(line=>!/^create role (anon|authenticated|service_role) nologin;|^create schema auth;|^create function auth\.(uid|role)\(/.test(line)).join('\n');
 s=s.replace('create schema extensions;','create schema if not exists extensions;').replace('create extension pgcrypto with schema extensions;','create extension if not exists pgcrypto with schema extensions;').replace('create schema supabase_migrations;','create schema if not exists supabase_migrations;').replace('create table supabase_migrations.schema_migrations(','create table if not exists supabase_migrations.schema_migrations(');
 return s;
};
const realBootstrap=[bootstrap[0],realAuth?realFixture():fixture,...bootstrap.slice(2)];
const output = realAuth ? realBootstrap : http ? [...bootstrap,checks,'begin;',reverse,'commit;',verify,httpFixture,'begin;',forward,'commit;',httpAuth] : [...bootstrap,checks,'begin;',reverse,'commit;',verify];
process.stdout.write(output.join('\n')+'\n');
