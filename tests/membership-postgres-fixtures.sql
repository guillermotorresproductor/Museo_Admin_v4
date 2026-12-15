-- Disposable test database only. Minimal synthetic projection of inspected Development schema.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create table public.organizations(id uuid primary key);
create table public.executive_cases(id uuid primary key,organization_id uuid not null,source_resource_type text,source_resource_id uuid,status text);
create table public.executive_decisions(id uuid primary key,organization_id uuid not null,executive_case_id uuid not null,action text,actor_user_id uuid,resulting_status text,created_at timestamptz);
create table public.museum_members(id uuid primary key,organization_id uuid not null,member_number text not null,plan_code text not null,status text not null,start_date date,expiration_date date,amount_paid numeric(12,2),municipal_receipt_number text,executive_case_id uuid,updated_by uuid,unique(organization_id,member_number));
create table public.membership_plans(organization_id uuid,code text,is_active boolean,billing_period text,primary key(organization_id,code));
create table public.membership_audit_logs(organization_id uuid,member_id uuid,action text,result text,details jsonb,performed_by uuid);
create table public.test_permissions(actor uuid,organization_id uuid,permission text,primary key(actor,organization_id,permission));
create function public.user_has_organization_permission(uuid,uuid,text) returns boolean language sql stable as $$ select exists(select 1 from public.test_permissions where actor=$1 and organization_id=$2 and permission=$3) $$;
create function public.executive_case_approved_for_source(uuid,text,uuid) returns boolean language sql stable as $$ select exists(select 1 from public.executive_cases where organization_id=$1 and source_resource_type=$2 and source_resource_id=$3 and status='approved') $$;

create schema auth;
create table auth.sessions(id uuid primary key,user_id uuid not null,not_after timestamptz);
create function public.user_credential_gate_open(uuid,uuid) returns boolean language sql stable as $$ select true $$;

-- Synthetic PostgREST claims only: tests never call hosted Auth.
create function auth.jwt() returns jsonb language sql stable as $jwt$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $jwt$;
create function auth.uid() returns uuid language sql stable as $uid$ select nullif(auth.jwt()->>'sub','')::uuid $uid$;
