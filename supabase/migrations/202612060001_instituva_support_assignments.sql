create schema instituva_support;
revoke all on schema instituva_support from public, anon, authenticated, service_role;

create table instituva_support.assignments (
  museum_id uuid not null references public.museums(id),
  user_id uuid not null references auth.users(id),
  assigned_at timestamptz not null default now(),
  revoked_at timestamptz check (revoked_at >= assigned_at),
  primary key (museum_id, user_id)
);
alter table instituva_support.assignments enable row level security;
revoke all on instituva_support.assignments from public, anon, authenticated, service_role;

-- Resolve only the authenticated caller. Grant execution to the application
-- when the login, session controls and operation audit are integrated.
create function instituva_support.has_access(target_museum uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->>'aal' = 'aal2', false)
     and exists (
       select 1 from instituva_support.assignments a
       where a.user_id = auth.uid() and a.museum_id = target_museum
         and a.revoked_at is null
     );
$$;
revoke all on function instituva_support.has_access(uuid) from public, anon, authenticated, service_role;
