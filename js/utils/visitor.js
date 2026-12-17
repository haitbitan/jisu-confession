const VISITOR_ID_KEY = 'jisu_visitor_id';
const REACTED_MAP_KEY = 'jisu_reacted_confessions';

function generateFallbackUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getOrCreateVisitorId() {
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) {
      return existing;
    }
    const created = generateFallbackUuid();
    window.localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return generateFallbackUuid();
  }
}

export function getLocalReactionChoice(confessionId) {
  try {
    const raw = window.localStorage.getItem(REACTED_MAP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed[confessionId] === 'string' ? parsed[confessionId] : null;
  } catch {
    return null;
  }
}

export function markLocalReactionChoice(confessionId, reactionType) {
  try {
    const raw = window.localStorage.getItem(REACTED_MAP_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    parsed[confessionId] = reactionType;
    window.localStorage.setItem(REACTED_MAP_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota errors; PostgreSQL unique constraint enforces actual uniqueness.
  }
}

export function clearLocalReactionChoice(confessionId) {
  try {
    const raw = window.localStorage.getItem(REACTED_MAP_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && Object.prototype.hasOwnProperty.call(parsed, confessionId)) {
      delete parsed[confessionId];
      window.localStorage.setItem(REACTED_MAP_KEY, JSON.stringify(parsed));
    }
  } catch {
    // Ignore storage quota errors.
  }
}
