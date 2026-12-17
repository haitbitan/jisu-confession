import { getSupabaseClient } from '../config/supabase.js';
import {
  clearLocalReactionChoice,
  getOrCreateVisitorId,
  markLocalReactionChoice,
} from '../utils/visitor.js';
import { isValidUuid } from '../utils/validation.js';

export const REACTION_DEFINITIONS = [
  { type: 'heart', label: 'Heart' },
  { type: 'laugh', label: 'Laugh' },
  { type: 'sad', label: 'Sad' },
  { type: 'surprised', label: 'Surprised' },
  { type: 'support', label: 'Support' },
];

export function createEmptyReactionCounts() {
  return {
    heart: 0,
    laugh: 0,
    sad: 0,
    surprised: 0,
    support: 0,
  };
}

export async function fetchReactionCounts(confessionIds) {
  const validIds = Array.isArray(confessionIds) ? confessionIds.filter(isValidUuid) : [];
  if (validIds.length === 0) {
    return {};
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('get_reaction_counts', {
    p_confession_ids: validIds,
  });

  if (error) throw error;

  const map = {};
  for (const id of validIds) {
    map[id] = createEmptyReactionCounts();
  }

  for (const row of data || []) {
    if (!map[row.confession_id]) {
      map[row.confession_id] = createEmptyReactionCounts();
    }
    if (Object.prototype.hasOwnProperty.call(map[row.confession_id], row.reaction_type)) {
      map[row.confession_id][row.reaction_type] = Number(row.total_count) || 0;
    }
  }

  return map;
}

export async function submitReaction({ confessionId, reactionType }) {
  if (!isValidUuid(confessionId)) {
    throw new Error('Invalid confession identifier.');
  }

  const allowed = REACTION_DEFINITIONS.some((item) => item.type === reactionType);
  if (!allowed) {
    throw new Error('Invalid reaction type.');
  }

  const visitorId = getOrCreateVisitorId();
  const supabase = getSupabaseClient();

  // Do not chain .select(): public SELECT on reactions is revoked to protect visitor_id.
  const { error } = await supabase.from('reactions').insert({
    confession_id: confessionId,
    visitor_id: visitorId,
    reaction_type: reactionType,
  });

  if (error) {
    if (error.code === '23505') {
      markLocalReactionChoice(confessionId, reactionType);
      return {
        ok: false,
        duplicate: true,
        message: 'You have already reacted to this confession from this browser.',
      };
    }
    throw error;
  }

  markLocalReactionChoice(confessionId, reactionType);
  return { ok: true, duplicate: false };
}

export async function removeReaction({ confessionId, reactionType = null }) {
  if (!isValidUuid(confessionId)) {
    throw new Error('Invalid confession identifier.');
  }

  if (reactionType !== null) {
    const allowed = REACTION_DEFINITIONS.some((item) => item.type === reactionType);
    if (!allowed) {
      throw new Error('Invalid reaction type.');
    }
  }

  const visitorId = getOrCreateVisitorId();
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.rpc('remove_reaction', {
    p_confession_id: confessionId,
    p_visitor_id: visitorId,
    p_reaction_type: reactionType,
  });

  if (error) {
    const msg = String(error.message || '');
    if (error.code === 'PGRST202' || error.code === '42883' || msg.includes('remove_reaction')) {
      throw new Error(
        'Undo reaction requires applying supabase/migrations/003_undo_reaction_rpc.sql in Supabase.'
      );
    }
    throw error;
  }

  clearLocalReactionChoice(confessionId);
  return { ok: true, removed: Boolean(data) };
}
