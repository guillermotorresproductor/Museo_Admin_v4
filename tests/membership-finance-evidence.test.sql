\set ON_ERROR_STOP on
-- Disposable fixture after membership tests. No hosted data or API calls.
create table public.finance_budget_lines(id uuid primary key,museum_id uuid not null,record_type text not null);
create table public.finance_movements(id uuid primary key,museum_id uuid not null,budget_line_id uuid not null,occurred_on date not null,amount numeric not null,voided_at timestamptz);
alter table public.finance_budget_lines add column name text;
alter table public.finance_movements add column description text;
create table public.test_finance_access(user_id uuid primary key,museum_id uuid not null,can_read boolean,can_write boolean,admin_module boolean);
create function public.current_user_museum_id() returns uuid language sql stable security definer set search_path='' as $f$ select museum_id from public.test_finance_access where user_id=auth.uid() $f$;
create function public.has_permission(text) returns boolean language sql stable security definer set search_path='' as $f$ select case $1 when 'finance.read' then can_read when 'finance.write' then can_write else false end from public.test_finance_access where user_id=auth.uid() $f$;
create function public.module_profile_allows(text) returns boolean language sql stable security definer set search_path='' as $f$ select $1='administration' and admin_module from public.test_finance_access where user_id=auth.uid() $f$;
grant usage on schema auth to authenticated;
grant execute on function auth.uid(),auth.jwt() to authenticated;
alter table public.finance_movements enable row level security;
alter table public.finance_budget_lines enable row level security;
grant select on public.finance_movements,public.finance_budget_lines to authenticated;
create policy movement_read on public.finance_movements for select to authenticated using(museum_id=public.current_user_museum_id() and public.has_permission('finance.read'));
create policy line_read on public.finance_budget_lines for select to authenticated using(museum_id=public.current_user_museum_id() and public.has_permission('finance.read'));
\ir ../docs/memberships/legacy-finance-evidence-candidate.sql
begin;
do $test$
declare
 org uuid:='91000000-0000-4000-8000-000000000001';
 other uuid:='91000000-0000-4000-8000-000000000002';
 actor uuid:='92000000-0000-4000-8000-000000000001';
 reader uuid:='92000000-0000-4000-8000-000000000002';
 denied_module uuid:='92000000-0000-4000-8000-000000000003';
 line uuid:='93000000-0000-4000-8000-000000000001';
 expense_line uuid:='93000000-0000-4000-8000-000000000002';
 other_line uuid:='93000000-0000-4000-8000-000000000003';
 movement uuid:='94000000-0000-4000-8000-000000000001';
 foreign_movement uuid:='94000000-0000-4000-8000-000000000002';
 void_movement uuid:='94000000-0000-4000-8000-000000000003';
 expense uuid:='94000000-0000-4000-8000-000000000004';
 fractional uuid:='94000000-0000-4000-8000-000000000005';
 r jsonb; original jsonb;
begin
 insert into public.test_finance_access values(actor,org,true,true,true),(reader,org,true,false,true),(denied_module,org,true,true,false);
 insert into public.finance_budget_lines values(line,org,'income'),(expense_line,org,'expense'),(other_line,other,'income');
 insert into public.finance_movements values(movement,org,line,date '2026-12-14',50,null),(foreign_movement,other,other_line,date '2026-12-14',50,null),(void_movement,org,line,date '2026-12-14',50,now()),(expense,org,expense_line,date '2026-12-14',50,null),(fractional,org,line,date '2026-12-14',50.001,null);
 select jsonb_agg(to_jsonb(m) order by m.id) into original from public.finance_movements m;
 if has_function_privilege('anon','public.membership_finance_movement_evidence(uuid)','EXECUTE') or has_function_privilege('service_role','public.membership_finance_movement_evidence(uuid)','EXECUTE') then raise exception 'EXCESS_GRANT';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
 set local role authenticated;
 r:=public.membership_finance_movement_evidence(movement);
 if r->>'state'<>'eligible_for_review' or (r->>'amountCents')::integer<>5000 or (r->>'receiptMatched')::boolean is distinct from false then raise exception 'BAD_EVIDENCE';end if;
 if public.membership_finance_movement_evidence(void_movement)->>'reason'<>'MOVEMENT_VOIDED' then raise exception 'VOID_ALLOWED';end if;
 if public.membership_finance_movement_evidence(expense)->>'reason'<>'NOT_INCOME' then raise exception 'EXPENSE_ALLOWED';end if;
 if public.membership_finance_movement_evidence(fractional)->>'reason'<>'INVALID_AMOUNT' then raise exception 'FRACTIONAL_ALLOWED';end if;
 begin perform public.membership_finance_movement_evidence(foreign_movement);raise exception 'CROSS_TENANT_ALLOWED';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',reader,'role','authenticated')::text,true);
 begin perform public.membership_finance_movement_evidence(movement);raise exception 'READ_ONLY_RECONCILIATION_ALLOWED';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',denied_module,'role','authenticated')::text,true);
 begin perform public.membership_finance_movement_evidence(movement);raise exception 'MODULE_BYPASS';exception when insufficient_privilege then null;end;
 reset role;
 if (select jsonb_agg(to_jsonb(m) order by m.id) from public.finance_movements m) is distinct from original then raise exception 'FINANCE_CHANGED';end if;
end $test$;
rollback;
