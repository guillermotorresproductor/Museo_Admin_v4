-- Reverses 202612080001_museum_subscriptions.sql.
-- Drops only the subscription objects added by that migration.
-- Does not delete employees, documents, collection records, or museums.
-- Refuses if a commercial plan or an audit event was already recorded.
begin;

do $subscription_rollback_guard$
begin
  if to_regclass('public.museum_subscriptions') is not null
     and exists (
       select 1 from public.museum_subscriptions
       where status <> 'legacy_access' or plan_code is not null
     ) then
    raise exception 'ROLLBACK_REFUSED_ACTIVE_SUBSCRIPTION' using errcode = 'P0001';
  end if;
  if to_regclass('public.subscription_events') is not null
     and exists (select 1 from public.subscription_events) then
    raise exception 'ROLLBACK_REFUSED_SUBSCRIPTION_HISTORY' using errcode = 'P0001';
  end if;
end
$subscription_rollback_guard$;

drop trigger if exists museums_subscription_legacy on public.museums;
drop function if exists public.museums_subscription_legacy();
drop trigger if exists employees_subscription_seat on public.employees;
drop function if exists public.employees_subscription_seat();
drop function if exists public.subscription_apply_stripe_event(text, text, uuid, text, text, text, timestamptz, timestamptz, text);
drop function if exists public.subscription_link_stripe(text, text, text);
drop function if exists public.subscription_change_plan(text, integer, integer, text);
drop function if exists public.subscription_snapshot();
drop function if exists public.subscription_write_audit(uuid, text, uuid, jsonb, jsonb);
drop function if exists public.subscription_assert_employee_seat(uuid);
drop function if exists public.subscription_hiring_block(uuid);
drop trigger if exists stripe_webhook_events_no_rewrite on public.stripe_webhook_events;
drop trigger if exists subscription_events_no_rewrite on public.subscription_events;
drop function if exists public.stripe_webhook_events_guard();
drop function if exists public.subscription_events_immutable();
drop table if exists public.stripe_webhook_events;
drop table if exists public.subscription_events;
drop table if exists public.museum_subscriptions;
drop table if exists public.subscription_plans;

delete from supabase_migrations.schema_migrations where version = '202612080001';

notify pgrst, 'reload schema';
commit;
