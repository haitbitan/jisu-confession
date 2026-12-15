export const CATEGORY_THEMES = {
  love: {
    key: 'love',
    accent: '#9F1239',
    accentDark: '#881337',
    tint: '#FDF2F4',
    mat: '#F2E4E7',
    border: 'rgba(159, 18, 57, 0.22)',
  },
  friendship: {
    key: 'friendship',
    accent: '#1D4ED8',
    accentDark: '#1E3A8A',
    tint: '#F0F5FE',
    mat: '#E3EAF6',
    border: 'rgba(29, 78, 216, 0.22)',
  },
  'college-life': {
    key: 'college-life',
    accent: '#14532D',
    accentDark: '#14532D',
    tint: '#EEF6F1',
    mat: '#E2ECE5',
    border: 'rgba(20, 83, 45, 0.22)',
  },
  funny: {
    key: 'funny',
    accent: '#B45309',
    accentDark: '#92400E',
    tint: '#FEF7EC',
    mat: '#F2E9DB',
    border: 'rgba(180, 83, 9, 0.24)',
  },
  secrets: {
    key: 'secrets',
    accent: '#6D28D9',
    accentDark: '#4C1D95',
    tint: '#F5F2FD',
    mat: '#EAE4F5',
    border: 'rgba(109, 40, 217, 0.22)',
  },
  memories: {
    key: 'memories',
    accent: '#9A3412',
    accentDark: '#7C2D12',
    tint: '#FDF4EF',
    mat: '#F1E5DF',
    border: 'rgba(154, 52, 18, 0.22)',
  },
  confessions: {
    key: 'confessions',
    accent: '#0F766E',
    accentDark: '#115E59',
    tint: '#EFF9F8',
    mat: '#E1EEEC',
    border: 'rgba(15, 118, 110, 0.22)',
  },
  others: {
    key: 'others',
    accent: '#334155',
    accentDark: '#1E293B',
    tint: '#F2F4F7',
    mat: '#E5E8EE',
    border: 'rgba(51, 65, 85, 0.22)',
  },
};

const THEME_KEYS = Object.keys(CATEGORY_THEMES);

export function getCategoryThemeKey(category) {
  const rawSlug = typeof category?.slug === 'string' ? category.slug.trim().toLowerCase() : '';
  const rawName = typeof category?.name === 'string' ? category.name.trim().toLowerCase() : '';
  const normalizedSlug = rawSlug || rawName.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  if (normalizedSlug && CATEGORY_THEMES[normalizedSlug]) {
    return normalizedSlug;
  }

  if (normalizedSlug.includes('love') || normalizedSlug.includes('crush')) return 'love';
  if (normalizedSlug.includes('friend')) return 'friendship';
  if (normalizedSlug.includes('college') || normalizedSlug.includes('campus') || normalizedSlug.includes('pharmacy')) {
    return 'college-life';
  }
  if (normalizedSlug.includes('fun') || normalizedSlug.includes('meme')) return 'funny';
  if (normalizedSlug.includes('secret')) return 'secrets';
  if (normalizedSlug.includes('memor')) return 'memories';
  if (normalizedSlug.includes('confess')) return 'confessions';
  if (normalizedSlug.includes('other')) return 'others';

  const seed = normalizedSlug || rawName || 'others';
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return THEME_KEYS[hash % THEME_KEYS.length];
}

export function getCategoryPalette(category) {
  const key = getCategoryThemeKey(category);
  return CATEGORY_THEMES[key] || CATEGORY_THEMES.others;
}

export function getCategoryThemeClass(category) {
  return `cat-theme--${getCategoryThemeKey(category)}`;
}
