import { createClient } from '@supabase/supabase-js';

/**
 * JISU Confession — Supabase Client Configuration
 *
 * Replace the placeholders below with your Supabase Project URL and Publishable (anon) Key,
 * or define VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in your environment.
 *
 * SECURITY RULE: Never place service-role keys, database passwords, or admin credentials here.
 * Browser access is safely bounded by PostgreSQL column-level privileges and Row Level Security.
 */
const PLACEHOLDER_URL = 'https://pbztnhtcbmgcgvzsrwtz.supabase.co';
const PLACEHOLDER_KEY = 'sb_publishable_8sEkSbvZY50mdKPOG10AFA_9xUHO_te';

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};

export const SUPABASE_URL = (env.VITE_SUPABASE_URL || PLACEHOLDER_URL).trim();
export const SUPABASE_PUBLISHABLE_KEY = (env.VITE_SUPABASE_PUBLISHABLE_KEY || PLACEHOLDER_KEY).trim();

let cachedClient = null;

export function isSupabaseConfigured() {
  return (
    Boolean(SUPABASE_URL) &&
    Boolean(SUPABASE_PUBLISHABLE_KEY) &&
    !SUPABASE_URL.includes('YOUR_PROJECT_ID') &&
    !SUPABASE_PUBLISHABLE_KEY.includes('YOUR_SUPABASE_PUBLISHABLE_KEY') &&
    SUPABASE_URL.startsWith('https://')
  );
}

export function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase is not configured yet. Add your Project URL and Publishable Key in js/config/supabase.js or environment variables.'
    );
  }

  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }

  return cachedClient;
}
