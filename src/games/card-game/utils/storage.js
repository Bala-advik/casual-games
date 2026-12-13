import { normalizeRuleset } from './deck.js';

const KEYS = {
  PLAYER_NAME: 'cardclash_player_name_v1',
  SETTINGS: 'cardclash_settings_v1',
  STATS: 'cardclash_stats_v1',
};

export const DEFAULT_SETTINGS = {
  ruleset: 'sequence',
  numPlayers: 2,
  difficulty: 'normal',
  matchFormat: 'single',
  wildJokerEnabled: false,
  turnTimerSec: 0,
};

export const DEFAULT_STATS = {
  gamesPlayed: 0,
  gamesWon: 0,
  winRate: 0,
  currentStreak: 0,
  bestStreak: 0,
  lowestDeadwoodWin: null,
  byRuleset: {
    sequence: { played: 0, won: 0 },
    rummy_lite: { played: 0, won: 0 },
  },
  recentHistory: [],
};

function getSafeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readJson(key, fallback) {
  const storage = getSafeStorage();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads saved player display name (empty string if none set).
 */
export function loadPlayerName() {
  const storage = getSafeStorage();
  if (!storage) return '';
  try {
    return (storage.getItem(KEYS.PLAYER_NAME) || '').trim().slice(0, 16);
  } catch {
    return '';
  }
}

/**
 * Persists player display name cleanly.
 */
export function savePlayerName(name) {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    const clean = String(name || '').trim().slice(0, 16);
    storage.setItem(KEYS.PLAYER_NAME, clean);
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads persisted match settings merged with defaults.
 */
export function loadSettings() {
  const stored = readJson(KEYS.SETTINGS, null);
  if (!stored || typeof stored !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    ruleset: normalizeRuleset(stored.ruleset ?? DEFAULT_SETTINGS.ruleset),
  };
}

/**
 * Merges and persists partial match settings. Returns updated settings object.
 */
export function saveSettings(partial = {}) {
  const current = loadSettings();
  const next = {
    ...current,
    ...partial,
  };
  if (partial.ruleset) {
    next.ruleset = normalizeRuleset(partial.ruleset);
  }
  writeJson(KEYS.SETTINGS, next);
  return next;
}

/**
 * Loads lifetime player statistics with safe defaults.
 */
export function loadStats() {
  const stored = readJson(KEYS.STATS, null);
  if (!stored || typeof stored !== 'object') {
    return {
      ...DEFAULT_STATS,
      byRuleset: {
        sequence: { played: 0, won: 0 },
        rummy_lite: { played: 0, won: 0 },
      },
      recentHistory: [],
    };
  }

  const gamesPlayed = Number(stored.gamesPlayed || 0);
  const gamesWon = Number(stored.gamesWon || 0);

  return {
    ...DEFAULT_STATS,
    ...stored,
    gamesPlayed,
    gamesWon,
    winRate: gamesPlayed > 0 ? Math.round((gamesWon / gamesPlayed) * 100) : 0,
    byRuleset: {
      sequence: {
        played: Number(stored.byRuleset?.sequence?.played || 0),
        won: Number(stored.byRuleset?.sequence?.won || 0),
      },
      rummy_lite: {
        played: Number(stored.byRuleset?.rummy_lite?.played || 0),
        won: Number(stored.byRuleset?.rummy_lite?.won || 0),
      },
    },
    recentHistory: Array.isArray(stored.recentHistory) ? stored.recentHistory : [],
  };
}

/**
 * Records a completed match result into persistent stats and returns the updated stats.
 */
export function recordMatchResult({
  won = false,
  ruleset = 'sequence',
  mode = 'pc',
  numPlayers = 2,
  difficulty = 'normal',
  score = 0,
  rounds = 1,
  deadwood = null,
} = {}) {
  const current = loadStats();
  const modeKey = normalizeRuleset(ruleset);

  const gamesPlayed = current.gamesPlayed + 1;
  const gamesWon = current.gamesWon + (won ? 1 : 0);
  const currentStreak = won ? current.currentStreak + 1 : 0;
  const bestStreak = Math.max(current.bestStreak, currentStreak);
  const winRate = gamesPlayed > 0 ? Math.round((gamesWon / gamesPlayed) * 100) : 0;

  let lowestDeadwoodWin = current.lowestDeadwoodWin;
  if (won && typeof deadwood === 'number' && !Number.isNaN(deadwood)) {
    lowestDeadwoodWin =
      lowestDeadwoodWin === null ? deadwood : Math.min(lowestDeadwoodWin, deadwood);
  }

  const prevModeStats = current.byRuleset[modeKey] || { played: 0, won: 0 };
  const byRuleset = {
    ...current.byRuleset,
    [modeKey]: {
      played: prevModeStats.played + 1,
      won: prevModeStats.won + (won ? 1 : 0),
    },
  };

  const entry = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    date: new Date().toISOString(),
    ruleset: modeKey,
    mode,
    numPlayers,
    difficulty,
    won: Boolean(won),
    score: Number(score || 0),
    rounds: Number(rounds || 1),
  };

  const next = {
    gamesPlayed,
    gamesWon,
    winRate,
    currentStreak,
    bestStreak,
    lowestDeadwoodWin,
    byRuleset,
    recentHistory: [entry, ...current.recentHistory].slice(0, 20),
  };

  writeJson(KEYS.STATS, next);
  return next;
}

/**
 * Resets all persisted lifetime stats to defaults.
 */
export function resetStats() {
  const fresh = {
    ...DEFAULT_STATS,
    byRuleset: {
      sequence: { played: 0, won: 0 },
      rummy_lite: { played: 0, won: 0 },
    },
    recentHistory: [],
  };
  writeJson(KEYS.STATS, fresh);
  return fresh;
}
