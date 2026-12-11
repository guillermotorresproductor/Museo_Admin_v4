-- Removes the rental guard on app_records. Does not update or delete any record.
begin;

drop trigger if exists subscription_app_record_rental_guard on public.app_records;
drop function if exists public.subscription_app_record_rental_guard();
delete from supabase_migrations.schema_migrations where version = '202612110003';

commit;
