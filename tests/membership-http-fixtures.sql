-- Local CI only. No external credentials, no hosted database.
create role membership_ci_authenticator login noinherit password 'membership-ci-local-only';
grant anon,authenticated to membership_ci_authenticator;
grant usage on schema public to anon,authenticated;
insert into public.organizations values ('71000000-0000-4000-8000-000000000001'),('71000000-0000-4000-8000-000000000002');
insert into membership_workflow.enforced_organizations select id from public.organizations;
insert into public.membership_plans(organization_id,code,is_active,billing_period,price) values ('71000000-0000-4000-8000-000000000001','individual',true,'annual',50);
insert into public.test_permissions values
('72000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000001','memberships.manage'),
('72000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000001','memberships.manage'),
('72000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000001','memberships.receipt.register'),
('72000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000001','executive.case.submit'),
('72000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000001','executive.case.review'),
('72000000-0000-4000-8000-000000000003','71000000-0000-4000-8000-000000000001','executive.case.decide');
insert into auth.sessions values
('73000000-0000-4000-8000-000000000001','72000000-0000-4000-8000-000000000001',null),
('73000000-0000-4000-8000-000000000002','72000000-0000-4000-8000-000000000002',null),
('73000000-0000-4000-8000-000000000003','72000000-0000-4000-8000-000000000003',null);
-- These fixtures expose no test-only RPC and do not run in a hosted environment.
