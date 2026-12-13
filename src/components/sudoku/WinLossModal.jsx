import { formatTime } from '../../sudoku/storage';
import { DIFFICULTIES } from '../../sudoku/variants';
import { ModeBadgeIcon } from './SudokuControls';

function getModeDisplay(mode, size) {
  if (mode === 'classic') return 'Classic 9×9';
  if (mode === 'irregular') return 'Irregular 9×9';
  if (mode === 'icebreaker') return 'Ice Breaker 9×9';
  if (mode === 'mini') return `Mini ${size}×${size}`;
  return 'Sudoku';
}

function TrophyEmblem() {
  return (
    <svg
      viewBox="0 0 80 80"
      className="w-16 h-16 sm:w-20 sm:h-20 mx-auto"
      style={{ filter: 'drop-shadow(0 0 18px rgba(250, 204, 21, 0.45))' }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="winGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>
      {/* Ambient halo ring */}
      <circle cx="40" cy="40" r="35" fill="#facc15" fillOpacity="0.12" stroke="#fde047" strokeOpacity="0.35" strokeWidth="1.5" />
      {/* Handles */}
      <path d="M24 26 C15 26 15 40 24 41" fill="none" stroke="url(#winGold)" strokeWidth="4" strokeLinecap="round" />
      <path d="M56 26 C65 26 65 40 56 41" fill="none" stroke="url(#winGold)" strokeWidth="4" strokeLinecap="round" />
      {/* Cup body */}
      <path
        d="M24 20 H56 V36 C56 46 49 52 40 52 C31 52 24 46 24 36 Z"
        fill="url(#winGold)"
        stroke="#fef9c3"
        strokeWidth="1.5"
      />
      {/* Stem & base */}
      <rect x="36" y="51" width="8" height="9" fill="#eab308" />
      <rect x="27" y="59" width="26" height="6" rx="3" fill="url(#winGold)" />
      {/* Center star */}
      <polygon
        points="40,26 42.6,31.5 48.6,32.2 44.1,36.2 45.3,42 40,39 34.7,42 35.9,36.2 31.4,32.2 37.4,31.5"
        fill="#fffbeb"
      />
      {/* Sparkles */}
      <circle cx="17" cy="18" r="2.2" fill="#fef08a" />
      <circle cx="64" cy="20" r="1.8" fill="#7dd3fc" />
      <circle cx="62" cy="54" r="2" fill="#fef08a" />
    </svg>
  );
}

function OutOfMovesEmblem() {
  return (
    <svg
      viewBox="0 0 80 80"
      className="w-16 h-16 sm:w-20 sm:h-20 mx-auto"
      style={{ filter: 'drop-shadow(0 0 16px rgba(56, 189, 248, 0.4))' }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lossIce" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#bae6fd" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>
      </defs>
      <circle cx="40" cy="40" r="35" fill="#38bdf8" fillOpacity="0.1" stroke="#38bdf8" strokeOpacity="0.35" strokeWidth="1.5" />
      <rect
        x="21"
        y="21"
        width="38"
        height="38"
        rx="7"
        fill="url(#lossIce)"
        stroke="#e0f2fe"
        strokeWidth="2"
      />
      {/* Diagonal crack lines */}
      <path
        d="M27 24 L38 38 L32 45 L46 56"
        fill="none"
        stroke="#0c1526"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M38 38 L52 33"
        fill="none"
        stroke="#0c1526"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function WinLossModal({
  status,
  puzzleData,
  elapsedSec = 0,
  mistakes = 0,
  onNewGame,
  onOpenDaily,
  onOpenStats,
  onHome,
  onRetry,
}) {
  if (!status || (status !== 'won' && status !== 'lost')) {
    return null;
  }

  const isWon = status === 'won';
  const mode = puzzleData?.mode ?? 'classic';
  const size = puzzleData?.size ?? 9;
  const difficultyKey = puzzleData?.difficulty ?? 'easy';
  const difficultyLabel =
    DIFFICULTIES?.[difficultyKey]?.label ??
    difficultyKey.charAt(0).toUpperCase() + difficultyKey.slice(1);
  const xpEarned = puzzleData?.xp ?? DIFFICULTIES?.[difficultyKey]?.xp ?? 200;
  const isDaily = Boolean(puzzleData?.dateKey);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="winloss-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/78 backdrop-blur-md"
    >
      <div
        className={`relative w-full max-w-[440px] max-h-[90vh] overflow-y-auto rounded-2xl border shadow-[0_24px_70px_rgba(0,0,0,0.78)] text-slate-100 ${
          isWon
            ? 'bg-gradient-to-b from-[#132242] via-[#0d162b] to-[#0a1020] border-emerald-400/45'
            : 'bg-gradient-to-b from-[#1d1c36] via-[#0f1629] to-[#0a1020] border-sky-400/40'
        }`}
      >
        {/* Top accent glow stripe */}
        <div
          className={`h-1.5 w-full ${
            isWon
              ? 'bg-gradient-to-r from-emerald-400 via-amber-300 to-sky-400'
              : 'bg-gradient-to-r from-sky-400 via-cyan-300 to-rose-400'
          }`}
        />

        <div className="px-6 pt-6 pb-6 text-center">
          {/* Emblem */}
          {isWon ? <TrophyEmblem /> : <OutOfMovesEmblem />}

          {/* Headline */}
          <h2
            id="winloss-title"
            className="mt-3 text-2xl sm:text-[26px] font-extrabold tracking-tight text-white"
          >
            {isWon
              ? mode === 'icebreaker'
                ? 'Ice Shattered!'
                : 'Puzzle Solved!'
              : 'Out of Moves!'}
          </h2>

          {/* Mode + Difficulty pill */}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800/85 border border-slate-600/55 text-xs font-medium text-slate-200">
              <ModeBadgeIcon mode={mode} className="w-4 h-4" />
              <span>
                {getModeDisplay(mode, size)} • {difficultyLabel}
              </span>
            </span>

            {isWon && isDaily && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-xs font-semibold text-emerald-200">
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>Daily Challenge</span>
              </span>
            )}
          </div>

          {!isWon && (
            <p className="mt-2.5 text-xs sm:text-sm text-slate-300/90 leading-relaxed">
              So close! Crack solid ice blocks by placing correct digits right next to them.
            </p>
          )}

          {/* Metrics Grid */}
          <div
            className={`mt-5 grid gap-2.5 ${
              isWon ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            <div className="rounded-xl bg-[#0a1122]/90 border border-slate-700/60 py-3 px-2">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Time
              </div>
              <div className="mt-1 text-lg sm:text-xl font-bold text-white tabular-nums">
                {formatTime(elapsedSec)}
              </div>
            </div>

            {isWon && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 py-3 px-2">
                <div className="text-[11px] font-medium uppercase tracking-wider text-amber-200/80">
                  XP Earned
                </div>
                <div className="mt-1 text-lg sm:text-xl font-bold text-amber-300 tabular-nums">
                  +{xpEarned}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-[#0a1122]/90 border border-slate-700/60 py-3 px-2">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Mistakes
              </div>
              <div
                className={`mt-1 text-lg sm:text-xl font-bold tabular-nums ${
                  mistakes === 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {mistakes}
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="mt-6 space-y-2.5">
            {isWon ? (
              <button
                type="button"
                onClick={onNewGame}
                className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-bold text-sm sm:text-base shadow-lg active:scale-[0.99] transition-all cursor-pointer"
              >
                Play New Game
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-600 hover:from-cyan-400 hover:to-sky-500 text-white font-bold text-sm shadow-lg active:scale-[0.99] transition-all cursor-pointer"
                  >
                    Retry Puzzle
                  </button>
                )}
                <button
                  type="button"
                  onClick={onNewGame}
                  className={`${
                    onRetry ? '' : 'col-span-2'
                  } py-3 px-4 rounded-xl bg-[#192c52] hover:bg-[#233d70] border border-sky-400/40 text-white font-bold text-sm shadow-md active:scale-[0.99] transition-all cursor-pointer`}
                >
                  New Game
                </button>
              </div>
            )}

            {/* Secondary Navigation Row */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              {onOpenDaily && (
                <button
                  type="button"
                  onClick={onOpenDaily}
                  className="py-2 px-2.5 rounded-lg bg-[#131e36] hover:bg-[#1c2c4d] border border-slate-600/50 text-xs font-medium text-sky-200 transition-colors cursor-pointer"
                >
                  Daily
                </button>
              )}
              {onOpenStats && (
                <button
                  type="button"
                  onClick={onOpenStats}
                  className="py-2 px-2.5 rounded-lg bg-[#131e36] hover:bg-[#1c2c4d] border border-slate-600/50 text-xs font-medium text-violet-200 transition-colors cursor-pointer"
                >
                  Statistics
                </button>
              )}
              {onHome && (
                <button
                  type="button"
                  onClick={onHome}
                  className="py-2 px-2.5 rounded-lg bg-[#131e36] hover:bg-[#1c2c4d] border border-slate-600/50 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  Home
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WinLossModal;
