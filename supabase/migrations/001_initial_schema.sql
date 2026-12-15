-- =============================================================================
-- JISU Confession — Migration 001: Initial Schema, Constraints, Indexes & RPCs
-- =============================================================================
-- Run order:
--   1. 001_initial_schema.sql
--   2. 002_rls_policies.sql
--   3. seed.sql
--
-- Non-destructive migration: Uses IF NOT EXISTS / CREATE OR REPLACE only.
-- Never run DROP TABLE or TRUNCATE in production.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Categories
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT categories_name_length_chk CHECK (char_length(btrim(name)) BETWEEN 2 AND 50),
  CONSTRAINT categories_slug_format_chk CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

-- -----------------------------------------------------------------------------
-- 2. Confessions
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.confessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content text NOT NULL,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz NULL,
  reviewed_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT confessions_content_length_chk CHECK (char_length(btrim(content)) BETWEEN 5 AND 2000),
  CONSTRAINT confessions_status_chk CHECK (status IN ('pending', 'approved', 'rejected'))
);

-- -----------------------------------------------------------------------------
-- 3. Reactions (Cascades on permanent confession deletion)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  confession_id uuid NOT NULL REFERENCES public.confessions(id) ON DELETE CASCADE,
  visitor_id uuid NOT NULL,
  reaction_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reactions_type_chk CHECK (reaction_type IN ('heart', 'laugh', 'sad', 'surprised', 'support')),
  CONSTRAINT reactions_unique_visitor_per_confession UNIQUE (confession_id, visitor_id)
);

-- -----------------------------------------------------------------------------
-- 4. Administrator Roster (Manually managed via Supabase Dashboard / SQL Editor)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 5. Indexes
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_categories_active_sort
  ON public.categories (is_active, sort_order, name);

CREATE INDEX IF NOT EXISTS idx_confessions_status_created_at
  ON public.confessions (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_confessions_category_status_created_at
  ON public.confessions (category_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reactions_confession_type
  ON public.reactions (confession_id, reaction_type);

-- -----------------------------------------------------------------------------
-- 6. Hardened Security-Definer Functions
-- -----------------------------------------------------------------------------
-- Parameterless admin check pinned to public, pg_temp.
-- Reads auth.uid() directly so callers cannot impersonate another user ID.
-- Do NOT enable FORCE ROW LEVEL SECURITY on admin_users so the postgres-owned
-- function can check membership without triggering recursive RLS evaluation.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.user_id = auth.uid()
  );
$$;

-- Safe aggregate reaction counts for approved confessions only.
-- Exposes strictly (confession_id, reaction_type, total_count); never visitor_id.
CREATE OR REPLACE FUNCTION public.get_reaction_counts(p_confession_ids uuid[] DEFAULT NULL)
RETURNS TABLE (
  confession_id uuid,
  reaction_type text,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    r.confession_id,
    r.reaction_type,
    COUNT(*)::bigint AS total_count
  FROM public.reactions r
  INNER JOIN public.confessions c
    ON c.id = r.confession_id
  WHERE c.status = 'approved'
    AND (p_confession_ids IS NULL OR r.confession_id = ANY(p_confession_ids))
  GROUP BY r.confession_id, r.reaction_type;
$$;
