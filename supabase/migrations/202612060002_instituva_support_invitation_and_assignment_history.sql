-- A caller may discover their own invitation before enrolling a second factor.
-- This function grants no operational privileges and returns no museum data.
create function public.has_instituva_support_invitation()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from instituva_support.assignments a
    where a.user_id = auth.uid() and a.revoked_at is null
  );
$$;
revoke all on function public.has_instituva_support_invitation() from public, anon;
grant execute on function public.has_instituva_support_invitation() to authenticated;

create table instituva_support.assignment_history (
  event_id bigint generated always as identity primary key,
  occurred_at timestamptz not null default clock_timestamp(),
  actor_user_id uuid,
  database_actor name not null,
  operation text not null,
  previous_assignment jsonb,
  new_assignment jsonb
);
alter table instituva_support.assignment_history enable row level security;
revoke all on instituva_support.assignment_history from public, anon, authenticated, service_role;

create function instituva_support.record_assignment_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  insert into instituva_support.assignment_history
    (actor_user_id, database_actor, operation, previous_assignment, new_assignment)
  values (auth.uid(), current_user, tg_op, to_jsonb(old), to_jsonb(new));
  return null;
end;
$$;
revoke all on function instituva_support.record_assignment_change() from public, anon, authenticated, service_role;
create trigger record_assignment_change after insert or update or delete on instituva_support.assignments
for each row execute function instituva_support.record_assignment_change();
