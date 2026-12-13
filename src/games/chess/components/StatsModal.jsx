import { useState, useEffect, useMemo } from 'react'

function formatRelativeDate(ts) {
  if (!ts) return ''
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d ago`
  return new Date(ts).toLocaleDateString()
}

function EloSparkline({ history = [], currentRating = 1200 }) {
  const points = useMemo(() => {
    const raw =
      Array.isArray(history) && history.length > 0
        ? history.map((h) => (typeof h === 'number' ? h : h.rating))
        : [currentRating]
    if (raw.length === 1) return [raw[0], raw[0]]
    return raw.slice(-30)
  }, [history, currentRating])

  const minVal = Math.min(...points)
  const maxVal = Math.max(...points)
  const span = Math.max(40, maxVal - minVal)
  const paddedMin = Math.floor((minVal - span * 0.15) / 10) * 10
  const paddedMax = Math.ceil((maxVal + span * 0.15) / 10) * 10
  const range = Math.max(1, paddedMax - paddedMin)

  const W = 320
  const H = 84
  const padX = 8
  const padY = 8
  const coords = points.map((val, i) => {
    const x = padX + (i / Math.max(1, points.length - 1)) * (W - padX * 2)
    const y = padY + (1 - (val - paddedMin) / range) * (H - padY * 2)
    return { x, y, val }
  })

  const line = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ')
  const area = `${line} L${coords[coords.length - 1].x.toFixed(1)},${H} L${coords[0].x.toFixed(
    1
  )},${H} Z`

  return (
    <div className="p-3 rounded-xl bg-[#171614] border border-white/10 space-y-2">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-extrabold uppercase tracking-wider text-stone-400">
          Elo Rating Trend
        </span>
        <span className="font-mono text-stone-300">
          Peak: <strong className="text-[#baca44]">{maxVal}</strong>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-20 block rounded-lg bg-[#1c1a17]"
        role="img"
        aria-label={`Elo trend chart ending at ${currentRating}`}
      >
        <defs>
          <linearGradient id="elo-area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#769656" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#769656" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#elo-area-grad)" />
        <path
          d={line}
          fill="none"
          stroke="#baca44"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.length > 0 && (
          <circle
            cx={coords[coords.length - 1].x}
            cy={coords[coords.length - 1].y}
            r="3.8"
            fill="#baca44"
            stroke="#161512"
            strokeWidth="1.5"
          />
        )}
      </svg>

      <div className="flex items-center justify-between text-[10px] font-mono text-stone-500">
        <span>Min {minVal}</span>
        <span>{points.length} rated checkpoints</span>
        <span>Now {currentRating}</span>
      </div>
    </div>
  )
}

export default function StatsModal({
  isOpen,
  onClose,
  careerStats = {},
  playerRating = 1200,
  puzzleProgress = {},
  gameArchive = [],
  onLoadArchivedGame,
  onDeleteArchivedGame,
}) {
  const [tab, setTab] = useState('overview') // 'overview' | 'history'
  const [resultFilter, setResultFilter] = useState('all') // 'all' | 'win' | 'loss' | 'draw'

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  const wins = careerStats?.wins || 0
  const losses = careerStats?.losses || 0
  const draws = careerStats?.draws || 0
  const totalGames = wins + losses + draws
  const winRate = totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0
  const avgAccuracy =
    typeof careerStats?.avgAccuracy === 'number' && careerStats.avgAccuracy > 0
      ? Math.round(careerStats.avgAccuracy)
      : null

  const filteredGames = useMemo(() => {
    if (!Array.isArray(gameArchive)) return []
    if (resultFilter === 'all') return gameArchive
    return gameArchive.filter((g) => g.result === resultFilter)
  }, [gameArchive, resultFilter])

  if (!isOpen) return null

  const winPct = totalGames > 0 ? (wins / totalGames) * 100 : 0
  const drawPct = totalGames > 0 ? (draws / totalGames) * 100 : 0
  const lossPct = totalGames > 0 ? (losses / totalGames) * 100 : 0

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stats-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="chess-panel w-full max-w-xl max-h-[88dvh] rounded-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#0e131e]/95 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2
              id="stats-modal-title"
              className="chess-font-display chess-gold-text text-lg font-bold tracking-wide"
            >
              Career Stats &amp; Match Archive
            </h2>
            <p className="text-xs text-slate-400">
              Track your Elo progress and replay previous games
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center text-sm cursor-pointer transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-white/[0.08] bg-[#0c101a] text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`py-2.5 transition-colors cursor-pointer ${
              tab === 'overview'
                ? 'bg-[#192030] text-amber-200 border-b-2 border-amber-300'
                : 'text-slate-400 hover:text-stone-100'
            }`}
          >
            📈 Career Overview
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`py-2.5 transition-colors cursor-pointer ${
              tab === 'history'
                ? 'bg-[#192030] text-amber-200 border-b-2 border-amber-300'
                : 'text-slate-400 hover:text-stone-100'
            }`}
          >
            🗂️ Game Archive ({gameArchive.length})
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {tab === 'overview' ? (
            <>
              {/* KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-[#171614] border border-white/10 text-center">
                  <div className="text-[10px] uppercase font-bold text-stone-400">
                    Current Elo
                  </div>
                  <div className="text-xl font-black font-mono text-[#baca44] mt-0.5">
                    {playerRating}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#171614] border border-white/10 text-center">
                  <div className="text-[10px] uppercase font-bold text-stone-400">
                    Win Rate
                  </div>
                  <div className="text-xl font-black font-mono text-emerald-400 mt-0.5">
                    {winRate}%
                  </div>
                  <div className="text-[10px] text-stone-500">
                    {totalGames} {totalGames === 1 ? 'game' : 'games'}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#171614] border border-white/10 text-center">
                  <div className="text-[10px] uppercase font-bold text-stone-400">
                    Win Streak
                  </div>
                  <div className="text-xl font-black font-mono text-amber-300 mt-0.5">
                    {careerStats?.currentStreak || 0}
                  </div>
                  <div className="text-[10px] text-stone-500">
                    Best {careerStats?.bestStreak || 0}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#171614] border border-white/10 text-center">
                  <div className="text-[10px] uppercase font-bold text-stone-400">
                    Puzzles Solved
                  </div>
                  <div className="text-xl font-black font-mono text-sky-400 mt-0.5">
                    {puzzleProgress?.solvedIds?.length || 0}
                  </div>
                  <div className="text-[10px] text-stone-500">
                    {avgAccuracy !== null ? `Avg Acc ${avgAccuracy}%` : `Rating ${puzzleProgress?.rating || 1200}`}
                  </div>
                </div>
              </div>

              {/* W/L/D Breakdown Bar */}
              <div className="p-3 rounded-xl bg-[#171614] border border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-emerald-400">Wins: {wins}</span>
                  <span className="text-stone-400">Draws: {draws}</span>
                  <span className="text-red-400">Losses: {losses}</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-white/5 overflow-hidden flex">
                  {totalGames > 0 ? (
                    <>
                      <div style={{ width: `${winPct}%` }} className="bg-emerald-500 h-full" />
                      <div style={{ width: `${drawPct}%` }} className="bg-stone-500 h-full" />
                      <div style={{ width: `${lossPct}%` }} className="bg-red-500 h-full" />
                    </>
                  ) : (
                    <div className="w-full h-full bg-white/10" />
                  )}
                </div>
              </div>

              {/* Elo Trend Chart */}
              <EloSparkline
                history={careerStats?.eloHistory}
                currentRating={playerRating}
              />
            </>
          ) : (
            <>
              {/* Filter Bar */}
              <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#141311] border border-white/5 text-xs font-bold">
                {[
                  { key: 'all', label: `All (${gameArchive.length})` },
                  { key: 'win', label: 'Wins' },
                  { key: 'draw', label: 'Draws' },
                  { key: 'loss', label: 'Losses' },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setResultFilter(f.key)}
                    className={`py-1.5 rounded-md transition-colors cursor-pointer ${
                      resultFilter === f.key
                        ? 'bg-[#262421] text-white shadow-xs'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Games List */}
              {filteredGames.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#171614] border border-white/5 text-center text-stone-400 text-xs">
                  {gameArchive.length === 0
                    ? 'Completed games will automatically appear here for replay and Stockfish analysis.'
                    : 'No archived games match this filter.'}
                </div>
              ) : (
                <div className="space-y-2 max-h-[46dvh] overflow-y-auto pr-1">
                  {filteredGames.map((game) => {
                    const badgeStyle =
                      game.result === 'win'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : game.result === 'loss'
                        ? 'bg-red-500/20 text-red-300 border-red-500/40'
                        : 'bg-stone-500/20 text-stone-300 border-stone-500/40'

                    const resultChar =
                      game.result === 'win' ? 'W' : game.result === 'loss' ? 'L' : 'D'

                    return (
                      <div
                        key={game.id}
                        className="p-3 rounded-xl bg-[#171614] border border-white/10 hover:border-white/20 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-lg border font-black text-xs flex items-center justify-center shrink-0 ${badgeStyle}`}
                          >
                            {resultChar}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-100 truncate">
                              <span>
                                {game.mode === '2p'
                                  ? '2-Player Local'
                                  : `${game.botAvatar || '🤖'} vs ${game.botName || 'Bot'} (${
                                      game.botRating || '?'
                                    })`}
                              </span>
                              {typeof game.eloDelta === 'number' && game.eloDelta !== 0 && (
                                <span
                                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                                    game.eloDelta > 0
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-red-500/20 text-red-300'
                                  }`}
                                >
                                  {game.eloDelta > 0 ? `+${game.eloDelta}` : game.eloDelta}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-stone-400 truncate mt-0.5">
                              {game.opening?.name || game.openingName
                                ? `${
                                    game.opening?.eco || game.openingEco
                                      ? `${game.opening?.eco || game.openingEco} · `
                                      : ''
                                  }${game.opening?.name || game.openingName}`
                                : game.termination || game.status || 'Completed Match'}
                              {' · '}
                              {game.movesCount || 0} moves · {formatRelativeDate(game.playedAt || game.date)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {onLoadArchivedGame && (
                            <button
                              type="button"
                              onClick={() => {
                                onLoadArchivedGame(game)
                                onClose?.()
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#769656]/25 hover:bg-[#769656]/40 text-[#baca44] border border-[#769656]/40 text-xs font-bold cursor-pointer transition-colors"
                            >
                              Review
                            </button>
                          )}
                          {onDeleteArchivedGame && (
                            <button
                              type="button"
                              onClick={() => onDeleteArchivedGame(game.id)}
                              title="Delete archived game"
                              aria-label="Delete archived game"
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-red-950/60 text-stone-400 hover:text-red-300 text-xs cursor-pointer transition-colors"
                            >
                              🗑
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
