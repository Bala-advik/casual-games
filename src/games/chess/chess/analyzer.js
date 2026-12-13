import { Chess } from 'chess.js'
import { isSquareAttacked, stateToFen } from './engine'
import { isBookPosition } from './openings'
import { analyzePosition } from './stockfish'

export const MOVE_BADGES = {
  book: {
    label: 'Book',
    icon: '📖',
    symbol: '📖',
    color: 'text-amber-300 bg-amber-950/60 border-amber-500/40',
    description: 'Standard opening theory.',
  },
  brilliant: {
    label: 'Brilliant',
    icon: '💎',
    symbol: '!!',
    color: 'text-cyan-400 bg-cyan-950/60 border-cyan-500/40',
    description: 'A brilliant tactical sacrifice or decisive find!',
  },
  best: {
    label: 'Best',
    icon: '🌟',
    symbol: '★',
    color: 'text-emerald-400 bg-emerald-950/60 border-emerald-500/40',
    description: 'The optimal move found by Stockfish.',
  },
  great: {
    label: 'Excellent',
    icon: '🎯',
    symbol: '!',
    color: 'text-teal-400 bg-teal-950/60 border-teal-500/40',
    description: 'A strong move maintaining the advantage.',
  },
  good: {
    label: 'Good',
    icon: '👍',
    symbol: '✓',
    color: 'text-blue-400 bg-blue-950/60 border-blue-500/40',
    description: 'A solid and reasonable move.',
  },
  inaccuracy: {
    label: 'Inaccuracy',
    icon: '⚠️',
    symbol: '?!',
    color: 'text-yellow-400 bg-yellow-950/60 border-yellow-500/40',
    description: 'A slight slip that gave away some advantage.',
  },
  mistake: {
    label: 'Mistake',
    icon: '❓',
    symbol: '?',
    color: 'text-orange-400 bg-orange-950/60 border-orange-500/40',
    description: 'A noticeable mistake that weakened the position.',
  },
  missed_win: {
    label: 'Missed Win',
    icon: '⚡',
    symbol: '✗',
    color: 'text-rose-400 bg-rose-950/60 border-rose-500/40',
    description: 'Missed a forced checkmate or decisive winning line.',
  },
  blunder: {
    label: 'Blunder',
    icon: '❌',
    symbol: '??',
    color: 'text-red-400 bg-red-950/60 border-red-500/40',
    description: 'A serious blunder that swung the game.',
  },
}

const PIECE_WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const STANDARD_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/**
 * Generates standard FEN from our board structure (canonical alias to engine.stateToFen).
 */
export const generateFenFromBoard = stateToFen

/**
 * Calculates White's win probability (0 - 100) from White-relative pawn evaluation.
 * Uses the Lichess sigmoid curve.
 */
export function winProbability(evalPawns, mate = null) {
  if (mate !== null && mate !== undefined) {
    if (mate > 0) return 100
    if (mate < 0) return 0
  }
  const clamped = Math.max(-20, Math.min(20, Number(evalPawns) || 0))
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped * 100)) - 1)
}

function moverWinProbability(evalPawns, mate, color) {
  const whiteWp = winProbability(evalPawns, mate)
  return color === 'w' ? whiteWp : 100 - whiteWp
}

/**
 * Computes Lichess-style per-move accuracy (0 - 100) from win probability drop.
 */
function computeMoveAccuracy(winProbLoss) {
  if (winProbLoss <= 0.5) return 100
  const raw = 103.1668 * Math.exp(-0.04354 * winProbLoss) - 3.1669
  return Math.max(0, Math.min(100, Math.round(raw * 10) / 10))
}

/**
 * Converts UCI string (e.g. "e2e4") into SAN (e.g. "e4") for a given FEN.
 */
export function uciToSan(fen, uci) {
  if (!uci || uci.length < 4) return null
  try {
    const c = new Chess(fen)
    const from = uci.slice(0, 2)
    const to = uci.slice(2, 4)
    const promotion = uci[4] || undefined
    const m = c.move({ from, to, promotion })
    return m ? m.san : null
  } catch {
    return null
  }
}

/**
 * Heuristic check for whether a move sacrifices material onto an attacked square.
 */
function isTacticalSacrifice(stateAfter, lastMove) {
  if (!stateAfter?.board || !lastMove?.piece || !lastMove?.to) return false
  const movedType = lastMove.piece.type
  if (movedType === 'k' || movedType === 'p') return false

  const movedVal = PIECE_WORTH[movedType] || 0
  const capturedVal = lastMove.captured ? (PIECE_WORTH[lastMove.captured.type] || 0) : 0
  if (capturedVal >= movedVal) return false

  const opponent = lastMove.piece.color === 'w' ? 'b' : 'w'
  const attackedByOpponent = isSquareAttacked(
    stateAfter.board,
    lastMove.to.r,
    lastMove.to.c,
    opponent
  )
  return attackedByOpponent
}

/**
 * Classifies a move based on White-normalized evaluations, win-probability loss,
 * book status, mate transitions, and tactical sacrifice detection.
 */
export function classifyMove({
  evalBefore = 0,
  evalAfter = 0,
  mateBefore = null,
  mateAfter = null,
  color = 'w',
  playedUci = null,
  bestUci = null,
  isBook = false,
  isSacrifice = false,
  isCheckmateDelivered = false,
  plyIndex = 0,
}) {
  if (isCheckmateDelivered) return 'best'

  const winBefore = moverWinProbability(evalBefore, mateBefore, color)
  const winAfter = moverWinProbability(evalAfter, mateAfter, color)
  const winLoss = Math.max(0, winBefore - winAfter)

  if (isBook && winLoss <= 12) {
    return 'book'
  }

  const isBestMatch = Boolean(bestUci && playedUci && bestUci === playedUci)
  const cpLoss = color === 'w' ? (evalBefore - evalAfter) : (evalAfter - evalBefore)

  // Brilliant: best/near-best tactical sacrifice in a non-trivial position
  if (
    isSacrifice &&
    plyIndex >= 6 &&
    (isBestMatch || winLoss <= 1.5) &&
    winAfter >= 55 &&
    winBefore < 94
  ) {
    return 'brilliant'
  }

  if (isBestMatch) {
    return 'best'
  }

  // Missed Win: threw away a forced mate or decisive winning edge into equality/worse
  const hadMateForMover =
    mateBefore !== null &&
    mateBefore !== 0 &&
    ((color === 'w' && mateBefore > 0) || (color === 'b' && mateBefore < 0))
  const keptMateForMover =
    mateAfter !== null &&
    mateAfter !== 0 &&
    ((color === 'w' && mateAfter > 0) || (color === 'b' && mateAfter < 0))

  if (hadMateForMover && !keptMateForMover && winAfter < 75) {
    return 'missed_win'
  }
  if (winBefore >= 84 && winAfter <= 60 && cpLoss >= 2.2) {
    return 'missed_win'
  }

  if (winLoss <= 2.0) return 'best'
  if (winLoss <= 5.0) return 'great'
  if (winLoss <= 10.0) return 'good'
  if (winLoss <= 18.0) return 'inaccuracy'
  if (winLoss <= 30.0) return 'mistake'
  return 'blunder'
}

/**
 * Evaluates a single history state cleanly (handling terminal checkmate/draw without Stockfish).
 */
async function evaluateHistoryState(state, { depth, signal }) {
  if (state.status === 'checkmate') {
    const whiteWon = state.winner === 'w'
    return {
      scoreCp: whiteWon ? 100 : -100,
      mate: 0,
      bestMove: null,
      pv: [],
      depth: 0,
      terminal: true,
    }
  }
  if (
    state.status === 'stalemate' ||
    state.status === 'draw-50' ||
    state.status === 'draw-repetition' ||
    state.status === 'draw-insufficient' ||
    state.status === 'draw-agreed'
  ) {
    return {
      scoreCp: 0,
      mate: null,
      bestMove: null,
      pv: [],
      depth: 0,
      terminal: true,
    }
  }

  const fen = state.fen || stateToFen(state)
  return analyzePosition(fen, { depth, signal, isReview: true })
}

/**
 * Evaluates an entire game history (1 Stockfish search per position -> 2x faster)
 * and generates move-by-move feedback.
 *
 * Returns `moveAnalyses[]` (100% backward-compatible).
 * Accepts optional 3rd parameter `{ signal, depth }` or an `AbortSignal` directly.
 */
export async function analyzeGameHistory(historyStates, onProgress, optionsOrSignal = {}) {
  const opts =
    optionsOrSignal && typeof optionsOrSignal.aborted === 'boolean'
      ? { signal: optionsOrSignal }
      : (optionsOrSignal || {})
  const { signal = null, depth = 10 } = opts

  const total = (historyStates?.length || 0) - 1
  if (total <= 0) return []

  const checkAborted = () => {
    if (signal?.aborted) {
      const err = new Error('Game analysis aborted')
      err.name = 'AbortError'
      throw err
    }
  }

  checkAborted()

  // Evaluate each position once: positionEvals[0..total]
  const positionEvals = new Array(total + 1).fill(null)

  // Ply 0 baseline
  positionEvals[0] =
    (await evaluateHistoryState(historyStates[0], { depth, signal })) || {
      scoreCp: 0.2,
      mate: null,
      bestMove: null,
      pv: [],
      depth: 0,
    }
  checkAborted()

  const results = []
  const sansSoFar = []
  const isStandardStart =
    (historyStates[0]?.fen || stateToFen(historyStates[0])) === STANDARD_START_FEN

  for (let i = 1; i <= total; i++) {
    checkAborted()

    const stateBefore = historyStates[i - 1]
    const stateAfter = historyStates[i]
    const lastMove = stateAfter.lastMove
    if (!lastMove) continue

    const { from, to, piece, san, promotion } = lastMove
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
    const ranks = ['8', '7', '6', '5', '4', '3', '2', '1']
    const fromSq = `${files[from.c]}${ranks[from.r]}`
    const toSq = `${files[to.c]}${ranks[to.r]}`
    const uciMove = `${fromSq}${toSq}${promotion || ''}`

    const fenBefore = stateBefore.fen || stateToFen(stateBefore)

    const evalObjAfter =
      (await evaluateHistoryState(stateAfter, { depth, signal })) || {
        scoreCp: positionEvals[i - 1]?.scoreCp ?? 0,
        mate: null,
        bestMove: null,
        pv: [],
        depth: 0,
      }
    checkAborted()
    positionEvals[i] = evalObjAfter

    const evalObjBefore = positionEvals[i - 1]
    const bestUci = evalObjBefore?.bestMove || null

    const mateBefore = evalObjBefore?.mate ?? null
    const evalBefore =
      mateBefore !== null && mateBefore !== 0
        ? (mateBefore > 0 ? 15 : -15)
        : (evalObjBefore?.scoreCp ?? 0.2)

    const isCheckmateDelivered = stateAfter.status === 'checkmate' && stateAfter.winner === piece.color
    const mateAfter = isCheckmateDelivered ? 0 : (evalObjAfter?.mate ?? null)
    const evalAfter = isCheckmateDelivered
      ? (piece.color === 'w' ? 15 : -15)
      : (mateAfter !== null && mateAfter !== 0
          ? (mateAfter > 0 ? 15 : -15)
          : (evalObjAfter?.scoreCp ?? evalBefore))

    sansSoFar.push(san)
    const isBook = isStandardStart && i <= 14 && isBookPosition(sansSoFar)
    const isSacrifice = isTacticalSacrifice(stateAfter, lastMove)

    const classification = classifyMove({
      evalBefore,
      evalAfter,
      mateBefore,
      mateAfter,
      color: piece.color,
      playedUci: uciMove,
      bestUci,
      isBook,
      isSacrifice,
      isCheckmateDelivered,
      plyIndex: i,
    })

    const winProbBefore = Math.round(moverWinProbability(evalBefore, mateBefore, piece.color) * 10) / 10
    const winProbAfter = Math.round(moverWinProbability(evalAfter, mateAfter, piece.color) * 10) / 10
    const winProbLoss = Math.max(0, winProbBefore - winProbAfter)
    const moveAccuracy =
      classification === 'book' || classification === 'brilliant' || classification === 'best'
        ? (winProbLoss <= 1 ? 100 : computeMoveAccuracy(winProbLoss))
        : computeMoveAccuracy(winProbLoss)

    const bestSan = uciToSan(fenBefore, bestUci) || bestUci
    const rawCpLoss = piece.color === 'w' ? (evalBefore - evalAfter) : (evalAfter - evalBefore)
    const cpLoss = Math.round(Math.max(0, rawCpLoss) * 100) / 100

    let suggestionText
    if (classification === 'book') {
      suggestionText = `${san} follows established opening theory.`
    } else if (classification === 'brilliant') {
      suggestionText = `Brilliant! ${san} is an inspired tactical resource!`
    } else if (classification === 'best') {
      suggestionText = isCheckmateDelivered
        ? `Checkmate! ${san} finishes the game cleanly.`
        : `Excellent! ${san} was the strongest move in this position.`
    } else if (classification === 'great' || classification === 'good') {
      suggestionText = `Solid play with ${san}.${bestSan && bestSan !== san ? ` Engine slightly preferred ${bestSan}.` : ''}`
    } else if (classification === 'missed_win') {
      suggestionText = `Missed win! ${bestSan || 'Another line'} kept a decisive advantage instead of ${san}.`
    } else {
      const betterWord = classification === 'blunder' ? 'Crucially, better was' : 'Better was'
      suggestionText = `You played ${san} (${MOVE_BADGES[classification].label}). ${betterWord} ${bestSan || 'another option'}.`
    }

    results.push({
      plyIndex: i,
      moveNumber: Math.ceil(i / 2),
      color: piece.color,
      san,
      playedUci: uciMove,
      fromSquare: fromSq,
      toSquare: toSq,
      bestUci,
      bestSan,
      bestFromSquare: bestUci ? bestUci.slice(0, 2) : null,
      bestToSquare: bestUci ? bestUci.slice(2, 4) : null,
      evalBefore: Math.round(evalBefore * 100) / 100,
      evalAfter: Math.round(evalAfter * 100) / 100,
      mateBefore,
      mateAfter,
      cpLoss,
      winProbBefore,
      winProbAfter,
      moveAccuracy,
      classification,
      suggestionText,
    })

    if (onProgress) {
      onProgress(i, total)
    }
  }

  return results
}

/**
 * Computes overall game accuracy percentage (0 - 100%) for White and Black.
 */
export function calculateAccuracy(analyzedMoves) {
  if (!Array.isArray(analyzedMoves) || analyzedMoves.length === 0) {
    return { w: 100, b: 100 }
  }

  const whiteScores = []
  const blackScores = []

  const fallbackWeights = {
    book: 100,
    brilliant: 100,
    best: 100,
    great: 92,
    good: 80,
    inaccuracy: 58,
    mistake: 35,
    missed_win: 25,
    blunder: 5,
  }

  for (const m of analyzedMoves) {
    const score =
      typeof m.moveAccuracy === 'number'
        ? m.moveAccuracy
        : (fallbackWeights[m.classification] ?? 70)
    if (m.color === 'w') whiteScores.push(score)
    else blackScores.push(score)
  }

  const avg = (arr) =>
    arr.length === 0 ? 100 : Math.round(arr.reduce((a, b) => a + b, 0) / arr.length)

  return {
    w: avg(whiteScores),
    b: avg(blackScores),
  }
}

/**
 * Estimates human Elo performance rating based on move accuracy percentage.
 */
export function estimatePerformanceRating(accuracyPct) {
  if (accuracyPct >= 98) return 2700
  if (accuracyPct >= 95) return 2300 + Math.round((accuracyPct - 95) * 130)
  if (accuracyPct >= 90) return 1900 + Math.round((accuracyPct - 90) * 80)
  if (accuracyPct >= 80) return 1450 + Math.round((accuracyPct - 80) * 45)
  if (accuracyPct >= 70) return 1100 + Math.round((accuracyPct - 70) * 35)
  if (accuracyPct >= 60) return 800 + Math.round((accuracyPct - 60) * 30)
  if (accuracyPct >= 50) return 550 + Math.round((accuracyPct - 50) * 25)
  return Math.max(350, Math.round(accuracyPct * 11))
}

function emptyCounts() {
  return {
    book: 0,
    brilliant: 0,
    best: 0,
    great: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    missed_win: 0,
    blunder: 0,
  }
}

/**
 * Summarizes a `moveAnalyses[]` array into accuracy, per-color badge counts,
 * rating estimates, and an eval timeline for the interactive SVG sparkline chart.
 */
export function summarizeGameAnalysis(moveAnalyses = []) {
  const accuracy = calculateAccuracy(moveAnalyses)
  const counts = { w: emptyCounts(), b: emptyCounts() }
  const evalTimeline = []

  if (Array.isArray(moveAnalyses) && moveAnalyses.length > 0) {
    const first = moveAnalyses[0]
    evalTimeline.push({
      ply: 0,
      evalCp: typeof first.evalBefore === 'number' ? first.evalBefore : 0.2,
      mate: first.mateBefore ?? null,
      san: null,
      classification: null,
      color: null,
    })

    for (const m of moveAnalyses) {
      const bucket = counts[m.color]
      if (bucket && m.classification in bucket) {
        bucket[m.classification]++
      }
      evalTimeline.push({
        ply: m.plyIndex,
        evalCp: typeof m.evalAfter === 'number' ? m.evalAfter : 0,
        mate: m.mateAfter ?? null,
        san: m.san || null,
        classification: m.classification || null,
        color: m.color || null,
      })
    }
  }

  return {
    accuracy,
    ratingEstimate: {
      w: estimatePerformanceRating(accuracy.w),
      b: estimatePerformanceRating(accuracy.b),
    },
    counts,
    evalTimeline,
  }
}
