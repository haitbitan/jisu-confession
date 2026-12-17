-- =============================================================================
-- JISU Confession — Migration 003: Secure Undo Reaction RPC
-- =============================================================================
-- Run order: Run after 002_rls_policies.sql.
-- Non-destructive migration: Uses CREATE OR REPLACE FUNCTION only.
-- Allows anonymous visitors to remove ONLY their own reaction matching their
-- browser-stored visitor_id UUID on an approved confession, without granting
-- public SELECT or DELETE privileges on public.reactions.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.remove_reaction(
  p_confession_id uuid,
  p_visitor_id uuid,
  p_reaction_type text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_deleted integer := 0;
BEGIN
  IF p_confession_id IS NULL OR p_visitor_id IS NULL THEN
    RETURN false;
  END IF;

  DELETE FROM public.reactions r
  WHERE r.confession_id = p_confession_id
    AND r.visitor_id = p_visitor_id
    AND (p_reaction_type IS NULL OR r.reaction_type = p_reaction_type)
    AND EXISTS (
      SELECT 1
      FROM public.confessions c
      WHERE c.id = r.confession_id
        AND c.status = 'approved'
    );

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.remove_reaction(uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.remove_reaction(uuid, uuid, text) TO anon, authenticated;
