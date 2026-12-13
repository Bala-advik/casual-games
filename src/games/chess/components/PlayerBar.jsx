import { useMemo, useEffect, useRef } from 'react'
import {
  getPieceSvg,
  getPieceVisualFilter,
  PIECE_NAMES,
} from '../assets/pieces'
import { playChessSound } from '../utils/sound'

const CAPTURE_ORDER = ['q', 'r', 'b', 'n', 'p']

function formatClock(ms) {
  if (ms === null || ms === undefined) return null
  const clamped = Math.max(0, ms)
  if (clamped === 0) return '0:00.0'

  const totalSeconds = Math.floor(clamped / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60

  if (minutes === 0 && totalSeconds < 10) {
    const tenths = Math.floor((clamped % 1000) / 100)
    return `0:${String(seconds).padStart(2, '0')}.${tenths}`
  }

  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export default function PlayerBar({
  color,
  label,
  subLabel,
  isActiveTurn = false,
  isAIThinking = false,
  capturedPieces = [],
  materialAdvantage = 0,
  timeMs = null,
  isTimed = false,
  incrementSeconds = 0,
  avatar = null,
  accuracy = null,
  eloDelta = null,
  pieceStyleId = 'classic',
  botDialogue = null,
  muted = false,
}) {
  const isFlagged = isTimed && timeMs !== null && timeMs <= 0
  const isCriticalTime = isTimed && timeMs !== null && timeMs > 0 && timeMs < 10000
  const isWarningTime =
    isTimed && timeMs !== null && timeMs >= 10000 && timeMs < 30000

  // Play once-per-second tick audio during active critical low-time (<10s)
  const lastTickSecRef = useRef(null)
  const currentCritSec = isCriticalTime ? Math.ceil(timeMs / 1000) : null

  useEffect(() => {
    if (!isActiveTurn || !isCriticalTime || muted || currentCritSec === null) {
      lastTickSecRef.current = null
      return
    }
    if (lastTickSecRef.current !== currentCritSec) {
      lastTickSecRef.current = currentCritSec
      playChessSound('tick', muted, 0.72)
    }
  }, [isActiveTurn, isCriticalTime, currentCritSec, muted])

  // Group and sort captured pieces by standard value order (Q > R > B > N > P)
  const groupedCaptures = useMemo(() => {
    if (!Array.isArray(capturedPieces) || capturedPieces.length === 0) return []
    const groups = new Map()
    for (const p of capturedPieces) {
      if (!p?.type) continue
      if (!groups.has(p.type)) groups.set(p.type, [])
      groups.get(p.type).push(p)
    }
    const ordered = []
    for (const type of CAPTURE_ORDER) {
      const list = groups.get(type)
      if (list && list.length > 0) {
        ordered.push({ type, pieces: list })
      }
    }
    return ordered
  }, [capturedPieces])

  const kingFilter = getPieceVisualFilter(pieceStyleId, color)

  return (
    <div
      className={`relative w-full flex items-center justify-between gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl transition-colors duration-200 ${
        isActiveTurn ? 'chess-player-bar-active' : 'chess-player-bar'
      }`}
    >
      {/* Left: Avatar + Name + Captured Pieces */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <div
          className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 border shadow-sm transition-[box-shadow,border-color] duration-200 ${
            color === 'w'
              ? 'bg-gradient-to-br from-[#f6f1de] to-[#e2d8be] border-amber-200/70 text-slate-900'
              : 'bg-gradient-to-br from-[#272f42] to-[#141926] border-slate-500/50 text-stone-100'
          } ${isActiveTurn ? 'ring-2 ring-amber-300/60 ring-offset-1 ring-offset-[#151a27]' : ''}`}
        >
          {avatar ? (
            <span className="text-lg sm:text-xl leading-none select-none" aria-hidden="true">
              {avatar}
            </span>
          ) : (
            <img
              src={getPieceSvg({ color, type: 'k' }, pieceStyleId)}
              alt={color === 'w' ? 'White' : 'Black'}
              style={kingFilter ? { filter: kingFilter } : undefined}
              className="w-6 h-6 sm:w-7 sm:h-7 object-contain"
            />
          )}
        </div>

        <div className="flex flex-col min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
            <span className="font-bold text-xs sm:text-[15px] text-stone-100 truncate tracking-tight">
              {label}
            </span>

            {subLabel && (
              <span className="text-[10px] sm:text-[11px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-amber-400/12 text-amber-300 border border-amber-300/25 shadow-xs truncate max-w-[110px] sm:max-w-none shrink-0">
                {subLabel}
              </span>
            )}

            {typeof eloDelta === 'number' && eloDelta !== 0 && (
              <span
                className={`text-[10px] font-mono font-black px-1.5 py-0.5 rounded-md border shrink-0 ${
                  eloDelta > 0
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                }`}
              >
                {eloDelta > 0 ? `+${eloDelta}` : eloDelta}
              </span>
            )}

            {typeof accuracy === 'number' && Number.isFinite(accuracy) && (
              <span
                title="Game accuracy"
                className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-500/30 shrink-0"
              >
                {Math.round(accuracy)}%
              </span>
            )}

            {isActiveTurn && !isAIThinking && (
              <span
                aria-label="Active turn"
                className="w-2 h-2 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(245,197,99,0.8)] animate-pulse shrink-0"
              />
            )}

            {isAIThinking && (
              <span className="text-[10px] sm:text-xs font-semibold text-amber-300 animate-pulse shrink-0">
                Thinking...
              </span>
            )}
          </div>

          {/* Captured pieces (grouped Q > R > B > N > P) & material score */}
          <div className="flex items-center gap-1.5 h-[18px] sm:h-[20px] flex-nowrap overflow-hidden mt-0.5">
            {groupedCaptures.length > 0 ? (
              <div className="flex items-center gap-1 flex-nowrap overflow-hidden">
                {groupedCaptures.map(({ type, pieces }) => (
                  <div
                    key={type}
                    className="flex items-center -space-x-2"
                    title={`${pieces.length} ${PIECE_NAMES[type]}${
                      pieces.length > 1 ? 's' : ''
                    } captured`}
                  >
                    {pieces.map((p, idx) => {
                      const filter = getPieceVisualFilter(pieceStyleId, p.color)
                      return (
                        <img
                          key={p.id || `${type}-${idx}`}
                          src={getPieceSvg(p, pieceStyleId)}
                          alt={PIECE_NAMES[p.type] || p.type}
                          style={filter ? { filter } : undefined}
                          className="w-4 h-4 sm:w-[18px] sm:h-[18px] object-contain drop-shadow-xs"
                        />
                      )
                    })}
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-[11px] text-stone-500 font-medium">
                No captures
              </span>
            )}

            {materialAdvantage > 0 && (
              <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/25 leading-none">
                +{materialAdvantage}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: Chess Clock */}
      {isTimed && (
        <div className="flex items-center gap-1.5 shrink-0">
          {incrementSeconds > 0 && (
            <span
              title={`+${incrementSeconds}s Fischer increment per move`}
              className="hidden sm:inline-block text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-white/6 text-stone-400 border border-white/10"
            >
              +{incrementSeconds}s
            </span>
          )}
          <div
            aria-label={`${label} clock: ${formatClock(timeMs)}`}
            className={`min-w-[60px] sm:min-w-[74px] justify-center px-2.5 sm:px-3.5 py-1.5 rounded-lg font-mono font-bold tabular-nums text-sm sm:text-lg tracking-tight shrink-0 border transition-colors shadow-sm flex items-center gap-1 ${
              isFlagged
                ? 'bg-red-950 border-red-500/80 text-red-200'
                : isActiveTurn
                ? isCriticalTime
                  ? 'bg-red-800/90 border-red-400 text-white animate-urgent-pulse'
                  : isWarningTime
                  ? 'bg-amber-900/75 border-amber-400/75 text-amber-100'
                  : color === 'w'
                  ? 'bg-gradient-to-b from-[#f6f1de] to-[#e5dcc3] text-[#111622] border-amber-200 shadow-[0_0_16px_rgba(245,197,99,0.22)]'
                  : 'bg-gradient-to-b from-[#2b8a57] to-[#1e6840] text-white border-emerald-300/60 shadow-[0_0_16px_rgba(16,185,129,0.28)]'
                : isCriticalTime
                ? 'bg-red-950/60 text-red-300 border-red-500/40'
                : 'bg-[#0b0f19]/90 text-slate-300 border-white/10'
            }`}
          >
            {isFlagged && (
              <span className="text-xs leading-none" aria-hidden="true">
                🚩
              </span>
            )}
            <span>{formatClock(timeMs)}</span>
          </div>
        </div>
      )}
      {/* Optional Bot Speech Bubble (floating overlay so board never shifts vertically) */}
      {botDialogue && (
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-full mt-1 z-30 max-w-[92%]">
          <span className="block text-[11px] italic text-stone-200 bg-[#121726]/95 border border-amber-300/30 rounded-md px-2.5 py-0.5 shadow-lg truncate animate-speech-in">
            &ldquo;{botDialogue}&rdquo;
          </span>
        </div>
      )}
    </div>
  )
}
