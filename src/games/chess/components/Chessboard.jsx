import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useCallback,
} from 'react'
import {
  getPieceSvg,
  getPieceVisualFilter,
  PIECE_NAMES,
} from '../assets/pieces'
import {
  FILES,
  RANKS,
  findKing,
  squareToCoords,
  coordsToSquare,
} from '../chess/engine'
import { getBoardThemeById } from '../chess/themes'
import { playChessSound } from '../utils/sound'
import GameOverModal from './GameOverModal'

const PROMOTION_PIECES = ['q', 'r', 'b', 'n']

const ANNOTATION_COLORS = {
  orange: { fill: '#f59e0b', sq: 'rgba(245, 158, 11, 0.45)', ring: 'rgba(245, 158, 11, 0.85)' },
  red: { fill: '#ef4444', sq: 'rgba(239, 68, 68, 0.48)', ring: 'rgba(239, 68, 68, 0.88)' },
  blue: { fill: '#3b82f6', sq: 'rgba(59, 130, 246, 0.45)', ring: 'rgba(59, 130, 246, 0.88)' },
  green: { fill: '#22c55e', sq: 'rgba(34, 197, 94, 0.45)', ring: 'rgba(34, 197, 94, 0.88)' },
}

const ON_BOARD_BADGES = {
  book: { symbol: '📖', label: 'Book Move', bg: '#9a6f42', text: '#ffffff' },
  brilliant: { symbol: '!!', label: 'Brilliant', bg: '#06b6d4', text: '#042f2e' },
  best: { symbol: '★', label: 'Best Move', bg: '#10b981', text: '#022c22' },
  great: { symbol: '!', label: 'Excellent', bg: '#14b8a6', text: '#042f2e' },
  good: { symbol: '✓', label: 'Good Move', bg: '#3b82f6', text: '#ffffff' },
  inaccuracy: { symbol: '?!', label: 'Inaccuracy', bg: '#eab308', text: '#1c1917' },
  mistake: { symbol: '?', label: 'Mistake', bg: '#f97316', text: '#ffffff' },
  blunder: { symbol: '??', label: 'Blunder', bg: '#ef4444', text: '#ffffff' },
  missed_win: { symbol: '⚡', label: 'Missed Win', bg: '#f43f5e', text: '#ffffff' },
}

function getAnnotationColorFromEvent(e) {
  if (e.shiftKey) return 'red'
  if (e.altKey) return 'blue'
  if (e.ctrlKey || e.metaKey) return 'green'
  return 'orange'
}

/**
 * Pseudo-legal premove target squares (Chess.com / Lichess style: ignores blocking pieces
 * since the opponent's move may vacate or occupy squares before the premove executes).
 */
function getPremoveTargets(board, r, c) {
  const piece = board?.[r]?.[c]
  if (!piece) return []
  const targets = []
  const inBounds = (rr, cc) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8

  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? -1 : 1
    const startRank = piece.color === 'w' ? 6 : 1
    if (inBounds(r + dir, c)) targets.push({ r: r + dir, c })
    if (r === startRank && inBounds(r + dir * 2, c)) {
      targets.push({ r: r + dir * 2, c })
    }
    if (inBounds(r + dir, c - 1)) targets.push({ r: r + dir, c: c - 1 })
    if (inBounds(r + dir, c + 1)) targets.push({ r: r + dir, c: c + 1 })
  } else if (piece.type === 'n') {
    const jumps = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ]
    for (const [dr, dc] of jumps) {
      if (inBounds(r + dr, c + dc)) targets.push({ r: r + dr, c: c + dc })
    }
  } else if (piece.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((dr !== 0 || dc !== 0) && inBounds(r + dr, c + dc)) {
          targets.push({ r: r + dr, c: c + dc })
        }
      }
    }
    // Potential castling squares
    const homeRow = piece.color === 'w' ? 7 : 0
    if (r === homeRow && c === 4) {
      targets.push({ r: homeRow, c: 6 }, { r: homeRow, c: 2 })
    }
  } else {
    const dirs = []
    if (piece.type === 'r' || piece.type === 'q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1])
    }
    if (piece.type === 'b' || piece.type === 'q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1])
    }
    for (const [dr, dc] of dirs) {
      let nr = r + dr
      let nc = c + dc
      while (inBounds(nr, nc)) {
        targets.push({ r: nr, c: nc })
        nr += dr
        nc += dc
      }
    }
  }
  return targets
}

/**
 * Renders a crisp Lichess/Chess.com-style tapered SVG arrow in a 0..100 viewBox.
 * Supports knight L-elbows and straight tapered arrows stopping cleanly at square center.
 */
function TaperedArrow({
  fromR,
  fromC,
  toR,
  toC,
  flipped,
  color,
  opacity = 0.88,
  dashed = false,
}) {
  const fromVisRow = flipped ? 7 - fromR : fromR
  const fromVisCol = flipped ? 7 - fromC : fromC
  const toVisRow = flipped ? 7 - toR : toR
  const toVisCol = flipped ? 7 - toC : toC

  const x1 = (fromVisCol + 0.5) * 12.5
  const y1 = (fromVisRow + 0.5) * 12.5
  const x2 = (toVisCol + 0.5) * 12.5
  const y2 = (toVisRow + 0.5) * 12.5

  const dr = Math.abs(toVisRow - fromVisRow)
  const dc = Math.abs(toVisCol - fromVisCol)
  const isKnight = (dr === 2 && dc === 1) || (dr === 1 && dc === 2)

  if (isKnight) {
    // Clean L-shaped knight elbow: traverse long leg first, then turn 90deg into target
    const elbowX = dc === 2 ? x2 : x1
    const elbowY = dc === 2 ? y1 : y2
    const legDx = x2 - elbowX
    const legDy = y2 - elbowY
    const legLen = Math.hypot(legDx, legDy) || 1
    const ux = legDx / legLen
    const uy = legDy / legLen
    const px = -uy
    const py = ux

    const headLen = 4.6
    const headHalfW = 3.4
    const tipX = x2 - ux * 0.9
    const tipY = y2 - uy * 0.9
    const baseX = tipX - ux * headLen
    const baseY = tipY - uy * headLen

    const headPoints = `${tipX},${tipY} ${baseX + px * headHalfW},${baseY + py * headHalfW} ${baseX - px * headHalfW},${baseY - py * headHalfW}`

    return (
      <g opacity={opacity}>
        <path
          d={`M ${x1} ${y1} L ${elbowX} ${elbowY} L ${baseX} ${baseY}`}
          fill="none"
          stroke={color}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={dashed ? '2.5 2' : undefined}
        />
        <polygon points={headPoints} fill={color} />
      </g>
    )
  }

  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy)
  if (len < 1) return null

  const ux = dx / len
  const uy = dy / len
  const px = -uy
  const py = ux

  const startOffset = Math.min(2.6, len * 0.2)
  const tipOffset = 0.8
  const headLen = Math.min(5.0, len * 0.42)
  const shaftHalfW = 1.35
  const headHalfW = 3.55

  const sx = x1 + ux * startOffset
  const sy = y1 + uy * startOffset
  const tx = x2 - ux * tipOffset
  const ty = y2 - uy * tipOffset
  const bx = tx - ux * headLen
  const by = ty - uy * headLen

  if (dashed) {
    const headPoints = `${tx},${ty} ${bx + px * headHalfW},${by + py * headHalfW} ${bx - px * headHalfW},${by - py * headHalfW}`
    return (
      <g opacity={opacity}>
        <line
          x1={sx}
          y1={sy}
          x2={bx}
          y2={by}
          stroke={color}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray="2.5 2"
        />
        <polygon points={headPoints} fill={color} />
      </g>
    )
  }

  const points = [
    `${sx + px * shaftHalfW},${sy + py * shaftHalfW}`,
    `${bx + px * shaftHalfW},${by + py * shaftHalfW}`,
    `${bx + px * headHalfW},${by + py * headHalfW}`,
    `${tx},${ty}`,
    `${bx - px * headHalfW},${by - py * headHalfW}`,
    `${bx - px * shaftHalfW},${by - py * shaftHalfW}`,
    `${sx - px * shaftHalfW},${sy - py * shaftHalfW}`,
  ].join(' ')

  return (
    <g opacity={opacity}>
      <circle cx={sx} cy={sy} r={shaftHalfW} fill={color} />
      <polygon points={points} fill={color} />
    </g>
  )
}

export default function Chessboard({
  gameState,
  flipped,
  selectedSquare,
  legalMovesForSelected = [],
  onSquareClick,
  onPieceDrop,
  pendingPromotion,
  onSelectPromotion,
  onCancelPromotion,
  disabled,
  gameMode,
  playerColor,
  playerRating = 1200,
  showGameOverModal,
  onCloseGameOverModal,
  onOpenGameOverModal,
  onNewGame,
  bestMoveSuggestion = null,
  showBestMoveArrow = true,
  boardThemeId = 'classic_green',
  hintArrow = null,
  activeMoveAnalysis = null,
  pieceStyleId = 'classic',
  premove = null,
  onSetPremove = null,
  onClearPremove = null,
  canPremove = false,
  eloDelta = null,
  accuracySummary = null,
  onRunReview = null,
  isAnalyzingGame = false,
  muted = false,
  isPuzzleMode = false,
  puzzleStatus = null,
}) {
  const boardRef = useRef(null)

  const boardTheme = useMemo(() => getBoardThemeById(boardThemeId), [boardThemeId])
  const { board, turn, inCheck, lastMove } = gameState
  const checkedKingPos = inCheck ? findKing(board, turn) : null

  // Key identifying current board position / move so transient UI state auto-invalidates cleanly
  const moveKey = lastMove
    ? `${lastMove.moveNumber}-${lastMove.turn}-${lastMove.from.r}${lastMove.from.c}-${lastMove.to.r}${lastMove.to.c}`
    : `init-${gameState.fullMoveNumber || 1}-${turn}`

  // Instant board flip: suppress piece transitions for 1 frame when `flipped` toggles
  const prevFlippedRef = useRef(flipped)
  useLayoutEffect(() => {
    if (prevFlippedRef.current !== flipped) {
      prevFlippedRef.current = flipped
      const el = boardRef.current
      if (el) {
        el.classList.add('board-flipping')
        let raf2 = null
        const raf1 = requestAnimationFrame(() => {
          raf2 = requestAnimationFrame(() => {
            el.classList.remove('board-flipping')
          })
        })
        return () => {
          cancelAnimationFrame(raf1)
          if (raf2 !== null) cancelAnimationFrame(raf2)
          el.classList.remove('board-flipping')
        }
      }
    }
  }, [flipped])

  // Escape key cancels pending promotion
  useEffect(() => {
    if (!pendingPromotion || !onCancelPromotion) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCancelPromotion()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [pendingPromotion, onCancelPromotion])

  // Ref-backed 60fps pointer drag state
  const dragRef = useRef(null)
  const [dragVisual, setDragVisual] = useState(null)
  const [isDragSessionActive, setIsDragSessionActive] = useState(false)

  // Right-click annotation state (tagged by moveKey so annotations auto-clear on new move)
  const rightDragRef = useRef(null)
  const [isRightDragActive, setIsRightDragActive] = useState(false)
  const [rightDragPreview, setRightDragPreview] = useState(null)
  const [annotationsState, setAnnotationsState] = useState({
    moveKey: '',
    highlights: {},
    arrows: [],
  })

  // Local premove click-selection state (tagged by moveKey)
  const [premoveSelectState, setPremoveSelectState] = useState(null)
  const premoveSelected = useMemo(
    () =>
      canPremove && premoveSelectState?.moveKey === moveKey
        ? { r: premoveSelectState.r, c: premoveSelectState.c }
        : null,
    [canPremove, premoveSelectState, moveKey]
  )

  // Illegal drop shake feedback
  const [illegalShake, setIllegalShake] = useState(null)
  const illegalTimerRef = useRef(null)
  useEffect(() => {
    return () => {
      if (illegalTimerRef.current) clearTimeout(illegalTimerRef.current)
    }
  }, [])

  const triggerIllegalShake = useCallback(
    (pieceId) => {
      playChessSound('illegal', muted, 0.85)
      if (illegalTimerRef.current) clearTimeout(illegalTimerRef.current)
      setIllegalShake({ pieceId, ts: Date.now() })
      illegalTimerRef.current = setTimeout(() => {
        setIllegalShake(null)
      }, 360)
    },
    [muted]
  )

  // Active annotations for current moveKey
  const activeHighlights = useMemo(
    () => (annotationsState.moveKey === moveKey ? annotationsState.highlights : {}),
    [annotationsState, moveKey]
  )
  const activeUserArrows = useMemo(
    () => (annotationsState.moveKey === moveKey ? annotationsState.arrows : []),
    [annotationsState, moveKey]
  )

  const clearAnnotations = useCallback(() => {
    setAnnotationsState((prev) =>
      Object.keys(prev.highlights).length > 0 || prev.arrows.length > 0
        ? { moveKey, highlights: {}, arrows: [] }
        : prev
    )
  }, [moveKey])

  // Active drag validated against current moveKey & enabled state
  const activeDrag =
    dragVisual &&
    dragVisual.moveKey === moveKey &&
    (!disabled || (canPremove && dragVisual.isPremoveDrag))
      ? dragVisual
      : null

  // Compute premove targets when premove piece is selected or dragged
  const premoveTargets = useMemo(() => {
    if (!canPremove) return []
    const src =
      activeDrag?.isPremoveDrag
        ? { r: activeDrag.fromR, c: activeDrag.fromC }
        : premoveSelected
    if (!src) return []
    return getPremoveTargets(board, src.r, src.c)
  }, [canPremove, activeDrag, premoveSelected, board])

  const rowIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]
  const colIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]

  // Convert client (x, y) pointer coordinates into board (r, c)
  const getSquareFromClientXY = useCallback(
    (clientX, clientY, touchOffsetY = 0) => {
      if (!boardRef.current) return null
      const rect = boardRef.current.getBoundingClientRect()
      const adjY = clientY + touchOffsetY
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        adjY < rect.top ||
        adjY > rect.bottom
      ) {
        return null
      }
      const relX = (clientX - rect.left) / rect.width
      const relY = (adjY - rect.top) / rect.height
      const visualCol = Math.min(7, Math.max(0, Math.floor(relX * 8)))
      const visualRow = Math.min(7, Math.max(0, Math.floor(relY * 8)))
      return {
        r: flipped ? 7 - visualRow : visualRow,
        c: flipped ? 7 - visualCol : visualCol,
      }
    },
    [flipped]
  )

  // Keep latest handlers in a ref so window drag listeners attach once per drag gesture (no per-pixel churn!)
  const latestRef = useRef({})
  useEffect(() => {
    latestRef.current = {
      getSquareFromClientXY,
      onPieceDrop,
      onSquareClick,
      onSetPremove,
      onClearPremove,
      legalMovesForSelected,
      board,
      canPremove,
      disabled,
      moveKey,
      muted,
      triggerIllegalShake,
    }
  }, [
    getSquareFromClientXY,
    onPieceDrop,
    onSquareClick,
    onSetPremove,
    onClearPremove,
    legalMovesForSelected,
    board,
    canPremove,
    disabled,
    moveKey,
    muted,
    triggerIllegalShake,
  ])

  // Left-button drag session listeners (attached ONCE per drag, detached ONCE on pointerup)
  useEffect(() => {
    if (!isDragSessionActive) return

    const handlePointerMove = (e) => {
      const drag = dragRef.current
      if (!drag || e.pointerId !== drag.pointerId) return
      const { getSquareFromClientXY: toSq } = latestRef.current

      const dx = e.clientX - drag.startX
      const dy = e.clientY - drag.startY
      const dragThreshold = drag.isTouch ? 12 : 4
      const isNowDragging = drag.isDragging || Math.hypot(dx, dy) > dragThreshold
      drag.isDragging = isNowDragging
      const touchOffsetY = drag.isTouch && isNowDragging ? -20 : 0
      const hovered = toSq(e.clientX, e.clientY, touchOffsetY)

      setDragVisual({
        pieceId: drag.pieceId,
        fromR: drag.fromR,
        fromC: drag.fromC,
        dx,
        dy,
        isDragging: isNowDragging,
        hoverR: hovered ? hovered.r : null,
        hoverC: hovered ? hovered.c : null,
        isTouch: drag.isTouch,
        isPremoveDrag: drag.isPremoveDrag,
        moveKey: drag.moveKey,
      })
    }

    const handlePointerUp = (e) => {
      const drag = dragRef.current
      if (!drag || e.pointerId !== drag.pointerId) return
      dragRef.current = null
      setDragVisual(null)
      setIsDragSessionActive(false)

      const {
        getSquareFromClientXY: toSq,
        onPieceDrop: dropCb,
        onSquareClick: clickCb,
        onSetPremove: setPmCb,
        legalMovesForSelected: legals,
        board: curBoard,
        canPremove: pmAllowed,
        disabled: isDisabled,
        moveKey: curMoveKey,
        muted: isMuted,
        triggerIllegalShake: shake,
      } = latestRef.current

      // Ignore stale drag if board moved mid-drag
      if (drag.moveKey !== curMoveKey) return

      const touchOffsetY = drag.isTouch && drag.isDragging ? -20 : 0
      if (drag.isDragging) {
        const dropSq = toSq(e.clientX, e.clientY, touchOffsetY)
        if (dropSq && (dropSq.r !== drag.fromR || dropSq.c !== drag.fromC)) {
          if (drag.isPremoveDrag && pmAllowed && setPmCb) {
            const pmTargets = getPremoveTargets(curBoard, drag.fromR, drag.fromC)
            const validPm = pmTargets.some(
              (t) => t.r === dropSq.r && t.c === dropSq.c
            )
            if (validPm) {
              setPmCb({
                from: { r: drag.fromR, c: drag.fromC },
                to: { r: dropSq.r, c: dropSq.c },
              })
              playChessSound('premove', isMuted, 0.85)
              setPremoveSelectState(null)
            } else {
              shake(drag.pieceId)
            }
          } else if (!isDisabled) {
            const isLegal = legals.some(
              (m) => m.to.r === dropSq.r && m.to.c === dropSq.c
            )
            if (isLegal) {
              dropCb(drag.fromR, drag.fromC, dropSq.r, dropSq.c)
            } else {
              // Still call onPieceDrop in case parent handles special modes, and play illegal feedback
              shake(drag.pieceId)
              dropCb(drag.fromR, drag.fromC, dropSq.r, dropSq.c)
            }
          }
        }
      } else if (drag.wasAlreadySelected) {
        if (drag.isPremoveDrag) {
          setPremoveSelectState(null)
        } else if (!isDisabled) {
          clickCb(drag.fromR, drag.fromC, false)
        }
      }
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerUp)
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
    }
  }, [isDragSessionActive])

  // Right-button annotation drag listeners
  useEffect(() => {
    if (!isRightDragActive) return

    const handleMove = (e) => {
      const rd = rightDragRef.current
      if (!rd || e.pointerId !== rd.pointerId) return
      const sq = latestRef.current.getSquareFromClientXY(e.clientX, e.clientY)
      if (!sq) return
      if (sq.r !== rd.hoverR || sq.c !== rd.hoverC) {
        rd.hoverR = sq.r
        rd.hoverC = sq.c
        setRightDragPreview({
          fromR: rd.fromR,
          fromC: rd.fromC,
          toR: sq.r,
          toC: sq.c,
          color: rd.color,
        })
      }
    }

    const handleUp = (e) => {
      const rd = rightDragRef.current
      if (!rd || e.pointerId !== rd.pointerId) return
      rightDragRef.current = null
      setRightDragPreview(null)
      setIsRightDragActive(false)

      const sq =
        latestRef.current.getSquareFromClientXY(e.clientX, e.clientY) || {
          r: rd.hoverR,
          c: rd.hoverC,
        }
      const curMoveKey = latestRef.current.moveKey

      if (sq.r === rd.fromR && sq.c === rd.fromC) {
        // Toggle square highlight
        const sqKey = `${sq.r}-${sq.c}`
        setAnnotationsState((prev) => {
          const baseHighlights = prev.moveKey === curMoveKey ? { ...prev.highlights } : {}
          const baseArrows = prev.moveKey === curMoveKey ? prev.arrows : []
          if (baseHighlights[sqKey] === rd.color) {
            delete baseHighlights[sqKey]
          } else {
            baseHighlights[sqKey] = rd.color
          }
          return {
            moveKey: curMoveKey,
            highlights: baseHighlights,
            arrows: baseArrows,
          }
        })
      } else {
        // Toggle custom arrow
        const arrowKey = `${rd.fromR},${rd.fromC}->${sq.r},${sq.c}`
        setAnnotationsState((prev) => {
          const baseHighlights = prev.moveKey === curMoveKey ? prev.highlights : {}
          const baseArrows = prev.moveKey === curMoveKey ? [...prev.arrows] : []
          const existingIdx = baseArrows.findIndex((a) => a.key === arrowKey)
          if (existingIdx !== -1 && baseArrows[existingIdx].color === rd.color) {
            baseArrows.splice(existingIdx, 1)
          } else if (existingIdx !== -1) {
            baseArrows[existingIdx] = {
              key: arrowKey,
              fromR: rd.fromR,
              fromC: rd.fromC,
              toR: sq.r,
              toC: sq.c,
              color: rd.color,
            }
          } else {
            baseArrows.push({
              key: arrowKey,
              fromR: rd.fromR,
              fromC: rd.fromC,
              toR: sq.r,
              toC: sq.c,
              color: rd.color,
            })
          }
          return {
            moveKey: curMoveKey,
            highlights: baseHighlights,
            arrows: baseArrows,
          }
        })
      }
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleUp)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleUp)
    }
  }, [isRightDragActive])

  const handleSquarePointerDown = useCallback(
    (e, r, c) => {
      // Right-click: cancel premove if set, and start square highlight / custom arrow drag
      if (e.button === 2) {
        e.preventDefault()
        if (premove && onClearPremove) {
          onClearPremove()
        }
        setPremoveSelectState(null)
        const color = getAnnotationColorFromEvent(e)
        rightDragRef.current = {
          pointerId: e.pointerId,
          fromR: r,
          fromC: c,
          hoverR: r,
          hoverC: c,
          color,
        }
        setRightDragPreview({
          fromR: r,
          fromC: c,
          toR: r,
          toC: c,
          color,
        })
        setIsRightDragActive(true)
        return
      }

      if (e.button !== 0) return

      // Any left-click clears user right-click annotations
      clearAnnotations()

      const piece = board[r][c]

      // Premove interaction when opponent is thinking and canPremove is enabled
      if (disabled && canPremove && onSetPremove) {
        if (premoveSelected) {
          const validTarget = premoveTargets.some((t) => t.r === r && t.c === c)
          if (validTarget) {
            e.preventDefault()
            onSetPremove({
              from: { r: premoveSelected.r, c: premoveSelected.c },
              to: { r, c },
            })
            playChessSound('premove', muted, 0.85)
            setPremoveSelectState(null)
            return
          }
        }

        if (piece && piece.color === playerColor) {
          e.preventDefault()
          const wasAlreadySelected =
            premoveSelected && premoveSelected.r === r && premoveSelected.c === c
          if (!wasAlreadySelected) {
            setPremoveSelectState({ moveKey, r, c })
          }
          const pieceId = piece.id || `${piece.color}-${piece.type}-${r}-${c}`
          const isTouch = e.pointerType === 'touch'
          dragRef.current = {
            pointerId: e.pointerId,
            pieceId,
            fromR: r,
            fromC: c,
            startX: e.clientX,
            startY: e.clientY,
            isDragging: false,
            wasAlreadySelected,
            isTouch,
            isPremoveDrag: true,
            moveKey,
          }
          setDragVisual({
            pieceId,
            fromR: r,
            fromC: c,
            dx: 0,
            dy: 0,
            isDragging: false,
            hoverR: r,
            hoverC: c,
            isTouch,
            isPremoveDrag: true,
            moveKey,
          })
          setIsDragSessionActive(true)
        } else {
          setPremoveSelectState(null)
          if (premove && onClearPremove) onClearPremove()
        }
        return
      }

      if (disabled) return

      const isFriendlyPiece = piece && piece.color === turn

      if (isFriendlyPiece) {
        e.preventDefault()
        const wasAlreadySelected =
          selectedSquare && selectedSquare.r === r && selectedSquare.c === c

        if (!wasAlreadySelected) {
          onSquareClick(r, c, true)
        }

        const pieceId = piece.id || `${piece.color}-${piece.type}-${r}-${c}`
        const isTouch = e.pointerType === 'touch'
        dragRef.current = {
          pointerId: e.pointerId,
          pieceId,
          fromR: r,
          fromC: c,
          startX: e.clientX,
          startY: e.clientY,
          isDragging: false,
          wasAlreadySelected,
          isTouch,
          isPremoveDrag: false,
          moveKey,
        }
        setDragVisual({
          pieceId,
          fromR: r,
          fromC: c,
          dx: 0,
          dy: 0,
          isDragging: false,
          hoverR: r,
          hoverC: c,
          isTouch,
          isPremoveDrag: false,
          moveKey,
        })
        setIsDragSessionActive(true)
      } else {
        e.preventDefault()
        onSquareClick(r, c, false)
      }
    },
    [
      board,
      canPremove,
      clearAnnotations,
      disabled,
      moveKey,
      muted,
      onClearPremove,
      onSetPremove,
      onSquareClick,
      playerColor,
      premove,
      premoveSelected,
      premoveTargets,
      selectedSquare,
      turn,
    ]
  )

  const handleGridPointerDown = useCallback(
    (e) => {
      const sqEl = e.target.closest('[data-sq-r]')
      if (!sqEl) return
      const r = Number(sqEl.dataset.sqR)
      const c = Number(sqEl.dataset.sqC)
      if (Number.isNaN(r) || Number.isNaN(c)) return
      handleSquarePointerDown(e, r, c)
    },
    [handleSquarePointerDown]
  )

  // Keyboard selection support on focused squares (delegated)
  const handleGridKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const sqEl = e.target.closest('[data-sq-r]')
        if (!sqEl) return
        const r = Number(sqEl.dataset.sqR)
        const c = Number(sqEl.dataset.sqC)
        if (Number.isNaN(r) || Number.isNaN(c)) return
        e.preventDefault()
        e.stopPropagation()
        e.nativeEvent?.stopPropagation?.()
        if (!disabled) {
          clearAnnotations()
          onSquareClick(r, c, false)
        }
      }
    },
    [disabled, clearAnnotations, onSquareClick]
  )

  // Collect all active pieces sorted by persistent ID so DOM nodes never reorder
  const activePieces = useMemo(() => {
    const list = []
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c]
        if (p) {
          list.push({
            ...p,
            id: p.id || `${p.color}-${p.type}-${r}-${c}`,
            r,
            c,
          })
        }
      }
    }
    list.sort((a, b) => a.id.localeCompare(b.id))
    return list
  }, [board])

  // Captured piece ghost animation data
  const captureAnimData = useMemo(() => {
    if (!lastMove?.captured) return null
    const pos =
      lastMove.isEnPassant && lastMove.epCapturePos
        ? lastMove.epCapturePos
        : lastMove.to
    const visualRow = flipped ? 7 - pos.r : pos.r
    const visualCol = flipped ? 7 - pos.c : pos.c
    return {
      key: moveKey,
      piece: lastMove.captured,
      visualRow,
      visualCol,
      r: pos.r,
      c: pos.c,
    }
  }, [lastMove, flipped, moveKey])

  // Best-move arrow coordinates
  const bestArrowData = useMemo(() => {
    if (
      !showBestMoveArrow ||
      !bestMoveSuggestion?.fromSquare ||
      !bestMoveSuggestion?.toSquare
    ) {
      return null
    }
    const fromCoord = squareToCoords(bestMoveSuggestion.fromSquare)
    const toCoord = squareToCoords(bestMoveSuggestion.toSquare)
    if (!fromCoord || !toCoord || fromCoord.r < 0 || toCoord.r < 0) return null
    return { fromR: fromCoord.r, fromC: fromCoord.c, toR: toCoord.r, toC: toCoord.c }
  }, [showBestMoveArrow, bestMoveSuggestion])

  // Tactical hint arrow coordinates
  const hintArrowData = useMemo(() => {
    if (!hintArrow?.fromSquare || !hintArrow?.toSquare) return null
    const fromCoord = squareToCoords(hintArrow.fromSquare)
    const toCoord = squareToCoords(hintArrow.toSquare)
    if (!fromCoord || !toCoord || fromCoord.r < 0 || toCoord.r < 0) return null
    return { fromR: fromCoord.r, fromC: fromCoord.c, toR: toCoord.r, toC: toCoord.c }
  }, [hintArrow])

  // On-board move classification badge position
  const moveBadgeData = useMemo(() => {
    if (!activeMoveAnalysis?.classification || !activeMoveAnalysis?.toSquare) {
      return null
    }
    const cfg = ON_BOARD_BADGES[activeMoveAnalysis.classification]
    if (!cfg) return null
    const coord = squareToCoords(activeMoveAnalysis.toSquare)
    if (!coord || coord.r < 0) return null
    const visualRow = flipped ? 7 - coord.r : coord.r
    const visualCol = flipped ? 7 - coord.c : coord.c
    return {
      ...cfg,
      classification: activeMoveAnalysis.classification,
      visualRow,
      visualCol,
      key: `${activeMoveAnalysis.toSquare}-${activeMoveAnalysis.classification}-${moveKey}`,
    }
  }, [activeMoveAnalysis, flipped, moveKey])

  // Anchored promotion picker geometry
  const promoLayout = useMemo(() => {
    if (!pendingPromotion?.to || !pendingPromotion?.piece) return null
    const visRow = flipped ? 7 - pendingPromotion.to.r : pendingPromotion.to.r
    const visCol = flipped ? 7 - pendingPromotion.to.c : pendingPromotion.to.c
    const expandDown = visRow <= 3
    return {
      visCol,
      expandDown,
      color: pendingPromotion.piece.color,
    }
  }, [pendingPromotion, flipped])

  const hasAnyArrow =
    Boolean(bestArrowData) ||
    Boolean(hintArrowData) ||
    activeUserArrows.length > 0 ||
    Boolean(
      rightDragPreview &&
        (rightDragPreview.fromR !== rightDragPreview.toR ||
          rightDragPreview.fromC !== rightDragPreview.toC)
    )

  const puzzleBorderClass =
    isPuzzleMode && (puzzleStatus === 'solved' || puzzleStatus === 'correct')
      ? 'ring-2 ring-emerald-400/80'
      : isPuzzleMode && puzzleStatus === 'wrong'
      ? 'ring-2 ring-rose-500/85'
      : ''

  return (
    <div
      className={`chess-board-bezel min-w-0 flex-1 aspect-square max-w-[min(100%,600px)] lg:max-w-[min(100%,calc(100dvh-210px),600px)] transition-shadow ${puzzleBorderClass}`}
    >
      <div
        ref={boardRef}
        role="grid"
        aria-label="Chessboard"
        onContextMenu={(e) => e.preventDefault()}
        style={{ borderColor: boardTheme.frameColor }}
        className="relative select-none touch-none w-full h-full rounded-[0.45rem] overflow-hidden border border-black/45 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
      >
      {/* Layer 1: 8x8 Board Squares, Coordinates, Highlights & Move Indicators */}
      <div
        className="grid grid-cols-8 grid-rows-8 w-full h-full"
        onPointerDown={handleGridPointerDown}
        onKeyDown={handleGridKeyDown}
      >
        {rowIndices.map((r, visualRowIdx) =>
          colIndices.map((c, visualColIdx) => {
            const isLight = (r + c) % 2 === 0
            const piece = board[r][c]
            const sqStr = coordsToSquare(r, c)

            const isSelected =
              (selectedSquare && selectedSquare.r === r && selectedSquare.c === c) ||
              (premoveSelected && premoveSelected.r === r && premoveSelected.c === c)
            const isLastMoveFrom =
              lastMove && lastMove.from.r === r && lastMove.from.c === c
            const isLastMoveTo =
              lastMove && lastMove.to.r === r && lastMove.to.c === c
            const isHighlighted = isSelected || isLastMoveFrom || isLastMoveTo

            const isPremoveSq =
              premove &&
              ((premove.from.r === r && premove.from.c === c) ||
                (premove.to.r === r && premove.to.c === c))

            const matchingLegalMove = legalMovesForSelected.find(
              (m) => m.to.r === r && m.to.c === c
            )
            const isLegalDest = Boolean(matchingLegalMove)
            const isCaptureDest =
              isLegalDest && (Boolean(piece) || matchingLegalMove?.isEnPassant)

            const isPremoveDest =
              canPremove &&
              premoveTargets.some((t) => t.r === r && t.c === c)

            const isKingCheckedHere =
              checkedKingPos && checkedKingPos.r === r && checkedKingPos.c === c

            const isDragHover =
              activeDrag?.isDragging &&
              activeDrag.hoverR === r &&
              activeDrag.hoverC === c

            const isBestMoveSq =
              showBestMoveArrow &&
              bestMoveSuggestion &&
              (sqStr === bestMoveSuggestion.fromSquare ||
                sqStr === bestMoveSuggestion.toSquare)

            const isHintSq =
              hintArrow &&
              (sqStr === hintArrow.fromSquare || sqStr === hintArrow.toSquare)

            const userHighlightColorKey = activeHighlights[`${r}-${c}`]
            const userHighlight = userHighlightColorKey
              ? ANNOTATION_COLORS[userHighlightColorKey]
              : null

            // Dynamic Board Theme Colors
            let squareColor = isLight
              ? boardTheme.lightSquare
              : boardTheme.darkSquare
            if (isHighlighted) {
              squareColor = isLight
                ? boardTheme.highlightLight
                : boardTheme.highlightDark
            }

            const coordColor = isLight
              ? boardTheme.coordLight
              : boardTheme.coordDark
            const showRankLabel = visualColIdx === 0
            const showFileLabel = visualRowIdx === 7

            const canInteract =
              (!disabled && (piece?.color === turn || isLegalDest)) ||
              (disabled &&
                canPremove &&
                (piece?.color === playerColor || isPremoveDest))

            const squareAriaLabel = piece
              ? `${sqStr}, ${piece.color === 'w' ? 'White' : 'Black'} ${
                  PIECE_NAMES[piece.type]
                }`
              : `${sqStr}, empty`

            return (
              <div
                key={`${r}-${c}`}
                data-sq-r={r}
                data-sq-c={c}
                role="gridcell"
                tabIndex={canInteract ? 0 : -1}
                aria-label={squareAriaLabel}
                style={{ backgroundColor: squareColor }}
                className={`relative flex items-center justify-center transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#baca44] ${
                  canInteract ? 'cursor-pointer' : 'cursor-default'
                } ${
                  isHintSq
                    ? 'ring-3 ring-inset ring-amber-400/85'
                    : isBestMoveSq
                    ? 'ring-3 ring-inset ring-emerald-500/80'
                    : isDragHover && (isLegalDest || isPremoveDest)
                    ? 'ring-4 ring-inset ring-black/40'
                    : isDragHover
                    ? 'ring-2 ring-inset ring-white/45'
                    : ''
                }`}
              >
                {/* Premove square tint (violet/indigo) */}
                {isPremoveSq && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none"
                    style={{ backgroundColor: 'rgba(139, 92, 246, 0.48)' }}
                  />
                )}

                {/* User Right-Click Square Highlight */}
                {userHighlight && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      backgroundColor: userHighlight.sq,
                      boxShadow: `inset 0 0 0 3px ${userHighlight.ring}`,
                    }}
                  />
                )}

                {/* King in Check pulsing crimson glow */}
                {isKingCheckedHere && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none animate-check-pulse"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(255,20,20,0.92) 0%, rgba(231,0,0,0.68) 48%, rgba(169,0,0,0) 78%)',
                    }}
                  />
                )}

                {/* Capture impact ripple */}
                {captureAnimData &&
                  captureAnimData.r === r &&
                  captureAnimData.c === c && (
                    <div
                      key={`ripple-${captureAnimData.key}`}
                      aria-hidden="true"
                      className="absolute w-[82%] h-[82%] rounded-full border-4 border-white/60 pointer-events-none animate-capture-ripple z-10"
                    />
                  )}

                {/* Rank coordinate (top-left of leftmost column) */}
                {showRankLabel && (
                  <span
                    aria-hidden="true"
                    style={{ color: coordColor }}
                    className="absolute top-0.5 left-1 text-[10px] sm:text-[11px] font-mono font-bold leading-none pointer-events-none select-none opacity-85"
                  >
                    {RANKS[r]}
                  </span>
                )}

                {/* File coordinate (bottom-right of bottom row) */}
                {showFileLabel && (
                  <span
                    aria-hidden="true"
                    style={{ color: coordColor }}
                    className="absolute bottom-0.5 right-1 text-[10px] sm:text-[11px] font-mono font-bold leading-none pointer-events-none select-none opacity-85"
                  >
                    {FILES[c]}
                  </span>
                )}

                {/* Legal move indicator: spring-animated dot or capture ring */}
                {isLegalDest && !isCaptureDest && (
                  <div
                    key={`dot-${selectedSquare?.r}-${selectedSquare?.c}`}
                    aria-hidden="true"
                    className="w-[30%] h-[30%] rounded-full bg-black/24 pointer-events-none z-10 animate-dot-pop"
                  />
                )}
                {isLegalDest && isCaptureDest && (
                  <div
                    key={`ring-${selectedSquare?.r}-${selectedSquare?.c}`}
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 animate-dot-pop"
                  >
                    <div className="w-[88%] h-[88%] rounded-full border-[5px] sm:border-[6px] border-black/24" />
                  </div>
                )}

                {/* Premove destination dot (violet) */}
                {!isLegalDest && isPremoveDest && (
                  <div
                    aria-hidden="true"
                    className="w-[26%] h-[26%] rounded-full bg-violet-500/55 pointer-events-none z-10 animate-dot-pop"
                  />
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Layer 2: Floating GPU-Accelerated Piece Overlay Layer */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Captured Piece Dissolve Ghost */}
        {captureAnimData && (
          <div
            key={`ghost-${captureAnimData.key}`}
            className="absolute top-0 left-0 w-[12.5%] h-[12.5%] flex items-center justify-center z-10 pointer-events-none"
            style={{
              transform: `translate3d(${captureAnimData.visualCol * 100}%, ${
                captureAnimData.visualRow * 100
              }%, 0)`,
            }}
          >
            <img
              src={getPieceSvg(captureAnimData.piece, pieceStyleId)}
              alt=""
              style={
                getPieceVisualFilter(pieceStyleId, captureAnimData.piece.color)
                  ? {
                      filter: getPieceVisualFilter(
                        pieceStyleId,
                        captureAnimData.piece.color
                      ),
                    }
                  : undefined
              }
              className="w-[84%] h-[84%] object-contain animate-capture-ghost"
            />
          </div>
        )}

        {/* Active Pieces with persistent keys and smooth translate3d transitions */}
        {activePieces.map((piece) => {
          const visualRow = flipped ? 7 - piece.r : piece.r
          const visualCol = flipped ? 7 - piece.c : piece.c

          const isBeingDragged =
            activeDrag?.isDragging && activeDrag.pieceId === piece.id
          const isSelected =
            (selectedSquare &&
              selectedSquare.r === piece.r &&
              selectedSquare.c === piece.c) ||
            (premoveSelected &&
              premoveSelected.r === piece.r &&
              premoveSelected.c === piece.c)

          // Fixed castling check: only animate the specific castled rook (c=5 kingside, c=3 queenside)
          const castledRookCol = lastMove?.isCastle
            ? lastMove.to.c === 6
              ? 5
              : 3
            : -1
          const isJustMoved =
            lastMove &&
            ((lastMove.to.r === piece.r && lastMove.to.c === piece.c) ||
              (lastMove.isCastle &&
                lastMove.from.r === piece.r &&
                piece.c === castledRookCol))

          const isShaking = illegalShake && illegalShake.pieceId === piece.id
          const touchLiftY = isBeingDragged && activeDrag.isTouch ? -34 : 0

          const transformStyle = isBeingDragged
            ? `translate3d(calc(${visualCol * 100}% + ${activeDrag.dx}px), calc(${
                visualRow * 100
              }% + ${activeDrag.dy + touchLiftY}px), 0)`
            : `translate3d(${visualCol * 100}%, ${visualRow * 100}%, 0)`

          const pieceFilter = getPieceVisualFilter(pieceStyleId, piece.color)

          return (
            <div
              key={piece.id}
              className={`chess-piece-mover absolute top-0 left-0 w-[12.5%] h-[12.5%] flex items-center justify-center will-change-transform ${
                isBeingDragged
                  ? 'z-40'
                  : isJustMoved
                  ? 'z-30'
                  : isSelected
                  ? 'z-[25]'
                  : 'z-20'
              }`}
              style={{
                transform: transformStyle,
                transition: isBeingDragged
                  ? 'none'
                  : 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <img
                key={
                  isShaking
                    ? `${piece.id}-shake-${illegalShake.ts}`
                    : isJustMoved
                    ? `${piece.id}-${moveKey}`
                    : piece.id
                }
                src={getPieceSvg(piece, pieceStyleId)}
                alt={`${piece.color === 'w' ? 'White' : 'Black'} ${
                  PIECE_NAMES[piece.type]
                }`}
                draggable={false}
                style={pieceFilter ? { filter: pieceFilter } : undefined}
                className={`w-[85%] h-[85%] object-contain select-none transition-transform duration-150 ${
                  isShaking
                    ? 'animate-illegal-shake'
                    : isBeingDragged
                    ? 'scale-120 -translate-y-1 drop-shadow-[0_14px_14px_rgba(0,0,0,0.48)]'
                    : isSelected
                    ? 'scale-108 -translate-y-0.5 drop-shadow-[0_6px_8px_rgba(0,0,0,0.35)]'
                    : isJustMoved
                    ? 'animate-piece-hop drop-shadow-[0_2px_3px_rgba(0,0,0,0.25)]'
                    : 'drop-shadow-[0_2px_3px_rgba(0,0,0,0.25)]'
                }`}
              />
            </div>
          )
        })}
      </div>

      {/* Layer 3: Tapered SVG Arrows (Best Move, Hint & User Right-Click Annotations) */}
      {hasAnyArrow && (
        <svg
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-[35] animate-fade-in"
          viewBox="0 0 100 100"
          style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.38))' }}
        >
          {/* Stockfish Review Best-Move Arrow (Emerald) */}
          {bestArrowData && (
            <TaperedArrow
              {...bestArrowData}
              flipped={flipped}
              color="#10b981"
              opacity={0.88}
            />
          )}

          {/* Tactical Hint Arrow (Amber/Gold) */}
          {hintArrowData && (
            <TaperedArrow
              {...hintArrowData}
              flipped={flipped}
              color="#f59e0b"
              opacity={0.92}
            />
          )}

          {/* User Right-Click Custom Arrows */}
          {activeUserArrows.map((arrow) => (
            <TaperedArrow
              key={arrow.key}
              fromR={arrow.fromR}
              fromC={arrow.fromC}
              toR={arrow.toR}
              toC={arrow.toC}
              flipped={flipped}
              color={ANNOTATION_COLORS[arrow.color]?.fill || '#f59e0b'}
              opacity={0.85}
            />
          ))}

          {/* Live Right-Drag Arrow Preview */}
          {rightDragPreview &&
            (rightDragPreview.fromR !== rightDragPreview.toR ||
              rightDragPreview.fromC !== rightDragPreview.toC) && (
              <TaperedArrow
                fromR={rightDragPreview.fromR}
                fromC={rightDragPreview.fromC}
                toR={rightDragPreview.toR}
                toC={rightDragPreview.toC}
                flipped={flipped}
                color={ANNOTATION_COLORS[rightDragPreview.color]?.fill || '#f59e0b'}
                opacity={0.62}
                dashed
              />
            )}
        </svg>
      )}

      {/* Layer 4: On-Board Move Classification Badge */}
      {moveBadgeData && (
        <div
          key={moveBadgeData.key}
          title={moveBadgeData.label}
          aria-label={`Move classification: ${moveBadgeData.label}`}
          className="absolute top-0 left-0 w-[12.5%] h-[12.5%] pointer-events-none z-[36]"
          style={{
            transform: `translate3d(${moveBadgeData.visualCol * 100}%, ${
              moveBadgeData.visualRow * 100
            }%, 0)`,
          }}
        >
          <div
            style={{
              backgroundColor: moveBadgeData.bg,
              color: moveBadgeData.text,
            }}
            className="absolute -top-1 -right-1 sm:-top-1.5 sm:-right-1.5 w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 border-[#161512] shadow-lg flex items-center justify-center font-black text-[10px] sm:text-[11px] leading-none animate-badge-pop"
          >
            {moveBadgeData.symbol}
          </div>
        </div>
      )}

      {/* Layer 5: Anchored Pawn Promotion Picker on the Promotion File */}
      {pendingPromotion && promoLayout && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose pawn promotion piece"
          className="absolute inset-0 bg-black/38 backdrop-blur-[1px] z-50 animate-fade-in"
          onClick={onCancelPromotion}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              left: `${promoLayout.visCol * 12.5}%`,
              width: '12.5%',
              ...(promoLayout.expandDown ? { top: 0 } : { bottom: 0 }),
            }}
            className={`absolute flex ${
              promoLayout.expandDown ? 'flex-col' : 'flex-col-reverse'
            } bg-[#262421] border border-white/25 shadow-[0_12px_32px_rgba(0,0,0,0.8)] rounded-lg overflow-hidden animate-modal-pop`}
          >
            {PROMOTION_PIECES.map((type) => {
              const filter = getPieceVisualFilter(
                pieceStyleId,
                promoLayout.color
              )
              return (
                <button
                  key={type}
                  type="button"
                  autoFocus={type === 'q'}
                  onClick={() => onSelectPromotion(type)}
                  title={`Promote to ${PIECE_NAMES[type]}`}
                  aria-label={`Promote pawn to ${PIECE_NAMES[type]}`}
                  className="w-full aspect-square bg-[#eeeed2] hover:bg-[#f6f669] focus:bg-[#f6f669] border-b border-black/15 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                >
                  <img
                    src={getPieceSvg({ color: promoLayout.color, type }, pieceStyleId)}
                    alt={PIECE_NAMES[type]}
                    style={filter ? { filter } : undefined}
                    className="w-[82%] h-[82%] object-contain drop-shadow-xs"
                  />
                </button>
              )
            })}
            <button
              type="button"
              onClick={onCancelPromotion}
              title="Cancel promotion (Esc)"
              aria-label="Cancel promotion"
              className="w-full py-1.5 bg-[#1c1a17] hover:bg-rose-900/70 text-stone-300 hover:text-white text-[11px] font-bold flex items-center justify-center transition-colors cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Game Over / Checkmate Pop-up Inside Chessboard */}
      {showGameOverModal && gameState.status !== 'playing' && (
        <GameOverModal
          gameState={gameState}
          gameMode={gameMode}
          playerColor={playerColor}
          playerRating={playerRating}
          eloDelta={eloDelta}
          accuracySummary={accuracySummary}
          onNewGame={onNewGame}
          onClose={onCloseGameOverModal}
          onReviewBoard={onCloseGameOverModal}
          onRunReview={onRunReview}
          isAnalyzingGame={isAnalyzingGame}
        />
      )}

      {/* Floating Re-Open Result Button while Reviewing Board */}
      {!showGameOverModal && gameState.status !== 'playing' && (
        <button
          type="button"
          onClick={onOpenGameOverModal}
          className="absolute top-3 right-3 z-40 px-3 py-1.5 rounded-full bg-[#121723]/95 hover:bg-[#1a2233] text-xs font-bold text-amber-300 border border-amber-300/35 shadow-2xl backdrop-blur-xs flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95 cursor-pointer animate-fade-in"
        >
          <span>🏆</span>
          <span>View Result</span>
        </button>
      )}
      </div>
    </div>
  )
}
