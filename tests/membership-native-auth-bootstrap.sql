-- Only for a fresh loopback CI PostgreSQL instance.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create role supabase_admin login createrole createdb replication bypassrls;
create role supabase_auth_admin noinherit createrole login noreplication password 'synthetic-ci-auth-only';
create schema auth authorization supabase_auth_admin;
create schema extensions;
create extension if not exists pgcrypto with schema extensions;
grant usage on schema extensions to supabase_auth_admin;
grant create on database membership_test to supabase_auth_admin;
alter role supabase_auth_admin set search_path=auth,public,extensions;
