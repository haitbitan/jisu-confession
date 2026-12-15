# JISU Confession

An anonymous, text-only college confession platform built for JIS University students with native HTML5, CSS3, and modular Vanilla JavaScript, backed by Supabase PostgreSQL, Row Level Security (RLS), and Supabase Auth.

---

## 1. Project Overview

JISU Confession separates the public reading/submission experience from an authenticated administration portal:

- **Public Website (`/`, `/about.html`, `/pages/confession.html`)**: Visitors can read approved confessions, filter by active category, search approved confessions, submit new confessions without registration, and leave one reaction per browser (`heart`, `laugh`, `sad`, `surprised`, `support`).
- **Admin Portal (`/admin/login.html`, `/admin/`)**: Manually authorized administrators sign in via Supabase Auth to review pending submissions, approve or reject confessions, reassign categories, permanently delete entries, and manage categories.
- **Moderation Guarantee**: Every submitted confession enters PostgreSQL with `status = 'pending'`. Column-level privileges and RLS prevent public visitors or non-admin authenticated users from reading unapproved confessions or altering moderation statuses.

---

## 2. Technology Stack

- **Frontend**: Native HTML5, CSS3 (custom properties, zero CSS frameworks), Vanilla JavaScript ES6+ modules (zero frontend frameworks)
- **Local Dev & Static Build Tool**: Vite (`vite --port=3000`, `vite build` → `dist/`)
- **Database & Auth**: Supabase PostgreSQL + Supabase Auth (`@supabase/supabase-js` v2)
- **Hosting**: Netlify (publishing `dist/`)

---

## 3. Folder Structure

- `index.html`, `about.html`, `pages/confession.html` — Public HTML entry points
- `admin/login.html`, `admin/index.html` — Administrator login and moderation dashboard
- `css/` — Modular stylesheets (`main.css`, `components.css`, `public.css`, `admin.css`, `responsive.css`)
- `js/config/supabase.js` — Supabase v2 browser client configuration
- `js/services/` — Data access modules (`confession-service.js`, `category-service.js`, `reaction-service.js`, `admin-service.js`)
- `js/utils/` — Validation, safe `textContent` DOM helpers, and `jisu_visitor_id` browser UUID helper
- `js/public/` & `js/admin/` — Page controllers and route guard
- `supabase/` — SQL migrations (`001_initial_schema.sql`, `002_rls_policies.sql`), `seed.sql`, and database setup guide
- `netlify.toml` — Netlify build and header configuration

---

## 4. Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure your Supabase Project URL and Publishable Key in `.env` (see `.env.example`) or directly in `js/config/supabase.js`.
3. Start the local Vite development server on port 3000:
   ```bash
   npm run dev
   ```
4. Build static production assets to `dist/`:
   ```bash
   npm run build
   ```

---

## 5. Supabase Setup & SQL Migration Procedure

Never run `DROP TABLE` or `TRUNCATE` in production. Apply the non-destructive SQL files via **Supabase Dashboard → SQL Editor** in this exact order:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_rls_policies.sql`
3. `supabase/seed.sql`

Full database verification steps are documented in `supabase/README.md`.

---

## 6. Administrator Account Creation

Public administrator sign-up is disabled. To provision your first administrator:

1. In **Supabase Dashboard → Authentication → Users**, create a new user with email and password.
2. Copy the user's UUID.
3. Insert the UUID into `public.admin_users` via the SQL Editor:
   ```sql
   INSERT INTO public.admin_users (user_id)
   VALUES ('PASTE-USER-UUID-HERE')
   ON CONFLICT (user_id) DO NOTHING;
   ```
4. Sign in at `/admin/login.html`.

---

## 7. Netlify Deployment

1. Push this repository to GitHub (`.env*` files are ignored by `.gitignore`; never commit service-role keys or secrets).
2. Connect the repository to Netlify. `netlify.toml` is preconfigured with:
   - Build command: `npm run build`
   - Publish directory: `dist`
3. In Netlify **Site Configuration → Environment Variables**, set:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
4. Trigger a deploy and verify:
   - `/`
   - `/about.html`
   - `/pages/confession.html`
   - `/admin/login.html`
   - `/admin/`

---

## 8. Privacy, Security & Known Limitations

- **Anonymity Scope**: The app never asks for or stores contributor names, emails, roll numbers, or profiles. However, hosting and database infrastructure providers (Netlify, Supabase) may retain standard technical connection logs.
- **Reaction Uniqueness**: Enforced in PostgreSQL via `UNIQUE (confession_id, visitor_id)` using a browser-generated `jisu_visitor_id` UUID in `localStorage`. This enforces one reaction per browser identifier, not per physical person.
- **Abuse Prevention**: Database constraints validate content length (`5–2,000` characters) and active categories. For high-traffic production deployments, enable Supabase API rate limits and consider adding server-edge CAPTCHA/IP throttling (e.g. Cloudflare Turnstile via Edge Functions).
