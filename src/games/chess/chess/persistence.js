/**
 * Persistence layer for saving/restoring chess games, preferences,
 * game archive, career stats, and tactical puzzle progress.
 *
 * All functions guard against missing/blocked localStorage (SSR/Node/Private Mode)
 * and strip redundant intermediate `positionCounts` to prevent storage quota bloat.
 */

const STORAGE_KEY = 'play_chess_saved_game_v1'
const ARCHIVE_KEY = 'play_chess_game_archive_v1'
const STATS_KEY = 'play_chess_career_stats_v1'
const PUZZLE_KEY = 'play_chess_puzzle_progress_v1'

const MAX_ARCHIVED_GAMES = 30
const MAX_ELO_HISTORY = 100

function hasLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' && localStorage !== null
  } catch {
    return false
  }
}

function isValidBoard(board) {
  return (
    Array.isArray(board) &&
    board.length === 8 &&
    board.every((row) => Array.isArray(row) && row.length === 8)
  )
}

function sanitizeClocks(clocks, fallbackSeconds = 600) {
  const defaultMs = Math.max(0, (Number(fallbackSeconds) || 600) * 1000)
  if (!clocks || typeof clocks !== 'object') {
    return { w: defaultMs, b: defaultMs }
  }
  const w = typeof clocks.w === 'number' && Number.isFinite(clocks.w) && clocks.w >= 0 ? clocks.w : defaultMs
  const b = typeof clocks.b === 'number' && Number.isFinite(clocks.b) && clocks.b >= 0 ? clocks.b : defaultMs
  return { w, b }
}

/**
 * Strips redundant `positionCounts` from intermediate history entries to cut JSON size ~80%.
 */
function compactHistoryForStorage(history) {
  const lastIdx = history.length - 1
  return history.map((entry, idx) => {
    if (!entry || idx === lastIdx) return entry
    const copy = { ...entry }
    delete copy.positionCounts
    return copy
  })
}

export function saveGameState(state) {
  if (!hasLocalStorage()) return false
  try {
    if (!state || !Array.isArray(state.history) || state.history.length === 0) {
      return false
    }

    const payload = {
      version: 2,
      savedAt: Date.now(),
      history: compactHistoryForStorage(state.history),
      viewIndex: Math.max(0, Math.min(state.history.length - 1, Number(state.viewIndex) || 0)),
      gameMode: state.gameMode,
      selectedBotId: state.selectedBotId,
      playerColor: state.playerColor,
      playerRating: typeof state.playerRating === 'number' ? state.playerRating : 1200,
      flipped: Boolean(state.flipped),
      timeControlId: state.timeControlId || null,
      timeControlSeconds: state.timeControlSeconds,
      incrementSeconds: Number(state.incrementSeconds) || 0,
      clocks: sanitizeClocks(state.clocks, state.timeControlSeconds),
      moveAnalyses: Array.isArray(state.moveAnalyses) ? state.moveAnalyses : [],
      boardThemeId: state.boardThemeId || 'classic_green',
      pieceStyleId: state.pieceStyleId || 'classic',
      muted: Boolean(state.muted),
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    return true
  } catch (err) {
    console.warn('Failed to save game state to localStorage:', err)
    return false
  }
}

export function loadSavedGameState() {
  if (!hasLocalStorage()) return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null

    const data = JSON.parse(raw)
    if (
      !data ||
      !Array.isArray(data.history) ||
      data.history.length === 0 ||
      !isValidBoard(data.history[0]?.board)
    ) {
      return null
    }

    // Ensure every history entry has valid board structure
    const validHistory = data.history.every((s) => s && isValidBoard(s.board))
    if (!validHistory) return null

    const clampedViewIndex = Math.max(
      0,
      Math.min(
        data.history.length - 1,
        typeof data.viewIndex === 'number' && Number.isFinite(data.viewIndex)
          ? Math.floor(data.viewIndex)
          : data.history.length - 1
      )
    )

    const timeControlSeconds =
      typeof data.timeControlSeconds === 'number' && Number.isFinite(data.timeControlSeconds)
        ? data.timeControlSeconds
        : 600

    return {
      history: data.history,
      viewIndex: clampedViewIndex,
      gameMode: data.gameMode === '2p' ? '2p' : 'ai',
      selectedBotId: typeof data.selectedBotId === 'string' ? data.selectedBotId : 'club',
      playerColor: data.playerColor === 'b' ? 'b' : 'w',
      playerRating:
        typeof data.playerRating === 'number' && Number.isFinite(data.playerRating)
          ? Math.max(100, Math.min(4000, Math.round(data.playerRating)))
          : 1200,
      flipped: Boolean(data.flipped),
      timeControlId: typeof data.timeControlId === 'string' ? data.timeControlId : null,
      timeControlSeconds,
      incrementSeconds:
        typeof data.incrementSeconds === 'number' && Number.isFinite(data.incrementSeconds)
          ? Math.max(0, data.incrementSeconds)
          : 0,
      clocks: sanitizeClocks(data.clocks, timeControlSeconds),
      moveAnalyses: Array.isArray(data.moveAnalyses) ? data.moveAnalyses : [],
      boardThemeId: typeof data.boardThemeId === 'string' ? data.boardThemeId : 'classic_green',
      pieceStyleId: typeof data.pieceStyleId === 'string' ? data.pieceStyleId : 'classic',
      muted: Boolean(data.muted),
    }
  } catch (err) {
    console.warn('Failed to load saved game state from localStorage:', err)
    return null
  }
}

export function clearSavedGameState() {
  if (!hasLocalStorage()) return
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch (err) {
    console.warn('Failed to clear saved game state:', err)
  }
}

// ============================================================================
// Game Archive (Completed Games)
// ============================================================================

export function loadGameArchive() {
  if (!hasLocalStorage()) return []
  try {
    const raw = localStorage.getItem(ARCHIVE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch (err) {
    console.warn('Failed to load game archive:', err)
    return []
  }
}

export function saveCompletedGame(record) {
  if (!hasLocalStorage() || !record) return []
  try {
    const existing = loadGameArchive()
    const id = record.id || `game_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    const entry = {
      id,
      playedAt: record.playedAt || Date.now(),
      mode: record.mode || 'ai',
      botId: record.botId || null,
      botName: record.botName || null,
      botAvatar: record.botAvatar || null,
      botRating: typeof record.botRating === 'number' ? record.botRating : null,
      playerColor: record.playerColor || 'w',
      result: record.result || 'draw', // 'win' | 'loss' | 'draw'
      status: record.status || 'checkmate',
      winner: record.winner || null,
      movesCount: Number(record.movesCount) || 0,
      pgn: typeof record.pgn === 'string' ? record.pgn : '',
      opening: record.opening || null,
      accuracy: record.accuracy || null,
      eloDelta: typeof record.eloDelta === 'number' ? record.eloDelta : 0,
      ratingAfter: typeof record.ratingAfter === 'number' ? record.ratingAfter : null,
      timeControlLabel: record.timeControlLabel || '10+0',
    }

    const deduped = existing.filter((g) => g.id !== id)
    const next = [entry, ...deduped].slice(0, MAX_ARCHIVED_GAMES)
    localStorage.setItem(ARCHIVE_KEY, JSON.stringify(next))
    return next
  } catch (err) {
    console.warn('Failed to save completed game:', err)
    return loadGameArchive()
  }
}

export function deleteArchivedGame(id) {
  if (!hasLocalStorage()) return []
  try {
    const existing = loadGameArchive()
    const next = existing.filter((g) => g.id !== id)
    localStorage.setItem(ARCHIVE_KEY, JSON.stringify(next))
    return next
  } catch (err) {
    console.warn('Failed to delete archived game:', err)
    return loadGameArchive()
  }
}

// ============================================================================
// Player Career Stats
// ============================================================================

function defaultCareerStats() {
  return {
    totalGames: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    currentStreak: 0,
    bestStreak: 0,
    bestRating: 1200,
    avgAccuracy: null,
    accuracySamples: 0,
    eloHistory: [],
  }
}

export function loadCareerStats() {
  if (!hasLocalStorage()) return defaultCareerStats()
  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (!raw) return defaultCareerStats()
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return defaultCareerStats()
    return {
      ...defaultCareerStats(),
      ...parsed,
      eloHistory: Array.isArray(parsed.eloHistory) ? parsed.eloHistory : [],
    }
  } catch (err) {
    console.warn('Failed to load career stats:', err)
    return defaultCareerStats()
  }
}

export function recordGameResult(resultPayload = {}) {
  const current = loadCareerStats()
  const { result = 'draw', ratingAfter = null, delta = 0, accuracy = null } = resultPayload

  const next = { ...current }
  next.totalGames += 1

  if (result === 'win') {
    next.wins += 1
    next.currentStreak = current.currentStreak >= 0 ? current.currentStreak + 1 : 1
    if (next.currentStreak > next.bestStreak) {
      next.bestStreak = next.currentStreak
    }
  } else if (result === 'loss') {
    next.losses += 1
    next.currentStreak = 0
  } else {
    next.draws += 1
    next.currentStreak = 0
  }

  if (typeof ratingAfter === 'number' && Number.isFinite(ratingAfter)) {
    next.bestRating = Math.max(next.bestRating || 1200, ratingAfter)
    next.eloHistory = [
      ...current.eloHistory,
      {
        timestamp: Date.now(),
        rating: ratingAfter,
        delta: Number(delta) || 0,
        result,
      },
    ].slice(-MAX_ELO_HISTORY)
  }

  if (typeof accuracy === 'number' && Number.isFinite(accuracy)) {
    const prevSamples = current.accuracySamples || 0
    const prevAvg = typeof current.avgAccuracy === 'number' ? current.avgAccuracy : 0
    const nextSamples = prevSamples + 1
    next.avgAccuracy = Math.round(((prevAvg * prevSamples + accuracy) / nextSamples) * 10) / 10
    next.accuracySamples = nextSamples
  }

  if (hasLocalStorage()) {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(next))
    } catch (err) {
      console.warn('Failed to persist career stats:', err)
    }
  }

  return next
}

// ============================================================================
// Tactical Puzzle Progress
// ============================================================================

function defaultPuzzleProgress() {
  return {
    solvedIds: [],
    pocketSolvedIds: [],
    failedIds: [],
    rating: 1000,
    streak: 0,
    bestStreak: 0,
    bestTimedStreak: 0,
    dailyCompletedDate: null,
  }
}

export function loadPuzzleProgress() {
  if (!hasLocalStorage()) return defaultPuzzleProgress()
  try {
    const raw = localStorage.getItem(PUZZLE_KEY)
    if (!raw) return defaultPuzzleProgress()
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return defaultPuzzleProgress()
    return {
      ...defaultPuzzleProgress(),
      ...parsed,
      solvedIds: Array.isArray(parsed.solvedIds) ? parsed.solvedIds : [],
      pocketSolvedIds: Array.isArray(parsed.pocketSolvedIds) ? parsed.pocketSolvedIds : [],
      failedIds: Array.isArray(parsed.failedIds) ? parsed.failedIds : [],
    }
  } catch (err) {
    console.warn('Failed to load puzzle progress:', err)
    return defaultPuzzleProgress()
  }
}

export function savePuzzleProgress(progress) {
  const sanitized = {
    ...defaultPuzzleProgress(),
    ...(progress || {}),
    solvedIds: Array.isArray(progress?.solvedIds)
      ? Array.from(new Set(progress.solvedIds))
      : [],
    pocketSolvedIds: Array.isArray(progress?.pocketSolvedIds)
      ? Array.from(new Set(progress.pocketSolvedIds))
      : [],
    failedIds: Array.isArray(progress?.failedIds)
      ? Array.from(new Set(progress.failedIds))
      : [],
  }
  if (hasLocalStorage()) {
    try {
      localStorage.setItem(PUZZLE_KEY, JSON.stringify(sanitized))
    } catch (err) {
      console.warn('Failed to save puzzle progress:', err)
    }
  }
  return sanitized
}
