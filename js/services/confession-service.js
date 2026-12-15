import { getSupabaseClient } from '../config/supabase.js';
import { escapeSearchPattern, isValidUuid, validateConfessionInput } from '../utils/validation.js';

export const DEFAULT_PAGE_SIZE = 10;

export async function submitConfession({ content, categoryId }) {
  const validation = validateConfessionInput({ content, categoryId });
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const supabase = getSupabaseClient();

  // Insert strictly (content, category_id) without .select().
  // PostgreSQL defaults status = 'pending' and RLS prevents public reads of pending rows.
  const { error } = await supabase.from('confessions').insert({
    content: validation.trimmedContent,
    category_id: validation.categoryId,
  });

  if (error) {
    throw error;
  }

  return { ok: true };
}

export async function fetchApprovedConfessions({
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  categoryId = '',
  searchQuery = '',
} = {}) {
  const supabase = getSupabaseClient();
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('confessions')
    .select(
      `
      id,
      content,
      category_id,
      created_at,
      categories (
        id,
        name,
        slug
      )
    `,
      { count: 'exact' }
    )
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .range(from, to);

  if (categoryId && isValidUuid(categoryId)) {
    query = query.eq('category_id', categoryId);
  }

  const escapedSearch = escapeSearchPattern(searchQuery);
  if (escapedSearch) {
    query = query.ilike('content', `%${escapedSearch}%`);
  }

  const { data, count, error } = await query;
  if (error) throw error;

  const items = data || [];
  const totalCount = typeof count === 'number' ? count : items.length;
  const hasMore = from + items.length < totalCount;

  return {
    items,
    totalCount,
    page: safePage,
    hasMore,
  };
}

export async function fetchApprovedConfessionById(id) {
  if (!isValidUuid(id)) {
    return null;
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('confessions')
    .select(
      `
      id,
      content,
      category_id,
      created_at,
      categories (
        id,
        name,
        slug
      )
    `
    )
    .eq('id', id.trim())
    .eq('status', 'approved')
    .maybeSingle();

  if (error) throw error;
  return data || null;
}
