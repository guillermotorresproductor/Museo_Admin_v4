-- Candidate authorization kernel. DISPOSABLE TEST DB ONLY.
-- Not a deployment migration. No museum tables, data or API exposure changed.
BEGIN;
CREATE SCHEMA central_private;
REVOKE ALL ON SCHEMA central_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA central_private TO authenticated;

CREATE TABLE central_private.staff (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  active boolean NOT NULL DEFAULT false
);
CREATE TABLE central_private.institution_grants (
  user_id uuid NOT NULL REFERENCES central_private.staff(user_id) ON DELETE RESTRICT,
  institution_id uuid NOT NULL,
  central_role text NOT NULL CHECK (central_role IN ('ceo','commercial','finance','it')),
  active boolean NOT NULL DEFAULT false,
  PRIMARY KEY (user_id, institution_id, central_role)
);
ALTER TABLE central_private.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE central_private.institution_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA central_private FROM PUBLIC, anon, authenticated;

-- Only the authenticated, non-exposed policy helper may read membership and Auth sessions.
-- Gateway must verify signature, audience, issuer and expiration before PostgreSQL sees claims.
-- Scope is always explicit, including CEO; no global wildcard.
CREATE FUNCTION central_private.can_read(p_institution uuid, p_permission text)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_claims jsonb := auth.jwt();
  v_user uuid := auth.uid();
  v_session text := v_claims->>'session_id';
  v_exp text := v_claims->>'exp';
BEGIN
  IF v_user IS NULL OR p_institution IS NULL OR p_permission IS NULL
     OR v_claims->>'role' IS DISTINCT FROM 'authenticated'
     OR v_claims->>'aal' IS DISTINCT FROM 'aal2'
     OR v_claims->>'is_anonymous' IS DISTINCT FROM 'false'
     OR v_session IS NULL
     OR v_session !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     OR v_exp IS NULL OR v_exp !~ '^[0-9]{1,12}$'
  THEN RETURN false; END IF;
  IF v_exp::numeric <= extract(epoch FROM statement_timestamp()) THEN RETURN false; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM auth.sessions s
    WHERE s.id = v_session::uuid AND s.user_id = v_user
      AND (s.not_after IS NULL OR s.not_after > statement_timestamp())
  ) THEN RETURN false; END IF;

  RETURN EXISTS (
    SELECT 1 FROM central_private.staff st
    JOIN central_private.institution_grants g ON g.user_id = st.user_id
    WHERE st.user_id = v_user AND st.active AND g.active
      AND g.institution_id = p_institution
      AND CASE p_permission
        WHEN 'institution.read' THEN g.central_role IN ('ceo','commercial','finance','it')
        WHEN 'contract.read' THEN g.central_role IN ('ceo','commercial')
        WHEN 'billing.read' THEN g.central_role IN ('ceo','finance')
        WHEN 'technical.read' THEN g.central_role IN ('ceo','it')
        WHEN 'audit.read' THEN g.central_role = 'ceo'
        ELSE false
      END
  );
END;
$$;
REVOKE ALL ON FUNCTION central_private.can_read(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central_private.can_read(uuid,text) TO authenticated;
COMMIT;
