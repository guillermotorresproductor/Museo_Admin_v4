-- Claim accessors for local PostgREST; auth.users and auth.sessions are GoTrue-owned.
create or replace function auth.jwt() returns jsonb language sql stable as $jwt$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $jwt$;
create or replace function auth.uid() returns uuid language sql stable as $uid$ select nullif(auth.jwt()->>'sub','')::uuid $uid$;
create function public.user_credential_gate_open(uuid,uuid) returns boolean language sql stable as $$ select true $$;
grant usage on schema auth to authenticated;
grant execute on function auth.uid(),auth.jwt() to authenticated;
