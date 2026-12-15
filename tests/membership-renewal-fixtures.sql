-- Disposable projection of the existing CENTRAL renewal history.
create table public.membership_renewals(
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),
 member_id uuid not null references public.museum_members(id),previous_expiration_date date,new_start_date date not null,
 new_expiration_date date,plan_code text not null,amount_paid numeric not null default 0 check(amount_paid>=0),
 payment_reference text,municipal_receipt_number text,recorded_by uuid,created_at timestamptz not null default now()
);
