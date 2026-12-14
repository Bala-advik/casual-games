import { useState, useEffect, useRef, useMemo } from 'react'
import { BOTS, getBotById } from '../chess/bots'
import { MOVE_BADGES } from '../chess/analyzer'
import { BOARD_THEMES, PIECE_STYLES } from '../chess/themes'
import { TIME_CONTROLS, getTimeControlById } from '../chess/timeControls'
import { getPieceSvg, getPieceVisualFilter } from '../assets/pieces'
import EvalChart from './EvalChart'

const QUICK_TIME_IDS = [
  'bullet_1_0',
  'blitz_3_2',
  'blitz_5_0',
  'rapid_10_0',
  'rapid_15_10',
  'unlimited',
]

const RATING_PRESETS = [600, 800, 1000, 1200, 1500, 1800, 2200]

const MOVE_TIERS = [
  { key: 'book', label: 'Book', icon: '📖', color: 'text-amber-300' },
  { key: 'brilliant', label: 'Brilliant', icon: '💎', color: 'text-cyan-400' },
  { key: 'best', label: 'Best Move', icon: '🌟', color: 'text-emerald-400' },
  { key: 'great', label: 'Excellent', icon: '🎯', color: 'text-teal-400' },
  { key: 'good', label: 'Good', icon: '👍', color: 'text-blue-400' },
  { key: 'inaccuracy', label: 'Inaccuracy', icon: '⚠️', color: 'text-yellow-400' },
  { key: 'mistake', label: 'Mistake', icon: '❓', color: 'text-orange-400' },
  { key: 'missed_win', label: 'Missed Win', icon: '⚡', color: 'text-rose-400' },
  { key: 'blunder', label: 'Blunder', icon: '❌', color: 'text-red-400' },
]

function formatAnalysisEval(evalVal, mateVal = null) {
  if (mateVal !== null && mateVal !== undefined) {
    if (mateVal === 0) return '#'
    return `${mateVal > 0 ? '+' : '-'}M${Math.abs(mateVal)}`
  }
  if (typeof evalVal !== 'number' || !Number.isFinite(evalVal)) {
    return '0.0'
  }
  if (Math.abs(evalVal) < 0.05) return '0.0'
  return `${evalVal > 0 ? '+' : ''}${evalVal.toFixed(1)}`
}

function getStatusMessage(state) {
  if (!state) {
    return { title: 'White to move', subtitle: 'Select a piece to play', tone: 'normal' }
  }
  const { status, winner, turn, inCheck } = state
  const turnName = turn === 'w' ? 'White' : 'Black'
  const winnerName = winner === 'w' ? 'White' : 'Black'

  switch (status) {
    case 'checkmate':
      return {
        title: `Checkmate! ${winnerName} wins`,
        subtitle: `${turnName} king has no legal escape`,
        tone: 'win',
      }
    case 'timeout':
      return {
        title: `Time out! ${winnerName} wins`,
        subtitle: `${winner === 'w' ? 'Black' : 'White'} ran out of time`,
        tone: 'win',
      }
    case 'resigned':
      return {
        title: `${winnerName} wins by resignation`,
        subtitle: `${winner === 'w' ? 'Black' : 'White'} resigned the game`,
        tone: 'win',
      }
    case 'draw-agreed':
    case 'draw-agreement':
      return {
        title: 'Draw by Agreement',
        subtitle: 'Both players agreed to split the point',
        tone: 'draw',
      }
    case 'stalemate':
      return {
        title: 'Draw by Stalemate',
        subtitle: `${turnName} has no legal moves and is not in check`,
        tone: 'draw',
      }
    case 'draw-insufficient':
      return {
        title: 'Draw — Insufficient Material',
        subtitle: 'Neither side has enough material to force mate',
        tone: 'draw',
      }
    case 'draw-repetition':
      return {
        title: 'Draw — Threefold Repetition',
        subtitle: 'The exact same position occurred three times',
        tone: 'draw',
      }
    case 'draw-50':
      return {
        title: 'Draw — 50-Move Rule',
        subtitle: '50 consecutive moves without a pawn move or capture',
        tone: 'draw',
      }
    default:
      return {
        title: `${turnName} to move`,
        subtitle: inCheck
          ? `${turnName} King is under attack (Check!)`
          : 'Select or drag a piece to make your move',
        tone: inCheck ? 'check' : 'normal',
      }
  }
}

export default function SidePanel({
  gameState,
  liveState,
  history,
  viewIndex,
  onSelectHistoryIndex,
  activeTab = 'moves',
  onChangeTab,
  isPlayingReplay = false,
  onTogglePlayReplay,
  onStopReplay,
  gameMode,
  onChangeGameMode,
  selectedBotId,
  onSelectBot,
  playerColor,
  onChangePlayerColor,
  playerRating = 1200,
  onChangePlayerRating,
  timeControlId = 'rapid_10_0',
  onChangeTimeControl,
  opening = null,
  onNewGame,
  onUndo,
  onFlipBoard,
  onResign,
  onOfferDraw,
  onClaimDraw,
  canClaimDrawNow = false,
  onRequestHint,
  isLoadingHint = false,
  hintData = null,
  onClearHint,
  muted,
  onToggleMute,
  canUndo,
  onShowResultModal,
  moveAnalyses = [],
  analysisSummary = null,
  activeAnalysis = null,
  isAnalyzingGame = false,
  analysisProgress = 0,
  onRunGameAnalysis,
  onCancelGameAnalysis,
  showBestMoveArrow = true,
  onToggleBestMoveArrow,
  boardThemeId = 'classic_green',
  onChangeBoardThemeId,
  pieceStyleId = 'classic',
  onChangePieceStyleId,
  onOpenImportExport,
  onlineSession = null,
  onOpenOnlineModal,
  onLeaveOnlineRoom,
  onCopyInviteLink,
  onRequestRematch,
}) {
  const [reviewFilter, setReviewFilter] = useState('all') // 'all' | 'mistakes'
  const [mistakePlayerFilter, setMistakePlayerFilter] = useState('all') // 'all' | 'white' | 'black'
  const [confirmAction, setConfirmAction] = useState(null) // 'resign' | 'newgame' | null
  const [showAllTimeControls, setShowAllTimeControls] = useState(false)
  const moveListRef = useRef(null)

  const resolvedLiveState = liveState || gameState
  const isViewingHistory = viewIndex < history.length - 1
  const isLiveGameOver = resolvedLiveState.status !== 'playing'
  const liveStatusInfo = getStatusMessage(resolvedLiveState)
  const displayStatusInfo = getStatusMessage(gameState)
  const currentBot = getBotById(selectedBotId)
  const activeTimeControl = getTimeControlById(timeControlId)

  // Auto-clear two-step confirm prompt after 3.5s
  useEffect(() => {
    if (!confirmAction) return
    const timer = setTimeout(() => setConfirmAction(null), 3500)
    return () => clearTimeout(timer)
  }, [confirmAction])

  const isOnlineMode = gameMode === 'online'
  const isOnlineConnected = isOnlineMode && onlineSession?.status === 'connected'

  const whiteDisplayName =
    isOnlineMode
      ? playerColor === 'w'
        ? onlineSession?.playerName || 'You'
        : onlineSession?.opponentName || 'Opponent'
      : gameMode === 'ai'
      ? playerColor === 'w'
        ? 'You'
        : currentBot.name
      : 'White'

  const blackDisplayName =
    isOnlineMode
      ? playerColor === 'b'
        ? onlineSession?.playerName || 'You'
        : onlineSession?.opponentName || 'Opponent'
      : gameMode === 'ai'
      ? playerColor === 'b'
        ? 'You'
        : currentBot.name
      : 'Black'

  // Move analyses map by plyIndex
  const analysisByPly = useMemo(() => {
    const map = new Map()
    for (const a of moveAnalyses) {
      map.set(a.plyIndex, a)
    }
    return map
  }, [moveAnalyses])

  const accuracy = analysisSummary?.accuracy || { w: 100, b: 100 }
  const perfRatings = analysisSummary?.ratingEstimate || { w: 1200, b: 1200 }
  const badgeCountsByPlayer = analysisSummary?.counts || {
    w: { book: 0, brilliant: 0, best: 0, great: 0, good: 0, inaccuracy: 0, mistake: 0, missed_win: 0, blunder: 0 },
    b: { book: 0, brilliant: 0, best: 0, great: 0, good: 0, inaccuracy: 0, mistake: 0, missed_win: 0, blunder: 0 },
  }
  const evalTimeline = analysisSummary?.evalTimeline || []

  // Group moves into pairs (1. White Black)
  const movePairs = useMemo(() => {
    const pairs = []
    for (let i = 1; i < history.length; i += 2) {
      const whiteEntry = history[i]
      const blackEntry = history[i + 1] || null
      pairs.push({
        moveNumber: Math.ceil(i / 2),
        white: whiteEntry
          ? {
              san: whiteEntry.lastMove?.san || '',
              index: i,
              analysis: analysisByPly.get(i),
            }
          : null,
        black: blackEntry
          ? {
              san: blackEntry.lastMove?.san || '',
              index: i + 1,
              analysis: analysisByPly.get(i + 1),
            }
          : null,
      })
    }
    return pairs
  }, [history, analysisByPly])

  // Mistakes list including missed wins
  const mistakeList = useMemo(() => {
    return moveAnalyses.filter(
      (a) =>
        a.classification === 'blunder' ||
        a.classification === 'missed_win' ||
        a.classification === 'mistake' ||
        a.classification === 'inaccuracy'
    )
  }, [moveAnalyses])

  const whiteMistakes = useMemo(
    () => mistakeList.filter((m) => m.color === 'w'),
    [mistakeList]
  )
  const blackMistakes = useMemo(
    () => mistakeList.filter((m) => m.color === 'b'),
    [mistakeList]
  )

  const displayedMistakes = useMemo(() => {
    if (mistakePlayerFilter === 'white') return whiteMistakes
    if (mistakePlayerFilter === 'black') return blackMistakes
    return mistakeList
  }, [mistakePlayerFilter, whiteMistakes, blackMistakes, mistakeList])

  const handleStepFirst = () => {
    onStopReplay?.()
    onSelectHistoryIndex(0)
  }

  const handleStepPrev = () => {
    onStopReplay?.()
    if (viewIndex > 0) onSelectHistoryIndex(viewIndex - 1)
  }

  const handleStepNext = () => {
    onStopReplay?.()
    if (viewIndex < history.length - 1) onSelectHistoryIndex(viewIndex + 1)
  }

  const handleStepLast = () => {
    onStopReplay?.()
    onSelectHistoryIndex(history.length - 1)
  }

  const handlePrevMistake = () => {
    if (mistakeList.length === 0) return
    onStopReplay?.()
    const prev = [...mistakeList].reverse().find((m) => m.plyIndex < viewIndex)
    onSelectHistoryIndex(prev ? prev.plyIndex : mistakeList[mistakeList.length - 1].plyIndex)
  }

  const handleNextMistake = () => {
    if (mistakeList.length === 0) return
    onStopReplay?.()
    const next = mistakeList.find((m) => m.plyIndex > viewIndex)
    onSelectHistoryIndex(next ? next.plyIndex : mistakeList[0].plyIndex)
  }

  useEffect(() => {
    if (moveListRef.current && !isViewingHistory && activeTab === 'moves') {
      moveListRef.current.scrollTop = moveListRef.current.scrollHeight
    }
  }, [history.length, isViewingHistory, activeTab])

  const handleResignClick = () => {
    if (isLiveGameOver || history.length <= 1) return
    if (confirmAction === 'resign') {
      setConfirmAction(null)
      onResign?.()
    } else {
      setConfirmAction('resign')
    }
  }

  const handleNewGameClick = () => {
    if (isOnlineMode) {
      if (isLiveGameOver && isOnlineConnected) {
        if (!onlineSession?.rematchPending) {
          onRequestRematch?.()
        }
        return
      }
      if (confirmAction !== 'newgame') {
        setConfirmAction('newgame')
        return
      }
      setConfirmAction(null)
      onLeaveOnlineRoom?.()
      return
    }

    const needsConfirm = !isLiveGameOver && history.length >= 5
    if (needsConfirm && confirmAction !== 'newgame') {
      setConfirmAction('newgame')
      return
    }
    setConfirmAction(null)
    onNewGame?.()
  }

  const canHint =
    !isOnlineMode &&
    !isLiveGameOver &&
    !isViewingHistory &&
    !isLoadingHint &&
    (gameMode === '2p' || resolvedLiveState.turn === playerColor)

  const canOfferDraw =
    !isLiveGameOver &&
    history.length >= 3 &&
    !(isOnlineMode && (onlineSession?.drawOfferPending || !isOnlineConnected))

  const knightPreviewWhite = getPieceSvg({ color: 'w', type: 'n' })
  const knightPreviewBlack = getPieceSvg({ color: 'b', type: 'n' })

  const visibleTimeControls = showAllTimeControls
    ? TIME_CONTROLS
    : TIME_CONTROLS.filter((tc) => QUICK_TIME_IDS.includes(tc.id))

  return (
    <div className="chess-panel w-full max-w-[620px] lg:max-w-none lg:w-[390px] xl:w-[420px] lg:max-h-[min(calc(100dvh-90px),740px)] lg:h-[min(calc(100dvh-90px),740px)] rounded-2xl flex flex-col overflow-hidden shrink-0">
      {/* Status Header (driven by liveState for game-over accuracy) */}
      <div
        className={`px-4 py-3 border-b border-white/[0.08] ${
          isLiveGameOver
            ? 'bg-[#0e131e]/90'
            : displayStatusInfo.tone === 'check'
            ? 'bg-red-950/45'
            : 'bg-gradient-to-r from-[#192030]/95 to-[#131826]/95'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="chess-font-display text-base sm:text-lg font-bold text-stone-50 leading-tight tracking-wide truncate">
              {isLiveGameOver ? liveStatusInfo.title : displayStatusInfo.title}
            </h2>
            {!isLiveGameOver && gameState.inCheck && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-red-600 text-white animate-pulse shrink-0">
                Check
              </span>
            )}
          </div>

          {isLiveGameOver && (
            <button
              type="button"
              onClick={onShowResultModal}
              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-300/35 transition-colors cursor-pointer flex items-center gap-1 shadow-xs shrink-0"
            >
              <span>🏆</span>
              <span>Result</span>
            </button>
          )}
        </div>
        <p className="text-xs text-slate-400 font-medium mt-0.5 truncate">
          {isViewingHistory
            ? `Reviewing ply #${viewIndex} of ${history.length - 1}${isLiveGameOver ? ' · Match finished' : ''}`
            : isLiveGameOver
            ? liveStatusInfo.subtitle
            : displayStatusInfo.subtitle}
        </p>
      </div>

      {/* Navigation Tabs (Moves | Bots | Review | Theme) */}
      <div className="grid grid-cols-4 border-b border-white/[0.08] bg-[#0e131e]/90 text-xs font-semibold shrink-0">
        {[
          { id: 'moves', icon: '♟️', label: 'Play' },
          { id: 'bots', icon: '🤖', label: 'Bots' },
          { id: 'review', icon: '📊', label: 'Review', dot: moveAnalyses.length > 0 },
          { id: 'design', icon: '🎨', label: 'Theme' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChangeTab?.(tab.id)}
            className={`py-2.5 px-2 flex items-center justify-center gap-1 transition-all cursor-pointer relative ${
              activeTab === tab.id
                ? 'bg-[#192030]/95 text-amber-200 border-b-2 border-amber-300'
                : 'text-slate-400 hover:text-stone-100 hover:bg-white/[0.03]'
            }`}
          >
            <span>{tab.icon}</span>
            <span>{tab.label}</span>
            {tab.dot && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 absolute top-2 right-2" />
            )}
          </button>
        ))}
      </div>

      {/* Tab 1: Play & Move History */}
      {activeTab === 'moves' && (
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Quick Setup Strip */}
          <div className="p-2.5 border-b border-white/[0.08] space-y-2 bg-[#121724]/80 shrink-0">
            <div className="grid grid-cols-3 gap-1 chess-well p-1 rounded-xl">
              <button
                type="button"
                onClick={() => onChangeGameMode('ai')}
                className={`py-1.5 px-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  gameMode === 'ai'
                    ? 'bg-gradient-to-b from-emerald-600/90 to-emerald-700/90 text-white border border-emerald-400/30 shadow'
                    : 'text-slate-400 hover:text-stone-100 border border-transparent'
                }`}
              >
                🤖 vs Bot
              </button>
              <button
                type="button"
                onClick={() => onChangeGameMode('2p')}
                className={`py-1.5 px-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  gameMode === '2p'
                    ? 'bg-gradient-to-b from-emerald-600/90 to-emerald-700/90 text-white border border-emerald-400/30 shadow'
                    : 'text-slate-400 hover:text-stone-100 border border-transparent'
                }`}
              >
                👥 2-Player
              </button>
              <button
                type="button"
                onClick={() => onOpenOnlineModal?.()}
                className={`py-1.5 px-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  gameMode === 'online'
                    ? 'bg-gradient-to-b from-amber-500/85 to-amber-600/90 text-[#0c111d] font-bold border border-amber-300/50 shadow'
                    : 'text-slate-400 hover:text-stone-100 border border-transparent'
                }`}
              >
                🌐 1v1 Online
              </button>
            </div>

            {isOnlineMode && (
              <div className="px-2.5 py-2 rounded-xl bg-[#192030]/90 border border-emerald-400/30 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-stone-100">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isOnlineConnected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                      }`}
                    />
                    <span className="truncate">
                      vs {onlineSession?.opponentName || 'Opponent'}
                    </span>
                    {onlineSession?.roomCode && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-200 border border-amber-300/30 font-mono text-[10px] font-black shrink-0">
                        {onlineSession.roomCode}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                    {activeTimeControl.name}
                    {typeof onlineSession?.pingMs === 'number'
                      ? ` · ${onlineSession.pingMs}ms`
                      : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {onlineSession?.inviteUrl && (
                    <button
                      type="button"
                      onClick={onCopyInviteLink}
                      title="Copy Invite Link"
                      className="px-2 py-1 rounded-md bg-white/[0.07] hover:bg-amber-400/20 text-amber-200 border border-white/10 text-[10px] font-bold cursor-pointer transition-colors"
                    >
                      🔗 Link
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onLeaveOnlineRoom}
                    className="px-2 py-1 rounded-md bg-rose-950/60 hover:bg-rose-800/70 text-rose-200 border border-rose-400/30 text-[10px] font-bold cursor-pointer transition-colors"
                  >
                    Leave
                  </button>
                </div>
              </div>
            )}

            {gameMode === 'ai' && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#192030]/85 border border-white/[0.08]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xl shrink-0">{currentBot.avatar}</span>
                  <div className="text-left min-w-0">
                    <div className="text-xs font-bold text-stone-100 flex items-center gap-1.5 truncate">
                      <span>{currentBot.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 border border-amber-300/25 font-mono font-bold">
                        {currentBot.rating}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-medium block truncate">
                      {currentBot.style || currentBot.tier}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onChangePlayerColor('w')}
                    title="Play as White"
                    className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                      playerColor === 'w'
                        ? 'bg-[#f0ebd8] text-[#111622] shadow-xs'
                        : 'bg-white/[0.06] text-slate-400 hover:text-stone-100'
                    }`}
                  >
                    ♔
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangePlayerColor('b')}
                    title="Play as Black"
                    className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                      playerColor === 'b'
                        ? 'bg-[#2a3347] text-white ring-1 ring-amber-300/45'
                        : 'bg-white/[0.06] text-slate-400 hover:text-stone-100'
                    }`}
                  >
                    ♚
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTab?.('bots')}
                    className="px-2 py-1 text-[11px] font-semibold text-amber-300 hover:text-amber-100 bg-amber-400/10 hover:bg-amber-400/20 border border-amber-300/25 rounded-md transition-colors cursor-pointer"
                  >
                    Change
                  </button>
                </div>
              </div>
            )}

            {/* Fischer Time Control Strip + Player Rating (hidden during synced Online 1v1) */}
            {!isOnlineMode && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-300 font-semibold">⏱ {activeTimeControl.name}</span>
                  <button
                    type="button"
                    onClick={() => setShowAllTimeControls((v) => !v)}
                    className="text-[10px] text-amber-300 hover:underline font-semibold cursor-pointer"
                  >
                    {showAllTimeControls ? 'Less' : 'All 11'}
                  </button>
                </div>

                {onChangePlayerRating && (
                  <label className="flex items-center gap-1 text-[11px] text-slate-400 font-semibold">
                    <span>Elo:</span>
                    <select
                      aria-label="Your Elo rating"
                      value={
                        RATING_PRESETS.includes(playerRating) ? playerRating : 'custom'
                      }
                      onChange={(e) => {
                        const val = Number(e.target.value)
                        if (Number.isFinite(val)) onChangePlayerRating(val)
                      }}
                      className="bg-[#0b0f19] border border-white/15 rounded-md px-1.5 py-0.5 text-[11px] font-mono font-bold text-amber-300 cursor-pointer focus:outline-none focus:border-amber-300"
                    >
                      {!RATING_PRESETS.includes(playerRating) && (
                        <option value="custom">{playerRating}</option>
                      )}
                      {RATING_PRESETS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <div
                className={`grid gap-1 chess-well p-1 rounded-lg ${
                  showAllTimeControls ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-6'
                }`}
              >
                {visibleTimeControls.map((tc) => (
                  <button
                    key={tc.id}
                    type="button"
                    onClick={() => onChangeTimeControl(tc.id)}
                    title={tc.name}
                    className={`py-1 rounded-md text-[10px] sm:text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                      timeControlId === tc.id
                        ? 'bg-amber-400/18 text-amber-200 border border-amber-300/35 shadow-xs'
                        : 'text-slate-400 hover:text-stone-100 border border-transparent'
                    }`}
                  >
                    {tc.label}
                  </button>
                ))}
              </div>
            </div>
            )}
          </div>

          {/* Live Opening ECO Badge */}
          {opening && (
            <div className="px-3.5 py-1.5 bg-[#0e131e]/95 border-b border-white/[0.08] flex items-center justify-between gap-2 text-xs shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-300 font-mono font-bold text-[10px] shrink-0">
                  {opening.eco}
                </span>
                <span className="text-stone-200 font-semibold truncate text-[11px]">
                  {opening.name}
                </span>
              </div>
              {opening.isInBook && (
                <span className="text-[10px] text-amber-300/90 font-semibold shrink-0">
                  📖 Book
                </span>
              )}
            </div>
          )}

          {/* Move History Header */}
          <div className="px-3.5 py-1.5 bg-[#181f2e]/90 border-b border-white/[0.08] flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-2">
              <span className="font-bold uppercase tracking-wider text-slate-300 text-[11px]">
                Moves ({Math.max(0, history.length - 1)})
              </span>
              {onOpenImportExport && (
                <button
                  type="button"
                  onClick={() => onOpenImportExport('export')}
                  title="Export / Import PGN & FEN"
                  className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-amber-400/15 text-[10px] font-mono font-bold text-slate-300 hover:text-amber-200 cursor-pointer transition-colors"
                >
                  PGN/FEN
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleStepFirst}
                disabled={viewIndex === 0}
                title="Start of game (Home)"
                className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15 disabled:opacity-30 text-stone-200 font-bold cursor-pointer disabled:cursor-default"
              >
                ⏮
              </button>
              <button
                type="button"
                onClick={handleStepPrev}
                disabled={viewIndex === 0}
                title="Previous move (←)"
                className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15 disabled:opacity-30 text-stone-200 font-bold cursor-pointer disabled:cursor-default"
              >
                ◀
              </button>
              <button
                type="button"
                onClick={handleStepNext}
                disabled={viewIndex >= history.length - 1}
                title="Next move (→)"
                className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15 disabled:opacity-30 text-stone-200 font-bold cursor-pointer disabled:cursor-default"
              >
                ▶
              </button>
              <button
                type="button"
                onClick={handleStepLast}
                disabled={viewIndex >= history.length - 1}
                title="Live move (End)"
                className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15 disabled:opacity-30 text-stone-200 font-bold cursor-pointer disabled:cursor-default"
              >
                ⏭
              </button>
            </div>
          </div>

          {/* History Notice */}
          {isViewingHistory && (
            <div className="px-3 py-1 bg-amber-500/15 border-b border-amber-500/30 flex items-center justify-between text-xs text-amber-200 font-semibold shrink-0">
              <span>Viewing Ply #{viewIndex}</span>
              <button
                type="button"
                onClick={handleStepLast}
                className="underline font-bold hover:text-white cursor-pointer"
              >
                Back to Live
              </button>
            </div>
          )}

          {/* Move History Table */}
          <div
            ref={moveListRef}
            className="flex-1 min-h-[140px] max-h-[280px] lg:max-h-none overflow-y-auto divide-y divide-white/5 text-xs sm:text-sm font-mono font-bold"
          >
            {movePairs.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-stone-400 py-8 px-4 font-sans text-xs text-center gap-1">
                <span className="font-semibold text-stone-300">
                  No moves played yet. Make your first move!
                </span>
                <span className="text-[11px] text-stone-500">
                  Tip: Right-click to mark squares, right-drag for arrows, or press ? for shortcuts.
                </span>
              </div>
            ) : (
              movePairs.map((pair, idx) => (
                <div
                  key={pair.moveNumber}
                  className={`grid grid-cols-7 items-center px-3 py-0.5 hover:bg-white/[0.04] ${
                    idx % 2 === 1 ? 'bg-white/[0.02]' : ''
                  }`}
                >
                  <span className="col-span-1 text-slate-500 select-none text-xs">
                    {pair.moveNumber}.
                  </span>

                  {/* White Move */}
                  {pair.white ? (
                    <button
                      type="button"
                      onClick={() => {
                        onStopReplay?.()
                        onSelectHistoryIndex(pair.white.index)
                      }}
                      className={`col-span-3 text-left px-2 py-1 rounded-md flex items-center justify-between transition-colors cursor-pointer ${
                        viewIndex === pair.white.index
                          ? 'bg-amber-400/22 text-amber-100 border border-amber-300/35 font-bold'
                          : 'text-stone-200 hover:bg-white/[0.06] border border-transparent'
                      }`}
                    >
                      <span>{pair.white.san}</span>
                      {pair.white.analysis && (
                        <span
                          title={MOVE_BADGES[pair.white.analysis.classification]?.label}
                          className="text-xs ml-1"
                        >
                          {MOVE_BADGES[pair.white.analysis.classification]?.icon}
                        </span>
                      )}
                    </button>
                  ) : (
                    <span className="col-span-3" />
                  )}

                  {/* Black Move */}
                  {pair.black ? (
                    <button
                      type="button"
                      onClick={() => {
                        onStopReplay?.()
                        onSelectHistoryIndex(pair.black.index)
                      }}
                      className={`col-span-3 text-left px-2 py-1 rounded-md flex items-center justify-between transition-colors cursor-pointer ${
                        viewIndex === pair.black.index
                          ? 'bg-amber-400/22 text-amber-100 border border-amber-300/35 font-bold'
                          : 'text-stone-200 hover:bg-white/[0.06] border border-transparent'
                      }`}
                    >
                      <span>{pair.black.san}</span>
                      {pair.black.analysis && (
                        <span
                          title={MOVE_BADGES[pair.black.analysis.classification]?.label}
                          className="text-xs ml-1"
                        >
                          {MOVE_BADGES[pair.black.analysis.classification]?.icon}
                        </span>
                      )}
                    </button>
                  ) : (
                    <span className="col-span-3" />
                  )}
                </div>
              ))
            )}
          </div>

          {/* Live Tactical Hint Card OR Active Analysis Card */}
          {hintData && !isViewingHistory ? (
            <div className="p-2.5 bg-amber-950/35 border-t border-amber-500/35 text-xs shrink-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-amber-300 flex items-center gap-1.5">
                  <span>💡</span>
                  <span>Coach Hint: {hintData.san}</span>
                </span>
                <button
                  type="button"
                  onClick={onClearHint}
                  className="text-stone-400 hover:text-white text-xs cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <p className="text-stone-200 text-[11px] mt-1 leading-snug">
                {hintData.explanation}
              </p>
              {Array.isArray(hintData.pvSan) && hintData.pvSan.length > 1 && (
                <div className="mt-1 text-[10px] font-mono text-amber-200/80 truncate">
                  Line: {hintData.pvSan.slice(0, 5).join(' ')}
                </div>
              )}
            </div>
          ) : activeAnalysis ? (
            <div className="p-2.5 bg-[#171614] border-t border-white/10 text-xs shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm">
                    {MOVE_BADGES[activeAnalysis.classification]?.icon}
                  </span>
                  <span className="font-extrabold text-stone-100 truncate">
                    {activeAnalysis.san} · {MOVE_BADGES[activeAnalysis.classification]?.label}
                  </span>
                </div>

                {activeAnalysis.bestSan && activeAnalysis.classification !== 'best' && (
                  <button
                    type="button"
                    onClick={onToggleBestMoveArrow}
                    className="text-[11px] text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>{showBestMoveArrow ? 'Hide Arrow' : 'Show Arrow'}</span>
                    <span>🏹</span>
                  </button>
                )}
              </div>

              <p className="text-stone-300 text-[11px] mt-1 leading-snug font-medium">
                {activeAnalysis.suggestionText}
              </p>
            </div>
          ) : null}
        </div>
      )}

      {/* Tab 2: Stockfish Bots Roster */}
      {activeTab === 'bots' && (
        <div className="p-3 flex-1 min-h-0 max-h-[420px] lg:max-h-none overflow-y-auto space-y-2">
          <div className="text-xs font-black uppercase tracking-wider text-stone-400 px-1 mb-1">
            Choose Opponent (400 – 3200 Elo)
          </div>

          {BOTS.map((bot) => {
            const isSelected = selectedBotId === bot.id
            return (
              <div
                key={bot.id}
                onClick={() => onSelectBot?.(bot.id)}
                className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  isSelected
                    ? 'bg-[#1c2436] border-amber-300/60 shadow-md ring-1 ring-amber-300/40'
                    : 'bg-[#111622]/85 border-white/[0.07] hover:border-amber-300/30 hover:bg-[#171e2e]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-3xl shrink-0">{bot.avatar}</span>
                  <div className="text-left min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm text-stone-100">
                        {bot.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[11px] font-mono font-bold bg-amber-400/15 text-amber-300 border border-amber-300/25">
                        {bot.rating} Elo
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-400 truncate">
                      {bot.tier} · {bot.style}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                      {bot.tagline || bot.description}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {isSelected ? (
                    <span className="w-6 h-6 rounded-full bg-amber-400/25 text-amber-200 border border-amber-300/50 flex items-center justify-center text-xs font-bold shadow">
                      ✓
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-white/[0.06] text-stone-200 border border-white/10">
                      Play
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Tab 3: Game Review, Eval Chart & Mistake Explorer */}
      {activeTab === 'review' && (
        <div className="p-3.5 flex-1 min-h-0 max-h-[460px] lg:max-h-none overflow-y-auto space-y-3 text-xs sm:text-sm">
          {/* Analysis Action / Cancel Button */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRunGameAnalysis}
              disabled={isAnalyzingGame || history.length <= 1}
              className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-[#769656] hover:from-emerald-500 hover:to-[#86a864] disabled:opacity-40 text-white font-black text-xs sm:text-sm shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <span>
                {isAnalyzingGame
                  ? `⚡ Analyzing (${analysisProgress}%)...`
                  : '📊 Run Full Game Review'}
              </span>
            </button>

            {isAnalyzingGame && onCancelGameAnalysis && (
              <button
                type="button"
                onClick={onCancelGameAnalysis}
                className="py-2.5 px-3 rounded-xl bg-red-950/60 hover:bg-red-900/70 text-red-200 border border-red-500/40 font-bold text-xs cursor-pointer transition-colors"
              >
                Stop
              </button>
            )}
          </div>

          {isAnalyzingGame && (
            <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden">
              <div
                className="bg-emerald-400 h-full transition-all duration-200"
                style={{ width: `${analysisProgress}%` }}
              />
            </div>
          )}

          {/* Interactive SVG Evaluation Advantage Graph */}
          <EvalChart
            moveAnalyses={moveAnalyses}
            evalTimeline={evalTimeline}
            viewIndex={viewIndex}
            onSelectHistoryIndex={(idx) => {
              onStopReplay?.()
              onSelectHistoryIndex(idx)
            }}
          />

          {/* Interactive Step-by-Step Replay Player Bar */}
          <div className="p-3 rounded-xl bg-[#171614] border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-stone-200 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <span>🔄</span>
                <span>Replay Player</span>
              </span>
              <span className="text-xs font-mono font-bold text-stone-400">
                {viewIndex === 0
                  ? 'Start'
                  : `Move ${Math.ceil(viewIndex / 2)} (${
                      viewIndex % 2 === 1 ? 'White' : 'Black'
                    })`}
              </span>
            </div>

            <div className="flex items-center justify-between gap-1 pt-0.5">
              <button
                type="button"
                onClick={handleStepFirst}
                disabled={viewIndex === 0}
                title="First move"
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 text-stone-200 font-bold transition-colors cursor-pointer"
              >
                ⏮
              </button>
              <button
                type="button"
                onClick={handleStepPrev}
                disabled={viewIndex === 0}
                title="Previous move"
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 text-stone-200 font-bold transition-colors cursor-pointer"
              >
                ◀
              </button>
              <button
                type="button"
                onClick={onTogglePlayReplay}
                disabled={history.length <= 1}
                className={`flex-1 py-1.5 px-3 rounded-lg font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs ${
                  isPlayingReplay
                    ? 'bg-amber-500/25 border border-amber-500/40 text-amber-300'
                    : 'bg-[#769656]/30 border border-[#769656]/40 text-emerald-300 hover:bg-[#769656]/40'
                }`}
              >
                <span>{isPlayingReplay ? '⏸ Pause' : '▶ Auto Replay'}</span>
              </button>
              <button
                type="button"
                onClick={handleStepNext}
                disabled={viewIndex >= history.length - 1}
                title="Next move"
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 text-stone-200 font-bold transition-colors cursor-pointer"
              >
                ▶
              </button>
              <button
                type="button"
                onClick={handleStepLast}
                disabled={viewIndex >= history.length - 1}
                title="Latest move"
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 text-stone-200 font-bold transition-colors cursor-pointer"
              >
                ⏭
              </button>
            </div>

            {history.length > 1 && (
              <div className="pt-1 flex items-center gap-2">
                <span className="text-[10px] font-mono text-stone-400">0</span>
                <input
                  type="range"
                  min="0"
                  max={history.length - 1}
                  value={viewIndex}
                  aria-label="Move replay scrubber"
                  onChange={(e) => {
                    onStopReplay?.()
                    onSelectHistoryIndex(Number(e.target.value))
                  }}
                  className="flex-1 accent-[#769656] cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
                />
                <span className="text-[10px] font-mono text-stone-400">
                  {history.length - 1}
                </span>
              </div>
            )}
          </div>

          {/* Accuracy & Estimated Performance Score Meters */}
          {moveAnalyses.length > 0 && (
            <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[#171614] border border-white/5">
              <div className="flex flex-col items-center text-center">
                <span className="text-[11px] uppercase font-black tracking-wider text-stone-300 truncate max-w-full">
                  ⚪ {whiteDisplayName}
                </span>
                <span className="text-2xl font-black text-stone-50 font-mono mt-0.5">
                  {accuracy.w}%
                </span>
                <span className="text-[10px] font-mono font-black text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded mt-1">
                  Est. {perfRatings.w} Elo
                </span>
              </div>

              <div className="flex flex-col items-center text-center border-l border-white/10">
                <span className="text-[11px] uppercase font-black tracking-wider text-stone-300 truncate max-w-full">
                  ⚫ {blackDisplayName}
                </span>
                <span className="text-2xl font-black text-stone-50 font-mono mt-0.5">
                  {accuracy.b}%
                </span>
                <span className="text-[10px] font-mono font-black text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded mt-1">
                  Est. {perfRatings.b} Elo
                </span>
              </div>
            </div>
          )}

          {/* Move Quality Breakdown (all 9 classifications) */}
          {moveAnalyses.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-black uppercase tracking-wider text-stone-300">
                  Move Quality Breakdown
                </span>
              </div>

              <div className="p-2 rounded-xl bg-[#171614] border border-white/5 space-y-0.5">
                <div className="grid grid-cols-7 text-[10px] font-black uppercase tracking-wider text-stone-400 border-b border-white/10 pb-1.5 px-2">
                  <span className="col-span-2 text-center text-stone-200 truncate">
                    ⚪ {whiteDisplayName}
                  </span>
                  <span className="col-span-3 text-center">Tier</span>
                  <span className="col-span-2 text-center text-stone-200 truncate">
                    ⚫ {blackDisplayName}
                  </span>
                </div>

                {MOVE_TIERS.map((tier) => {
                  const whiteCount = badgeCountsByPlayer.w?.[tier.key] || 0
                  const blackCount = badgeCountsByPlayer.b?.[tier.key] || 0
                  const isBad =
                    tier.key === 'blunder' ||
                    tier.key === 'mistake' ||
                    tier.key === 'missed_win'
                  return (
                    <div
                      key={tier.key}
                      className="grid grid-cols-7 items-center text-xs py-0.5 px-2 rounded hover:bg-white/5 transition-colors"
                    >
                      <span
                        className={`col-span-2 text-center font-mono font-black text-xs ${
                          whiteCount > 0
                            ? isBad
                              ? 'text-red-400'
                              : 'text-emerald-400'
                            : 'text-stone-600'
                        }`}
                      >
                        {whiteCount}
                      </span>

                      <div className="col-span-3 flex items-center justify-center gap-1">
                        <span className="text-xs">{tier.icon}</span>
                        <span className={`font-black text-[11px] ${tier.color}`}>
                          {tier.label}
                        </span>
                      </div>

                      <span
                        className={`col-span-2 text-center font-mono font-black text-xs ${
                          blackCount > 0
                            ? isBad
                              ? 'text-red-400'
                              : 'text-emerald-400'
                            : 'text-stone-600'
                        }`}
                      >
                        {blackCount}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Move Coach Advice Detail Card */}
          {activeAnalysis ? (
            <div className="p-3 rounded-xl bg-[#262421] border border-emerald-500/30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg">
                    {MOVE_BADGES[activeAnalysis.classification]?.icon}
                  </span>
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                      Move {activeAnalysis.moveNumber} (
                      {activeAnalysis.color === 'w' ? 'White' : 'Black'})
                    </span>
                    <span className="font-black text-xs sm:text-sm text-stone-100 truncate block">
                      {activeAnalysis.san} ·{' '}
                      {MOVE_BADGES[activeAnalysis.classification]?.label}
                    </span>
                  </div>
                </div>

                {activeAnalysis.bestSan && activeAnalysis.classification !== 'best' && (
                  <button
                    type="button"
                    onClick={onToggleBestMoveArrow}
                    className="text-[11px] text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 cursor-pointer bg-white/5 px-2 py-1 rounded shrink-0"
                  >
                    <span>{showBestMoveArrow ? 'Hide Arrow' : 'Show Arrow'}</span>
                    <span>🏹</span>
                  </button>
                )}
              </div>

              <div className="p-2 rounded bg-black/40 border border-white/5 flex items-center justify-between text-[11px] font-semibold">
                <span className="text-stone-400">Evaluation:</span>
                <span className="font-mono font-bold text-stone-100">
                  {formatAnalysisEval(activeAnalysis.evalBefore, activeAnalysis.mateBefore)}{' '}
                  ➔{' '}
                  {formatAnalysisEval(activeAnalysis.evalAfter, activeAnalysis.mateAfter)}
                  {typeof activeAnalysis.cpLoss === 'number' &&
                    Number.isFinite(activeAnalysis.cpLoss) && (
                      <span
                        className={`ml-1.5 font-black ${
                          activeAnalysis.cpLoss > 0.8 ? 'text-red-400' : 'text-emerald-400'
                        }`}
                      >
                        (
                        {activeAnalysis.cpLoss > 0
                          ? `-${activeAnalysis.cpLoss.toFixed(1)}`
                          : `+${Math.abs(activeAnalysis.cpLoss).toFixed(1)}`}
                        )
                      </span>
                    )}
                </span>
              </div>

              <div className="text-stone-200 font-medium text-xs leading-relaxed">
                {activeAnalysis.suggestionText}
              </div>

              {activeAnalysis.bestSan && activeAnalysis.bestSan !== activeAnalysis.san && (
                <div className="p-2 rounded-lg bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between text-xs font-semibold">
                  <span className="text-emerald-300 flex items-center gap-1 font-bold">
                    <span>🌟</span>
                    <span>Stockfish Best:</span>
                  </span>
                  <span className="font-black font-mono text-emerald-300">
                    {activeAnalysis.bestSan}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-[#171614] border border-white/5 text-center text-stone-400 text-xs font-medium">
              {viewIndex === 0
                ? 'Starting Position — Step forward or run Review to inspect moves.'
                : 'Click "Run Full Game Review" above to calculate accuracy and find blunders.'}
            </div>
          )}

          {/* Mistakes & Blunders Explorer */}
          <div className="space-y-2 pt-1 border-t border-white/10">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-stone-100 text-xs">
                ⚠️ Mistakes Explorer ({mistakeList.length})
              </span>

              {mistakeList.length > 0 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handlePrevMistake}
                    className="px-2 py-0.5 text-[11px] font-bold rounded bg-white/5 hover:bg-white/10 text-stone-200 cursor-pointer"
                  >
                    ◀ Prev
                  </button>
                  <button
                    type="button"
                    onClick={handleNextMistake}
                    className="px-2 py-0.5 text-[11px] font-bold rounded bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 cursor-pointer"
                  >
                    Next ▶
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#141311] rounded-lg border border-white/5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className={`py-1 px-2 rounded transition-colors cursor-pointer ${
                  reviewFilter === 'all'
                    ? 'bg-[#262421] text-white font-black'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                All Moves ({moveAnalyses.length})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('mistakes')}
                className={`py-1 px-2 rounded transition-colors cursor-pointer ${
                  reviewFilter === 'mistakes'
                    ? 'bg-red-950/70 text-red-300 border border-red-500/30 font-black'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Mistakes ({mistakeList.length})
              </button>
            </div>

            {reviewFilter === 'mistakes' ? (
              <div className="space-y-1.5">
                {mistakeList.length > 0 && (
                  <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#141311] rounded-md border border-white/5 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setMistakePlayerFilter('white')}
                      className={`py-1 px-1.5 rounded transition-colors cursor-pointer truncate ${
                        mistakePlayerFilter === 'white'
                          ? 'bg-[#769656] text-white font-black'
                          : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      ⚪ {whiteDisplayName} ({whiteMistakes.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMistakePlayerFilter('black')}
                      className={`py-1 px-1.5 rounded transition-colors cursor-pointer truncate ${
                        mistakePlayerFilter === 'black'
                          ? 'bg-[#769656] text-white font-black'
                          : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      ⚫ {blackDisplayName} ({blackMistakes.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMistakePlayerFilter('all')}
                      className={`py-1 px-1.5 rounded transition-colors cursor-pointer ${
                        mistakePlayerFilter === 'all'
                          ? 'bg-[#3d3a35] text-white font-black'
                          : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      Both ({mistakeList.length})
                    </button>
                  </div>
                )}

                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {displayedMistakes.length === 0 ? (
                    <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/20 text-center text-xs text-emerald-300 font-bold">
                      {moveAnalyses.length === 0
                        ? 'Run Full Game Review to detect mistakes!'
                        : 'No mistakes found for this filter.'}
                    </div>
                  ) : (
                    displayedMistakes.map((m) => {
                      const isSelected = viewIndex === m.plyIndex
                      const badge = MOVE_BADGES[m.classification]
                      return (
                        <button
                          key={m.plyIndex}
                          type="button"
                          onClick={() => {
                            onStopReplay?.()
                            onSelectHistoryIndex(m.plyIndex)
                          }}
                          className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'bg-[#2c2620] border-amber-500/60 ring-1 ring-amber-500/50 shadow-md'
                              : 'bg-[#1a1816] border-white/5 hover:border-white/15 hover:bg-[#201e1b]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm">{badge?.icon}</span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-extrabold text-xs text-stone-100">
                                  {m.moveNumber}.{m.color === 'b' ? '..' : ''} {m.san}
                                </span>
                                <span
                                  className={`text-[10px] px-1.5 py-0.5 rounded font-black border ${badge?.color}`}
                                >
                                  {badge?.label}
                                </span>
                              </div>
                              <span className="text-[11px] text-stone-400 block truncate">
                                Best: <strong className="text-emerald-300 font-mono">{m.bestSan}</strong>
                                {typeof m.cpLoss === 'number' &&
                                  ` (${m.cpLoss > 0 ? `-${m.cpLoss.toFixed(1)}` : `+${Math.abs(m.cpLoss).toFixed(1)}`})`}
                              </span>
                            </div>
                          </div>

                          {isSelected && (
                            <span className="text-amber-400 font-black text-[11px] shrink-0">
                              ▶
                            </span>
                          )}
                        </button>
                      )
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
                {movePairs.map((pair) => (
                  <div
                    key={pair.moveNumber}
                    className="grid grid-cols-7 gap-1 items-center text-xs py-0.5 px-2 rounded hover:bg-white/5"
                  >
                    <span className="col-span-1 font-mono font-bold text-stone-400">
                      {pair.moveNumber}.
                    </span>

                    {pair.white ? (
                      <button
                        type="button"
                        onClick={() => {
                          onStopReplay?.()
                          onSelectHistoryIndex(pair.white.index)
                        }}
                        className={`col-span-3 text-left px-2 py-1 rounded flex items-center justify-between transition-colors cursor-pointer ${
                          viewIndex === pair.white.index
                            ? 'bg-[#769656]/40 text-white font-black'
                            : 'text-stone-200 hover:bg-white/10'
                        }`}
                      >
                        <span className="font-bold font-mono">{pair.white.san}</span>
                        {pair.white.analysis && (
                          <span className="text-xs">
                            {MOVE_BADGES[pair.white.analysis.classification]?.icon}
                          </span>
                        )}
                      </button>
                    ) : (
                      <span className="col-span-3" />
                    )}

                    {pair.black ? (
                      <button
                        type="button"
                        onClick={() => {
                          onStopReplay?.()
                          onSelectHistoryIndex(pair.black.index)
                        }}
                        className={`col-span-3 text-left px-2 py-1 rounded flex items-center justify-between transition-colors cursor-pointer ${
                          viewIndex === pair.black.index
                            ? 'bg-[#769656]/40 text-white font-black'
                            : 'text-stone-200 hover:bg-white/10'
                        }`}
                      >
                        <span className="font-bold font-mono">{pair.black.san}</span>
                        {pair.black.analysis && (
                          <span className="text-xs">
                            {MOVE_BADGES[pair.black.analysis.classification]?.icon}
                          </span>
                        )}
                      </button>
                    ) : (
                      <span className="col-span-3" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Board Themes (10) & Piece Styles (5) */}
      {activeTab === 'design' && (
        <div className="p-3.5 flex-1 min-h-0 max-h-[420px] lg:max-h-none overflow-y-auto space-y-4 text-xs">
          {/* Piece Styles */}
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-stone-300 mb-2">
              Piece Style ({PIECE_STYLES.length})
            </div>
            <div className="space-y-1.5">
              {PIECE_STYLES.map((style) => {
                const isSelected = pieceStyleId === style.id
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => onChangePieceStyleId?.(style.id)}
                    className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                      isSelected
                        ? 'bg-[#2a2723] border-[#769656] ring-1 ring-[#769656]'
                        : 'bg-[#1a1816] border-white/5 hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex items-center bg-[#322f2b] rounded-lg px-1.5 py-1 border border-white/10 shrink-0">
                        <img
                          src={knightPreviewWhite}
                          alt=""
                          style={{ filter: getPieceVisualFilter(style.id, 'w') }}
                          className="w-6 h-6 object-contain"
                        />
                        <img
                          src={knightPreviewBlack}
                          alt=""
                          style={{ filter: getPieceVisualFilter(style.id, 'b') }}
                          className="w-6 h-6 object-contain -ml-1"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-stone-100">{style.name}</div>
                        <div className="text-[11px] text-stone-400 truncate">
                          {style.description}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <span className="text-[#baca44] font-black text-xs shrink-0">✓</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Board Themes */}
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-stone-300 mb-2">
              Board Theme ({BOARD_THEMES.length})
            </div>
            <div className="grid grid-cols-2 gap-2">
              {BOARD_THEMES.map((theme) => {
                const isSelected = boardThemeId === theme.id
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onChangeBoardThemeId(theme.id)}
                    className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                      isSelected
                        ? 'bg-[#2a2723] border-[#769656] shadow-md ring-1 ring-[#769656]'
                        : 'bg-[#1a1816] border-white/5 hover:border-white/15'
                    }`}
                  >
                    <div className="w-7 h-7 rounded grid grid-cols-2 grid-rows-2 overflow-hidden shrink-0 border border-black/40">
                      <div style={{ backgroundColor: theme.lightSquare }} />
                      <div style={{ backgroundColor: theme.darkSquare }} />
                      <div style={{ backgroundColor: theme.darkSquare }} />
                      <div style={{ backgroundColor: theme.lightSquare }} />
                    </div>

                    <span className="font-extrabold text-[11px] text-stone-100 truncate flex-1">
                      {theme.name}
                    </span>

                    {isSelected && (
                      <span className="text-[#baca44] font-black text-xs">✓</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Action Footer */}
      <div className="p-3 bg-[#0e131e]/95 border-t border-white/[0.08] space-y-2 shrink-0">
        {canClaimDrawNow && !isLiveGameOver && (
          <button
            type="button"
            onClick={onClaimDraw}
            className="w-full py-1.5 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 text-xs font-bold transition-colors cursor-pointer"
          >
            ⚖️ Claim Draw (Rule Available)
          </button>
        )}

        <div className="grid grid-cols-5 gap-1.5">
          <button
            type="button"
            onClick={onRequestHint}
            disabled={!canHint}
            title="Tactical Coach Hint (H)"
            className="flex flex-col items-center justify-center py-1.5 px-1 rounded-lg bg-[#192030] hover:bg-amber-500/18 disabled:opacity-35 text-amber-300 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default border border-white/[0.08] hover:border-amber-300/35"
          >
            <span className="text-sm leading-none">{isLoadingHint ? '⏳' : '💡'}</span>
            <span className="text-[10px] mt-1">Hint</span>
          </button>

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo Move (Z)"
            className="flex flex-col items-center justify-center py-1.5 px-1 rounded-lg bg-[#192030] hover:bg-[#232c40] disabled:opacity-35 text-stone-200 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default border border-white/[0.08]"
          >
            <span className="text-sm leading-none">↩</span>
            <span className="text-[10px] mt-1">Undo</span>
          </button>

          <button
            type="button"
            onClick={onOfferDraw}
            disabled={!canOfferDraw}
            title="Offer Draw"
            className="flex flex-col items-center justify-center py-1.5 px-1 rounded-lg bg-[#192030] hover:bg-[#232c40] disabled:opacity-35 text-stone-200 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default border border-white/[0.08]"
          >
            <span className="text-sm leading-none">🤝</span>
            <span className="text-[10px] mt-1">Draw</span>
          </button>

          <button
            type="button"
            onClick={onFlipBoard}
            title="Flip Board (F)"
            className="flex flex-col items-center justify-center py-1.5 px-1 rounded-lg bg-[#192030] hover:bg-[#232c40] text-stone-200 text-xs font-semibold transition-colors cursor-pointer border border-white/[0.08]"
          >
            <span className="text-sm leading-none">⇅</span>
            <span className="text-[10px] mt-1">Flip</span>
          </button>

          <button
            type="button"
            onClick={handleResignClick}
            disabled={isLiveGameOver || history.length <= 1}
            title="Resign Game"
            className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg disabled:opacity-35 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default border ${
              confirmAction === 'resign'
                ? 'bg-red-600 text-white border-red-400 animate-pulse'
                : 'bg-[#192030] hover:bg-red-950/60 text-stone-200 hover:text-red-200 border-white/[0.08]'
            }`}
          >
            <span className="text-sm leading-none">🏳️</span>
            <span className="text-[10px] mt-1">
              {confirmAction === 'resign' ? 'Sure?' : 'Resign'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Unmute Sound (M)' : 'Mute Sound (M)'}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            className="py-2.5 px-3 rounded-xl bg-[#192030] hover:bg-[#232c40] text-stone-200 text-sm font-bold transition-colors cursor-pointer border border-white/[0.08] shrink-0"
          >
            {muted ? '🔇' : '🔊'}
          </button>

          <button
            type="button"
            onClick={handleNewGameClick}
            disabled={isOnlineMode && isLiveGameOver && onlineSession?.rematchPending}
            className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm transition-all cursor-pointer disabled:opacity-60 disabled:cursor-default tracking-wide ${
              confirmAction === 'newgame'
                ? 'bg-amber-600 hover:bg-amber-500 text-white border border-amber-300/40 shadow-md'
                : 'chess-cta-primary text-white'
            }`}
          >
            {isOnlineMode
              ? isLiveGameOver
                ? onlineSession?.rematchPending
                  ? 'Waiting for Rematch...'
                  : '⚔️ Request Rematch'
                : confirmAction === 'newgame'
                ? 'Click Again to Leave Room'
                : 'Leave Online Match'
              : confirmAction === 'newgame'
              ? 'Click Again to Start New Game'
              : 'New Game'}
          </button>
        </div>
      </div>
    </div>
  )
}
