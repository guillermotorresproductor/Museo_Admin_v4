-- Synthetic projection of the existing CENTRAL membership_attendance table.
create table public.membership_attendance(id uuid primary key default gen_random_uuid(),organization_id uuid not null,member_id uuid not null,event_name text not null,event_category text,attended_at timestamptz not null,recorded_by uuid,created_at timestamptz not null default now());
