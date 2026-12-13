import { executeMoveFast, getAllLegalMoves } from './engine'

const PIECE_BASE_SCORE = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
}

const MATE_SCORE = 99000

// Piece-Square Tables (from White's perspective, row 0 = rank 8, row 7 = rank 1)
const PST = {
  p: [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5,  5, 10, 25, 25, 10,  5,  5],
    [0,  0,  0, 20, 20,  0,  0,  0],
    [5, -5,-10,  0,  0,-10, -5,  5],
    [5, 10, 10,-20,-20, 10, 10,  5],
    [0,  0,  0,  0,  0,  0,  0,  0],
  ],
  n: [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,  0,  0,  0,  0,-20,-40],
    [-30,  0, 10, 15, 15, 10,  0,-30],
    [-30,  5, 15, 20, 20, 15,  5,-30],
    [-30,  0, 15, 20, 20, 15,  0,-30],
    [-30,  5, 10, 15, 15, 10,  5,-30],
    [-40,-20,  0,  5,  5,  0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50],
  ],
  b: [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5, 10, 10,  5,  0,-10],
    [-10,  5,  5, 10, 10,  5,  5,-10],
    [-10,  0, 10, 10, 10, 10,  0,-10],
    [-10, 10, 10, 10, 10, 10, 10,-10],
    [-10,  5,  0,  0,  0,  0,  5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20],
  ],
  r: [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [5, 10, 10, 10, 10, 10, 10,  5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [0,  0,  0,  5,  5,  0,  0,  0],
  ],
  q: [
    [-20,-10,-10, -5, -5,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5,  5,  5,  5,  0,-10],
    [ -5,  0,  5,  5,  5,  5,  0, -5],
    [  0,  0,  5,  5,  5,  5,  0, -5],
    [-10,  5,  5,  5,  5,  5,  0,-10],
    [-10,  0,  5,  0,  0,  0,  0,-10],
    [-20,-10,-10, -5, -5,-10,-10,-20],
  ],
  k: [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [ 20, 20,  0,  0,  0,  0, 20, 20],
    [ 20, 30, 10,  0,  0, 10, 30, 20],
  ],
  k_endgame: [
    [-50,-40,-30,-20,-20,-30,-40,-50],
    [-30,-20,-10,  0,  0,-10,-20,-30],
    [-30,-10, 20, 30, 30, 20,-10,-30],
    [-30,-10, 30, 40, 40, 30,-10,-30],
    [-30,-10, 30, 40, 40, 30,-10,-30],
    [-30,-10, 20, 30, 30, 20,-10,-30],
    [-30,-30,  0,  0,  0,  0,-30,-30],
    [-50,-30,-30,-30,-30,-30,-30,-50],
  ],
}

/**
 * Evaluates board from White's perspective (+ve = White advantage, -ve = Black advantage).
 */
export function evaluateState(state) {
  if (state.status === 'checkmate') {
    return state.winner === 'w' ? MATE_SCORE : -MATE_SCORE
  }
  if (state.status !== 'playing') {
    return 0
  }

  let total = 0
  let nonPawnMaterial = 0
  const { board } = state

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (!p) continue
      if (p.type !== 'p' && p.type !== 'k') {
        nonPawnMaterial += PIECE_BASE_SCORE[p.type]
      }
    }
  }

  const isEndgame = nonPawnMaterial <= 2600

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (!p) continue
      const base = PIECE_BASE_SCORE[p.type]
      const tableRow = p.color === 'w' ? r : 7 - r
      const tableKey = p.type === 'k' && isEndgame ? 'k_endgame' : p.type
      const positional = PST[tableKey]?.[tableRow]?.[c] || 0
      const value = base + positional
      total += p.color === 'w' ? value : -value
    }
  }

  if (state.inCheck) {
    total += state.turn === 'w' ? -25 : 25
  }

  return total
}

function scoreMoveForOrdering(move) {
  let score = 0
  if (move.captured) {
    // MVV-LVA: Most Valuable Victim - Least Valuable Attacker
    score += 10 * PIECE_BASE_SCORE[move.captured.type] - PIECE_BASE_SCORE[move.piece.type]
  }
  if (move.isPromotion) {
    score += 800
  }
  if (move.isCastle) {
    score += 60
  }
  // Slight central preference for quiet moves
  const centerDist = Math.abs(3.5 - move.to.r) + Math.abs(3.5 - move.to.c)
  score += Math.round((7 - centerDist) * 4)
  return score
}

/**
 * Quiescence search over tactical moves (captures & promotions) to prevent horizon blunders.
 */
function quiesce(state, alpha, beta, maximizingWhite, qDepth) {
  const standPat = evaluateState(state)
  if (qDepth <= 0 || state.status !== 'playing') {
    return standPat
  }

  if (maximizingWhite) {
    if (standPat >= beta) return beta
    if (standPat > alpha) alpha = standPat
  } else {
    if (standPat <= alpha) return alpha
    if (standPat < beta) beta = standPat
  }

  const tacticalMoves = getAllLegalMoves(state).filter(
    (m) => m.captured || m.isPromotion
  )
  if (tacticalMoves.length === 0) return standPat

  tacticalMoves.sort((a, b) => scoreMoveForOrdering(b) - scoreMoveForOrdering(a))

  if (maximizingWhite) {
    let best = standPat
    for (const move of tacticalMoves) {
      const nextState = executeMoveFast(state, move, 'q')
      const score = quiesce(nextState, alpha, beta, false, qDepth - 1)
      if (score > best) best = score
      if (score > alpha) alpha = score
      if (beta <= alpha) break
    }
    return best
  } else {
    let best = standPat
    for (const move of tacticalMoves) {
      const nextState = executeMoveFast(state, move, 'q')
      const score = quiesce(nextState, alpha, beta, true, qDepth - 1)
      if (score < best) best = score
      if (score < beta) beta = score
      if (beta <= alpha) break
    }
    return best
  }
}

function minimax(state, depth, alpha, beta, maximizingWhite, useQuiescence) {
  if (state.status !== 'playing') {
    return evaluateState(state)
  }

  const moves = getAllLegalMoves(state)
  if (moves.length === 0) {
    if (state.inCheck) {
      // Mate-distance scoring: prefer faster mates, delay getting mated
      return state.turn === 'w' ? -(MATE_SCORE + depth) : (MATE_SCORE + depth)
    }
    return 0 // Stalemate
  }

  if (depth === 0) {
    return useQuiescence
      ? quiesce(state, alpha, beta, maximizingWhite, 3)
      : evaluateState(state)
  }

  moves.sort((a, b) => scoreMoveForOrdering(b) - scoreMoveForOrdering(a))

  if (maximizingWhite) {
    let maxEval = -Infinity
    for (const move of moves) {
      const nextState = executeMoveFast(state, move, 'q')
      const ev = minimax(nextState, depth - 1, alpha, beta, false, useQuiescence)
      if (ev > maxEval) maxEval = ev
      if (ev > alpha) alpha = ev
      if (beta <= alpha) break
    }
    return maxEval
  } else {
    let minEval = Infinity
    for (const move of moves) {
      const nextState = executeMoveFast(state, move, 'q')
      const ev = minimax(nextState, depth - 1, alpha, beta, true, useQuiescence)
      if (ev < minEval) minEval = ev
      if (ev < beta) beta = ev
      if (beta <= alpha) break
    }
    return minEval
  }
}

/**
 * Selects the best move for the current turn in `state` based on difficulty ('easy' | 'medium' | 'hard').
 */
export function chooseAIMove(state, difficulty = 'medium') {
  const legalMoves = getAllLegalMoves(state)
  if (legalMoves.length === 0) return null
  if (legalMoves.length === 1) return legalMoves[0]

  // Easy mode: depth 1 with occasional suboptimal randomness
  if (difficulty === 'easy' && Math.random() < 0.3) {
    return legalMoves[Math.floor(Math.random() * legalMoves.length)]
  }

  const depth = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 3
  const useQuiescence = difficulty !== 'easy'
  const isWhite = state.turn === 'w'

  // Order cleanly (tie-break via small random key generated once so sort is valid)
  const ordered = legalMoves
    .map((move) => ({ move, key: scoreMoveForOrdering(move) + Math.random() * 2 }))
    .sort((a, b) => b.key - a.key)
    .map((item) => item.move)

  const scoredMoves = []
  let alpha = -Infinity
  let beta = Infinity

  for (const move of ordered) {
    const nextState = executeMoveFast(state, move, 'q')
    const score = minimax(nextState, depth - 1, alpha, beta, !isWhite, useQuiescence)
    scoredMoves.push({ move, score })

    // Keep alpha-beta bounds pure (no jitter contamination)
    if (isWhite) {
      if (score > alpha) alpha = score
    } else {
      if (score < beta) beta = score
    }
  }

  // Sort by true minimax evaluation
  scoredMoves.sort((a, b) => (isWhite ? b.score - a.score : a.score - b.score))

  // For easy/medium, allow slight variety among nearly-equal top moves without picking blunders
  if (difficulty !== 'hard') {
    const tolerance = difficulty === 'easy' ? 45 : 15
    const topScore = scoredMoves[0].score
    const candidates = scoredMoves.filter(
      (item) => Math.abs(item.score - topScore) <= tolerance
    )
    if (candidates.length > 1) {
      return candidates[Math.floor(Math.random() * candidates.length)].move
    }
  }

  return scoredMoves[0].move
}
