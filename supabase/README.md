# JISU Confession — Supabase Database Setup & Verification Guide

This directory contains the PostgreSQL schema, column-level privileges, Row Level Security (RLS) policies, and idempotent starter categories for **JISU Confession**.

> **Important:** The SQL files in this repository were written and reviewed carefully against PostgreSQL 15+ / Supabase specifications, **not** executed against a live Supabase instance inside this sandbox. After running them in your Supabase project, verify every check listed below.

---

## 1. Safe Migration Execution Order

Apply files in the exact order below via the **Supabase Dashboard → SQL Editor** (or the Supabase CLI). Never run `DROP TABLE` or `TRUNCATE` in production; all migrations are written non-destructively so existing confessions, categories, reactions, and admin accounts are preserved.

1. `supabase/migrations/001_initial_schema.sql` — Creates `categories`, `confessions`, `reactions` (with `ON DELETE CASCADE`), `admin_users`, indexes, `public.is_admin()`, and `public.get_reaction_counts(uuid[])`.
2. `supabase/migrations/002_rls_policies.sql` — Enables RLS, revokes default privileges, configures column-level `INSERT` grants on `confessions` and `reactions`, and creates non-recursive RLS policies.
3. `supabase/migrations/003_undo_reaction_rpc.sql` — Adds `public.remove_reaction(uuid, uuid, text)` so visitors can safely undo their own reaction without exposing `SELECT` or `DELETE` on `public.reactions`.
4. `supabase/seed.sql` — Inserts the 8 starter categories (`ON CONFLICT (slug) DO NOTHING`).

---

## 2. Create the First Administrator Account (Manual Steps)

Public administrator registration is intentionally disabled. Provision your first administrator manually:

1. In the **Supabase Dashboard**, open **Authentication → Providers → Email** and ensure **Email** provider is enabled.
2. Open **Authentication → Users** and click **Add user → Create new user**.
3. Enter the administrator's email and a strong password, and mark **Auto Confirm User** (or confirm via email).
4. Copy the newly created user's **User UID** (`uuid`).
5. Open the **SQL Editor** and run:

```sql
INSERT INTO public.admin_users (user_id)
VALUES ('PASTE-ADMIN-USER-UUID-HERE')
ON CONFLICT (user_id) DO NOTHING;
```

6. Verify the user is listed in `public.admin_users` before signing in at `/admin/login.html`.

---

## 3. Recommended Abuse Prevention & Rate Limiting

Client-side character validation and duplicate-submit locks improve UX but can be bypassed by automated scripts calling the Supabase REST API directly with your publishable key. For production deployment:

- Enable **Supabase Auth & PostgREST Rate Limits** in your Supabase project settings.
- Consider routing anonymous submissions through a **Supabase Edge Function** or **Netlify Edge Function** protected by **Cloudflare Turnstile** and IP-based rate limiting if your campus deployment experiences spam bursts.
- Database constraints already enforce trimmed content lengths (`5–2,000` characters) and restrict submissions to active categories (`is_active = true`).

---

## 4. Manual RLS & Security Verification Checklist

Run these checks in the Supabase SQL Editor or via HTTP client after applying the migrations:

1. **Anonymous Submission Enforces `pending`**:
   - Submitting `{ content, category_id }` with the `anon` key succeeds and creates a row with `status = 'pending'`.
   - Attempting to submit `{ content, category_id, status: 'approved' }` fails with a PostgreSQL permission error because `anon` only has `INSERT (content, category_id)`.
2. **Public Visibility Isolation**:
   - Querying `confessions` with the `anon` key returns **only** rows where `status = 'approved'`.
   - Querying a known `pending` or `rejected` confession UUID returns zero rows.
3. **Reaction Privacy & Uniqueness**:
   - Querying `reactions` directly with the `anon` key fails / returns permission denied.
   - Calling `rpc('get_reaction_counts', { p_confession_ids: [...] })` returns only `(confession_id, reaction_type, total_count)` for approved confessions and never exposes `visitor_id`.
   - Submitting a second reaction with the same `(confession_id, visitor_id)` fails with unique-constraint error `23505`.
   - Calling `rpc('remove_reaction', { p_confession_id, p_visitor_id })` removes only that visitor's reaction on an approved confession and returns `true`, allowing them to react again.
   - Submitting a reaction targeting a `pending` or `rejected` confession fails the RLS `WITH CHECK` policy.
4. **Non-Admin Authenticated Users Are Blocked**:
   - Create a normal test user in Supabase Auth **without** adding their UUID to `public.admin_users`.
   - Confirm that user cannot read `pending`/`rejected` confessions, cannot `UPDATE` or `DELETE` confessions, cannot modify categories, and is automatically signed out with an access-denied message on `/admin/login.html`.
5. **Cascade Deletion**:
   - Permanently deleting an approved confession that has reactions deletes both the confession and its rows in `public.reactions`.
