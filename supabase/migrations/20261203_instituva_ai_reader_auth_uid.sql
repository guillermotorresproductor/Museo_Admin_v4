-- Allow the isolated read-only function owner to evaluate the signed caller JWT.
-- No table or data modification grants; no auth.users access.
GRANT USAGE ON SCHEMA auth TO instituva_ai_reader;
GRANT EXECUTE ON FUNCTION auth.uid() TO instituva_ai_reader;
