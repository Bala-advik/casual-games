import { useMemo } from 'react';
import { getRemainingCounts } from '../../sudoku/generator';
import { formatTime } from '../../sudoku/storage';

export function ModeBadgeIcon({ mode = 'classic', className = 'w-7 h-7' }) {
  if (mode === 'icebreaker') {
    return (
      <svg
        viewBox="0 0 36 36"
        className={className}
        style={{ filter: 'drop-shadow(0 0 6px rgba(56, 189, 248, 0.55))' }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ctrlIceGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#c5f7ff" />
            <stop offset="45%" stopColor="#4cc9f8" />
            <stop offset="100%" stopColor="#0c62b0" />
          </linearGradient>
        </defs>
        <rect
          x="3"
          y="3"
          width="30"
          height="30"
          rx="5"
          fill="url(#ctrlIceGrad)"
          stroke="#d0f9ff"
          strokeWidth="1.6"
        />
        <rect
          x="8.5"
          y="8.5"
          width="19"
          height="19"
          rx="2.5"
          fill="#80e3ff"
          fillOpacity="0.6"
          stroke="#e6fcff"
          strokeWidth="1"
        />
        <path d="M10 19 L19 10 L23 10 L10 23 Z" fill="#ffffff" opacity="0.55" />
        <circle cx="9.5" cy="9.5" r="1.6" fill="#ffffff" />
      </svg>
    );
  }

  if (mode === 'irregular') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <rect x="3" y="3" width="30" height="30" rx="5" fill="#4f2209" stroke="#f97316" strokeWidth="1.5" />
        {/* Interlocking orange/amber polyomino pieces */}
        <path d="M7 7 H21 V15 H15 V21 H7 Z" fill="#fb923c" stroke="#1e1008" strokeWidth="1.4" />
        <path d="M21 7 H29 V23 H21 V15 Z" fill="#ea580c" stroke="#1e1008" strokeWidth="1.4" />
        <path d="M7 21 H15 V15 H21 V29 H7 Z" fill="#fdba74" stroke="#1e1008" strokeWidth="1.4" />
        <rect x="21" y="23" width="8" height="6" fill="#f97316" stroke="#1e1008" strokeWidth="1.4" />
      </svg>
    );
  }

  if (mode === 'mini') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="ctrlMiniGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#4338ca" />
          </linearGradient>
        </defs>
        <rect
          x="3"
          y="3"
          width="30"
          height="30"
          rx="5"
          fill="url(#ctrlMiniGrad)"
          stroke="#c4b5fd"
          strokeWidth="1.5"
        />
        <line x1="18" y1="6" x2="18" y2="30" stroke="#ede9fe" strokeWidth="1.6" strokeOpacity="0.85" />
        <line x1="6" y1="18" x2="30" y2="18" stroke="#ede9fe" strokeWidth="1.6" strokeOpacity="0.85" />
        {/* Sparkle star */}
        <path
          d="M24.5 8.5 L25.5 11.2 L28.2 12.2 L25.5 13.2 L24.5 15.9 L23.5 13.2 L20.8 12.2 L23.5 11.2 Z"
          fill="#fef08a"
        />
        <text x="12" y="15.5" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="700">
          4
        </text>
        <text x="12" y="27" textAnchor="middle" fill="#ddd6fe" fontSize="8.5" fontWeight="700">
          1
        </text>
        <text x="24" y="27" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="700">
          3
        </text>
      </svg>
    );
  }

  // Classic 9x9 blue grid icon
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ctrlClassicGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4f88cc" />
          <stop offset="100%" stopColor="#1b427d" />
        </linearGradient>
      </defs>
      <rect
        x="3"
        y="3"
        width="30"
        height="30"
        rx="5"
        fill="url(#ctrlClassicGrad)"
        stroke="#93c5fd"
        strokeWidth="1.5"
      />
      <line x1="13" y1="5" x2="13" y2="31" stroke="#dbeafe" strokeWidth="1.3" strokeOpacity="0.7" />
      <line x1="23" y1="5" x2="23" y2="31" stroke="#dbeafe" strokeWidth="1.3" strokeOpacity="0.7" />
      <line x1="5" y1="13" x2="31" y2="13" stroke="#dbeafe" strokeWidth="1.3" strokeOpacity="0.7" />
      <line x1="5" y1="23" x2="31" y2="23" stroke="#dbeafe" strokeWidth="1.3" strokeOpacity="0.7" />
      <text x="8.5" y="11" textAnchor="middle" fill="#ffffff" fontSize="6.5" fontWeight="700">
        8
      </text>
      <text x="18" y="20.5" textAnchor="middle" fill="#ffffff" fontSize="6.5" fontWeight="700">
        5
      </text>
      <text x="27.5" y="29.5" textAnchor="middle" fill="#ffffff" fontSize="6.5" fontWeight="700">
        9
      </text>
    </svg>
  );
}

function formatDifficulty(diff) {
  if (!diff) return 'Easy';
  return diff.charAt(0).toUpperCase() + diff.slice(1);
}

function getModeTitle(mode, size) {
  if (mode === 'classic') return 'Classic';
  if (mode === 'irregular') return 'Irregular';
  if (mode === 'icebreaker') return 'Ice Breaker';
  if (mode === 'mini') return `Mini ${size}×${size}`;
  return 'Sudoku';
}

export function SudokuControls({
  puzzleData,
  elapsedSec = 0,
  mistakes = 0,
  notesMode = false,
  onToggleNotes,
  onErase,
  onUndo,
  canUndo = false,
  onHint,
  hintsLeft = 3,
  onDigitInput,
  remainingCounts = null,
  board = null,
  isPaused = false,
  onTogglePause,
}) {
  const mode = puzzleData?.mode ?? 'classic';
  const size = puzzleData?.size ?? 9;
  const difficulty = puzzleData?.difficulty ?? 'easy';
  const digits = Array.from({ length: size }, (_, i) => i + 1);

  const effectiveRemainingCounts = useMemo(() => {
    if (remainingCounts) return remainingCounts;
    const sourceBoard = board ?? puzzleData?.puzzle;
    if (!sourceBoard) return null;
    try {
      return getRemainingCounts(sourceBoard, size);
    } catch {
      return null;
    }
  }, [remainingCounts, board, puzzleData, size]);

  const keypadColsClass =
    size === 3
      ? 'grid-cols-3 lg:grid-cols-3'
      : size === 4
        ? 'grid-cols-4 lg:grid-cols-2'
        : size === 6
          ? 'grid-cols-6 lg:grid-cols-3'
          : 'grid-cols-9 lg:grid-cols-3';

  return (
    <aside
      aria-label="Sudoku Controls"
      className="w-full max-w-[500px] lg:w-[248px] xl:w-[264px] flex flex-col gap-1.5 sm:gap-2.5 lg:gap-4 select-none shrink-0"
    >
      {/* Mode Info Card (compact single-row bar on mobile, framed card on desktop) */}
      <div className="w-full rounded-md bg-[#0e1526]/92 border border-slate-400/55 shadow-[0_10px_28px_rgba(0,0,0,0.45)] backdrop-blur-sm overflow-hidden">
        <div className="px-2.5 py-1.5 lg:px-4 lg:pt-3.5 lg:pb-3 flex flex-row lg:flex-col items-center justify-between lg:justify-center gap-2 text-left lg:text-center">
          <div className="flex items-center gap-2 lg:justify-center min-w-0">
            <ModeBadgeIcon mode={mode} className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7 shrink-0" />
            <div className="min-w-0 flex items-baseline gap-1.5 lg:block">
              <h2 className="text-sm sm:text-base lg:text-[22px] font-bold tracking-tight text-white leading-tight truncate">
                {getModeTitle(mode, size)}
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] lg:justify-center lg:mt-1 lg:text-[13px] text-slate-300/90 shrink-0">
                <span>{formatDifficulty(difficulty)}</span>
                {puzzleData?.dateKey && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[9px] sm:text-[10px] font-semibold">
                    Daily
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Mobile inline timer + mistakes */}
          <div className="flex lg:hidden items-center gap-1.5 shrink-0 text-[11px] sm:text-xs">
            <button
              type="button"
              onClick={onTogglePause}
              disabled={!onTogglePause}
              title={isPaused ? 'Resume timer' : 'Pause timer'}
              className={`flex items-center gap-1 px-2 py-0.5 sm:py-1 rounded transition-colors cursor-pointer ${
                isPaused
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                  : 'bg-[#0a101e]/80 text-slate-200 hover:bg-slate-700/45 border border-slate-600/40'
              }`}
            >
              {isPaused ? (
                <svg className="w-3 h-3 fill-current" viewBox="0 0 24 24">
                  <polygon points="6,4 20,12 6,20" />
                </svg>
              ) : (
                <svg className="w-3 h-3 fill-current" viewBox="0 0 24 24">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              )}
              <span className="font-semibold tabular-nums">{formatTime(elapsedSec)}</span>
            </button>
            <div className="flex items-center gap-1 px-1 py-0.5 text-slate-300">
              <span className="text-slate-400 text-[10px] sm:text-[11px]">Err:</span>
              <span className={`font-bold tabular-nums ${mistakes > 0 ? 'text-rose-300' : 'text-slate-100'}`}>
                {mistakes}
              </span>
            </div>
          </div>
        </div>

        {/* Desktop Live Timer + Mistakes Bar */}
        <div className="hidden lg:flex px-3.5 py-2 bg-[#0a101e]/90 border-t border-slate-600/40 items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={onTogglePause}
            disabled={!onTogglePause}
            title={isPaused ? 'Resume timer' : 'Pause timer'}
            className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors cursor-pointer ${
              isPaused
                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                : 'text-slate-200 hover:bg-slate-700/45 border border-transparent'
            }`}
          >
            {isPaused ? (
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <polygon points="6,4 20,12 6,20" />
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            )}
            <span className="font-semibold tabular-nums tracking-wide">
              {formatTime(elapsedSec)}
            </span>
          </button>

          <div className="flex items-center gap-1.5 px-2 py-1 text-slate-300">
            <span className="text-slate-400">Mistakes:</span>
            <span
              className={`font-bold tabular-nums ${
                mistakes > 0 ? 'text-rose-300' : 'text-slate-100'
              }`}
            >
              {mistakes}
            </span>
          </div>
        </div>
      </div>

      {/* Tool Action Buttons (4-up compact row on mobile, 2x2 on desktop) */}
      <div className="grid grid-cols-4 lg:grid-cols-2 gap-1.5 sm:gap-2">
        {/* Notes Toggle */}
        <button
          type="button"
          onClick={onToggleNotes}
          aria-pressed={notesMode}
          className={`flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-0.5 lg:gap-1 px-1.5 lg:px-3 py-1.5 lg:py-2.5 min-h-[40px] lg:min-h-[44px] rounded-lg border text-[10px] sm:text-xs lg:text-[13px] font-medium transition-all duration-150 cursor-pointer ${
            notesMode
              ? 'bg-sky-500/20 border-cyan-400/80 text-cyan-100 shadow-[0_0_14px_rgba(56,189,248,0.28)]'
              : 'bg-[#172134]/90 border-slate-500/50 text-slate-200 hover:bg-[#21304b] hover:border-slate-400/70'
          }`}
        >
          <span className="flex items-center gap-1 lg:gap-1.5">
            <svg
              className="w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
            <span>Notes</span>
          </span>
          <span
            className={`px-1.5 py-[1px] lg:py-0.5 rounded text-[8.5px] lg:text-[10px] font-bold uppercase tracking-wider leading-tight ${
              notesMode
                ? 'bg-cyan-400 text-slate-950'
                : 'bg-slate-700/80 text-slate-400'
            }`}
          >
            {notesMode ? 'ON' : 'OFF'}
          </span>
        </button>

        {/* Erase */}
        <button
          type="button"
          onClick={onErase}
          className="flex flex-col lg:flex-row items-center justify-center gap-0.5 lg:gap-2 px-1.5 lg:px-3 py-1.5 lg:py-2.5 min-h-[40px] lg:min-h-[44px] rounded-lg bg-[#172134]/90 border border-slate-500/50 text-slate-200 hover:bg-[#21304b] hover:border-slate-400/70 active:scale-[0.98] text-[10px] sm:text-xs lg:text-[13px] font-medium transition-all duration-150 cursor-pointer"
        >
          <svg
            className="w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
            <path d="M22 21H7" />
            <path d="m5 11 9 9" />
          </svg>
          <span>Erase</span>
        </button>

        {/* Undo */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          className={`flex flex-col lg:flex-row items-center justify-center gap-0.5 lg:gap-2 px-1.5 lg:px-3 py-1.5 lg:py-2.5 min-h-[40px] lg:min-h-[44px] rounded-lg border text-[10px] sm:text-xs lg:text-[13px] font-medium transition-all duration-150 ${
            canUndo
              ? 'bg-[#172134]/90 border-slate-500/50 text-slate-200 hover:bg-[#21304b] hover:border-slate-400/70 active:scale-[0.98] cursor-pointer'
              : 'bg-[#121929]/60 border-slate-700/40 text-slate-500 cursor-not-allowed'
          }`}
        >
          <svg
            className="w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 7v6h6" />
            <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
          </svg>
          <span>Undo</span>
        </button>

        {/* Hint */}
        <button
          type="button"
          onClick={onHint}
          disabled={hintsLeft <= 0}
          className={`flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-0.5 lg:gap-1 px-1.5 lg:px-3 py-1.5 lg:py-2.5 min-h-[40px] lg:min-h-[44px] rounded-lg border text-[10px] sm:text-xs lg:text-[13px] font-medium transition-all duration-150 ${
            hintsLeft > 0
              ? 'bg-[#172134]/90 border-slate-500/50 text-slate-200 hover:bg-[#21304b] hover:border-amber-400/60 active:scale-[0.98] cursor-pointer'
              : 'bg-[#121929]/60 border-slate-700/40 text-slate-500 cursor-not-allowed'
          }`}
        >
          <span className="flex items-center gap-1 lg:gap-1.5">
            <svg
              className={`w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0 ${hintsLeft > 0 ? 'text-amber-300' : 'text-slate-500'}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
              <path d="M9 18h6" />
              <path d="M10 22h4" />
            </svg>
            <span>Hint</span>
          </span>
          <span
            className={`min-w-[16px] h-[16px] lg:min-w-[20px] lg:h-[20px] px-1 rounded-full flex items-center justify-center text-[9.5px] lg:text-[11px] font-bold tabular-nums ${
              hintsLeft > 0
                ? 'bg-amber-400/20 text-amber-200 border border-amber-300/40'
                : 'bg-slate-800 text-slate-500'
            }`}
          >
            {hintsLeft}
          </span>
        </button>
      </div>

      {/* Dynamic Number Pad (single row 1..size on responsive, stacked keypad on desktop) */}
      <div className={`grid ${keypadColsClass} gap-1 sm:gap-1.5 lg:gap-2.5`}>
        {digits.map((digit) => {
          const remaining =
            effectiveRemainingCounts && typeof effectiveRemainingCounts[digit] === 'number'
              ? effectiveRemainingCounts[digit]
              : null;
          const isDepleted = remaining !== null && remaining <= 0;

          return (
            <button
              key={digit}
              type="button"
              onClick={() => onDigitInput?.(digit)}
              aria-label={`Enter ${digit}${remaining !== null ? `, ${remaining} remaining` : ''}`}
              className={`relative flex flex-col lg:flex-row items-center justify-center gap-0.5 lg:gap-0 min-w-0 px-0 h-[44px] sm:h-[52px] lg:h-[62px] rounded-lg lg:rounded-xl border transition-all duration-120 cursor-pointer ${
                isDepleted
                  ? 'bg-[#10203e]/55 border-[#203a6b]/45 text-slate-400/60 opacity-45 hover:opacity-70'
                  : 'bg-[#162d59] hover:bg-[#1e3d78] active:bg-[#122549] border-[#2d5396]/85 text-white shadow-[0_3px_0_#09142c,0_6px_14px_rgba(0,0,0,0.32)] active:translate-y-[1px] active:shadow-[0_1px_0_#09142c]'
              }`}
            >
              <span className="text-[15px] sm:text-xl lg:text-[28px] font-bold leading-none tabular-nums">
                {digit}
              </span>

              {remaining !== null && (
                <span
                  className={`lg:absolute lg:top-1.5 lg:right-2 text-[9px] sm:text-[10px] lg:text-[11px] font-semibold leading-none tabular-nums ${
                    isDepleted ? 'text-slate-500' : 'text-sky-200/85'
                  }`}
                >
                  {remaining}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </aside>
  );
}

export default SudokuControls;
