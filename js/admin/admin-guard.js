import { isSupabaseConfigured } from '../config/supabase.js';
import { getVerifiedAdminUser } from '../services/admin-service.js';

export async function requireAdminSession() {
  if (!isSupabaseConfigured()) {
    return { configured: false, user: null };
  }

  const user = await getVerifiedAdminUser();
  if (!user) {
    window.location.replace('/admin/login.html?reason=unauthorized');
    return { configured: true, user: null };
  }

  return { configured: true, user };
}

export async function redirectIfAlreadyAdmin() {
  if (!isSupabaseConfigured()) return false;
  const user = await getVerifiedAdminUser();
  if (user) {
    window.location.replace('/admin/');
    return true;
  }
  return false;
}
