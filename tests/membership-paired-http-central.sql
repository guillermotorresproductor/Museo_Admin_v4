-- Disposable CENTRAL endpoint only. Existing fixtures provide clerk, reviewer and executive.
grant service_role to membership_ci_authenticator;
grant usage on schema public to service_role;
insert into auth.users values('72000000-0000-4000-8000-000000000004',null,null);
insert into public.test_permissions values
 ('72000000-0000-4000-8000-000000000004','71000000-0000-4000-8000-000000000001','finance.read'),
 ('72000000-0000-4000-8000-000000000004','71000000-0000-4000-8000-000000000001','finance.write'),
 ('72000000-0000-4000-8000-000000000004','71000000-0000-4000-8000-000000000001','memberships.manage');
insert into public.museo_organization_links values('lonpdmxdvbxuagqxztig','75000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000001','active');
insert into public.museo_identity_links values('lonpdmxdvbxuagqxztig','76000000-0000-4000-8000-000000000001','72000000-0000-4000-8000-000000000004','71000000-0000-4000-8000-000000000001','active');
