-- Disposable source endpoint only. No CENTRAL mappings or real ledger data.
create role membership_source_authenticator login noinherit password 'membership-ci-source-only';
grant anon,authenticated to membership_source_authenticator;
grant usage on schema public to anon,authenticated;
insert into public.museums values('75000000-0000-4000-8000-000000000001'),('75000000-0000-4000-8000-000000000002');
insert into membership_finance_private.enrolled_museums select id from public.museums;
insert into auth.sessions values('77000000-0000-4000-8000-000000000001','76000000-0000-4000-8000-000000000001',null);
insert into public.test_finance_access values('76000000-0000-4000-8000-000000000001','75000000-0000-4000-8000-000000000001',true,true,true);
insert into public.finance_budget_lines(id,museum_id,record_type,name) values
 ('78000000-0000-4000-8000-000000000001','75000000-0000-4000-8000-000000000001','income','Partida ficticia'),
 ('78000000-0000-4000-8000-000000000002','75000000-0000-4000-8000-000000000002','income','Otra institución ficticia');
insert into public.finance_movements(id,museum_id,budget_line_id,occurred_on,amount,description) values
 ('79000000-0000-4000-8000-000000000001','75000000-0000-4000-8000-000000000001','78000000-0000-4000-8000-000000000001',(now() at time zone 'America/Puerto_Rico')::date,50,'Ingreso ficticio'),
 ('79000000-0000-4000-8000-000000000002','75000000-0000-4000-8000-000000000002','78000000-0000-4000-8000-000000000002',(now() at time zone 'America/Puerto_Rico')::date,50,'Otro ingreso ficticio');
