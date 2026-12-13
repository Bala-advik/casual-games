import { PIECE_VALUES } from '../assets/pieces'

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1']

export function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8
}

export function coordsToSquare(r, c) {
  if (!inBounds(r, c)) return null
  return `${FILES[c]}${RANKS[r]}`
}

export function squareToCoords(sq) {
  if (typeof sq !== 'string' || sq.length < 2) return null
  const c = FILES.indexOf(sq[0].toLowerCase())
  const r = RANKS.indexOf(sq[1])
  if (c === -1 || r === -1) return null
  return { r, c }
}

export function createInitialBoard() {
  const backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r']
  const board = Array.from({ length: 8 }, () => Array(8).fill(null))

  for (let c = 0; c < 8; c++) {
    board[0][c] = { id: `b-${backRank[c]}-${c}`, type: backRank[c], color: 'b' }
    board[1][c] = { id: `b-p-${c}`, type: 'p', color: 'b' }
    board[6][c] = { id: `w-p-${c}`, type: 'p', color: 'w' }
    board[7][c] = { id: `w-${backRank[c]}-${c}`, type: backRank[c], color: 'w' }
  }

  return board
}

export function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)))
}

function serializeBoardPlacement(board) {
  const rows = []
  for (let r = 0; r < 8; r++) {
    let empty = 0
    let rowStr = ''
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (!p) {
        empty++
      } else {
        if (empty > 0) {
          rowStr += empty
          empty = 0
        }
        rowStr += p.color === 'w' ? p.type.toUpperCase() : p.type
      }
    }
    if (empty > 0) rowStr += empty
    rows.push(rowStr)
  }
  return rows.join('/')
}

function serializeCastling(castling) {
  if (!castling) return '-'
  return (
    (castling.w?.k ? 'K' : '') +
      (castling.w?.q ? 'Q' : '') +
      (castling.b?.k ? 'k' : '') +
      (castling.b?.q ? 'q' : '') || '-'
  )
}

/**
 * Checks whether the side to move has at least one strictly legal en passant capture.
 * Used so threefold-repetition keys follow FIDE rules.
 */
function hasLegalEnPassantCapture(board, turn, enPassant) {
  if (!enPassant || !inBounds(enPassant.r, enPassant.c)) return false
  const pawnRow = turn === 'w' ? enPassant.r + 1 : enPassant.r - 1
  if (!inBounds(pawnRow, 0)) return false

  const opponent = turn === 'w' ? 'b' : 'w'
  const capturedPawn = board[pawnRow][enPassant.c]
  if (!capturedPawn || capturedPawn.color !== opponent || capturedPawn.type !== 'p') {
    return false
  }

  for (const dc of [-1, 1]) {
    const pc = enPassant.c + dc
    if (!inBounds(pawnRow, pc)) continue
    const pawn = board[pawnRow][pc]
    if (pawn && pawn.color === turn && pawn.type === 'p') {
      const testBoard = applyMoveToBoard(board, {
        from: { r: pawnRow, c: pc },
        to: { r: enPassant.r, c: enPassant.c },
        piece: pawn,
        captured: capturedPawn,
        isEnPassant: true,
        epCapturePos: { r: pawnRow, c: enPassant.c },
      })
      if (!isKingInCheck(testBoard, turn)) {
        return true
      }
    }
  }
  return false
}

/**
 * Serializes position for threefold repetition tracking (FIDE-compliant legal EP key).
 */
export function serializePosition(board, turn, castling, enPassant) {
  const placement = serializeBoardPlacement(board)
  const cStr = serializeCastling(castling)
  const epLegal = hasLegalEnPassantCapture(board, turn, enPassant)
  const epStr = epLegal ? coordsToSquare(enPassant.r, enPassant.c) : '-'
  return `${placement} ${turn} ${cStr} ${epStr}`
}

/**
 * Generates standard 6-field FEN string from a game state.
 */
export function stateToFen(gameState) {
  const { board, turn, castling, enPassant, halfMoveClock, fullMoveNumber } = gameState
  const placement = serializeBoardPlacement(board)
  const cStr = serializeCastling(castling)
  const epStr = enPassant && inBounds(enPassant.r, enPassant.c)
    ? coordsToSquare(enPassant.r, enPassant.c)
    : '-'
  return `${placement} ${turn} ${cStr} ${epStr} ${halfMoveClock || 0} ${fullMoveNumber || 1}`
}

export function createInitialGameState() {
  const board = createInitialBoard()
  const turn = 'w'
  const castling = {
    w: { k: true, q: true },
    b: { k: true, q: true },
  }
  const enPassant = null
  const posKey = serializePosition(board, turn, castling, enPassant)

  return {
    board,
    turn,
    castling,
    enPassant,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    status: 'playing', // 'playing' | 'checkmate' | 'stalemate' | 'draw-50' | 'draw-repetition' | 'draw-insufficient' | 'draw-agreed' | 'timeout' | 'resigned'
    winner: null, // 'w' | 'b' | 'draw' | null
    inCheck: false,
    lastMove: null,
    captured: { w: [], b: [] }, // captured.w = pieces captured BY white (so black pieces)
    positionCounts: { [posKey]: 1 },
  }
}

export function findKing(board, color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (p && p.color === color && p.type === 'k') {
        return { r, c }
      }
    }
  }
  return null
}

/**
 * Checks if square (targetR, targetC) is attacked by any piece of `attackerColor`.
 */
export function isSquareAttacked(board, targetR, targetC, attackerColor) {
  // 1. Pawn attacks
  const pawnFromRow = attackerColor === 'w' ? targetR + 1 : targetR - 1
  for (const dc of [-1, 1]) {
    const pc = targetC + dc
    if (inBounds(pawnFromRow, pc)) {
      const p = board[pawnFromRow][pc]
      if (p && p.color === attackerColor && p.type === 'p') return true
    }
  }

  // 2. Knight attacks
  const knightOffsets = [
    [-2, -1], [-2, 1],
    [-1, -2], [-1, 2],
    [1, -2], [1, 2],
    [2, -1], [2, 1],
  ]
  for (const [dr, dc] of knightOffsets) {
    const nr = targetR + dr
    const nc = targetC + dc
    if (inBounds(nr, nc)) {
      const p = board[nr][nc]
      if (p && p.color === attackerColor && p.type === 'n') return true
    }
  }

  // 3. King attacks (adjacent squares)
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const kr = targetR + dr
      const kc = targetC + dc
      if (inBounds(kr, kc)) {
        const p = board[kr][kc]
        if (p && p.color === attackerColor && p.type === 'k') return true
      }
    }
  }

  // 4. Orthogonal sliding (Rook / Queen)
  const orthoDirs = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
  ]
  for (const [dr, dc] of orthoDirs) {
    let r = targetR + dr
    let c = targetC + dc
    while (inBounds(r, c)) {
      const p = board[r][c]
      if (p) {
        if (p.color === attackerColor && (p.type === 'r' || p.type === 'q')) {
          return true
        }
        break
      }
      r += dr
      c += dc
    }
  }

  // 5. Diagonal sliding (Bishop / Queen)
  const diagDirs = [
    [-1, -1], [-1, 1], [1, -1], [1, 1],
  ]
  for (const [dr, dc] of diagDirs) {
    let r = targetR + dr
    let c = targetC + dc
    while (inBounds(r, c)) {
      const p = board[r][c]
      if (p) {
        if (p.color === attackerColor && (p.type === 'b' || p.type === 'q')) {
          return true
        }
        break
      }
      r += dr
      c += dc
    }
  }

  return false
}

export function isKingInCheck(board, color) {
  const kingPos = findKing(board, color)
  if (!kingPos) return false
  const opponent = color === 'w' ? 'b' : 'w'
  return isSquareAttacked(board, kingPos.r, kingPos.c, opponent)
}

/**
 * Generates pseudo-legal moves for a single square (r, c).
 */
export function getPseudoMovesForSquare(state, r, c) {
  const { board, castling, enPassant } = state
  if (!inBounds(r, c)) return []
  const piece = board[r][c]
  if (!piece) return []

  const { type, color } = piece
  const opponent = color === 'w' ? 'b' : 'w'
  const moves = []

  if (type === 'p') {
    const dir = color === 'w' ? -1 : 1
    const startRow = color === 'w' ? 6 : 1
    const promoRow = color === 'w' ? 0 : 7

    // 1 step forward
    const r1 = r + dir
    if (inBounds(r1, c) && !board[r1][c]) {
      const isPromotion = r1 === promoRow
      moves.push({
        from: { r, c },
        to: { r: r1, c },
        piece,
        captured: null,
        isPromotion,
      })

      // 2 steps forward from starting rank
      const r2 = r + dir * 2
      if (r === startRow && inBounds(r2, c) && !board[r2][c]) {
        moves.push({
          from: { r, c },
          to: { r: r2, c },
          piece,
          captured: null,
          isDoublePawnPush: true,
        })
      }
    }

    // Diagonal captures & En Passant
    for (const dc of [-1, 1]) {
      const nc = c + dc
      if (!inBounds(r1, nc)) continue
      const target = board[r1][nc]
      if (target && target.color === opponent) {
        moves.push({
          from: { r, c },
          to: { r: r1, c: nc },
          piece,
          captured: target,
          isPromotion: r1 === promoRow,
        })
      } else if (
        enPassant &&
        enPassant.r === r1 &&
        enPassant.c === nc
      ) {
        const epCaptured = board[r][nc]
        if (epCaptured && epCaptured.color === opponent && epCaptured.type === 'p') {
          moves.push({
            from: { r, c },
            to: { r: r1, c: nc },
            piece,
            captured: epCaptured,
            isEnPassant: true,
            epCapturePos: { r, c: nc },
          })
        }
      }
    }
  } else if (type === 'n') {
    const offsets = [
      [-2, -1], [-2, 1],
      [-1, -2], [-1, 2],
      [1, -2], [1, 2],
      [2, -1], [2, 1],
    ]
    for (const [dr, dc] of offsets) {
      const nr = r + dr
      const nc = c + dc
      if (!inBounds(nr, nc)) continue
      const target = board[nr][nc]
      if (!target || target.color === opponent) {
        moves.push({
          from: { r, c },
          to: { r: nr, c: nc },
          piece,
          captured: target || null,
        })
      }
    }
  } else if (type === 'b' || type === 'r' || type === 'q') {
    const dirs = []
    if (type === 'b' || type === 'q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1])
    }
    if (type === 'r' || type === 'q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1])
    }
    for (const [dr, dc] of dirs) {
      let nr = r + dr
      let nc = c + dc
      while (inBounds(nr, nc)) {
        const target = board[nr][nc]
        if (!target) {
          moves.push({
            from: { r, c },
            to: { r: nr, c: nc },
            piece,
            captured: null,
          })
        } else {
          if (target.color === opponent) {
            moves.push({
              from: { r, c },
              to: { r: nr, c: nc },
              piece,
              captured: target,
            })
          }
          break
        }
        nr += dr
        nc += dc
      }
    }
  } else if (type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue
        const nr = r + dr
        const nc = c + dc
        if (!inBounds(nr, nc)) continue
        const target = board[nr][nc]
        if (!target || target.color === opponent) {
          moves.push({
            from: { r, c },
            to: { r: nr, c: nc },
            piece,
            captured: target || null,
          })
        }
      }
    }

    // Castling
    const homeRow = color === 'w' ? 7 : 0
    if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, opponent)) {
      // Kingside (O-O)
      if (
        castling?.[color]?.k &&
        !board[homeRow][5] &&
        !board[homeRow][6] &&
        board[homeRow][7]?.type === 'r' &&
        board[homeRow][7]?.color === color &&
        !isSquareAttacked(board, homeRow, 5, opponent) &&
        !isSquareAttacked(board, homeRow, 6, opponent)
      ) {
        moves.push({
          from: { r: homeRow, c: 4 },
          to: { r: homeRow, c: 6 },
          piece,
          captured: null,
          isCastle: 'k',
        })
      }

      // Queenside (O-O-O)
      if (
        castling?.[color]?.q &&
        !board[homeRow][3] &&
        !board[homeRow][2] &&
        !board[homeRow][1] &&
        board[homeRow][0]?.type === 'r' &&
        board[homeRow][0]?.color === color &&
        !isSquareAttacked(board, homeRow, 3, opponent) &&
        !isSquareAttacked(board, homeRow, 2, opponent)
      ) {
        moves.push({
          from: { r: homeRow, c: 4 },
          to: { r: homeRow, c: 2 },
          piece,
          captured: null,
          isCastle: 'q',
        })
      }
    }
  }

  return moves
}

/**
 * Generates Lichess-style premove target squares for a piece at (r, c),
 * ignoring blocking pieces and king-in-check so queued recaptures/responses work smoothly.
 */
export function getPremoveTargets(board, r, c) {
  if (!board || !inBounds(r, c)) return []
  const piece = board[r][c]
  if (!piece) return []

  const { type, color } = piece
  const targets = []
  const pushTarget = (nr, nc, extra = {}) => {
    if (!inBounds(nr, nc)) return
    targets.push({ from: { r, c }, to: { r: nr, c: nc }, piece, ...extra })
  }

  if (type === 'p') {
    const dir = color === 'w' ? -1 : 1
    const startRow = color === 'w' ? 6 : 1
    const promoRow = color === 'w' ? 0 : 7
    const r1 = r + dir
    if (inBounds(r1, c)) {
      const isPromotion = r1 === promoRow
      pushTarget(r1, c, { isPromotion })
      if (r === startRow) pushTarget(r + dir * 2, c)
      for (const dc of [-1, 1]) {
        if (inBounds(r1, c + dc)) pushTarget(r1, c + dc, { isPromotion })
      }
    }
  } else if (type === 'n') {
    const offsets = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ]
    for (const [dr, dc] of offsets) pushTarget(r + dr, c + dc)
  } else if (type === 'b' || type === 'r' || type === 'q') {
    const dirs = []
    if (type === 'b' || type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1])
    if (type === 'r' || type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1])
    for (const [dr, dc] of dirs) {
      let nr = r + dr
      let nc = c + dc
      while (inBounds(nr, nc)) {
        pushTarget(nr, nc)
        nr += dr
        nc += dc
      }
    }
  } else if (type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue
        pushTarget(r + dr, c + dc)
      }
    }
    const homeRow = color === 'w' ? 7 : 0
    if (r === homeRow && c === 4) {
      pushTarget(homeRow, 6, { isCastle: 'k' })
      pushTarget(homeRow, 2, { isCastle: 'q' })
    }
  }

  return targets
}

/**
 * Applies a move onto a cloned board to test legality (does not compute full state metadata).
 */
export function applyMoveToBoard(board, move, promotionType = 'q') {
  const next = cloneBoard(board)
  const { from, to, piece, isEnPassant, epCapturePos, isCastle, isPromotion } = move

  next[from.r][from.c] = null

  if (isEnPassant && epCapturePos) {
    next[epCapturePos.r][epCapturePos.c] = null
  }

  if (isCastle === 'k') {
    next[from.r][5] = next[from.r][7]
    next[from.r][7] = null
  } else if (isCastle === 'q') {
    next[from.r][3] = next[from.r][0]
    next[from.r][0] = null
  }

  const finalType = isPromotion ? (move.promotion || promotionType || 'q') : piece.type
  next[to.r][to.c] = { id: piece.id, type: finalType, color: piece.color }

  return next
}

/**
 * Returns strictly legal moves for a specific square.
 */
export function getLegalMovesForSquare(state, r, c) {
  if (!inBounds(r, c)) return []
  const piece = state.board[r][c]
  if (!piece || piece.color !== state.turn) return []

  const pseudo = getPseudoMovesForSquare(state, r, c)
  return pseudo.filter((move) => {
    const nextBoard = applyMoveToBoard(state.board, move)
    return !isKingInCheck(nextBoard, piece.color)
  })
}

/**
 * Returns all strictly legal moves for the active player (`state.turn`).
 */
export function getAllLegalMoves(state) {
  const moves = []
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c]
      if (p && p.color === state.turn) {
        moves.push(...getLegalMovesForSquare(state, r, c))
      }
    }
  }
  return moves
}

/**
 * Finds a strictly legal move from `fromSq` to `toSq` (accepts square strings like 'e2' or {r, c} coords).
 */
export function findLegalMove(state, fromSq, toSq, promo) {
  const from = typeof fromSq === 'string' ? squareToCoords(fromSq) : fromSq
  const to = typeof toSq === 'string' ? squareToCoords(toSq) : toSq
  if (!from || !to || !inBounds(from.r, from.c) || !inBounds(to.r, to.c)) return null

  const legals = getLegalMovesForSquare(state, from.r, from.c)
  const move = legals.find((m) => m.to.r === to.r && m.to.c === to.c)
  if (!move) return null

  if (move.isPromotion && promo) {
    const cleanPromo = String(promo).toLowerCase()
    if (['q', 'r', 'b', 'n'].includes(cleanPromo)) {
      return { ...move, promotion: cleanPromo }
    }
  }
  return move
}

/**
 * Executes a UCI move string (e.g. "e2e4", "e7e8q") on `state` and returns the next state, or null if illegal.
 */
export function applyUciMove(state, uci) {
  if (!state || typeof uci !== 'string' || uci.length < 4) return null
  const fromSq = uci.slice(0, 2)
  const toSq = uci.slice(2, 4)
  const promo = uci[4] ? uci[4].toLowerCase() : 'q'
  const move = findLegalMove(state, fromSq, toSq, promo)
  if (!move) return null
  return executeMove(state, move, move.isPromotion ? promo : 'q')
}

/**
 * Checks if remaining material on the board is insufficient for either side to force checkmate.
 * Handles K vs K, K+N vs K, K+B vs K, and any number of bishops all on the same square color.
 */
export function isInsufficientMaterial(board) {
  const pieces = []
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (p && p.type !== 'k') {
        pieces.push({ ...p, r, c })
      }
    }
  }

  // K vs K
  if (pieces.length === 0) return true

  // K + single minor piece vs K
  if (pieces.length === 1) {
    const t = pieces[0].type
    if (t === 'n' || t === 'b') return true
    return false
  }

  // All remaining non-king pieces are bishops on the same square color
  if (pieces.every((p) => p.type === 'b')) {
    const firstSqColor = (pieces[0].r + pieces[0].c) % 2
    if (pieces.every((p) => (p.r + p.c) % 2 === firstSqColor)) {
      return true
    }
  }

  return false
}

/**
 * Checks whether a draw can be claimed under threefold repetition or the 50-move rule.
 */
export function canClaimDraw(state) {
  if (!state) return { canClaim: false, reason: null }
  if ((state.halfMoveClock || 0) >= 100) {
    return { canClaim: true, reason: '50-move' }
  }
  const key = serializePosition(state.board, state.turn, state.castling, state.enPassant)
  if ((state.positionCounts?.[key] || 0) >= 3) {
    return { canClaim: true, reason: 'repetition' }
  }
  return { canClaim: false, reason: null }
}

/**
 * Pure state transition helpers for game conclusion states.
 */
export function createDrawAgreedState(state) {
  return {
    ...state,
    status: 'draw-agreed',
    winner: 'draw',
  }
}

export function createResignedState(state, resigningColor) {
  return {
    ...state,
    status: 'resigned',
    winner: resigningColor === 'w' ? 'b' : 'w',
  }
}

export function createTimeoutState(state, timedOutColor) {
  return {
    ...state,
    status: 'timeout',
    winner: timedOutColor === 'w' ? 'b' : 'w',
  }
}

/**
 * Formats a move into Standard Algebraic Notation (SAN).
 */
export function formatMoveSAN(state, move, allLegalMovesBefore, nextBoard, nextInCheck, isCheckmate) {
  if (move.isCastle === 'k') {
    return isCheckmate ? 'O-O#' : nextInCheck ? 'O-O+' : 'O-O'
  }
  if (move.isCastle === 'q') {
    return isCheckmate ? 'O-O-O#' : nextInCheck ? 'O-O-O+' : 'O-O-O'
  }

  const { from, to, piece, captured, isPromotion } = move
  const destSq = coordsToSquare(to.r, to.c)
  const promoType = (move.promotion || 'q').toUpperCase()

  let san = ''
  if (piece.type === 'p') {
    if (captured) {
      san += `${FILES[from.c]}x${destSq}`
    } else {
      san += destSq
    }
    if (isPromotion) {
      san += `=${promoType}`
    }
  } else {
    san += piece.type.toUpperCase()

    // Disambiguation if another identical piece can move to the same square
    const ambiguous = allLegalMovesBefore.filter(
      (m) =>
        m.piece.type === piece.type &&
        m.to.r === to.r &&
        m.to.c === to.c &&
        (m.from.r !== from.r || m.from.c !== from.c)
    )

    if (ambiguous.length > 0) {
      const sameFile = ambiguous.some((m) => m.from.c === from.c)
      const sameRank = ambiguous.some((m) => m.from.r === from.r)
      if (!sameFile) {
        san += FILES[from.c]
      } else if (!sameRank) {
        san += RANKS[from.r]
      } else {
        san += coordsToSquare(from.r, from.c)
      }
    }

    if (captured) {
      san += 'x'
    }
    san += destSq
  }

  if (isCheckmate) {
    san += '#'
  } else if (nextInCheck) {
    san += '+'
  }

  return san
}

function computeNextCastling(castling, from, to, piece, captured) {
  const nextCastling = {
    w: { ...castling.w },
    b: { ...castling.b },
  }

  if (piece.type === 'k') {
    nextCastling[piece.color].k = false
    nextCastling[piece.color].q = false
  }
  if (piece.type === 'r') {
    if (from.r === 7 && from.c === 0) nextCastling.w.q = false
    if (from.r === 7 && from.c === 7) nextCastling.w.k = false
    if (from.r === 0 && from.c === 0) nextCastling.b.q = false
    if (from.r === 0 && from.c === 7) nextCastling.b.k = false
  }
  if (captured && captured.type === 'r') {
    if (to.r === 7 && to.c === 0) nextCastling.w.q = false
    if (to.r === 7 && to.c === 7) nextCastling.w.k = false
    if (to.r === 0 && to.c === 0) nextCastling.b.q = false
    if (to.r === 0 && to.c === 7) nextCastling.b.k = false
  }

  return nextCastling
}

/**
 * Lightweight move execution for search trees (minimax/quiescence).
 * Skips SAN formatting, captured arrays, and repetition history map cloning.
 */
export function executeMoveFast(state, move, promotionChoice = 'q') {
  const finalMove = move.isPromotion
    ? { ...move, promotion: move.promotion || promotionChoice }
    : move

  const nextBoard = applyMoveToBoard(state.board, finalMove, promotionChoice)
  const nextTurn = state.turn === 'w' ? 'b' : 'w'
  const nextCastling = computeNextCastling(
    state.castling,
    finalMove.from,
    finalMove.to,
    finalMove.piece,
    finalMove.captured
  )

  const nextEnPassant = finalMove.isDoublePawnPush
    ? { r: (finalMove.from.r + finalMove.to.r) / 2, c: finalMove.from.c }
    : null

  const nextHalfMoveClock =
    finalMove.piece.type === 'p' || finalMove.captured ? 0 : (state.halfMoveClock || 0) + 1

  const nextInCheck = isKingInCheck(nextBoard, nextTurn)

  return {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEnPassant,
    halfMoveClock: nextHalfMoveClock,
    fullMoveNumber: state.turn === 'b' ? (state.fullMoveNumber || 1) + 1 : (state.fullMoveNumber || 1),
    status: nextHalfMoveClock >= 100 || isInsufficientMaterial(nextBoard) ? 'draw-50' : 'playing',
    winner: nextHalfMoveClock >= 100 || isInsufficientMaterial(nextBoard) ? 'draw' : null,
    inCheck: nextInCheck,
  }
}

/**
 * Executes a verified legal move and returns the next complete immutable game state.
 */
export function executeMove(state, move, promotionChoice = 'q') {
  const allLegalMovesBefore = getAllLegalMoves(state)
  const finalMove = {
    ...move,
    promotion: move.isPromotion ? (move.promotion || promotionChoice) : undefined,
  }

  const nextBoard = applyMoveToBoard(state.board, finalMove, promotionChoice)
  const nextTurn = state.turn === 'w' ? 'b' : 'w'
  const { from, to, piece, captured } = finalMove

  const nextCastling = computeNextCastling(state.castling, from, to, piece, captured)

  // Update En Passant square
  let nextEnPassant = null
  if (finalMove.isDoublePawnPush) {
    nextEnPassant = {
      r: (from.r + to.r) / 2,
      c: from.c,
    }
  }

  // Update captured pieces
  const nextCaptured = {
    w: [...state.captured.w],
    b: [...state.captured.b],
  }
  if (captured) {
    nextCaptured[piece.color].push(captured)
    nextCaptured[piece.color].sort(
      (a, b) => PIECE_VALUES[b.type] - PIECE_VALUES[a.type]
    )
  }

  // Halfmove clock & Fullmove number
  const nextHalfMoveClock =
    piece.type === 'p' || captured ? 0 : state.halfMoveClock + 1
  const nextFullMoveNumber =
    state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber

  // Position repetition key
  const posKey = serializePosition(nextBoard, nextTurn, nextCastling, nextEnPassant)
  const nextPositionCounts = {
    ...(state.positionCounts || {}),
    [posKey]: ((state.positionCounts && state.positionCounts[posKey]) || 0) + 1,
  }

  const nextInCheck = isKingInCheck(nextBoard, nextTurn)

  const tempNextState = {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEnPassant,
  }
  const opponentLegalMoves = getAllLegalMoves(tempNextState)

  let status = 'playing'
  let winner = null

  if (opponentLegalMoves.length === 0) {
    if (nextInCheck) {
      status = 'checkmate'
      winner = state.turn
    } else {
      status = 'stalemate'
      winner = 'draw'
    }
  } else if (nextPositionCounts[posKey] >= 3) {
    status = 'draw-repetition'
    winner = 'draw'
  } else if (nextHalfMoveClock >= 100) {
    status = 'draw-50'
    winner = 'draw'
  } else if (isInsufficientMaterial(nextBoard)) {
    status = 'draw-insufficient'
    winner = 'draw'
  }

  const san = formatMoveSAN(
    state,
    finalMove,
    allLegalMovesBefore,
    nextBoard,
    nextInCheck,
    status === 'checkmate'
  )

  return {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEnPassant,
    halfMoveClock: nextHalfMoveClock,
    fullMoveNumber: nextFullMoveNumber,
    status,
    winner,
    inCheck: nextInCheck,
    lastMove: {
      ...finalMove,
      san,
      turn: state.turn,
      moveNumber: state.fullMoveNumber,
    },
    captured: nextCaptured,
    positionCounts: nextPositionCounts,
  }
}

/**
 * Calculates material advantage for both sides based on remaining pieces on the board.
 */
export function calculateMaterialAdvantage(board) {
  let whiteScore = 0
  let blackScore = 0
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (!p) continue
      if (p.color === 'w') whiteScore += PIECE_VALUES[p.type]
      else blackScore += PIECE_VALUES[p.type]
    }
  }
  return {
    w: Math.max(0, whiteScore - blackScore),
    b: Math.max(0, blackScore - whiteScore),
  }
}
