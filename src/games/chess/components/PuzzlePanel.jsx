import { useState, useMemo } from 'react'

export default function PuzzlePanel({
  puzzles = [],
  themes = [],
  dailyPuzzleId = null,
  activePuzzle = null,
  puzzleStatus = 'solving', // 'solving' | 'correct' | 'wrong' | 'solved' | 'revealed'
  puzzleStep = 0,
  totalSteps = 0,
  playerTurnColor = 'w',
  puzzleProgress = { solvedIds: [], rating: 1200, streak: 0, bestStreak: 0 },
  showHintText = false,
  onSelectPuzzle,
  onRequestHint,
  onRevealSolution,
  onRetryPuzzle,
  onNextPuzzle,
  onBackToPlay,
}) {
  const [selectedTheme, setSelectedTheme] = useState('all')

  const solvedSet = useMemo(
    () => new Set(puzzleProgress?.solvedIds || []),
    [puzzleProgress?.solvedIds]
  )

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
    if (selectedTheme === 'all') return puzzles
    return puzzles.filter(
      (p) =>
        p.theme === selectedTheme ||
        (Array.isArray(p.themes) && p.themes.includes(selectedTheme))
    )
  }, [puzzles, selectedTheme])

  const dailyPuzzle = useMemo(
    () => puzzles.find((p) => p.id === dailyPuzzleId) || puzzles[0] || null,
    [puzzles, dailyPuzzleId]
  )

  const solutionLen = totalSteps || activePuzzle?.solution?.length || activePuzzle?.moves?.length || 1
  const userMoveCount = Math.max(1, Math.ceil(solutionLen / 2))
  const completedUserMoves = Math.min(userMoveCount, Math.ceil(puzzleStep / 2))

  const statusConfig = {
    solving: {
      box: 'bg-[#262421] border-white/10 text-stone-200',
      icon: playerTurnColor === 'w' ? '♔' : '♚',
      title: `${playerTurnColor === 'w' ? 'White' : 'Black'} to move`,
      subtitle: 'Find the strongest tactical continuation.',
    },
    correct: {
      box: 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200',
      icon: '✓',
      title: 'Great move!',
      subtitle: 'Keep going — finish the tactical sequence.',
    },
    wrong: {
      box: 'bg-red-950/50 border-red-500/45 text-red-200',
      icon: '✕',
      title: 'Not quite right',
      subtitle: 'That move lets the opponent escape. Try again or use a Hint!',
    },
    solved: {
      box: 'bg-emerald-950/60 border-emerald-400/50 text-emerald-100',
      icon: '🏆',
      title: 'Puzzle Solved!',
      subtitle: activePuzzle?.description || 'Sharp tactical calculation!',
    },
    revealed: {
      box: 'bg-amber-950/50 border-amber-500/40 text-amber-200',
      icon: '💡',
      title: 'Solution Revealed',
      subtitle: activePuzzle?.description || 'Study the winning motif and retry or move on.',
    },
  }[puzzleStatus] || {
    box: 'bg-[#262421] border-white/10 text-stone-200',
    icon: '🧩',
    title: 'Tactical Puzzle',
    subtitle: 'Find the winning move.',
  }

  return (
    <div className="chess-panel w-full max-w-[620px] lg:max-w-none lg:w-[390px] xl:w-[420px] lg:max-h-[min(calc(100dvh-90px),740px)] lg:h-[min(calc(100dvh-90px),740px)] rounded-2xl flex flex-col overflow-hidden shrink-0">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.08] bg-gradient-to-r from-[#192030]/95 to-[#131826]/95 flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="chess-font-display chess-gold-text text-base sm:text-lg font-bold leading-tight tracking-wide">
              🧩 Tactical Puzzles
            </h2>
            <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-300/30 text-amber-300 font-mono font-bold text-[11px]">
              {puzzleProgress?.rating || 1200}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Streak: <strong className="text-amber-300 font-mono">{puzzleProgress?.streak || 0} 🔥</strong>
            {' · '}
            Solved: <strong className="text-stone-200 font-mono">{solvedSet.size}/{puzzles.length}</strong>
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

      {/* Active Puzzle Card */}
      {activePuzzle && (
        <div className="p-3.5 border-b border-white/[0.08] bg-[#121724]/80 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                {activePuzzle.id === dailyPuzzleId && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase">
                    ★ Daily
                  </span>
                )}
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

          {/* Status Banner */}
          <div className={`p-2.5 rounded-xl border text-xs ${statusConfig.box}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-black">
                <span className="text-base leading-none">{statusConfig.icon}</span>
                <span>{statusConfig.title}</span>
              </div>
              {/* Step progress pips */}
              {userMoveCount > 1 && (
                <div className="flex items-center gap-1" title="Puzzle move progress">
                  {Array.from({ length: userMoveCount }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-2 h-2 rounded-full ${
                        idx < completedUserMoves
                          ? 'bg-emerald-400'
                          : 'bg-white/20'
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
              disabled={puzzleStatus === 'solved' || puzzleStatus === 'revealed'}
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
                puzzleStatus === 'solved' || puzzleStatus === 'revealed'
                  ? 'chess-cta-primary text-white'
                  : 'bg-white/[0.08] hover:bg-white/[0.15] text-stone-100 border border-white/10'
              }`}
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* Theme Filter + Daily Shortcut */}
      <div className="px-3.5 py-2.5 border-b border-white/[0.08] bg-[#0e131e]/90 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-stone-400">
            Puzzle Library ({filteredPuzzles.length})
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
            All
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
        {filteredPuzzles.map((puzzle) => {
          const isActive = activePuzzle?.id === puzzle.id
          const isSolved = solvedSet.has(puzzle.id)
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
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                    isSolved
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : isActive
                      ? 'bg-[#769656] text-white'
                      : 'bg-white/5 text-stone-400'
                  }`}
                >
                  {isSolved ? '✓' : '🧩'}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-stone-100 truncate flex items-center gap-1.5">
                    <span>{puzzle.title}</span>
                    {puzzle.id === dailyPuzzleId && (
                      <span className="text-[10px] text-amber-300">★</span>
                    )}
                  </div>
                  <div className="text-[11px] text-stone-400 truncate">
                    {puzzle.theme}
                  </div>
                </div>
              </div>

              <span className="px-1.5 py-0.5 rounded bg-white/5 text-[#baca44] font-mono font-bold text-[11px] shrink-0">
                {puzzle.rating}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
