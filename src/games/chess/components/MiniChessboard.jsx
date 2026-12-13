import {
  useState,
  useRef,
  useEffect,
  useMemo,
  useCallback,
} from 'react'
import {
  getPieceSvg,
  getPieceVisualFilter,
  PIECE_NAMES,
} from '../assets/pieces'
import {
  getMiniFiles,
  getMiniRanks,
  findMiniKing,
  miniSquareToCoords,
  miniCoordsToSquare,
} from '../chess/miniEngine'
import { getBoardThemeById } from '../chess/themes'
import { playChessSound } from '../utils/sound'

const PROMOTION_PIECES = ['q', 'r', 'b', 'n']

function MiniTaperedArrow({
  size,
  fromR,
  fromC,
  toR,
  toC,
  flipped,
  color,
  opacity = 0.9,
}) {
  const cell = 100 / size
  const fromVisRow = flipped ? size - 1 - fromR : fromR
  const fromVisCol = flipped ? size - 1 - fromC : fromC
  const toVisRow = flipped ? size - 1 - toR : toR
  const toVisCol = flipped ? size - 1 - toC : toC

  const x1 = (fromVisCol + 0.5) * cell
  const y1 = (fromVisRow + 0.5) * cell
  const x2 = (toVisCol + 0.5) * cell
  const y2 = (toVisRow + 0.5) * cell

  const dr = Math.abs(toVisRow - fromVisRow)
  const dc = Math.abs(toVisCol - fromVisCol)
  const isKnight = (dr === 2 && dc === 1) || (dr === 1 && dc === 2)
  const scale = 8 / size

  if (isKnight) {
    const elbowX = dc === 2 ? x2 : x1
    const elbowY = dc === 2 ? y1 : y2
    const legDx = x2 - elbowX
    const legDy = y2 - elbowY
    const legLen = Math.hypot(legDx, legDy) || 1
    const ux = legDx / legLen
    const uy = legDy / legLen
    const px = -uy
    const py = ux

    const headLen = 4.2 * Math.min(1.4, scale)
    const headHalfW = 3.1 * Math.min(1.4, scale)
    const tipX = x2 - ux * 1.1
    const tipY = y2 - uy * 1.1
    const baseX = tipX - ux * headLen
    const baseY = tipY - uy * headLen

    const headPoints = `${tipX},${tipY} ${baseX + px * headHalfW},${baseY + py * headHalfW} ${baseX - px * headHalfW},${baseY - py * headHalfW}`

    return (
      <g opacity={opacity}>
        <path
          d={`M ${x1} ${y1} L ${elbowX} ${elbowY} L ${baseX} ${baseY}`}
          fill="none"
          stroke={color}
          strokeWidth={2.5 * Math.min(1.4, scale)}
          strokeLinecap="round"
          strokeLinejoin="round"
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

  const factor = Math.min(1.4, scale)
  const startOffset = Math.min(2.8 * factor, len * 0.2)
  const tipOffset = 1.0 * factor
  const headLen = Math.min(4.8 * factor, len * 0.42)
  const shaftHalfW = 1.3 * factor
  const headHalfW = 3.4 * factor

  const sx = x1 + ux * startOffset
  const sy = y1 + uy * startOffset
  const tx = x2 - ux * tipOffset
  const ty = y2 - uy * tipOffset
  const bx = tx - ux * headLen
  const by = ty - uy * headLen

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

export default function MiniChessboard({
  gameState,
  flipped = false,
  selectedSquare = null,
  legalMovesForSelected = [],
  onSquareClick,
  onPieceDrop,
  pendingPromotion = null,
  onSelectPromotion,
  onCancelPromotion,
  disabled = false,
  hintArrow = null,
  boardThemeId = 'classic_green',
  pieceStyleId = 'classic',
  puzzleStatus = null,
  muted = false,
}) {
  const boardRef = useRef(null)
  const size = gameState?.size || gameState?.board?.length || 4
  const board = useMemo(() => gameState?.board || [], [gameState?.board])
  const turn = gameState?.turn || 'w'
  const inCheck = Boolean(gameState?.inCheck)
  const lastMove = gameState?.lastMove || null

  const boardTheme = useMemo(() => getBoardThemeById(boardThemeId), [boardThemeId])
  const files = useMemo(() => getMiniFiles(size), [size])
  const ranks = useMemo(() => getMiniRanks(size), [size])
  const checkedKingPos = useMemo(
    () => (inCheck ? findMiniKing(board, turn) : null),
    [inCheck, board, turn]
  )

  const moveKey = lastMove
    ? `${size}-${lastMove.moveNumber}-${lastMove.turn}-${lastMove.from.r}${lastMove.from.c}-${lastMove.to.r}${lastMove.to.c}`
    : `mini-init-${size}-${turn}`

  // Drag state
  const dragRef = useRef(null)
  const [dragVisual, setDragVisual] = useState(null)
  const [isDragSessionActive, setIsDragSessionActive] = useState(false)

  // Illegal shake feedback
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

  // Escape cancels promotion picker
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

  const rowIndices = useMemo(
    () =>
      flipped
        ? Array.from({ length: size }, (_, i) => size - 1 - i)
        : Array.from({ length: size }, (_, i) => i),
    [size, flipped]
  )
  const colIndices = useMemo(
    () =>
      flipped
        ? Array.from({ length: size }, (_, i) => size - 1 - i)
        : Array.from({ length: size }, (_, i) => i),
    [size, flipped]
  )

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
      const visualCol = Math.min(size - 1, Math.max(0, Math.floor(relX * size)))
      const visualRow = Math.min(size - 1, Math.max(0, Math.floor(relY * size)))
      return {
        r: flipped ? size - 1 - visualRow : visualRow,
        c: flipped ? size - 1 - visualCol : visualCol,
      }
    },
    [size, flipped]
  )

  const latestRef = useRef({})
  useEffect(() => {
    latestRef.current = {
      getSquareFromClientXY,
      onPieceDrop,
      onSquareClick,
      legalMovesForSelected,
      disabled,
      moveKey,
      triggerIllegalShake,
    }
  }, [
    getSquareFromClientXY,
    onPieceDrop,
    onSquareClick,
    legalMovesForSelected,
    disabled,
    moveKey,
    triggerIllegalShake,
  ])

  useEffect(() => {
    if (!isDragSessionActive) return

    const handlePointerMove = (e) => {
      const drag = dragRef.current
      if (!drag || e.pointerId !== drag.pointerId) return
      const { getSquareFromClientXY: toSq } = latestRef.current

      const dx = e.clientX - drag.startX
      const dy = e.clientY - drag.startY
      const threshold = drag.isTouch ? 12 : 4
      const isNowDragging = drag.isDragging || Math.hypot(dx, dy) > threshold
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
        legalMovesForSelected: legals,
        disabled: isDisabled,
        moveKey: curMoveKey,
        triggerIllegalShake: shake,
      } = latestRef.current

      if (drag.moveKey !== curMoveKey || isDisabled) return

      const touchOffsetY = drag.isTouch && drag.isDragging ? -20 : 0
      if (drag.isDragging) {
        const dropSq = toSq(e.clientX, e.clientY, touchOffsetY)
        if (dropSq && (dropSq.r !== drag.fromR || dropSq.c !== drag.fromC)) {
          const isLegal = legals.some(
            (m) => m.to.r === dropSq.r && m.to.c === dropSq.c
          )
          if (isLegal) {
            dropCb?.(drag.fromR, drag.fromC, dropSq.r, dropSq.c)
          } else {
            shake(drag.pieceId)
            dropCb?.(drag.fromR, drag.fromC, dropSq.r, dropSq.c)
          }
        }
      } else if (drag.wasAlreadySelected) {
        clickCb?.(drag.fromR, drag.fromC, false)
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

  const activeDrag =
    dragVisual && dragVisual.moveKey === moveKey && !disabled ? dragVisual : null

  const handleSquarePointerDown = useCallback(
    (e, r, c) => {
      if (e.button !== 0 || disabled) return
      const piece = board?.[r]?.[c]
      const isFriendly = piece && piece.color === turn

      if (isFriendly) {
        e.preventDefault()
        const wasAlreadySelected =
          selectedSquare && selectedSquare.r === r && selectedSquare.c === c
        if (!wasAlreadySelected) {
          onSquareClick?.(r, c, true)
        }
        const pieceId = piece.id || `mini-${piece.color}-${piece.type}-${r}-${c}`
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
          moveKey,
        })
        setIsDragSessionActive(true)
      } else {
        onSquareClick?.(r, c, false)
      }
    },
    [disabled, board, turn, selectedSquare, onSquareClick, moveKey]
  )

  const handleGridPointerDown = useCallback(
    (e) => {
      const sqEl = e.target?.closest?.('[data-r][data-c]')
      if (!sqEl) return
      const r = Number(sqEl.getAttribute('data-r'))
      const c = Number(sqEl.getAttribute('data-c'))
      if (!Number.isInteger(r) || !Number.isInteger(c)) return
      handleSquarePointerDown(e, r, c)
    },
    [handleSquarePointerDown]
  )

  const legalTargetMap = useMemo(() => {
    const map = new Map()
    for (const m of legalMovesForSelected) {
      map.set(`${m.to.r}-${m.to.c}`, m)
    }
    return map
  }, [legalMovesForSelected])

  const hintArrowCoords = useMemo(() => {
    if (!hintArrow?.fromSquare || !hintArrow?.toSquare) return null
    const from = miniSquareToCoords(hintArrow.fromSquare, size)
    const to = miniSquareToCoords(hintArrow.toSquare, size)
    if (!from || !to) return null
    return { from, to }
  }, [hintArrow, size])

  const piecesList = useMemo(() => {
    const list = []
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const piece = board?.[r]?.[c]
        if (piece) {
          list.push({
            ...piece,
            r,
            c,
            key: piece.id || `mini-${piece.color}-${piece.type}-${r}-${c}`,
          })
        }
      }
    }
    return list
  }, [board, size])

  const sizeMaxWidthClass =
    size <= 4
      ? 'max-w-[430px]'
      : size === 5
      ? 'max-w-[500px]'
      : 'max-w-[560px]'

  const statusRingClass =
    puzzleStatus === 'solved'
      ? 'ring-2 ring-emerald-400/70'
      : puzzleStatus === 'wrong'
      ? 'ring-2 ring-red-500/70'
      : ''

  const cellPct = 100 / size

  return (
    <div
      className={`w-full ${sizeMaxWidthClass} mx-auto select-none`}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className={`chess-board-bezel relative transition-shadow ${statusRingClass}`}>
        {/* Pocket Dimension Badge */}
        <div className="absolute -top-2.5 right-3 z-30 px-2 py-0.5 rounded-full bg-[#131826] border border-amber-300/45 text-amber-300 font-mono text-[10px] font-black tracking-wider shadow-md pointer-events-none">
          POCKET {size}×{size}
        </div>

        <div
          ref={boardRef}
          className="relative w-full aspect-square rounded-[0.45rem] overflow-hidden touch-none"
          style={{ backgroundColor: boardTheme.frameColor }}
        >
          {/* N×N Squares Grid */}
          <div
            className="grid w-full h-full"
            onPointerDown={handleGridPointerDown}
            style={{
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
            }}
          >
            {rowIndices.map((r, visRowIdx) =>
              colIndices.map((c, visColIdx) => {
                const isLight = (r + c) % 2 === 0
                const isSelected =
                  selectedSquare && selectedSquare.r === r && selectedSquare.c === c
                const isLastMoveSq =
                  lastMove &&
                  ((lastMove.from.r === r && lastMove.from.c === c) ||
                    (lastMove.to.r === r && lastMove.to.c === c))
                const legalMove = legalTargetMap.get(`${r}-${c}`)
                const isCheckedKing =
                  checkedKingPos && checkedKingPos.r === r && checkedKingPos.c === c
                const isDragHover =
                  activeDrag?.isDragging &&
                  activeDrag.hoverR === r &&
                  activeDrag.hoverC === c

                let bgColor = isLight ? boardTheme.lightSquare : boardTheme.darkSquare
                if (isSelected || isLastMoveSq) {
                  bgColor = isLight ? boardTheme.highlightLight : boardTheme.highlightDark
                }

                const coordColor = isLight ? boardTheme.coordLight : boardTheme.coordDark
                const showRank = visColIdx === 0
                const showFile = visRowIdx === size - 1
                const sqName = miniCoordsToSquare(r, c, size)

                return (
                  <div
                    key={`${r}-${c}`}
                    data-r={r}
                    data-c={c}
                    role="button"
                    tabIndex={-1}
                    aria-label={`Square ${sqName}`}
                    className="relative w-full h-full cursor-pointer"
                    style={{ backgroundColor: bgColor }}
                  >
                    {/* Check radial glow */}
                    {isCheckedKing && (
                      <div
                        className="absolute inset-0 pointer-events-none animate-check-pulse"
                        style={{
                          background:
                            'radial-gradient(circle at center, rgba(239,68,68,0.85) 0%, rgba(220,38,38,0.45) 55%, transparent 82%)',
                        }}
                      />
                    )}

                    {/* Drag hover ring */}
                    {isDragHover && (
                      <div className="absolute inset-0 pointer-events-none ring-inset ring-4 ring-white/65 z-10" />
                    )}

                    {/* Legal move indicator */}
                    {legalMove && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                        {legalMove.captured ? (
                          <div
                            className="w-[82%] h-[82%] rounded-full border-[5px] sm:border-[6px] animate-dot-pop"
                            style={{ borderColor: 'rgba(0, 0, 0, 0.24)' }}
                          />
                        ) : (
                          <div
                            className="w-[30%] h-[30%] rounded-full animate-dot-pop"
                            style={{ backgroundColor: 'rgba(0, 0, 0, 0.24)' }}
                          />
                        )}
                      </div>
                    )}

                    {/* Crisp rank coordinate */}
                    {showRank && (
                      <span
                        className="absolute top-1 left-1.5 font-mono font-extrabold leading-none pointer-events-none select-none text-[11px] sm:text-xs"
                        style={{ color: coordColor }}
                      >
                        {ranks[r]}
                      </span>
                    )}

                    {/* Crisp file coordinate */}
                    {showFile && (
                      <span
                        className="absolute bottom-1 right-1.5 font-mono font-extrabold leading-none pointer-events-none select-none text-[11px] sm:text-xs"
                        style={{ color: coordColor }}
                      >
                        {files[c]}
                      </span>
                    )}
                  </div>
                )
              })
            )}
          </div>

          {/* Pieces Layer (smoothly positioned with percentage transforms) */}
          <div className="absolute inset-0 pointer-events-none z-20">
            {piecesList.map((piece) => {
              const visRow = flipped ? size - 1 - piece.r : piece.r
              const visCol = flipped ? size - 1 - piece.c : piece.c
              const isDragged =
                activeDrag?.isDragging &&
                activeDrag.fromR === piece.r &&
                activeDrag.fromC === piece.c
              const isShaking = illegalShake && illegalShake.pieceId === piece.key
              const svgSrc = getPieceSvg(piece.color, piece.type)
              const visualFilter = getPieceVisualFilter(pieceStyleId, piece.color)

              const baseTransform = `translate3d(${visCol * 100}%, ${visRow * 100}%, 0)`
              const dragTransform = isDragged
                ? `translate3d(${visCol * 100}%, ${visRow * 100}%, 0) translate3d(${activeDrag.dx}px, ${
                    activeDrag.dy + (activeDrag.isTouch ? -20 : 0)
                  }px, 0) scale(1.12)`
                : baseTransform

              return (
                <div
                  key={piece.key}
                  className="chess-piece-mover absolute top-0 left-0 flex items-center justify-center"
                  style={{
                    width: `${cellPct}%`,
                    height: `${cellPct}%`,
                    transform: dragTransform,
                    transition: isDragged
                      ? 'none'
                      : 'transform 165ms cubic-bezier(0.22, 1, 0.36, 1)',
                    zIndex: isDragged ? 40 : 20,
                  }}
                >
                  <img
                    src={svgSrc}
                    alt={`${piece.color === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[piece.type]}`}
                    draggable={false}
                    className={`w-[84%] h-[84%] object-contain select-none ${
                      isShaking ? 'animate-illegal-shake' : ''
                    }`}
                    style={{
                      filter: visualFilter || 'drop-shadow(0 3px 4px rgba(0,0,0,0.34))',
                    }}
                  />
                </div>
              )
            })}
          </div>

          {/* Hint Arrow SVG Overlay */}
          {hintArrowCoords && (
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full pointer-events-none z-25"
            >
              <MiniTaperedArrow
                size={size}
                fromR={hintArrowCoords.from.r}
                fromC={hintArrowCoords.from.c}
                toR={hintArrowCoords.to.r}
                toC={hintArrowCoords.to.c}
                flipped={flipped}
                color={boardTheme.hintArrow || '#f5c563'}
              />
            </svg>
          )}

          {/* Promotion Picker Overlay */}
          {pendingPromotion && (
            <div
              className="absolute inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 animate-fade-in"
              onClick={() => onCancelPromotion?.()}
            >
              <div
                className="chess-panel rounded-2xl p-3.5 sm:p-4 border border-amber-300/40 shadow-2xl space-y-2.5 max-w-[290px] w-full animate-modal-pop"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="text-center">
                  <h4 className="chess-font-display chess-gold-text text-sm font-bold">
                    Promote Pawn
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Choose your promoted piece
                  </p>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {PROMOTION_PIECES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => onSelectPromotion?.(type)}
                      className="aspect-square rounded-xl bg-white/[0.07] hover:bg-amber-400/20 border border-white/15 hover:border-amber-300/60 flex items-center justify-center p-1.5 transition-all cursor-pointer hover:scale-105"
                      title={`Promote to ${PIECE_NAMES[type]}`}
                    >
                      <img
                        src={getPieceSvg(turn, type)}
                        alt={PIECE_NAMES[type]}
                        className="w-full h-full object-contain"
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onCancelPromotion?.()}
                  className="w-full py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
