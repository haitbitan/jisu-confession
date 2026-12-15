import { getSupabaseClient } from '../config/supabase.js';

export async function fetchActiveCategories() {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, sort_order')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function fetchAllCategoriesAdmin() {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, is_active, sort_order, created_at')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function createCategory({ name, slug, sortOrder, isActive = true }) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('categories')
    .insert({
      name,
      slug,
      sort_order: sortOrder,
      is_active: Boolean(isActive),
    })
    .select('id, name, slug, is_active, sort_order, created_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('A category with that name or slug already exists.');
    }
    throw error;
  }
  return data;
}

export async function updateCategory(id, updates) {
  const supabase = getSupabaseClient();
  const payload = {};
  if (typeof updates.name === 'string') payload.name = updates.name;
  if (typeof updates.slug === 'string') payload.slug = updates.slug;
  if (typeof updates.is_active === 'boolean') payload.is_active = updates.is_active;
  if (typeof updates.sort_order === 'number') payload.sort_order = updates.sort_order;

  const { data, error } = await supabase
    .from('categories')
    .update(payload)
    .eq('id', id)
    .select('id, name, slug, is_active, sort_order, created_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('Another category already uses that name or slug.');
    }
    throw error;
  }
  return data;
}

export async function deleteCategory(id) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('categories').delete().eq('id', id);

  if (error) {
    if (error.code === '23503') {
      throw new Error('This category contains existing confessions and cannot be deleted. Deactivate it instead.');
    }
    throw error;
  }
}
