import { useState, useMemo } from 'react'
import { getPuzzleTier, PUZZLE_TIERS } from '../chess/puzzles'
import { POCKET_SIZES } from '../chess/pocketPuzzles'

const TIER_STYLES = {
  classic: {
    label: 'Classic',
    badge: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300',
    dot: 'bg-emerald-400',
  },
  intense: {
    label: 'Intense',
    badge: 'bg-amber-500/18 border-amber-400/45 text-amber-300',
    dot: 'bg-amber-400',
  },
  master: {
    label: 'Master / GM',
    badge: 'bg-rose-500/20 border-rose-400/50 text-rose-200',
    dot: 'bg-rose-400',
  },
}

const TIMER_MODES = [
  { id: 'untimed', label: 'Untimed', seconds: 0 },
  { id: 'blitz30', label: '⚡ 30s', seconds: 30 },
  { id: 'rapid60', label: '⏱ 60s', seconds: 60 },
]

function formatTimerSeconds(ms) {
  const clamped = Math.max(0, ms)
  if (clamped < 10000) {
    return `${(clamped / 1000).toFixed(1)}s`
  }
  const totalSec = Math.ceil(clamped / 1000)
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  return mins > 0 ? `${mins}:${String(secs).padStart(2, '0')}` : `${secs}s`
}

export default function PuzzlePanel({
  puzzleCategory = 'standard', // 'standard' | 'pocket'
  onChangeCategory,
  puzzles = [],
  themes = [],
  dailyPuzzleId = null,
  activePuzzle = null,
  puzzleStatus = 'solving', // 'solving' | 'correct' | 'wrong' | 'solved' | 'revealed' | 'timeout'
  puzzleStep = 0,
  totalSteps = 0,
  playerTurnColor = 'w',
  puzzleProgress = { solvedIds: [], pocketSolvedIds: [], rating: 1200, streak: 0, bestStreak: 0 },
  showHintText = false,
  timerMode = 'untimed', // 'untimed' | 'blitz30' | 'rapid60'
  timerRemainingMs = 0,
  timerTotalMs = 0,
  onChangeTimerMode,
  onSelectPuzzle,
  onRequestHint,
  onRevealSolution,
  onRetryPuzzle,
  onNextPuzzle,
  onBackToPlay,
}) {
  const [selectedTheme, setSelectedTheme] = useState('all')
  const [selectedTier, setSelectedTier] = useState('all')
  const [selectedPocketSize, setSelectedPocketSize] = useState('all')

  const isPocketMode = puzzleCategory === 'pocket'

  const solvedSet = useMemo(() => {
    const ids = isPocketMode
      ? puzzleProgress?.pocketSolvedIds || []
      : puzzleProgress?.solvedIds || []
    return new Set(ids)
  }, [isPocketMode, puzzleProgress?.solvedIds, puzzleProgress?.pocketSolvedIds])

  const themeList = useMemo(() => {
    if (Array.isArray(themes) && themes.length > 0) {
      return themes
        .map((t) =>
          typeof t === 'string'
            ? { id: t, label: t }
            : { id: t.id || t.label, label: t.label || t.id }
        )
        .filter((t) => t.id.toLowerCase() !== 'all')
    }
    const unique = Array.from(new Set(puzzles.map((p) => p.theme).filter(Boolean)))
    return unique.map((t) => ({ id: t, label: t }))
  }, [themes, puzzles])

  const filteredPuzzles = useMemo(() => {
    return puzzles.filter((p) => {
      if (isPocketMode) {
        if (selectedPocketSize !== 'all' && p.size !== Number(selectedPocketSize)) {
          return false
        }
      } else if (selectedTier !== 'all' && getPuzzleTier(p) !== selectedTier) {
        return false
      }

      if (selectedTheme !== 'all') {
        const matchesTheme =
          p.theme === selectedTheme ||
          (Array.isArray(p.themes) && p.themes.includes(selectedTheme))
        if (!matchesTheme) return false
      }
      return true
    })
  }, [puzzles, isPocketMode, selectedPocketSize, selectedTier, selectedTheme])

  const dailyPuzzle = useMemo(
    () => (!isPocketMode ? puzzles.find((p) => p.id === dailyPuzzleId) || puzzles[0] || null : null),
    [isPocketMode, puzzles, dailyPuzzleId]
  )

  const handleCategorySwitch = (nextCat) => {
    if (nextCat === puzzleCategory) return
    setSelectedTheme('all')
    setSelectedTier('all')
    setSelectedPocketSize('all')
    onChangeCategory?.(nextCat)
  }

  const solutionLen = totalSteps || activePuzzle?.solution?.length || activePuzzle?.moves?.length || 1
  const userMoveCount = Math.max(1, Math.ceil(solutionLen / 2))
  const completedUserMoves = Math.min(userMoveCount, Math.ceil(puzzleStep / 2))

  const activeTierKey = getPuzzleTier(activePuzzle)
  const activeTierStyle = TIER_STYLES[activeTierKey] || TIER_STYLES.classic

  const isTimed = timerMode !== 'untimed' && timerTotalMs > 0
  const timerPct = isTimed ? Math.max(0, Math.min(100, (timerRemainingMs / timerTotalMs) * 100)) : 100
  const isUrgent = isTimed && timerRemainingMs > 0 && timerRemainingMs <= 10000 && (puzzleStatus === 'solving' || puzzleStatus === 'wrong')

  const statusConfig = {
    solving: {
      box: 'bg-[#1a2030] border-white/10 text-stone-200',
      icon: playerTurnColor === 'w' ? '♔' : '♚',
      title: `${playerTurnColor === 'w' ? 'White' : 'Black'} to move`,
      subtitle: activePuzzle?.isPocket
        ? `Compact ${activePuzzle.size}×${activePuzzle.size} board — find the sharp winning line.`
        : 'Calculate the sharpest tactical continuation.',
    },
    correct: {
      box: 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200',
      icon: '✓',
      title: 'Sharp move!',
      subtitle: 'Keep calculating — finish the forced sequence.',
    },
    wrong: {
      box: 'bg-red-950/50 border-red-500/45 text-red-200',
      icon: '✕',
      title: 'Not quite right',
      subtitle: 'That lets the opponent slip away. Try again or use a Hint!',
    },
    timeout: {
      box: 'bg-rose-950/60 border-rose-500/50 text-rose-200',
      icon: '⏱',
      title: 'Time Expired!',
      subtitle: 'Your Blitz clock ran out. Hit Retry to run it back or Reveal Solution.',
    },
    solved: {
      box: 'bg-emerald-950/60 border-emerald-400/50 text-emerald-100',
      icon: '🏆',
      title: 'Challenge Crushed!',
      subtitle: activePuzzle?.description || 'Grandmaster-level calculation!',
    },
    revealed: {
      box: 'bg-amber-950/50 border-amber-500/40 text-amber-200',
      icon: '💡',
      title: 'Solution Revealed',
      subtitle: activePuzzle?.description || 'Study the winning motif and retry or move on.',
    },
  }[puzzleStatus] || {
    box: 'bg-[#1a2030] border-white/10 text-stone-200',
    icon: '🧩',
    title: 'Tactical Puzzle',
    subtitle: 'Find the winning move.',
  }

  const streakCount = puzzleProgress?.streak || 0
  const bestStreak = puzzleProgress?.bestStreak || 0

  return (
    <div className="chess-panel w-full max-w-[620px] lg:max-w-none lg:w-[400px] xl:w-[430px] lg:max-h-[min(calc(100dvh-90px),760px)] lg:h-[min(calc(100dvh-90px),760px)] rounded-2xl flex flex-col overflow-hidden shrink-0">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.08] bg-gradient-to-r from-[#192030]/95 to-[#131826]/95 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="chess-font-display chess-gold-text text-base sm:text-lg font-bold leading-tight tracking-wide">
                🧩 Chess Challenges
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-300/30 text-amber-300 font-mono font-bold text-[11px]">
                {puzzleProgress?.rating || 1000}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span>
                Streak:{' '}
                <strong className={`font-mono ${streakCount >= 3 ? 'text-orange-300' : 'text-amber-300'}`}>
                  {streakCount} 🔥
                </strong>
              </span>
              <span className="opacity-40">·</span>
              <span>
                Best: <strong className="text-stone-300 font-mono">{bestStreak}</strong>
              </span>
              <span className="opacity-40">·</span>
              <span>
                Solved:{' '}
                <strong className="text-stone-200 font-mono">
                  {solvedSet.size}/{puzzles.length}
                </strong>
              </span>
            </p>
          </div>

          {onBackToPlay && (
            <button
              type="button"
              onClick={onBackToPlay}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-amber-400/15 text-stone-200 text-xs font-semibold border border-white/10 hover:border-amber-300/30 transition-colors cursor-pointer shrink-0"
            >
              ← Play
            </button>
          )}
        </div>

        {/* Category Switcher: Standard 8×8 vs Pocket Mini-Boards */}
        <div className="grid grid-cols-2 gap-1.5 chess-well p-1 rounded-xl">
          <button
            type="button"
            onClick={() => handleCategorySwitch('standard')}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              !isPocketMode
                ? 'bg-gradient-to-b from-amber-300/22 to-amber-500/12 text-amber-200 border border-amber-300/40 shadow-xs'
                : 'text-slate-400 hover:text-stone-100 border border-transparent'
            }`}
          >
            <span>♟️</span>
            <span>Standard 8×8</span>
          </button>
          <button
            type="button"
            onClick={() => handleCategorySwitch('pocket')}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              isPocketMode
                ? 'bg-gradient-to-b from-emerald-400/22 to-emerald-600/12 text-emerald-200 border border-emerald-400/40 shadow-xs'
                : 'text-slate-400 hover:text-stone-100 border border-transparent'
            }`}
          >
            <span>⚡</span>
            <span>Pocket 4×4–6×6</span>
          </button>
        </div>

        {/* Optional Timed Pressure Switcher */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Pressure Mode
          </span>
          <div className="flex items-center gap-1">
            {TIMER_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeTimerMode?.(m.id)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer border ${
                  timerMode === m.id
                    ? 'bg-amber-400/20 border-amber-300/45 text-amber-200'
                    : 'bg-white/[0.04] border-white/[0.08] text-slate-400 hover:text-stone-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active Puzzle Card */}
      {activePuzzle && (
        <div className="p-3.5 border-b border-white/[0.08] bg-[#121724]/80 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                {!isPocketMode && activePuzzle.id === dailyPuzzleId && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase">
                    ★ Daily
                  </span>
                )}
                {activePuzzle.isPocket && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-mono text-[10px] font-black">
                    {activePuzzle.size}×{activePuzzle.size}
                  </span>
                )}
                <span className={`px-1.5 py-0.5 rounded border text-[10px] font-black uppercase ${activeTierStyle.badge}`}>
                  {activeTierStyle.label}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-stone-300 text-[10px] font-bold uppercase">
                  {activePuzzle.theme}
                </span>
                <span className="text-[11px] font-mono font-bold text-[#baca44]">
                  {activePuzzle.rating} Elo
                </span>
              </div>
              <h3 className="text-sm font-black text-stone-100 mt-1 truncate">
                {activePuzzle.title}
              </h3>
            </div>

            {solvedSet.has(activePuzzle.id) && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black shrink-0">
                ✓ Solved
              </span>
            )}
          </div>

          {/* Live Blitz Timer Bar */}
          {isTimed && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className={isUrgent ? 'text-rose-300 font-black' : 'text-amber-300 font-bold'}>
                  {isUrgent ? '⚠ LOW TIME' : '⚡ BLITZ CLOCK'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md font-black ${
                    isUrgent
                      ? 'animate-urgent-pulse text-white'
                      : 'bg-white/[0.06] text-stone-100'
                  }`}
                >
                  {formatTimerSeconds(timerRemainingMs)}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-100 ${
                    isUrgent
                      ? 'bg-rose-500'
                      : timerPct < 45
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                  }`}
                  style={{ width: `${timerPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Status Banner */}
          <div className={`p-2.5 rounded-xl border text-xs ${statusConfig.box}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-black">
                <span className="text-base leading-none">{statusConfig.icon}</span>
                <span>{statusConfig.title}</span>
              </div>
              {userMoveCount > 1 && (
                <div className="flex items-center gap-1" title={`Move ${completedUserMoves} of ${userMoveCount}`}>
                  {Array.from({ length: userMoveCount }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-2 h-2 rounded-full ${
                        idx < completedUserMoves ? 'bg-emerald-400' : 'bg-white/20'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
            <p className="text-[11px] opacity-90 mt-1 leading-snug">
              {statusConfig.subtitle}
            </p>
          </div>

          {/* Hint Box */}
          {showHintText && activePuzzle.hint && (
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
              <strong className="font-black">Coach Hint: </strong>
              <span>{activePuzzle.hint}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={onRequestHint}
              disabled={puzzleStatus === 'solved' || puzzleStatus === 'revealed' || puzzleStatus === 'timeout'}
              className="py-1.5 px-1.5 sm:px-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-35 text-amber-300 border border-amber-500/30 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer disabled:cursor-default"
            >
              💡 Hint
            </button>
            <button
              type="button"
              onClick={onRetryPuzzle}
              className="py-1.5 px-1.5 sm:px-2 rounded-lg bg-white/5 hover:bg-white/15 text-stone-200 border border-white/10 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
            >
              ↺ Retry
            </button>
            <button
              type="button"
              onClick={onRevealSolution}
              disabled={puzzleStatus === 'solved' || puzzleStatus === 'revealed'}
              className="py-1.5 px-1.5 sm:px-2 rounded-lg bg-white/5 hover:bg-white/15 disabled:opacity-35 text-stone-300 border border-white/10 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer disabled:cursor-default"
            >
              👁 Solve
            </button>
            <button
              type="button"
              onClick={onNextPuzzle}
              className={`py-1.5 px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                puzzleStatus === 'solved' || puzzleStatus === 'revealed' || puzzleStatus === 'timeout'
                  ? 'chess-cta-primary text-white'
                  : 'bg-white/[0.08] hover:bg-white/[0.15] text-stone-100 border border-white/10'
              }`}
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* Tier / Size Filter + Theme Filter */}
      <div className="px-3.5 py-2.5 border-b border-white/[0.08] bg-[#0e131e]/90 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-stone-400">
            {isPocketMode ? 'Pocket Boards' : 'Challenge Library'} ({filteredPuzzles.length})
          </span>
          {dailyPuzzle && (
            <button
              type="button"
              onClick={() => onSelectPuzzle?.(dailyPuzzle)}
              className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-bold cursor-pointer transition-colors"
            >
              ★ Daily Puzzle
            </button>
          )}
        </div>

        {/* Row 1: Intensity Tier (8×8) OR Board Size (Pocket) */}
        {isPocketMode ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedPocketSize('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                selectedPocketSize === 'all'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white/5 text-stone-400 hover:text-stone-200'
              }`}
            >
              All Sizes
            </button>
            {POCKET_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSelectedPocketSize(String(sz))}
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] font-bold cursor-pointer transition-colors ${
                  selectedPocketSize === String(sz)
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white/5 text-stone-400 hover:text-stone-200'
                }`}
              >
                {sz}×{sz}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {PUZZLE_TIERS.map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => setSelectedTier(tier.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  selectedTier === tier.id
                    ? tier.id === 'master'
                      ? 'bg-rose-600 text-white'
                      : tier.id === 'intense'
                      ? 'bg-amber-600 text-white'
                      : 'bg-[#769656] text-white'
                    : 'bg-white/5 text-stone-400 hover:text-stone-200'
                }`}
              >
                {tier.label}
              </button>
            ))}
          </div>
        )}

        {/* Row 2: Tactical Theme Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setSelectedTheme('all')}
            className={`px-2 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
              selectedTheme === 'all'
                ? 'bg-[#769656] text-white'
                : 'bg-white/5 text-stone-400 hover:text-stone-200'
            }`}
          >
            All Themes
          </button>
          {themeList.map((theme) => (
            <button
              key={theme.id}
              type="button"
              onClick={() => setSelectedTheme(theme.id)}
              className={`px-2 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                selectedTheme === theme.id
                  ? 'bg-[#769656] text-white'
                  : 'bg-white/5 text-stone-400 hover:text-stone-200'
              }`}
            >
              {theme.label}
            </button>
          ))}
        </div>
      </div>

      {/* Puzzle List */}
      <div className="flex-1 min-h-[160px] max-h-[320px] lg:max-h-none overflow-y-auto p-3 space-y-1.5">
        {filteredPuzzles.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No puzzles match this filter. Try another theme or tier!
          </div>
        ) : (
          filteredPuzzles.map((puzzle) => {
            const isActive = activePuzzle?.id === puzzle.id
            const isSolved = solvedSet.has(puzzle.id)
            const tierKey = getPuzzleTier(puzzle)
            const tierMeta = TIER_STYLES[tierKey] || TIER_STYLES.classic
            const movesToSolve = Math.max(1, Math.ceil((puzzle.solution?.length || 1) / 2))

            return (
              <button
                key={puzzle.id}
                type="button"
                onClick={() => onSelectPuzzle?.(puzzle)}
                className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  isActive
                    ? 'bg-[#1c2436] border-amber-300/55 ring-1 ring-amber-300/35'
                    : 'bg-[#111622]/85 border-white/[0.06] hover:border-amber-300/25 hover:bg-[#171e2e]'
                }`}
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                      isSolved
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : isActive
                        ? 'bg-[#769656] text-white'
                        : 'bg-white/5 text-stone-400'
                    }`}
                  >
                    {isSolved ? '✓' : puzzle.isPocket ? `${puzzle.size}` : '🧩'}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-stone-100 truncate flex items-center gap-1.5">
                      <span className="truncate">{puzzle.title}</span>
                      {!isPocketMode && puzzle.id === dailyPuzzleId && (
                        <span className="text-[10px] text-amber-300 shrink-0">★</span>
                      )}
                    </div>
                    <div className="text-[11px] text-stone-400 truncate flex items-center gap-1.5 mt-0.5">
                      {puzzle.isPocket && (
                        <span className="font-mono text-[10px] text-emerald-300 font-bold">
                          {puzzle.size}×{puzzle.size}
                        </span>
                      )}
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${tierMeta.dot}`} />
                      <span className="truncate">{puzzle.theme}</span>
                      {movesToSolve >= 3 && (
                        <span className="text-[10px] font-mono text-rose-300 font-bold shrink-0">
                          {movesToSolve}mv
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span className="px-1.5 py-0.5 rounded bg-white/5 text-[#baca44] font-mono font-bold text-[11px] shrink-0">
                  {puzzle.rating}
                </span>
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}
