export const MIN_CONFESSION_LENGTH = 5;
export const MAX_CONFESSION_LENGTH = 2000;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function validateConfessionInput({ content, categoryId }) {
  const trimmed = typeof content === 'string' ? content.trim() : '';

  if (!categoryId || !isValidUuid(categoryId)) {
    return { valid: false, message: 'Please choose a category for your confession.' };
  }

  if (trimmed.length < MIN_CONFESSION_LENGTH) {
    return {
      valid: false,
      message: `Your confession must be at least ${MIN_CONFESSION_LENGTH} characters long.`,
    };
  }

  if (trimmed.length > MAX_CONFESSION_LENGTH) {
    return {
      valid: false,
      message: `Your confession cannot exceed ${MAX_CONFESSION_LENGTH.toLocaleString()} characters.`,
    };
  }

  return { valid: true, trimmedContent: trimmed, categoryId: categoryId.trim() };
}

export function slugifyCategoryName(name) {
  return String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function validateCategoryInput({ name, slug, sortOrder }) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanSlug = typeof slug === 'string' && slug.trim() ? slug.trim().toLowerCase() : slugifyCategoryName(cleanName);
  const parsedSort = Number.parseInt(sortOrder, 10);

  if (cleanName.length < 2 || cleanName.length > 50) {
    return { valid: false, message: 'Category name must be between 2 and 50 characters.' };
  }

  if (!SLUG_REGEX.test(cleanSlug)) {
    return {
      valid: false,
      message: 'Slug may contain only lowercase letters, numbers, and single hyphens.',
    };
  }

  return {
    valid: true,
    name: cleanName,
    slug: cleanSlug,
    sortOrder: Number.isNaN(parsedSort) ? 0 : parsedSort,
  };
}

export function formatConfessionId(uuid) {
  if (!uuid || typeof uuid !== 'string') return '#JC-UNKNOWN';
  return `#JC-${uuid.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

export function formatDisplayDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatDetailedTimestamp(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function clearElement(element) {
  if (!element) return;
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

export function createTextElement(tagName, className, textContent = '') {
  const el = document.createElement(tagName);
  if (className) el.className = className;
  if (textContent !== undefined && textContent !== null) {
    el.textContent = String(textContent);
  }
  return el;
}

export function escapeSearchPattern(rawQuery) {
  return String(rawQuery || '')
    .trim()
    .replace(/[%_\\]/g, (char) => `\\${char}`);
}

export function showToast(regionEl, message, variant = 'info') {
  if (!regionEl) return;

  const toast = document.createElement('div');
  toast.className = `toast toast--${variant}`;
  toast.setAttribute('role', variant === 'error' ? 'alert' : 'status');

  const text = createTextElement('span', 'toast-message', message);
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.textContent = '×';

  let timerId = null;
  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    if (timerId) window.clearTimeout(timerId);
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !toast.parentNode) {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
      return;
    }
    toast.classList.add('is-leaving');
    window.setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 220);
  };

  closeBtn.addEventListener('click', dismiss);
  toast.appendChild(text);
  toast.appendChild(closeBtn);
  regionEl.appendChild(toast);

  timerId = window.setTimeout(dismiss, 4500);
}
