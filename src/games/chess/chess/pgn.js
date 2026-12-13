import { Chess } from 'chess.js'
import {
  createInitialGameState,
  executeMove,
  findLegalMove,
  getAllLegalMoves,
  isInsufficientMaterial,
  isKingInCheck,
  serializePosition,
  squareToCoords,
  stateToFen,
} from './engine'
import { detectOpening } from './openings'

const STANDARD_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/**
 * Validates a FEN string using chess.js.
 * Returns `{ valid: boolean, error: string | null }`.
 */
export function validateFen(fen) {
  if (typeof fen !== 'string' || !fen.trim()) {
    return { valid: false, error: 'FEN string is empty.' }
  }
  const trimmed = fen.trim()
  try {
    const c = new Chess()
    c.load(trimmed)
    return { valid: true, error: null }
  } catch (err) {
    return {
      valid: false,
      error: err?.message || 'Invalid FEN string.',
    }
  }
}

/**
 * Converts a valid FEN string into an engine.js gameState with stable piece IDs.
 * Returns `{ ok: boolean, state: object | null, error: string | null }`.
 */
export function fenToGameState(fen) {
  const check = validateFen(fen)
  if (!check.valid) {
    return { ok: false, state: null, error: check.error }
  }

  const trimmed = fen.trim()
  const parts = trimmed.split(/\s+/)
  const [placement, turnPart, castlingPart, epPart, halfStr, fullStr] = parts

  const board = Array.from({ length: 8 }, () => Array(8).fill(null))
  const pieceCounters = {}
  const rows = placement.split('/')

  for (let r = 0; r < 8; r++) {
    let c = 0
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') {
        c += parseInt(ch, 10)
      } else {
        const color = ch === ch.toUpperCase() ? 'w' : 'b'
        const type = ch.toLowerCase()
        const key = `${color}-${type}`
        const idx = pieceCounters[key] || 0
        pieceCounters[key] = idx + 1
        board[r][c] = { id: `${key}-${idx}`, type, color }
        c++
      }
    }
  }

  const turn = turnPart === 'b' ? 'b' : 'w'
  const castling = {
    w: {
      k: castlingPart.includes('K'),
      q: castlingPart.includes('Q'),
    },
    b: {
      k: castlingPart.includes('k'),
      q: castlingPart.includes('q'),
    },
  }
  const enPassant = epPart && epPart !== '-' ? squareToCoords(epPart) : null
  const halfMoveClock = Math.max(0, parseInt(halfStr, 10) || 0)
  const fullMoveNumber = Math.max(1, parseInt(fullStr, 10) || 1)

  const inCheck = isKingInCheck(board, turn)
  const posKey = serializePosition(board, turn, castling, enPassant)
  const positionCounts = { [posKey]: 1 }

  const baseState = {
    board,
    turn,
    castling,
    enPassant,
    halfMoveClock,
    fullMoveNumber,
    status: 'playing',
    winner: null,
    inCheck,
    lastMove: null,
    captured: { w: [], b: [] },
    positionCounts,
  }

  const legalMoves = getAllLegalMoves(baseState)
  if (legalMoves.length === 0) {
    if (inCheck) {
      baseState.status = 'checkmate'
      baseState.winner = turn === 'w' ? 'b' : 'w'
    } else {
      baseState.status = 'stalemate'
      baseState.winner = 'draw'
    }
  } else if (halfMoveClock >= 100) {
    baseState.status = 'draw-50'
    baseState.winner = 'draw'
  } else if (isInsufficientMaterial(board)) {
    baseState.status = 'draw-insufficient'
    baseState.winner = 'draw'
  }

  return { ok: true, state: baseState, error: null }
}

export const createGameStateFromFen = fenToGameState

function getResultToken(finalState) {
  if (!finalState || finalState.status === 'playing') return '*'
  if (finalState.winner === 'w') return '1-0'
  if (finalState.winner === 'b') return '0-1'
  return '1/2-1/2'
}

/**
 * Exports a game history array into a clean, standard PGN string.
 */
export function exportPgn(history, meta = {}) {
  if (!Array.isArray(history) || history.length === 0) return ''

  const startState = history[0]
  const finalState = history[history.length - 1]
  const startFen = stateToFen(startState)
  const isStandardStart = startFen === STANDARD_START_FEN

  const opening = isStandardStart ? detectOpening(history) : null
  const result = meta.result || getResultToken(finalState)

  const now = new Date()
  const dateStr =
    meta.date ||
    `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`

  const headers = [
    ['Event', meta.event || 'Play Chess Game'],
    ['Site', meta.site || 'Play Chess'],
    ['Date', dateStr],
    ['Round', meta.round || '-'],
    ['White', meta.white || 'White'],
    ['Black', meta.black || 'Black'],
    ['Result', result],
  ]

  if (meta.whiteElo) headers.push(['WhiteElo', String(meta.whiteElo)])
  if (meta.blackElo) headers.push(['BlackElo', String(meta.blackElo)])
  if (meta.timeControl) headers.push(['TimeControl', String(meta.timeControl)])
  if (opening?.eco) headers.push(['ECO', opening.eco])
  if (opening?.name) headers.push(['Opening', opening.name])

  if (!isStandardStart) {
    headers.push(['SetUp', '1'])
    headers.push(['FEN', startFen])
  }

  const headerText = headers
    .map(([k, v]) => `[${k} "${String(v).replace(/"/g, '\\"')}"]`)
    .join('\n')

  const moveTokens = []
  for (let i = 1; i < history.length; i++) {
    const lm = history[i]?.lastMove
    if (!lm?.san) continue
    if (lm.turn === 'w') {
      moveTokens.push(`${lm.moveNumber}. ${lm.san}`)
    } else {
      if (i === 1) {
        moveTokens.push(`${lm.moveNumber}... ${lm.san}`)
      } else {
        moveTokens.push(lm.san)
      }
    }
  }
  moveTokens.push(result)

  // Wrap move text nicely around ~80 chars per line
  const lines = []
  let currentLine = ''
  for (const token of moveTokens) {
    if (currentLine && currentLine.length + 1 + token.length > 80) {
      lines.push(currentLine)
      currentLine = token
    } else {
      currentLine = currentLine ? `${currentLine} ${token}` : token
    }
  }
  if (currentLine) lines.push(currentLine)

  return `${headerText}\n\n${lines.join('\n')}`
}

/**
 * Imports a PGN string using chess.js and replays all moves through engine.js.
 * Returns `{ ok: boolean, history: object[] | null, headers: object | null, error: string | null }`.
 */
export function importPgn(pgnText) {
  if (typeof pgnText !== 'string' || !pgnText.trim()) {
    return { ok: false, history: null, headers: null, error: 'PGN text is empty.' }
  }

  try {
    const parser = new Chess()
    parser.loadPgn(pgnText.trim())

    const headers = typeof parser.getHeaders === 'function'
      ? parser.getHeaders()
      : (typeof parser.header === 'function' ? parser.header() : {})

    const verboseMoves = parser.history({ verbose: true })

    let initialState
    if (headers?.FEN) {
      const fenRes = fenToGameState(headers.FEN)
      if (!fenRes.ok) {
        return { ok: false, history: null, headers: null, error: `Invalid PGN FEN header: ${fenRes.error}` }
      }
      initialState = fenRes.state
    } else {
      initialState = createInitialGameState()
    }

    const history = [initialState]
    let current = initialState

    for (let i = 0; i < verboseMoves.length; i++) {
      const m = verboseMoves[i]
      const move = findLegalMove(current, m.from, m.to, m.promotion)
      if (!move) {
        return {
          ok: false,
          history: null,
          headers: null,
          error: `Illegal move encountered during PGN replay at ply ${i + 1}: ${m.san}`,
        }
      }
      current = executeMove(current, move, m.promotion || 'q')
      history.push(current)
    }

    // Apply terminal result header if game ended by resignation or draw agreement
    const resultHeader = headers?.Result
    if (current.status === 'playing' && resultHeader && resultHeader !== '*') {
      if (resultHeader === '1-0') {
        history[history.length - 1] = { ...current, status: 'resigned', winner: 'w' }
      } else if (resultHeader === '0-1') {
        history[history.length - 1] = { ...current, status: 'resigned', winner: 'b' }
      } else if (resultHeader === '1/2-1/2') {
        history[history.length - 1] = { ...current, status: 'draw-agreed', winner: 'draw' }
      }
    }

    return { ok: true, history, headers, error: null }
  } catch (err) {
    return {
      ok: false,
      history: null,
      headers: null,
      error: err?.message || 'Could not parse PGN.',
    }
  }
}
