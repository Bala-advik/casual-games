import { useMemo } from 'react';
import { getConflicts } from '../../sudoku/generator';

const IRREGULAR_REGION_TINTS = [
  'rgba(56, 189, 248, 0.085)',  // sky
  'rgba(249, 115, 22, 0.095)',  // orange
  'rgba(168, 85, 247, 0.09)',   // purple
  'rgba(16, 185, 129, 0.085)',  // emerald
  'rgba(244, 63, 94, 0.085)',   // rose
  'rgba(234, 179, 8, 0.08)',    // gold
  'rgba(59, 130, 246, 0.095)',  // blue
  'rgba(20, 184, 166, 0.09)',   // teal
  'rgba(217, 70, 239, 0.085)',  // fuchsia
];

function normalizeCellRef(cell) {
  if (!cell) return null;
  if (typeof cell === 'string') {
    const [r, c] = cell.split(',').map(Number);
    return Number.isFinite(r) && Number.isFinite(c) ? { row: r, col: c } : null;
  }
  if (Array.isArray(cell) && cell.length >= 2) {
    return { row: cell[0], col: cell[1] };
  }
  if (typeof cell.row === 'number' && typeof cell.col === 'number') {
    return { row: cell.row, col: cell.col };
  }
  return null;
}

function normalizeKeySet(collection) {
  const out = new Set();
  if (!collection) return out;
  const items = collection instanceof Set ? Array.from(collection) : Array.isArray(collection) ? collection : [];
  for (const item of items) {
    if (typeof item === 'string') {
      out.add(item);
    } else if (item && typeof item.row === 'number' && typeof item.col === 'number') {
      out.add(`${item.row},${item.col}`);
    } else if (Array.isArray(item) && item.length >= 2) {
      out.add(`${item[0]},${item[1]}`);
    }
  }
  return out;
}

function getNoteSet(notes, key) {
  if (!notes || !notes[key]) return null;
  const val = notes[key];
  if (val instanceof Set) return val.size > 0 ? val : null;
  if (Array.isArray(val)) return val.length > 0 ? new Set(val) : null;
  return null;
}

/** Solid glowing ice cube (iceMap === 2) matching the reference artwork */
function SolidIceTile() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="w-[78%] h-[78%] pointer-events-none select-none"
      style={{ filter: 'drop-shadow(0 0 6px rgba(56, 189, 248, 0.72))' }}
      aria-label="Solid ice block"
    >
      <defs>
        <linearGradient id="solidIceOuter" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#b8f4ff" />
          <stop offset="35%" stopColor="#4cc9f8" />
          <stop offset="75%" stopColor="#1b95df" />
          <stop offset="100%" stopColor="#0c5ea8" />
        </linearGradient>
        <linearGradient id="solidIceInner" x1="15%" y1="10%" x2="88%" y2="90%">
          <stop offset="0%" stopColor="#e6fbff" stopOpacity="0.92" />
          <stop offset="45%" stopColor="#72dcff" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#26a6ea" stopOpacity="0.88" />
        </linearGradient>
      </defs>
      {/* Outer beveled ice block */}
      <rect
        x="5"
        y="5"
        width="54"
        height="54"
        rx="7"
        fill="url(#solidIceOuter)"
        stroke="#c6f7ff"
        strokeWidth="2"
      />
      {/* Top & left bright crystal bevel */}
      <polygon points="8,8 56,8 48,16 16,16" fill="#d9fbff" opacity="0.65" />
      <polygon points="8,8 16,16 16,48 8,56" fill="#9eeeff" opacity="0.5" />
      {/* Bottom & right deep ice bevel */}
      <polygon points="56,8 56,56 48,48 48,16" fill="#0d69b8" opacity="0.48" />
      <polygon points="8,56 56,56 48,48 16,48" fill="#094f94" opacity="0.55" />
      {/* Inner faceted translucent core */}
      <rect
        x="15"
        y="15"
        width="34"
        height="34"
        rx="4"
        fill="url(#solidIceInner)"
        stroke="#e0fbff"
        strokeWidth="1.2"
        strokeOpacity="0.7"
      />
      {/* Diagonal glassy specular streaks */}
      <path d="M18 33 L33 18 L40 18 L18 40 Z" fill="#ffffff" opacity="0.48" />
      <path d="M27 46 L46 27 L46 33 L33 46 Z" fill="#ffffff" opacity="0.28" />
      {/* Corner sparkle highlight */}
      <circle cx="14" cy="14" r="2.2" fill="#ffffff" opacity="0.9" />
    </svg>
  );
}

/** Jagged fractured blue ice shards (iceMap === 1) matching the reference artwork */
function CrackedIceTile() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="w-[82%] h-[82%] pointer-events-none select-none"
      style={{ filter: 'drop-shadow(0 0 5px rgba(56, 189, 248, 0.58))' }}
      aria-label="Cracked ice shards"
    >
      <defs>
        <linearGradient id="shardLight" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#d4f9ff" />
          <stop offset="50%" stopColor="#58d1ff" />
          <stop offset="100%" stopColor="#1687d4" />
        </linearGradient>
        <linearGradient id="shardMid" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#1c8cd9" />
          <stop offset="60%" stopColor="#6edcff" />
          <stop offset="100%" stopColor="#e0fcff" />
        </linearGradient>
      </defs>
      {/* Top-left jagged chunk */}
      <polygon
        points="11,16 26,11 31,24 19,30 10,25"
        fill="url(#shardLight)"
        stroke="#ccf7ff"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Top-right jagged chunk */}
      <polygon
        points="33,10 50,15 53,27 40,31 33,22"
        fill="url(#shardMid)"
        stroke="#ccf7ff"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Center crystal wedge */}
      <polygon
        points="23,29 37,26 42,39 27,42"
        fill="#8ae7ff"
        stroke="#e6fcff"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {/* Bottom-left shard */}
      <polygon
        points="10,36 22,34 25,49 14,53 8,45"
        fill="url(#shardMid)"
        stroke="#b8f4ff"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {/* Bottom-right shard */}
      <polygon
        points="31,44 46,40 54,48 45,55 32,52"
        fill="url(#shardLight)"
        stroke="#ccf7ff"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {/* Small splinter fragments */}
      <polygon points="28,4 33,7 29,10" fill="#a8f0ff" />
      <polygon points="53,33 59,36 54,41" fill="#7ce3ff" />
      <polygon points="6,29 10,32 7,35" fill="#7ce3ff" />
      <polygon points="24,54 29,56 26,60" fill="#b8f4ff" />
      {/* Glossy highlight facets */}
      <polygon points="15,17 24,14 26,20 17,23" fill="#ffffff" opacity="0.45" />
      <polygon points="37,14 46,17 44,23 36,20" fill="#ffffff" opacity="0.4" />
      <polygon points="27,31 35,29 36,34 28,36" fill="#ffffff" opacity="0.5" />
    </svg>
  );
}

/** Brief frost sparkle burst when an ice tile shatters */
function ShatterBurstOverlay() {
  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible z-20"
      aria-hidden="true"
    >
      <div
        className="w-full h-full rounded-sm border-2 border-cyan-300/90"
        style={{ animation: 'sudokuIceBurst 0.55s ease-out forwards' }}
      />
      <svg
        viewBox="0 0 64 64"
        className="absolute w-[125%] h-[125%]"
        style={{ animation: 'sudokuSparklePop 0.55s ease-out forwards' }}
      >
        <path
          d="M32 6 L35 26 L58 32 L35 38 L32 58 L29 38 L6 32 L29 26 Z"
          fill="#a5f3fc"
          opacity="0.85"
        />
        <circle cx="14" cy="14" r="3" fill="#e0f2fe" />
        <circle cx="51" cy="16" r="2.5" fill="#7dd3fc" />
        <circle cx="15" cy="49" r="2.5" fill="#7dd3fc" />
        <circle cx="50" cy="48" r="3" fill="#e0f2fe" />
      </svg>
    </div>
  );
}

function getModeDisplayLabel(mode, size) {
  if (mode === 'classic') return 'Classic';
  if (mode === 'irregular') return 'Irregular';
  if (mode === 'icebreaker') return 'Ice Breaker';
  if (mode === 'mini') return `Mini ${size}×${size}`;
  return 'Sudoku';
}

export function SudokuBoard({
  puzzleData,
  board,
  notes = {},
  iceMap = null,
  selectedCell = null,
  onSelectCell,
  conflicts = null,
  iceCleared = 0,
  movesLeft = null,
  lastShatteredCells = null,
  shakeCell = null,
  completedWave = null,
  isDuelActive = false,
}) {
  const size = puzzleData?.size ?? board?.length ?? 9;
  const mode = puzzleData?.mode ?? 'classic';
  const regions = puzzleData?.regions ?? null;
  const givens = puzzleData?.puzzle ?? null;
  const effectiveIceMap = iceMap ?? puzzleData?.iceMap ?? null;

  const sel = useMemo(() => normalizeCellRef(selectedCell), [selectedCell]);
  const shakeRef = useMemo(() => normalizeCellRef(shakeCell), [shakeCell]);
  const shatteredSet = useMemo(() => normalizeKeySet(lastShatteredCells), [lastShatteredCells]);

  const conflictSet = useMemo(() => {
    if (conflicts) return normalizeKeySet(conflicts);
    if (board && regions) {
      try {
        return normalizeKeySet(getConflicts(board, regions, size, mode));
      } catch {
        return new Set();
      }
    }
    return new Set();
  }, [conflicts, board, regions, size, mode]);

  const hasDistinctRegions = useMemo(() => {
    if (!regions || !regions.length) return false;
    const seen = new Set();
    for (let r = 0; r < regions.length; r++) {
      for (let c = 0; c < regions[r].length; c++) {
        seen.add(regions[r][c]);
        if (seen.size > 1) return true;
      }
    }
    return false;
  }, [regions]);

  const filledCount = useMemo(() => {
    if (!board) return 0;
    let count = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (board[r]?.[c] > 0) count++;
      }
    }
    return count;
  }, [board, size]);

  if (!puzzleData || !board) {
    return (
      <div className="w-full max-w-[460px] aspect-square rounded-lg bg-[#0d1220] border-2 border-slate-700/60 flex items-center justify-center text-slate-400 text-sm">
        Loading puzzle…
      </div>
    );
  }

  const selectedValue = sel ? board[sel.row]?.[sel.col] || 0 : 0;
  const selectedRegion = sel && regions ? regions[sel.row]?.[sel.col] : null;
  const totalCells = size * size;
  const targetIce = puzzleData.targetIce ?? 0;
  const isLowMoves = mode === 'icebreaker' && typeof movesLeft === 'number' && movesLeft <= 3;

  // Explicit responsive board width bounded by both vw and dvh on mobile (< lg) so play fits in 100dvh with zero scroll
  const boardWidthClass = isDuelActive
    ? size === 3
      ? 'w-[min(calc(100vw-20px),calc(100dvh-276px),340px)] sm:w-[min(calc(100vw-32px),calc(100dvh-332px),340px)] lg:w-[340px]'
      : size === 4
      ? 'w-[min(calc(100vw-20px),calc(100dvh-276px),390px)] sm:w-[min(calc(100vw-32px),calc(100dvh-332px),390px)] lg:w-[390px]'
      : size === 6
      ? 'w-[min(calc(100vw-20px),calc(100dvh-276px),445px)] sm:w-[min(calc(100vw-32px),calc(100dvh-332px),445px)] lg:w-[445px]'
      : 'w-[min(calc(100vw-20px),calc(100dvh-276px),500px)] sm:w-[min(calc(100vw-32px),calc(100dvh-332px),500px)] lg:w-[500px]'
    : size === 3
    ? 'w-[min(calc(100vw-20px),calc(100dvh-240px),340px)] sm:w-[min(calc(100vw-32px),calc(100dvh-296px),340px)] lg:w-[340px]'
    : size === 4
    ? 'w-[min(calc(100vw-20px),calc(100dvh-240px),390px)] sm:w-[min(calc(100vw-32px),calc(100dvh-296px),390px)] lg:w-[390px]'
    : size === 6
    ? 'w-[min(calc(100vw-20px),calc(100dvh-240px),445px)] sm:w-[min(calc(100vw-32px),calc(100dvh-296px),445px)] lg:w-[445px]'
    : 'w-[min(calc(100vw-20px),calc(100dvh-240px),500px)] sm:w-[min(calc(100vw-32px),calc(100dvh-296px),500px)] lg:w-[500px]';

  // Crisp numeral typography scaled cleanly per grid size
  const digitTextClass =
    size === 3
      ? 'text-[38px] sm:text-[54px]'
      : size === 4
      ? 'text-[32px] sm:text-[46px]'
      : size === 6
      ? 'text-[24px] sm:text-[34px]'
      : 'text-[19px] sm:text-[27px] md:text-[30px]';

  // Notes mini-grid dimensions
  const noteCols = size === 4 ? 2 : 3;
  const noteDigits = Array.from({ length: size }, (_, i) => i + 1);
  const noteTextClass =
    size === 3
      ? 'text-[11px] sm:text-[14px]'
      : size === 4
      ? 'text-[10px] sm:text-[13px]'
      : size === 6
      ? 'text-[8.5px] sm:text-[11px]'
      : 'text-[7.5px] sm:text-[10px]';

  const statusPillBg =
    mode === 'icebreaker'
      ? 'bg-[#112a38]/95 border-[#295c73]/80'
      : mode === 'irregular'
      ? 'bg-[#2a1a12]/90 border-orange-500/40'
      : mode === 'mini'
      ? 'bg-[#1d1738]/90 border-violet-400/40'
      : 'bg-[#111e38]/95 border-sky-400/35';

  return (
    <div className={`${boardWidthClass} shrink-0 flex flex-col items-center select-none`}>
      <style>{`
        @keyframes sudokuIceBurst {
          0% { transform: scale(0.65); opacity: 0.95; }
          100% { transform: scale(1.35); opacity: 0; }
        }
        @keyframes sudokuSparklePop {
          0% { transform: scale(0.4) rotate(0deg); opacity: 1; }
          60% { transform: scale(1.08) rotate(22deg); opacity: 0.9; }
          100% { transform: scale(1.3) rotate(40deg); opacity: 0; }
        }
        @keyframes sudokuCellShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-4px); }
          40% { transform: translateX(4px); }
          60% { transform: translateX(-3px); }
          80% { transform: translateX(3px); }
        }
      `}</style>

      {/* Top Status Pill seated above the board */}
      <div
        className={`w-[92%] sm:w-[86%] flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 py-1 sm:py-1.5 rounded-t-xl border border-b-0 text-[11px] sm:text-[13px] whitespace-nowrap shadow-md backdrop-blur-sm ${statusPillBg}`}
      >
        {mode === 'icebreaker' ? (
          <>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-slate-300/90 font-medium">Cleared:</span>
              <span className="font-bold text-white tabular-nums tracking-tight">
                {iceCleared}/{targetIce}
              </span>
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-slate-300/90 font-medium">Moves Left:</span>
              <span
                className={`font-bold tabular-nums tracking-tight ${
                  isLowMoves ? 'text-rose-300 animate-pulse' : 'text-white'
                }`}
              >
                {movesLeft ?? 0}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="font-semibold text-slate-100">
                {getModeDisplayLabel(mode, size)}
              </span>
              {mode !== 'mini' && (
                <span className="text-slate-400 text-[11px] font-medium">
                  {size}×{size}
                </span>
              )}
              {puzzleData.dateKey && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-semibold uppercase tracking-wide">
                  Daily
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-slate-300/90 font-medium tabular-nums">
                {filledCount}/{totalCells}
              </span>
              <div className="hidden xs:block w-14 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-400 transition-all duration-300"
                  style={{ width: `${Math.round((filledCount / totalCells) * 100)}%` }}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Main Square Sudoku Grid */}
      <div
        role="grid"
        aria-label={`${getModeDisplayLabel(mode, size)} Sudoku Board`}
        className="w-full aspect-square bg-[#0b0f19] border-[3.5px] sm:border-[4px] border-[#9298b0] shadow-[0_14px_40px_rgba(0,0,0,0.6)] overflow-hidden"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: size }).map((_, r) =>
          Array.from({ length: size }).map((__, c) => {
            const key = `${r},${c}`;
            const val = board[r]?.[c] ?? 0;
            const isGiven = (givens?.[r]?.[c] ?? 0) !== 0;
            const iceLevel = effectiveIceMap?.[r]?.[c] ?? 0;
            const isSelected = sel?.row === r && sel?.col === c;
            const isConflict = conflictSet.has(key);
            const isShattered = shatteredSet.has(key);
            const isShaking = shakeRef?.row === r && shakeRef?.col === c;
            const waveDelayMs = completedWave?.cells?.[key];
            const isWaveAnimating = typeof waveDelayMs === 'number';

            const regionId = regions?.[r]?.[c] ?? 0;
            const isPeer =
              sel &&
              !isSelected &&
              (sel.row === r ||
                sel.col === c ||
                (hasDistinctRegions && selectedRegion !== null && regionId === selectedRegion));
            const isSameDigit =
              selectedValue > 0 && val === selectedValue && !isSelected;

            const cellNotes = val === 0 ? getNoteSet(notes, key) : null;

            // Dynamic thick region boundary borders
            const topRegionWall =
              r > 0 && regions && regions[r]?.[c] !== regions[r - 1]?.[c];
            const leftRegionWall =
              c > 0 && regions && regions[r]?.[c] !== regions[r]?.[c - 1];

            const borderStyle = {
              borderTopWidth: r === 0 ? '0px' : topRegionWall ? '3px' : '1px',
              borderTopColor: topRegionWall
                ? '#969cb5'
                : 'rgba(148, 158, 184, 0.34)',
              borderTopStyle: 'solid',
              borderLeftWidth: c === 0 ? '0px' : leftRegionWall ? '3px' : '1px',
              borderLeftColor: leftRegionWall
                ? '#969cb5'
                : 'rgba(148, 158, 184, 0.34)',
              borderLeftStyle: 'solid',
            };

            // Layer background carefully: irregular region tint < peer < same-digit < selected < conflict
            const irregularTint =
              mode === 'irregular'
                ? IRREGULAR_REGION_TINTS[regionId % IRREGULAR_REGION_TINTS.length]
                : null;

            let overlayClass = '';
            if (isConflict) {
              overlayClass = 'bg-rose-500/30';
            } else if (isSelected) {
              overlayClass =
                iceLevel === 2
                  ? 'bg-cyan-500/22 ring-2 ring-inset ring-cyan-300/90'
                  : 'bg-sky-500/28 ring-2 ring-inset ring-cyan-400';
            } else if (isSameDigit) {
              overlayClass = 'bg-sky-400/24';
            } else if (isPeer) {
              overlayClass = 'bg-slate-400/12';
            } else if (iceLevel === 1) {
              overlayClass = 'hover:bg-cyan-500/12';
            } else if (iceLevel === 0) {
              overlayClass = 'hover:bg-slate-400/10';
            }

            const digitColorClass = isConflict
              ? 'text-rose-300 font-semibold'
              : isGiven
              ? 'text-white font-normal'
              : 'text-sky-300 font-medium drop-shadow-[0_0_8px_rgba(56,189,248,0.35)]';

            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                aria-selected={isSelected}
                aria-label={`Row ${r + 1} Column ${c + 1}${
                  val ? `, value ${val}` : iceLevel === 2 ? ', solid ice' : iceLevel === 1 ? ', cracked ice' : ', empty'
                }`}
                onClick={() => onSelectCell?.(r, c)}
                style={{
                  ...borderStyle,
                  animation: isShaking ? 'sudokuCellShake 0.34s ease-in-out' : undefined,
                }}
                className="relative flex items-center justify-center p-0 m-0 bg-[#0c101b] focus:outline-none cursor-pointer"
              >
                {/* Subtle distinct dark tint per irregular polyomino region */}
                {irregularTint && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{ backgroundColor: irregularTint }}
                    aria-hidden="true"
                  />
                )}

                {/* Interactive state highlight layer (selection, conflict, peer, same digit) */}
                <div
                  className={`pointer-events-none absolute inset-0 transition-colors duration-100 ${overlayClass}`}
                  aria-hidden="true"
                />

                {/* Completed Row / Column / Region Celebratory Wave Glow */}
                {isWaveAnimating && (
                  <div
                    key={`wave-${completedWave.id}`}
                    className="pointer-events-none absolute inset-0 z-[5] animate-sudoku-unit-wave"
                    style={{ animationDelay: `${waveDelayMs}ms` }}
                    aria-hidden="true"
                  />
                )}
                {/* Solid Ice Block (iceLevel === 2) */}
                {iceLevel === 2 && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <SolidIceTile />
                  </div>
                )}

                {/* Cracked Ice Shards (iceLevel === 1) */}
                {iceLevel === 1 && val === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <CrackedIceTile />
                  </div>
                )}

                {/* Main Numeral */}
                {val > 0 && iceLevel !== 2 && (
                  <span
                    key={isWaveAnimating ? `num-wave-${completedWave.id}` : 'num'}
                    className={`relative z-10 leading-none tabular-nums ${digitTextClass} ${digitColorClass} ${
                      isWaveAnimating ? 'animate-sudoku-unit-digit' : ''
                    }`}
                    style={isWaveAnimating ? { animationDelay: `${waveDelayMs}ms` } : undefined}
                  >
                    {val}
                  </span>
                )}

                {/* Pencil Marks (Notes) */}
                {val === 0 && iceLevel !== 2 && cellNotes && (
                  <div
                    className={`relative z-10 w-full h-full grid items-center justify-items-center p-[2px] sm:p-[3px] ${
                      iceLevel === 1 ? 'bg-slate-950/45' : ''
                    }`}
                    style={{
                      gridTemplateColumns: `repeat(${noteCols}, minmax(0, 1fr))`,
                    }}
                  >
                    {noteDigits.map((d) => {
                      const hasNote = cellNotes.has(d);
                      const highlightNote = hasNote && selectedValue === d;
                      return (
                        <span
                          key={d}
                          className={`leading-none tabular-nums font-medium ${noteTextClass} ${
                            highlightNote
                              ? 'text-cyan-300 font-bold'
                              : hasNote
                              ? 'text-slate-300/90'
                              : 'opacity-0'
                          }`}
                        >
                          {d}
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Ice Shatter Sparkle Burst */}
                {isShattered && <ShatterBurstOverlay />}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export default SudokuBoard;
