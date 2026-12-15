import { getSupabaseClient, isSupabaseConfigured } from '../config/supabase.js';

export async function signInAdmin({ email, password }) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw new Error(error.message || 'Invalid administrator email or password.');
  }

  const user = data?.user;
  if (!user) {
    throw new Error('Authentication did not return a valid user session.');
  }

  const isAdmin = await verifyAdminMembership(user.id);
  if (!isAdmin) {
    await supabase.auth.signOut();
    throw new Error('Access denied. This account is not authorized as an administrator.');
  }

  return user;
}

export async function verifyAdminMembership(userId) {
  if (!userId) return false;
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return false;
  }
  return Boolean(data && data.user_id === userId);
}

export async function getVerifiedAdminUser() {
  if (!isSupabaseConfigured()) return null;
  const supabase = getSupabaseClient();
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error || !session || !session.user) {
    return null;
  }

  const isAdmin = await verifyAdminMembership(session.user.id);
  if (!isAdmin) {
    await supabase.auth.signOut();
    return null;
  }

  return session.user;
}

export async function signOutAdmin() {
  if (!isSupabaseConfigured()) return;
  const supabase = getSupabaseClient();
  await supabase.auth.signOut();
}

export async function fetchAdminDashboardStats() {
  const supabase = getSupabaseClient();

  const [totalRes, pendingRes, approvedRes, rejectedRes, reactionsRes] = await Promise.all([
    supabase.from('confessions').select('id', { count: 'exact', head: true }),
    supabase.from('confessions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('confessions').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
    supabase.from('confessions').select('id', { count: 'exact', head: true }).eq('status', 'rejected'),
    supabase.from('reactions').select('id', { count: 'exact', head: true }),
  ]);

  for (const res of [totalRes, pendingRes, approvedRes, rejectedRes, reactionsRes]) {
    if (res.error) throw res.error;
  }

  return {
    totalConfessions: totalRes.count ?? 0,
    pendingCount: pendingRes.count ?? 0,
    approvedCount: approvedRes.count ?? 0,
    rejectedCount: rejectedRes.count ?? 0,
    totalReactions: reactionsRes.count ?? 0,
  };
}

export async function fetchConfessionsByStatus(status) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('confessions')
    .select(
      `
      id,
      content,
      category_id,
      status,
      created_at,
      reviewed_at,
      reviewed_by,
      categories (
        id,
        name,
        slug
      )
    `
    )
    .eq('status', status)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function updateConfessionModerationStatus(confessionId, nextStatus) {
  if (!['approved', 'rejected', 'pending'].includes(nextStatus)) {
    throw new Error('Invalid moderation status.');
  }

  const adminUser = await getVerifiedAdminUser();
  if (!adminUser) {
    throw new Error('Your administrator session is invalid or expired. Please sign in again.');
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('confessions')
    .update({
      status: nextStatus,
      reviewed_at: new Date().toISOString(),
      reviewed_by: adminUser.id,
    })
    .eq('id', confessionId)
    .select('id, status, reviewed_at, reviewed_by')
    .single();

  if (error) throw error;
  return data;
}

export async function updateConfessionCategory(confessionId, categoryId) {
  const adminUser = await getVerifiedAdminUser();
  if (!adminUser) {
    throw new Error('Your administrator session is invalid or expired. Please sign in again.');
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('confessions')
    .update({ category_id: categoryId })
    .eq('id', confessionId)
    .select('id, category_id')
    .single();

  if (error) throw error;
  return data;
}

export async function deleteConfessionPermanently(confessionId) {
  const adminUser = await getVerifiedAdminUser();
  if (!adminUser) {
    throw new Error('Your administrator session is invalid or expired. Please sign in again.');
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase.from('confessions').delete().eq('id', confessionId);

  if (error) throw error;
}
