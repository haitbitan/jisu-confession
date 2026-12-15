-- =============================================================================
-- JISU Confession — Migration 002: Column Privileges & Row Level Security
-- =============================================================================
-- Run order: Run immediately after 001_initial_schema.sql.
-- Safe to re-run: Drops and recreates policies idempotently without touching data.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Enable Row Level Security on all tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.confessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 2. Reset & apply least-privilege table and column-level grants
-- -----------------------------------------------------------------------------
REVOKE ALL ON public.categories FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.confessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.reactions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.admin_users FROM PUBLIC, anon, authenticated;

-- Categories: public reads active rows; admins manage categories
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT INSERT (name, slug, is_active, sort_order) ON public.categories TO authenticated;
GRANT UPDATE (name, slug, is_active, sort_order) ON public.categories TO authenticated;
GRANT DELETE ON public.categories TO authenticated;

-- Confessions: public can ONLY insert (content, category_id) and read approved rows.
-- Public callers CANNOT pass or update status, reviewed_at, or reviewed_by.
GRANT SELECT ON public.confessions TO anon, authenticated;
GRANT INSERT (content, category_id) ON public.confessions TO anon, authenticated;
GRANT UPDATE (content, category_id, status, reviewed_at, reviewed_by) ON public.confessions TO authenticated;
GRANT DELETE ON public.confessions TO authenticated;

-- Reactions: public can ONLY insert (confession_id, visitor_id, reaction_type).
-- Public SELECT is intentionally revoked so visitor_id is never exposed.
GRANT INSERT (confession_id, visitor_id, reaction_type) ON public.reactions TO anon, authenticated;
GRANT SELECT ON public.reactions TO authenticated;

-- Admin roster: authenticated users may check only their own membership row.
-- No public or authenticated INSERT/UPDATE/DELETE grants exist.
GRANT SELECT ON public.admin_users TO authenticated;

-- Function execution privileges
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_reaction_counts(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_reaction_counts(uuid[]) TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Categories RLS Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read active categories" ON public.categories;
CREATE POLICY "Public can read active categories"
  ON public.categories
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "Admins can read all categories" ON public.categories;
CREATE POLICY "Admins can read all categories"
  ON public.categories
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can insert categories" ON public.categories;
CREATE POLICY "Admins can insert categories"
  ON public.categories
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update categories" ON public.categories;
CREATE POLICY "Admins can update categories"
  ON public.categories
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete categories" ON public.categories;
CREATE POLICY "Admins can delete categories"
  ON public.categories
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- 4. Confessions RLS Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read approved confessions" ON public.confessions;
CREATE POLICY "Public can read approved confessions"
  ON public.confessions
  FOR SELECT
  TO anon, authenticated
  USING (status = 'approved');

DROP POLICY IF EXISTS "Admins can read all confessions" ON public.confessions;
CREATE POLICY "Admins can read all confessions"
  ON public.confessions
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Public can submit pending confessions" ON public.confessions;
CREATE POLICY "Public can submit pending confessions"
  ON public.confessions
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND reviewed_at IS NULL
    AND reviewed_by IS NULL
    AND EXISTS (
      SELECT 1
      FROM public.categories c
      WHERE c.id = category_id
        AND c.is_active = true
    )
  );

DROP POLICY IF EXISTS "Admins can update confessions" ON public.confessions;
CREATE POLICY "Admins can update confessions"
  ON public.confessions
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete confessions" ON public.confessions;
CREATE POLICY "Admins can delete confessions"
  ON public.confessions
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- 5. Reactions RLS Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can react to approved confessions" ON public.reactions;
CREATE POLICY "Public can react to approved confessions"
  ON public.reactions
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.confessions c
      WHERE c.id = confession_id
        AND c.status = 'approved'
    )
  );

DROP POLICY IF EXISTS "Admins can read reactions" ON public.reactions;
CREATE POLICY "Admins can read reactions"
  ON public.reactions
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- 6. Admin Users RLS Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can check own admin membership" ON public.admin_users;
CREATE POLICY "Users can check own admin membership"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());
