/**
 * Table felt themes, card back designs, and persistent theme preferences.
 */

export const THEME_STORAGE_KEY = 'cardclash_theme_prefs_v1';
export const DEFAULT_THEME_ID = 'emerald';
export const DEFAULT_CARD_BACK_ID = 'royal-gold';

export const TABLE_THEMES = [
  {
    id: 'emerald',
    name: 'Emerald Casino',
    shortName: 'Emerald',
    description: 'Classic Monte Carlo emerald baize with warm walnut & brass rail.',
    swatch: '#115e41',
    accent: '#f59e0b',
    themeColor: '#0b1a14',
    previewGradient: 'radial-gradient(circle at 50% 35%, #166e4d 0%, #0d4430 58%, #062118 100%)',
    tokens: {
      '--felt-center': '#156a4a',
      '--felt-mid': '#0c432f',
      '--felt-edge': '#052017',
      '--rail-color': '#3f2212',
      '--rail-highlight': '#7c4a26',
      '--accent-gold': '#f5b942',
      '--accent-glow': 'rgba(245, 185, 66, 0.36)',
      '--table-spotlight': 'rgba(52, 211, 153, 0.16)',
      '--surface-bg': '#06110d',
    },
  },
  {
    id: 'royal-navy',
    name: 'Royal Navy',
    shortName: 'Navy',
    description: 'Midnight sapphire salon felt framed by deep mahogany & champagne gold.',
    swatch: '#183b72',
    accent: '#fbbf24',
    themeColor: '#081021',
    previewGradient: 'radial-gradient(circle at 50% 35%, #1d4a8a 0%, #102a54 58%, #071329 100%)',
    tokens: {
      '--felt-center': '#1b4784',
      '--felt-mid': '#0f2952',
      '--felt-edge': '#061228',
      '--rail-color': '#2b1b24',
      '--rail-highlight': '#634354',
      '--accent-gold': '#f6c85f',
      '--accent-glow': 'rgba(96, 165, 250, 0.38)',
      '--table-spotlight': 'rgba(96, 165, 250, 0.18)',
      '--surface-bg': '#050b18',
    },
  },
  {
    id: 'crimson-velvet',
    name: 'Crimson Velvet',
    shortName: 'Crimson',
    description: 'Plush ruby velvet felt with espresso rail and antique gold trim.',
    swatch: '#7c172b',
    accent: '#fcd34d',
    themeColor: '#1b070c',
    previewGradient: 'radial-gradient(circle at 50% 35%, #8f1d35 0%, #581020 58%, #28060e 100%)',
    tokens: {
      '--felt-center': '#881b32',
      '--felt-mid': '#520f1e',
      '--felt-edge': '#25060d',
      '--rail-color': '#351914',
      '--rail-highlight': '#783c2c',
      '--accent-gold': '#f7c95c',
      '--accent-glow': 'rgba(251, 191, 36, 0.38)',
      '--table-spotlight': 'rgba(251, 113, 133, 0.16)',
      '--surface-bg': '#130508',
    },
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    shortName: 'Obsidian',
    description: 'High-roller matte obsidian baize accented with brushed gilded brass.',
    swatch: '#1f242d',
    accent: '#eab308',
    themeColor: '#090a0d',
    previewGradient: 'radial-gradient(circle at 50% 35%, #2b303b 0%, #171a21 58%, #090b0f 100%)',
    tokens: {
      '--felt-center': '#272c36',
      '--felt-mid': '#161920',
      '--felt-edge': '#090b0f',
      '--rail-color': '#2b2417',
      '--rail-highlight': '#8c6d2c',
      '--accent-gold': '#facc15',
      '--accent-glow': 'rgba(250, 204, 21, 0.42)',
      '--table-spotlight': 'rgba(250, 204, 21, 0.12)',
      '--surface-bg': '#060709',
    },
  },
];

export const TABLE_THEMES_MAP = Object.freeze(
  TABLE_THEMES.reduce((acc, theme) => {
    acc[theme.id] = theme;
    return acc;
  }, {})
);

export const CARD_BACKS = [
  {
    id: 'royal-gold',
    name: 'Royal Gold',
    shortName: 'Royal',
    description: 'Sapphire filigree lattice crowned with a brushed gold crest.',
    className: 'card-back-royal-gold',
    swatch: '#173473',
    accent: '#f5b942',
    previewGradient: 'linear-gradient(135deg, #1d4ed8 0%, #142b66 55%, #0f172a 100%)',
  },
  {
    id: 'crimson-ornate',
    name: 'Crimson Ornate',
    shortName: 'Crimson',
    description: 'Heritage ruby damask crosshatch with antique gold filigree.',
    className: 'card-back-crimson-ornate',
    swatch: '#88132b',
    accent: '#fcd34d',
    previewGradient: 'linear-gradient(135deg, #be123c 0%, #7f1d1d 55%, #3b0812 100%)',
  },
  {
    id: 'midnight-geo',
    name: 'Midnight Geo',
    shortName: 'Midnight',
    description: 'Art-deco obsidian geometry woven with platinum and gold lines.',
    className: 'card-back-midnight-geo',
    swatch: '#182032',
    accent: '#e2e8f0',
    previewGradient: 'linear-gradient(135deg, #334155 0%, #0f172a 60%, #020617 100%)',
  },
];

export const CARD_BACKS_MAP = Object.freeze(
  CARD_BACKS.reduce((acc, back) => {
    acc[back.id] = back;
    return acc;
  }, {})
);

export function getTableTheme(themeId) {
  return TABLE_THEMES_MAP[themeId] || TABLE_THEMES_MAP[DEFAULT_THEME_ID];
}

export function getCardBack(cardBackId) {
  return CARD_BACKS_MAP[cardBackId] || CARD_BACKS_MAP[DEFAULT_CARD_BACK_ID];
}

export function getCardBackClass(cardBackId) {
  return getCardBack(cardBackId).className;
}

export function loadThemePrefs() {
  const fallback = {
    themeId: DEFAULT_THEME_ID,
    cardBackId: DEFAULT_CARD_BACK_ID,
  };

  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return fallback;
    }
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const themeId =
      parsed && typeof parsed.themeId === 'string' && TABLE_THEMES_MAP[parsed.themeId]
        ? parsed.themeId
        : DEFAULT_THEME_ID;
    const cardBackId =
      parsed && typeof parsed.cardBackId === 'string' && CARD_BACKS_MAP[parsed.cardBackId]
        ? parsed.cardBackId
        : DEFAULT_CARD_BACK_ID;
    return { themeId, cardBackId };
  } catch {
    return fallback;
  }
}

export function saveThemePrefs({ themeId, cardBackId } = {}) {
  const current = loadThemePrefs();
  const next = {
    themeId: themeId && TABLE_THEMES_MAP[themeId] ? themeId : current.themeId,
    cardBackId: cardBackId && CARD_BACKS_MAP[cardBackId] ? cardBackId : current.cardBackId,
  };

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }

  return next;
}

export function applyTableTheme(themeId, targetEl = null) {
  const theme = getTableTheme(themeId);

  if (targetEl && typeof targetEl.setAttribute === 'function') {
    targetEl.setAttribute('data-table-theme', theme.id);
    Object.entries(theme.tokens).forEach(([prop, value]) => {
      targetEl.style.setProperty(prop, value);
    });
  }

  return theme;
}
