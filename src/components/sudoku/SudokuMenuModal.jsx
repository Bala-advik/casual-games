import { useState, useEffect } from 'react';
import { DIFFICULTIES, MINI_SIZES } from '../../sudoku/variants';
import { ModeBadgeIcon } from './SudokuControls';

const MODE_OPTIONS = [
  {
    id: 'classic',
    title: 'Classic 9×9',
    subtitle: 'Traditional 3×3 boxes',
    accentBorder: 'border-sky-400/80',
    accentBg: 'bg-sky-500/18',
    accentGlow: 'shadow-[0_0_20px_rgba(56,189,248,0.2)]',
    ctaClass: 'from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500',
  },
  {
    id: 'irregular',
    title: 'Irregular 9×9',
    subtitle: 'Organic polyomino regions',
    accentBorder: 'border-orange-400/80',
    accentBg: 'bg-orange-500/18',
    accentGlow: 'shadow-[0_0_20px_rgba(249,115,22,0.2)]',
    ctaClass: 'from-orange-500 to-amber-600 hover:from-orange-400 hover:to-amber-500',
  },
  {
    id: 'icebreaker',
    title: 'Ice Breaker 9×9',
    subtitle: 'Shatter ice within moves',
    accentBorder: 'border-cyan-400/80',
    accentBg: 'bg-cyan-500/18',
    accentGlow: 'shadow-[0_0_20px_rgba(34,211,238,0.22)]',
    ctaClass: 'from-cyan-500 to-teal-600 hover:from-cyan-400 hover:to-teal-500',
  },
  {
    id: 'mini',
    title: 'Mini Sudoku',
    subtitle: '3×3, 4×4 & 6×6 sprints',
    accentBorder: 'border-violet-400/80',
    accentBg: 'bg-violet-500/18',
    accentGlow: 'shadow-[0_0_20px_rgba(139,92,246,0.22)]',
    ctaClass: 'from-violet-500 to-indigo-600 hover:from-violet-400 hover:to-indigo-500',
  },
];

const NINE_DIFFICULTIES = ['easy', 'medium', 'hard', 'expert'];
const MINI_DIFFICULTIES = ['easy', 'medium', 'hard'];

export function SudokuMenuModal({
  isOpen,
  onClose,
  onStartGame,
  onNavigate,
  onOpenDuel,
  currentMode = 'classic',
  currentDifficulty = 'easy',
  currentSize = 9,
}) {
  if (!isOpen) return null;

  return (
    <SudokuMenuDialog
      key={`${currentMode}-${currentDifficulty}-${currentSize}`}
      onClose={onClose}
      onStartGame={onStartGame}
      onNavigate={onNavigate}
      onOpenDuel={onOpenDuel}
      currentMode={currentMode}
      currentDifficulty={currentDifficulty}
      currentSize={currentSize}
    />
  );
}

function SudokuMenuDialog({
  onClose,
  onStartGame,
  onNavigate,
  onOpenDuel,
  currentMode,
  currentDifficulty,
  currentSize,
}) {
  const initialMode = currentMode || 'classic';
  const [selectedMode, setSelectedMode] = useState(initialMode);
  const [selectedDifficulty, setSelectedDifficulty] = useState(
    initialMode === 'mini' && currentDifficulty === 'expert'
      ? 'hard'
      : currentDifficulty || 'easy'
  );
  const [selectedSize, setSelectedSize] = useState(
    initialMode === 'mini' && [3, 4, 6].includes(currentSize) ? currentSize : 4
  );

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const isMini = selectedMode === 'mini';
  const availableDifficulties = isMini ? MINI_DIFFICULTIES : NINE_DIFFICULTIES;
  const effectiveDifficulty = availableDifficulties.includes(selectedDifficulty)
    ? selectedDifficulty
    : 'hard';
  const effectiveSize = isMini ? selectedSize : 9;

  const activeModeMeta = MODE_OPTIONS.find((m) => m.id === selectedMode) || MODE_OPTIONS[0];
  const activeMiniMeta = MINI_SIZES.find((m) => m.size === selectedSize) || MINI_SIZES[1];

  const handleSelectMode = (modeId) => {
    setSelectedMode(modeId);
    if (modeId === 'mini' && selectedDifficulty === 'expert') {
      setSelectedDifficulty('hard');
    }
  };

  const handleStart = () => {
    onStartGame?.({
      mode: selectedMode,
      difficulty: effectiveDifficulty,
      size: effectiveSize,
    });
    onClose?.();
  };

  const handleNavClick = (target) => {
    onClose?.();
    onNavigate?.(target);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sudoku-menu-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-[560px] max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0c1425] border border-slate-500/45 shadow-[0_24px_70px_rgba(0,0,0,0.75)] text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 pt-5 pb-3.5 border-b border-slate-700/55">
          <div>
            <h2
              id="sudoku-menu-title"
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
            >
              New Sudoku Game
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose a variant, board size, and difficulty
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-800/80 border border-slate-600/50 text-slate-300 hover:text-white hover:bg-slate-700/80 transition-colors cursor-pointer"
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="px-5 sm:px-6 py-4 sm:py-5 space-y-5">
          {/* Variant Selection */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              Game Mode
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MODE_OPTIONS.map((option) => {
                const isSelected = selectedMode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleSelectMode(option.id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? `${option.accentBg} ${option.accentBorder} ${option.accentGlow}`
                        : 'bg-[#111c33]/80 border-slate-700/60 hover:bg-[#162440] hover:border-slate-500/70'
                    }`}
                  >
                    <ModeBadgeIcon mode={option.id} className="w-9 h-9 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white leading-tight">
                        {option.title}
                      </div>
                      <div className="text-[11px] text-slate-300/85 mt-0.5 truncate">
                        {option.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mini Grid Size Picker (shown when Mini Sudoku is active) */}
          {isMini && (
            <div className="p-3.5 rounded-xl bg-violet-950/25 border border-violet-400/30">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-violet-200/90 mb-2">
                Mini Board Size
              </label>
              <div className="grid grid-cols-3 gap-2">
                {MINI_SIZES.map((item) => {
                  const active = selectedSize === item.size;
                  return (
                    <button
                      key={item.size}
                      type="button"
                      onClick={() => setSelectedSize(item.size)}
                      className={`px-3 py-2.5 rounded-lg border text-center transition-all duration-150 cursor-pointer ${
                        active
                          ? 'bg-violet-500/30 border-violet-300/90 text-white shadow-[0_0_14px_rgba(139,92,246,0.28)]'
                          : 'bg-[#101930]/85 border-slate-700/60 text-slate-300 hover:bg-[#192647] hover:text-white'
                      }`}
                    >
                      <div className="text-sm font-bold leading-tight">{item.title}</div>
                      <div className="text-[10px] text-slate-300/80 mt-0.5">
                        {item.size === 3 ? 'Latin 1–3' : `${item.boxRows}×${item.boxCols} boxes`}
                      </div>
                    </button>
                  );
                })}
              </div>
              {activeMiniMeta?.description && (
                <p className="text-[11px] text-violet-200/75 mt-2">
                  {activeMiniMeta.description}
                </p>
              )}
            </div>
          )}

          {/* Difficulty Picker */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Difficulty
            </label>
            <div
              className={`grid gap-2 ${
                availableDifficulties.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {availableDifficulties.map((diffKey) => {
                const meta = DIFFICULTIES?.[diffKey] || {
                  label: diffKey.charAt(0).toUpperCase() + diffKey.slice(1),
                  stars: 1,
                };
                const active = effectiveDifficulty === diffKey;
                const starsCount = meta.stars || 1;
                return (
                  <button
                    key={diffKey}
                    type="button"
                    onClick={() => setSelectedDifficulty(diffKey)}
                    className={`flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border transition-all duration-150 cursor-pointer ${
                      active
                        ? 'bg-[#1a3466] border-sky-400/90 text-white shadow-[0_0_14px_rgba(56,189,248,0.24)]'
                        : 'bg-[#111c33]/80 border-slate-700/60 text-slate-300 hover:bg-[#182847] hover:text-white'
                    }`}
                  >
                    <span className="text-sm font-semibold">{meta.label}</span>
                    <span
                      className="text-[10px] tracking-widest text-amber-300/90 mt-0.5"
                      aria-hidden="true"
                    >
                      {'★'.repeat(starsCount)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Play CTA */}
          <button
            type="button"
            onClick={handleStart}
            className={`w-full py-3.5 px-5 rounded-xl bg-gradient-to-r ${activeModeMeta.ctaClass} text-white font-bold text-sm sm:text-base shadow-lg active:scale-[0.99] transition-all duration-150 cursor-pointer flex items-center justify-center gap-2`}
          >
            <svg className="w-4.5 h-4.5 fill-current" viewBox="0 0 24 24">
              <polygon points="6,4 20,12 6,20" />
            </svg>
            <span>
              Start {isMini ? `Mini ${effectiveSize}×${effectiveSize}` : activeModeMeta.title} —{' '}
              {DIFFICULTIES?.[effectiveDifficulty]?.label || effectiveDifficulty}
            </span>
          </button>
        </div>

        {/* Footer Quick Navigation */}
        {onNavigate && (
          <div className="px-5 sm:px-6 py-3.5 bg-[#080f1d] border-t border-slate-700/55 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {onOpenDuel && (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onOpenDuel();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/55 text-xs font-semibold text-cyan-100 transition-colors cursor-pointer"
                >
                  <svg
                    className="w-3.5 h-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  <span>1v1 Duel</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleNavClick('daily')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14223d] hover:bg-[#1d3156] border border-slate-600/50 text-xs font-medium text-sky-200 transition-colors cursor-pointer"
              >
                <svg
                  className="w-3.5 h-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                <span>Daily Challenges</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('stats')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14223d] hover:bg-[#1d3156] border border-slate-600/50 text-xs font-medium text-violet-200 transition-colors cursor-pointer"
              >
                <svg
                  className="w-3.5 h-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="20" x2="18" y2="10" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
                <span>Statistics</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-600/50 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
              <span>Casual Games Home</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default SudokuMenuModal;
