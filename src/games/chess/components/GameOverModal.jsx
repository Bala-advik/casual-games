import { useMemo, useEffect } from 'react'

const CONFETTI_COLORS = [
  '#769656', // Chess green
  '#baca44', // Highlight yellow-green
  '#f6f669', // Bright gold
  '#f59e0b', // Amber
  '#38bdf8', // Sky blue
  '#ec4899', // Pink
  '#a855f7', // Purple
  '#ffffff', // White
]

// Deterministic pseudo-random number generator for pure rendering
function pseudoRandom(seed) {
  const x = Math.sin(seed * 9301 + 49297) * 233280
  return x - Math.floor(x)
}

export default function GameOverModal({
  gameState,
  gameMode,
  playerColor,
  playerRating = 1200,
  eloDelta = null,
  accuracySummary = null,
  onNewGame,
  onReviewBoard,
  onClose,
  onRunReview = null,
  isAnalyzingGame = false,
}) {
  const handleDismiss = onClose || onReviewBoard

  // Dismiss on Escape key
  useEffect(() => {
    if (!handleDismiss) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        handleDismiss()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleDismiss])

  const { status, winner, fullMoveNumber, captured } = gameState

  // Determine win / defeat / draw context
  const isDraw =
    winner === 'draw' ||
    status === 'stalemate' ||
    status === 'draw-insufficient' ||
    status === 'draw-repetition' ||
    status === 'draw-50' ||
    status === 'draw-agreed' ||
    status === 'draw-agreement' ||
    status === 'draw'

  const isUserWinner =
    !isDraw &&
    (gameMode === 'ai' ? winner === playerColor : Boolean(winner))

  const isBotWinner =
    !isDraw && gameMode === 'ai' && Boolean(winner) && winner !== playerColor

  const winnerName = winner === 'w' ? 'White' : 'Black'
  const loserName = winner === 'w' ? 'Black' : 'White'

  // Generate confetti particles ONLY on user victory (fixed bug where bot checkmate fired confetti)
  const confettiParticles = useMemo(() => {
    if (!isUserWinner) return []
    const particles = []
    const count = 42

    for (let i = 0; i < count; i++) {
      const rand1 = pseudoRandom(i + 1)
      const rand2 = pseudoRandom(i * 3 + 7)
      const rand3 = pseudoRandom(i * 7 + 13)
      const rand4 = pseudoRandom(i * 11 + 19)

      const angle = (Math.PI * 2 * i) / count + (rand1 - 0.5) * 0.4
      const dist = 90 + rand2 * 150
      const dx = Math.cos(angle) * dist
      const dy = Math.sin(angle) * dist - 30
      const rot = Math.floor(rand3 * 720 - 360)
      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length]
      const size = rand4 > 0.4 ? 'w-2.5 h-2.5 rounded-sm' : 'w-2 h-3.5 rounded-xs'
      const delay = rand2 * 200

      particles.push({
        id: i,
        dx: `${dx}px`,
        dy: `${dy}px`,
        rot: `${rot}deg`,
        color,
        size,
        delay: `${delay}ms`,
      })
    }
    return particles
  }, [isUserWinner])

  // Custom header copy based on game outcome
  let badgeText = 'GAME OVER'
  let mainTitle = 'Game Ended'
  let subtitle = ''
  let trophyIcon = '🏆'
  let haloColor = 'from-amber-500/25 via-[#769656]/20 to-transparent'

  if (status === 'checkmate') {
    badgeText = 'CHECKMATE'
    trophyIcon = isUserWinner ? '🏆' : '♟️'
    if (gameMode === 'ai') {
      if (isUserWinner) {
        mainTitle = 'VICTORY!'
        subtitle = 'Magnificent! You won by checkmate.'
        haloColor = 'from-amber-400/35 via-[#baca44]/30 to-transparent'
      } else {
        mainTitle = 'CHECKMATE'
        subtitle = 'The bot delivered checkmate this time.'
        haloColor = 'from-red-500/20 via-orange-500/15 to-transparent'
      }
    } else {
      mainTitle = `${winnerName} Wins!`
      subtitle = `${loserName} was put in checkmate.`
      haloColor = 'from-amber-400/35 via-[#769656]/25 to-transparent'
    }
  } else if (status === 'timeout') {
    badgeText = 'FLAG FALLEN'
    trophyIcon = '⏱️'
    mainTitle = isUserWinner && gameMode === 'ai' ? 'VICTORY!' : `${winnerName} Wins!`
    subtitle = `${loserName} ran out of time.`
    if (isBotWinner) {
      haloColor = 'from-red-500/20 via-orange-500/15 to-transparent'
    }
  } else if (status === 'resigned') {
    badgeText = 'RESIGNATION'
    trophyIcon = '🏳️'
    mainTitle = `${winnerName} Wins!`
    subtitle = `${loserName} resigned the game.`
    if (isBotWinner) {
      haloColor = 'from-red-500/20 via-orange-500/15 to-transparent'
    }
  } else if (isDraw) {
    badgeText = 'DRAW'
    trophyIcon = '🤝'
    mainTitle = 'Draw Game'
    haloColor = 'from-blue-500/20 via-stone-500/15 to-transparent'
    if (status === 'stalemate') {
      subtitle = 'Game drawn by stalemate.'
    } else if (status === 'draw-repetition') {
      subtitle = 'Draw by threefold repetition.'
    } else if (status === 'draw-50') {
      subtitle = 'Draw by 50-move rule.'
    } else if (status === 'draw-agreed' || status === 'draw-agreement') {
      subtitle = 'Draw by mutual agreement.'
    } else if (status === 'draw-insufficient') {
      subtitle = 'Draw by insufficient material.'
    } else {
      subtitle = 'The game ended in a draw.'
    }
  }

  const movesCount = fullMoveNumber || 1
  const capturesCount = isDraw
    ? (captured?.w?.length || 0) + (captured?.b?.length || 0)
    : winner && captured?.[winner]
    ? captured[winner].length
    : (captured?.w?.length || 0) + (captured?.b?.length || 0)

  const hasAccuracy =
    accuracySummary &&
    typeof accuracySummary.w === 'number' &&
    typeof accuracySummary.b === 'number'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-modal-title"
      onClick={handleDismiss}
      className="absolute inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/65 backdrop-blur-[3px] select-none animate-fade-in"
    >
      {/* Confetti Explosion Layer */}
      {confettiParticles.length > 0 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center"
        >
          {confettiParticles.map((p) => (
            <div
              key={p.id}
              className={`absolute ${p.size}`}
              style={{
                backgroundColor: p.color,
                '--dx': p.dx,
                '--dy': p.dy,
                '--rot': p.rot,
                animation:
                  'confettiBurst 1100ms cubic-bezier(0.12, 0.8, 0.32, 1) forwards',
                animationDelay: p.delay,
              }}
            />
          ))}
        </div>
      )}

      {/* Main Result Card (scroll-safe on compact mobile boards) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="chess-panel relative w-full max-w-[330px] sm:max-w-[380px] max-h-full overflow-y-auto rounded-2xl p-3.5 sm:p-6 flex flex-col items-center text-center animate-victory-pop"
      >
        {/* Subtle Decorative Ambient Background Glow */}
        <div
          aria-hidden="true"
          className={`absolute -top-16 -left-16 w-64 h-64 rounded-full bg-gradient-to-br ${haloColor} blur-2xl pointer-events-none`}
        />
        <div
          aria-hidden="true"
          className={`absolute -bottom-16 -right-16 w-64 h-64 rounded-full bg-gradient-to-br ${haloColor} blur-2xl pointer-events-none`}
        />

        {/* Close / Dismiss button */}
        {handleDismiss && (
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close result dialog"
            title="Review Board (Esc)"
            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/8 hover:bg-white/18 text-stone-300 hover:text-white flex items-center justify-center text-xs transition-colors cursor-pointer z-10"
          >
            ✕
          </button>
        )}

        {/* Floating Badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-400/12 border border-amber-300/35 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300 shadow-sm mb-2.5">
          <span>✨</span>
          <span>{badgeText}</span>
          <span>✨</span>
        </div>

        {/* Trophy / Icon Centerpiece */}
        <div className="relative my-0.5 flex items-center justify-center">
          {isUserWinner && (
            <div className="absolute w-24 h-24 rounded-full bg-gradient-to-r from-yellow-500/30 to-amber-500/20 blur-xl animate-radiant-spin pointer-events-none" />
          )}
          <div
            className={`w-12 h-12 sm:w-18 sm:h-18 rounded-2xl flex items-center justify-center text-2xl sm:text-4xl shadow-lg border border-white/15 ${
              isUserWinner
                ? 'bg-gradient-to-br from-[#769656] to-[#556e3b] text-white animate-trophy-float'
                : isBotWinner
                ? 'bg-[#332f2a] text-stone-300'
                : 'bg-[#2f3542] text-stone-200'
            }`}
          >
            {trophyIcon}
          </div>

          {isUserWinner && (
            <>
              <span className="absolute -top-1 -right-2 text-sm text-yellow-300 animate-sparkle">
                ✦
              </span>
              <span
                className="absolute -bottom-1 -left-2 text-sm text-yellow-300 animate-sparkle"
                style={{ animationDelay: '0.6s' }}
              >
                ✦
              </span>
            </>
          )}
        </div>

        {/* Title & Outcome description */}
        <h2
          id="gameover-modal-title"
          className="chess-font-regal chess-gold-text text-xl sm:text-2xl font-bold tracking-wider mt-2.5"
        >
          {mainTitle}
        </h2>
        <p className="text-xs sm:text-sm text-stone-300 mt-0.5 max-w-[260px] leading-snug font-medium">
          {subtitle}
        </p>

        {/* Mini Stats Bar with Player Elo & Delta */}
        <div className="grid grid-cols-3 gap-1.5 w-full mt-3.5 p-2.5 rounded-xl bg-black/35 border border-white/8 text-xs">
          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase font-bold text-stone-400">
              {gameMode === 'ai' ? 'Your Elo' : 'Rating'}
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="font-mono font-black text-amber-300 text-sm tabular-nums">
                {playerRating}
              </span>
              {typeof eloDelta === 'number' && eloDelta !== 0 && (
                <span
                  className={`font-mono font-black text-[10px] px-1 rounded ${
                    eloDelta > 0
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {eloDelta > 0 ? `+${eloDelta}` : eloDelta}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-col items-center border-l border-white/10">
            <span className="text-[10px] uppercase font-bold text-stone-400">
              Moves
            </span>
            <span className="font-mono font-black text-stone-100 text-sm tabular-nums mt-0.5">
              {movesCount}
            </span>
          </div>
          <div className="flex flex-col items-center border-l border-white/10">
            <span className="text-[10px] uppercase font-bold text-stone-400">
              Captures
            </span>
            <span className="font-mono font-black text-[#baca44] text-sm tabular-nums mt-0.5">
              {capturesCount}
            </span>
          </div>
        </div>

        {/* White vs Black Accuracy Breakdown (shown when game is analyzed) */}
        {hasAccuracy && (
          <div className="w-full mt-2.5 p-2.5 rounded-xl bg-black/30 border border-white/8 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-stone-400">
              <span>White Accuracy</span>
              <span>Black Accuracy</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between">
                  <span className="text-[11px] font-bold text-stone-200">♔ White</span>
                  <span className="font-mono font-black text-xs text-stone-100 tabular-nums">
                    {Math.round(accuracySummary.w)}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#eeeed2] transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, accuracySummary.w))}%` }}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between">
                  <span className="text-[11px] font-bold text-stone-300">♚ Black</span>
                  <span className="font-mono font-black text-xs text-stone-200 tabular-nums">
                    {Math.round(accuracySummary.b)}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#769656] transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, accuracySummary.b))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="w-full flex flex-col gap-2 mt-4">
          <button
            type="button"
            onClick={onNewGame}
            className="chess-cta-primary w-full py-2.5 px-4 rounded-xl text-white font-bold text-sm sm:text-base transition-all hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
          >
            Play Again
          </button>

          <div className="flex gap-2">
            {onRunReview && (
              <button
                type="button"
                onClick={onRunReview}
                disabled={isAnalyzingGame}
                className="flex-1 py-2 px-3 rounded-lg bg-emerald-500/18 hover:bg-emerald-500/28 disabled:opacity-60 text-emerald-300 hover:text-emerald-200 font-bold text-xs sm:text-sm transition-colors cursor-pointer border border-emerald-500/35 flex items-center justify-center gap-1.5"
              >
                <span>🔎</span>
                <span>{isAnalyzingGame ? 'Analyzing...' : 'Game Review'}</span>
              </button>
            )}

            {handleDismiss && (
              <button
                type="button"
                onClick={handleDismiss}
                className="flex-1 py-2 px-3 rounded-lg bg-white/6 hover:bg-white/12 text-stone-200 hover:text-white font-medium text-xs sm:text-sm transition-colors cursor-pointer border border-white/12 flex items-center justify-center gap-1.5"
              >
                <span>👁️</span>
                <span>Review Board</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
