-- =============================================================================
-- JISU Confession — Idempotent Starter Categories Seed
-- =============================================================================
-- Run order: Run after 001_initial_schema.sql and 002_rls_policies.sql.
-- Safe to re-run without overwriting existing categories.
-- =============================================================================

INSERT INTO public.categories (name, slug, is_active, sort_order)
VALUES
  ('Love', 'love', true, 1),
  ('Friendship', 'friendship', true, 2),
  ('College Life', 'college-life', true, 3),
  ('Funny', 'funny', true, 4),
  ('Secrets', 'secrets', true, 5),
  ('Memories', 'memories', true, 6),
  ('Confessions', 'confessions', true, 7),
  ('Others', 'others', true, 8)
ON CONFLICT (slug) DO NOTHING;
