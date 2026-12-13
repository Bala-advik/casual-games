import { BADGE_TIERS, getDailyChallenges } from './daily.js';
import { getModeStatKey } from './variants.js';

const STATS_STORAGE_KEY = 'casual_games_sudoku_stats_v1';
const ACTIVE_GAME_STORAGE_KEY = 'casual_games_sudoku_active_game_v1';

function getStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted/non-browser environments
  }
  return null;
}

function createEmptyModeStat() {
  return {
    bestTime: null,
    totalTime: 0,
    gamesWon: 0,
    gamesPlayed: 0,
  };
}

function createDefaultStats() {
  return {
    global: createEmptyModeStat(),
    modes: {
      classic: {
        easy: createEmptyModeStat(),
        medium: createEmptyModeStat(),
        hard: createEmptyModeStat(),
        expert: createEmptyModeStat(),
      },
      irregular: {
        easy: createEmptyModeStat(),
        medium: createEmptyModeStat(),
        hard: createEmptyModeStat(),
        expert: createEmptyModeStat(),
      },
      icebreaker: {
        easy: createEmptyModeStat(),
        medium: createEmptyModeStat(),
        hard: createEmptyModeStat(),
        expert: createEmptyModeStat(),
      },
      mini3: {
        easy: createEmptyModeStat(),
        medium: createEmptyModeStat(),
        hard: createEmptyModeStat(),
      },
      mini4: {
        easy: createEmptyModeStat(),
        medium: createEmptyModeStat(),
        hard: createEmptyModeStat(),
      },
      mini6: {
        easy: createEmptyModeStat(),
        medium: createEmptyModeStat(),
        hard: createEmptyModeStat(),
      },
    },
    daily: {
      won: 0,
      played: 0,
      completions: {},
      xp: 0,
    },
  };
}

function mergeModeStat(saved) {
  if (!saved || typeof saved !== 'object') return createEmptyModeStat();
  return {
    bestTime:
      typeof saved.bestTime === 'number' && Number.isFinite(saved.bestTime)
        ? saved.bestTime
        : null,
    totalTime:
      typeof saved.totalTime === 'number' && Number.isFinite(saved.totalTime)
        ? saved.totalTime
        : 0,
    gamesWon:
      typeof saved.gamesWon === 'number' && Number.isFinite(saved.gamesWon)
        ? saved.gamesWon
        : 0,
    gamesPlayed:
      typeof saved.gamesPlayed === 'number' && Number.isFinite(saved.gamesPlayed)
        ? saved.gamesPlayed
        : 0,
  };
}

function normalizeStats(raw) {
  const base = createDefaultStats();
  if (!raw || typeof raw !== 'object') return base;

  base.global = mergeModeStat(raw.global);

  if (raw.modes && typeof raw.modes === 'object') {
    for (const modeKey of Object.keys(base.modes)) {
      const savedMode = raw.modes[modeKey];
      if (!savedMode || typeof savedMode !== 'object') continue;
      for (const diffKey of Object.keys(base.modes[modeKey])) {
        base.modes[modeKey][diffKey] = mergeModeStat(savedMode[diffKey]);
      }
    }
  }

  if (raw.daily && typeof raw.daily === 'object') {
    base.daily.won = Number(raw.daily.won) || 0;
    base.daily.played = Number(raw.daily.played) || 0;
    base.daily.xp = Number(raw.daily.xp) || 0;
    if (raw.daily.completions && typeof raw.daily.completions === 'object') {
      base.daily.completions = {};
      for (const [dateKey, entry] of Object.entries(raw.daily.completions)) {
        if (entry && typeof entry === 'object') {
          base.daily.completions[dateKey] = {
            classic: Boolean(entry.classic),
            irregular: Boolean(entry.irregular),
            icebreaker: Boolean(entry.icebreaker),
          };
        }
      }
    }
  }

  return base;
}

/**
 * Loads player statistics from localStorage (returns clean defaults if unavailable).
 */
export function loadStats() {
  const storage = getStorage();
  if (!storage) return createDefaultStats();
  try {
    const raw = storage.getItem(STATS_STORAGE_KEY);
    if (!raw) return createDefaultStats();
    return normalizeStats(JSON.parse(raw));
  } catch {
    return createDefaultStats();
  }
}

/**
 * Persists player statistics to localStorage and returns the normalized stats object.
 */
export function saveStats(stats) {
  const normalized = normalizeStats(stats);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STATS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore quota or serialization errors
    }
  }
  return normalized;
}

function resolveModeDifficulty(stats, puzzle) {
  const statKey = getModeStatKey(puzzle?.mode || 'classic', puzzle?.size || 9);
  const modeBucket = stats.modes[statKey] || stats.modes.classic;
  const rawDiff = puzzle?.difficulty || 'easy';
  const diffKey = modeBucket[rawDiff] ? rawDiff : 'hard' in modeBucket ? 'hard' : 'easy';
  return { statKey, diffKey };
}

/**
 * Records that a puzzle game has started. Returns the updated stats object.
 */
export function recordGameStart(puzzle) {
  const stats = loadStats();
  stats.global.gamesPlayed += 1;

  const { statKey, diffKey } = resolveModeDifficulty(stats, puzzle);
  stats.modes[statKey][diffKey].gamesPlayed += 1;

  if (puzzle?.dateKey) {
    stats.daily.played += 1;
  }

  return saveStats(stats);
}

/**
 * Records a puzzle win with elapsed seconds. Returns the updated stats object.
 */
export function recordGameWin(puzzle, elapsedSec = 0) {
  const stats = loadStats();
  const elapsed = Math.max(0, Math.floor(Number(elapsedSec) || 0));

  const applyWin = (bucket) => {
    bucket.gamesWon += 1;
    bucket.totalTime += elapsed;
    if (bucket.bestTime === null || elapsed < bucket.bestTime) {
      bucket.bestTime = elapsed;
    }
  };

  applyWin(stats.global);

  const { statKey, diffKey } = resolveModeDifficulty(stats, puzzle);
  applyWin(stats.modes[statKey][diffKey]);

  if (puzzle?.dateKey) {
    stats.daily.won += 1;
    const dateKey = puzzle.dateKey;
    if (!stats.daily.completions[dateKey]) {
      stats.daily.completions[dateKey] = {
        classic: false,
        irregular: false,
        icebreaker: false,
      };
    }

    const dailyKey = puzzle.mode;
    if (
      (dailyKey === 'classic' || dailyKey === 'irregular' || dailyKey === 'icebreaker') &&
      !stats.daily.completions[dateKey][dailyKey]
    ) {
      stats.daily.completions[dateKey][dailyKey] = true;
      stats.daily.xp += Number(puzzle.xp) || 200;
    }
  }

  return saveStats(stats);
}

/**
 * Formats a duration in seconds as MM:SS (returns '00:00' for null/0/invalid).
 * @param {number|null|undefined} seconds
 * @returns {string}
 */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) {
    return '00:00';
  }
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Computes monthly Daily Challenge progress and badge progression for a given year and 0-based monthIndex.
 */
export function getMonthlyProgress(stats, year, monthIndex) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalPossible = daysInMonth * 3;
  const completions = stats?.daily?.completions || {};

  let completedCount = 0;
  let points = 0;
  let daysCompleted = 0;

  const monthStr = String(monthIndex + 1).padStart(2, '0');
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${year}-${monthStr}-${String(day).padStart(2, '0')}`;
    const entry = completions[dateKey];
    if (!entry) continue;

    const challenges = getDailyChallenges(dateKey);
    let dayDone = 0;
    for (const challenge of challenges) {
      if (entry[challenge.key]) {
        completedCount += 1;
        points += challenge.xp;
        dayDone += 1;
      }
    }
    if (dayDone === 3) {
      daysCompleted += 1;
    }
  }

  const perfectMonth = daysInMonth > 0 && daysCompleted === daysInMonth;

  let currentBadge = null;
  let nextBadge = null;
  for (const tier of BADGE_TIERS) {
    if (points >= tier.minPoints) {
      currentBadge = tier;
    } else if (!nextBadge) {
      nextBadge = tier;
    }
  }

  const progressPct = nextBadge
    ? Math.min(100, Math.round((points / nextBadge.minPoints) * 100))
    : 100;

  return {
    completedCount,
    totalPossible,
    points,
    daysCompleted,
    perfectMonth,
    currentBadge,
    nextBadge,
    progressPct,
  };
}

/**
 * Aggregates earned monthly badges, total completed days, and perfect months across all recorded months.
 */
export function getBadgeCounts(stats) {
  const completions = stats?.daily?.completions || {};
  const monthsSeen = new Set();

  for (const dateKey of Object.keys(completions)) {
    const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(dateKey);
    if (!match) continue;
    monthsSeen.add(`${match[1]}-${match[2]}`);
  }

  let bronze = 0;
  let silver = 0;
  let gold = 0;
  let diamond = 0;
  let daysCompleted = 0;
  let perfectMonths = 0;

  for (const ym of monthsSeen) {
    const [yStr, mStr] = ym.split('-');
    const year = Number(yStr);
    const monthIndex = Number(mStr) - 1;
    const progress = getMonthlyProgress(stats, year, monthIndex);

    daysCompleted += progress.daysCompleted;
    if (progress.perfectMonth) perfectMonths += 1;

    for (const tier of BADGE_TIERS) {
      if (progress.points >= tier.minPoints) {
        if (tier.key === 'bronze') bronze += 1;
        else if (tier.key === 'silver') silver += 1;
        else if (tier.key === 'gold') gold += 1;
        else if (tier.key === 'diamond') diamond += 1;
      }
    }
  }

  return {
    bronze,
    silver,
    gold,
    diamond,
    daysCompleted,
    perfectMonths,
  };
}

/**
 * Saves an active in-progress Sudoku game state to localStorage.
 */
export function saveActiveGame(state) {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(ACTIVE_GAME_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads the active in-progress Sudoku game state from localStorage, or null if none.
 */
export function loadActiveGame() {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(ACTIVE_GAME_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Clears the saved active Sudoku game state from localStorage.
 */
export function clearActiveGame() {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(ACTIVE_GAME_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
