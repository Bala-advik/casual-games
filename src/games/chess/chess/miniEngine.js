const MINI_PIECE_VALUES = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
}

const ALL_FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

export function getMiniFiles(size) {
  return ALL_FILES.slice(0, size)
}

export function getMiniRanks(size) {
  return Array.from({ length: size }, (_, idx) => String(size - idx))
}

export function miniInBounds(r, c, size) {
  return r >= 0 && r < size && c >= 0 && c < size
}

export function miniCoordsToSquare(r, c, size) {
  if (!miniInBounds(r, c, size)) return null
  return `${ALL_FILES[c]}${size - r}`
}

export function miniSquareToCoords(sq, size) {
  if (typeof sq !== 'string' || sq.length < 2) return null
  const c = ALL_FILES.indexOf(sq[0].toLowerCase())
  const rankNum = Number(sq[1])
  if (c === -1 || c >= size || !Number.isInteger(rankNum) || rankNum < 1 || rankNum > size) {
    return null
  }
  const r = size - rankNum
  return { r, c }
}

export function cloneMiniBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)))
}

export function findMiniKing(board, color) {
  const size = board.length
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const p = board[r][c]
      if (p && p.color === color && p.type === 'k') {
        return { r, c }
      }
    }
  }
  return null
}

/**
 * Checks whether (targetR, targetC) is attacked by `attackerColor` on an N×N board.
 */
export function isMiniSquareAttacked(board, targetR, targetC, attackerColor) {
  const size = board.length

  // 1. Pawn attacks
  const pawnFromRow = attackerColor === 'w' ? targetR + 1 : targetR - 1
  for (const dc of [-1, 1]) {
    const pc = targetC + dc
    if (miniInBounds(pawnFromRow, pc, size)) {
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
    if (miniInBounds(nr, nc, size)) {
      const p = board[nr][nc]
      if (p && p.color === attackerColor && p.type === 'n') return true
    }
  }

  // 3. King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const kr = targetR + dr
      const kc = targetC + dc
      if (miniInBounds(kr, kc, size)) {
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
    while (miniInBounds(r, c, size)) {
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
    while (miniInBounds(r, c, size)) {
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

export function isMiniKingInCheck(board, color) {
  const king = findMiniKing(board, color)
  if (!king) return false
  const opponent = color === 'w' ? 'b' : 'w'
  return isMiniSquareAttacked(board, king.r, king.c, opponent)
}

function applyMiniMoveToBoard(board, move, promotionChoice = 'q') {
  const next = cloneMiniBoard(board)
  const piece = next[move.from.r][move.from.c]
  next[move.from.r][move.from.c] = null
  if (!piece) return next

  if (move.isPromotion) {
    next[move.to.r][move.to.c] = {
      ...piece,
      type: promotionChoice || 'q',
    }
  } else {
    next[move.to.r][move.to.c] = piece
  }
  return next
}

function generatePseudoLegalMoves(board, r, c) {
  const size = board.length
  const piece = board[r][c]
  if (!piece) return []

  const moves = []
  const { color, type } = piece
  const opponent = color === 'w' ? 'b' : 'w'

  if (type === 'p') {
    const dir = color === 'w' ? -1 : 1
    const promoRow = color === 'w' ? 0 : size - 1
    const nr = r + dir

    // Single step forward
    if (miniInBounds(nr, c, size) && !board[nr][c]) {
      moves.push({
        from: { r, c },
        to: { r: nr, c },
        piece,
        captured: null,
        isPromotion: nr === promoRow,
      })
    }

    // Diagonal captures
    for (const dc of [-1, 1]) {
      const nc = c + dc
      if (miniInBounds(nr, nc, size)) {
        const target = board[nr][nc]
        if (target && target.color === opponent) {
          moves.push({
            from: { r, c },
            to: { r: nr, c: nc },
            piece,
            captured: target,
            isPromotion: nr === promoRow,
          })
        }
      }
    }
  } else if (type === 'n') {
    const jumps = [
      [-2, -1], [-2, 1],
      [-1, -2], [-1, 2],
      [1, -2], [1, 2],
      [2, -1], [2, 1],
    ]
    for (const [dr, dc] of jumps) {
      const nr = r + dr
      const nc = c + dc
      if (miniInBounds(nr, nc, size)) {
        const target = board[nr][nc]
        if (!target || target.color === opponent) {
          moves.push({
            from: { r, c },
            to: { r: nr, c: nc },
            piece,
            captured: target || null,
            isPromotion: false,
          })
        }
      }
    }
  } else if (type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue
        const nr = r + dr
        const nc = c + dc
        if (miniInBounds(nr, nc, size)) {
          const target = board[nr][nc]
          if (!target || target.color === opponent) {
            moves.push({
              from: { r, c },
              to: { r: nr, c: nc },
              piece,
              captured: target || null,
              isPromotion: false,
            })
          }
        }
      }
    }
  } else {
    const dirs = []
    if (type === 'r' || type === 'q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1])
    }
    if (type === 'b' || type === 'q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1])
    }
    for (const [dr, dc] of dirs) {
      let nr = r + dr
      let nc = c + dc
      while (miniInBounds(nr, nc, size)) {
        const target = board[nr][nc]
        if (!target) {
          moves.push({
            from: { r, c },
            to: { r: nr, c: nc },
            piece,
            captured: null,
            isPromotion: false,
          })
        } else {
          if (target.color === opponent) {
            moves.push({
              from: { r, c },
              to: { r: nr, c: nc },
              piece,
              captured: target,
              isPromotion: false,
            })
          }
          break
        }
        nr += dr
        nc += dc
      }
    }
  }

  return moves
}

export function getMiniLegalMovesForSquare(state, r, c) {
  const { board, turn } = state
  const size = board.length
  if (!miniInBounds(r, c, size)) return []
  const piece = board[r][c]
  if (!piece || piece.color !== turn) return []

  const pseudo = generatePseudoLegalMoves(board, r, c)
  return pseudo.filter((move) => {
    const testBoard = applyMiniMoveToBoard(board, move, 'q')
    return !isMiniKingInCheck(testBoard, turn)
  })
}

export function getAllMiniLegalMoves(state) {
  const size = state.board.length
  const all = []
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const p = state.board[r][c]
      if (p && p.color === state.turn) {
        all.push(...getMiniLegalMovesForSquare(state, r, c))
      }
    }
  }
  return all
}

export function executeMiniMove(state, move, promotionChoice = 'q') {
  const nextBoard = applyMiniMoveToBoard(state.board, move, promotionChoice)
  const mover = state.turn
  const nextTurn = mover === 'w' ? 'b' : 'w'
  const inCheck = isMiniKingInCheck(nextBoard, nextTurn)

  const captured = {
    w: [...(state.captured?.w || [])],
    b: [...(state.captured?.b || [])],
  }
  if (move.captured) {
    captured[mover].push(move.captured)
  }

  const nextState = {
    size: state.size,
    board: nextBoard,
    turn: nextTurn,
    fullMoveNumber: mover === 'b' ? (state.fullMoveNumber || 1) + 1 : state.fullMoveNumber || 1,
    status: 'playing',
    winner: null,
    inCheck,
    lastMove: {
      from: { ...move.from },
      to: { ...move.to },
      piece: { ...move.piece },
      captured: move.captured ? { ...move.captured } : null,
      promotion: move.isPromotion ? promotionChoice : null,
      turn: mover,
      moveNumber: state.fullMoveNumber || 1,
    },
    captured,
  }

  const oppMoves = getAllMiniLegalMoves(nextState)
  if (oppMoves.length === 0) {
    if (inCheck) {
      nextState.status = 'checkmate'
      nextState.winner = mover
    } else {
      nextState.status = 'stalemate'
      nextState.winner = 'draw'
    }
  }

  return nextState
}

export function applyMiniUciMove(state, uci) {
  if (!state || typeof uci !== 'string' || uci.length < 4) return null
  const from = miniSquareToCoords(uci.slice(0, 2), state.size)
  const to = miniSquareToCoords(uci.slice(2, 4), state.size)
  if (!from || !to) return null

  const legal = getMiniLegalMovesForSquare(state, from.r, from.c)
  const match = legal.find((m) => m.to.r === to.r && m.to.c === to.c)
  if (!match) return null

  const promo = uci.length >= 5 ? uci[4].toLowerCase() : 'q'
  return executeMiniMove(state, match, promo)
}

/**
 * Parses a mini-FEN string into a full mini-board game state.
 * Format: "<row0>/<row1>/.../<rowN-1> <w|b>"
 */
export function parseMiniFen(miniFen, expectedSize) {
  if (typeof miniFen !== 'string' || !miniFen.trim()) {
    return { ok: false, error: 'Empty mini-FEN string.' }
  }

  const parts = miniFen.trim().split(/\s+/)
  const placement = parts[0]
  const turn = parts[1] === 'b' ? 'b' : 'w'
  const rows = placement.split('/')
  const size = expectedSize || rows.length

  if (rows.length !== size) {
    return { ok: false, error: `Expected ${size} ranks, got ${rows.length}.` }
  }

  const board = Array.from({ length: size }, () => Array(size).fill(null))
  let idCounter = 0

  for (let r = 0; r < size; r++) {
    let c = 0
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') {
        c += Number(ch)
      } else {
        const lower = ch.toLowerCase()
        if (!['p', 'n', 'b', 'r', 'q', 'k'].includes(lower)) {
          return { ok: false, error: `Invalid piece character "${ch}".` }
        }
        if (c >= size) {
          return { ok: false, error: `Rank ${size - r} exceeds ${size} files.` }
        }
        const color = ch === ch.toUpperCase() ? 'w' : 'b'
        board[r][c] = {
          id: `mini-${color}-${lower}-${idCounter++}`,
          type: lower,
          color,
        }
        c++
      }
    }
    if (c !== size) {
      return { ok: false, error: `Rank ${size - r} has ${c} files (expected ${size}).` }
    }
  }

  const inCheck = isMiniKingInCheck(board, turn)
  const state = {
    size,
    board,
    turn,
    fullMoveNumber: 1,
    status: 'playing',
    winner: null,
    inCheck,
    lastMove: null,
    captured: { w: [], b: [] },
  }

  const legal = getAllMiniLegalMoves(state)
  if (legal.length === 0) {
    if (inCheck) {
      state.status = 'checkmate'
      state.winner = turn === 'w' ? 'b' : 'w'
    } else {
      state.status = 'stalemate'
      state.winner = 'draw'
    }
  }

  return { ok: true, state }
}

export function calculateMiniMaterialAdvantage(board) {
  if (!Array.isArray(board)) return { w: 0, b: 0 }
  let whiteMat = 0
  let blackMat = 0
  for (const row of board) {
    for (const p of row) {
      if (!p || p.type === 'k') continue
      const val = MINI_PIECE_VALUES[p.type] || 0
      if (p.color === 'w') whiteMat += val
      else blackMat += val
    }
  }
  return {
    w: Math.max(0, whiteMat - blackMat),
    b: Math.max(0, blackMat - whiteMat),
  }
}
