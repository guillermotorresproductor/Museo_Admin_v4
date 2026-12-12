// Emits SQL for an empty, disposable PostgreSQL instance only.
// No network connection, credentials, production data or role escalation.
import { readFileSync } from 'node:fs';
const migration = readFileSync(new URL('../supabase/migrations/202612110001_account_instituva_enforcement.sql', import.meta.url), 'utf8');
const rollback = readFileSync(new URL('../scripts/202612110001_account_instituva_enforcement_rollback.sql', import.meta.url), 'utf8');
const create = migration.match(/create index employees_account_active_museum_idx\s+on public\.employees \(museum_id\) where status = 'activo';/);
const drop = rollback.match(/drop index if exists public\.employees_account_active_museum_idx;/);
if (!create || !drop) throw Error('ACCOUNT_INDEX_DDL_MISSING');
process.stdout.write([
  '\\set ON_ERROR_STOP on',
  'begin;',
  "do $$ begin if current_database() <> 'account_synthetic' or to_regclass('public.employees') is not null then raise exception 'REFUSE_NON_SYNTHETIC_DATABASE'; end if; end $$;",
  'create table public.employees (id bigint primary key, museum_id uuid not null, status text not null);',
  "insert into public.employees select (m-1)*400+e, md5(m::text)::uuid, case when e%4=0 then 'inactivo' else 'activo' end from generate_series(1,500) m cross join generate_series(1,400) e;",
  'analyze public.employees;',
  "explain (analyze, buffers) select count(*) from public.employees where museum_id = md5('250')::uuid and status = 'activo';",
  create[0],
  'analyze public.employees;',
  "explain (analyze, buffers) select count(*) from public.employees where museum_id = md5('250')::uuid and status = 'activo';",
  "do $$ declare p json; n bigint; begin select count(*) into n from public.employees where museum_id=md5('250')::uuid and status='activo'; if n<>300 then raise exception 'WRONG_ACTIVE_COUNT'; end if; execute 'explain (format json) select count(*) from public.employees where museum_id=md5(''250'')::uuid and status=''activo''' into p; if position('employees_account_active_museum_idx' in p::text)=0 then raise exception 'INDEX_NOT_SELECTED'; end if; execute 'explain (format json) select id from public.employees where museum_id=md5(''250'')::uuid and status=''activo'' for update' into p; if position('employees_account_active_museum_idx' in p::text)=0 then raise exception 'LOCK_QUERY_INDEX_NOT_SELECTED'; end if; end $$;",
  drop[0],
  "do $$ begin if to_regclass('public.employees_account_active_museum_idx') is not null or (select count(*) from public.employees)<>200000 or (select count(*) from public.employees where status='activo')<>150000 then raise exception 'ROLLBACK_INDEX_OR_RECORD_COUNT'; end if; end $$;",
  'rollback;',
  "select 'PASS: active count, indexed plan, lock query, index reversal, 200000 synthetic rows preserved before rollback' as result;"
].join('\n') + '\n');
