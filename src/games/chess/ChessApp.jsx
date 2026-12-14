import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import './chess.css'
import Chessboard from './components/Chessboard'
import MiniChessboard from './components/MiniChessboard'
import PlayerBar from './components/PlayerBar'
import SidePanel from './components/SidePanel'
import EvalBar from './components/EvalBar'
import ImportExportModal from './components/ImportExportModal'
import OnlineModal from './components/OnlineModal'
import StatsModal from './components/StatsModal'
import ShortcutsModal from './components/ShortcutsModal'
import PuzzlePanel from './components/PuzzlePanel'
import Toast from './components/Toast'
import {
  createInitialGameState,
  getLegalMovesForSquare,
  executeMove,
  calculateMaterialAdvantage,
  coordsToSquare,
  stateToFen,
  applyUciMove,
  canClaimDraw,
  createDrawAgreedState,
  createResignedState,
  createTimeoutState,
} from './chess/engine'
import { playChessSound, unlockAudio } from './utils/sound'
import {
  getBotById,
  chooseBotMove,
  getBotDialogue,
  evaluateBotDrawOffer,
} from './chess/bots'
import {
  initStockfish,
  analyzePosition,
  getHint,
  cancelAnalysis,
  terminateStockfish,
} from './chess/stockfish'
import {
  analyzeGameHistory,
  summarizeGameAnalysis,
} from './chess/analyzer'
import { detectOpening } from './chess/openings'
import { exportPgn, importPgn, fenToGameState } from './chess/pgn'
import {
  getTimeControlById,
  findTimeControl,
  applyIncrement,
} from './chess/timeControls'
import {
  PUZZLES,
  PUZZLE_THEMES,
  getDailyPuzzle,
  getPuzzleTier,
  checkPuzzleMove,
} from './chess/puzzles'
import {
  POCKET_PUZZLES,
  POCKET_THEMES,
} from './chess/pocketPuzzles'
import {
  parseMiniFen,
  getMiniLegalMovesForSquare,
  executeMiniMove,
  applyMiniUciMove,
  miniCoordsToSquare,
  calculateMiniMaterialAdvantage,
} from './chess/miniEngine'
import {
  saveGameState,
  loadSavedGameState,
  loadGameArchive,
  saveCompletedGame,
  deleteArchivedGame,
  loadCareerStats,
  recordGameResult,
  loadPuzzleProgress,
  savePuzzleProgress,
} from './chess/persistence'
import { useChessMultiplayer } from './hooks/useChessMultiplayer'

function clampIndex(idx, len) {
  return Math.max(0, Math.min(Math.max(0, len - 1), idx))
}

function getInitialClocks(tc) {
  const ms = tc?.baseSeconds > 0 ? tc.baseSeconds * 1000 : 600000
  return { w: ms, b: ms }
}

function isDrawStatus(winner, status) {
  return (
    winner === 'draw' ||
    status === 'stalemate' ||
    status === 'draw-insufficient' ||
    status === 'draw-repetition' ||
    status === 'draw-50' ||
    status === 'draw-agreed' ||
    status === 'draw-agreement'
  )
}

export default function ChessApp({ onBackToHub }) {
  const savedGame = useMemo(() => loadSavedGameState(), [])
  const initialTimeControl = useMemo(() => {
    if (savedGame?.timeControlId) {
      return getTimeControlById(savedGame.timeControlId)
    }
    if (savedGame && savedGame.timeControlSeconds !== undefined) {
      return findTimeControl(savedGame.timeControlSeconds || 0, savedGame.incrementSeconds || 0)
    }
    return getTimeControlById('rapid_10_0')
  }, [savedGame])

  // Top-level application mode ('play' | 'puzzles')
  const [appMode, setAppMode] = useState('play')
  const [sidePanelTab, setSidePanelTab] = useState('moves')

  // Core Play game state
  const [history, setHistory] = useState(() => savedGame?.history || [createInitialGameState()])
  const [viewIndex, setViewIndex] = useState(() => {
    const h = savedGame?.history || [createInitialGameState()]
    const rawIdx = savedGame?.viewIndex ?? h.length - 1
    return clampIndex(rawIdx, h.length)
  })

  const [gameMode, setGameMode] = useState(() => savedGame?.gameMode || 'ai')
  const [selectedBotId, setSelectedBotId] = useState(() => savedGame?.selectedBotId || 'club')
  const [playerColor, setPlayerColor] = useState(() => savedGame?.playerColor || 'w')
  const [playerRating, setPlayerRating] = useState(() => savedGame?.playerRating || 1200)
  const [lastEloDelta, setLastEloDelta] = useState(null)
  const [flipped, setFlipped] = useState(() => savedGame?.flipped ?? false)
  const [muted, setMuted] = useState(() => savedGame?.muted ?? false)

  const [timeControlId, setTimeControlId] = useState(() => initialTimeControl.id)
  const [clocks, setClocks] = useState(
    () => savedGame?.clocks || getInitialClocks(initialTimeControl)
  )

  const [selectedSquare, setSelectedSquare] = useState(null)
  const [pendingPromotion, setPendingPromotion] = useState(null)
  const [premove, setPremove] = useState(null)
  const [showGameOverModal, setShowGameOverModal] = useState(false)
  const [isPlayingReplay, setIsPlayingReplay] = useState(false)

  // Visual theme & piece style
  const [boardThemeId, setBoardThemeId] = useState(() => savedGame?.boardThemeId || 'classic_green')
  const [pieceStyleId, setPieceStyleId] = useState(() => savedGame?.pieceStyleId || 'classic')

  // Live Stockfish evaluation & tactical hint
  const [evalScore, setEvalScore] = useState(0.0)
  const [isMate, setIsMate] = useState(false)
  const [mateIn, setMateIn] = useState(null)
  const [evalDepth, setEvalDepth] = useState(null)

  const [hintData, setHintData] = useState(null)
  const [isLoadingHint, setIsLoadingHint] = useState(false)

  // Full Game Review state
  const [moveAnalyses, setMoveAnalyses] = useState(() => savedGame?.moveAnalyses || [])
  const [isAnalyzingGame, setIsAnalyzingGame] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [showBestMoveArrow, setShowBestMoveArrow] = useState(true)

  // Bot contextual dialogue
  const [botDialogue, setBotDialogue] = useState(null)

  // Modals & Toasts
  const [importExportModal, setImportExportModal] = useState({ open: false, tab: 'export' })
  const [showOnlineModal, setShowOnlineModal] = useState(false)
  const [showStatsModal, setShowStatsModal] = useState(false)
  const [showShortcutsModal, setShowShortcutsModal] = useState(false)
  const [toasts, setToasts] = useState([])

  // Persistent Career Stats, Game Archive & Puzzle Progress
  const [careerStats, setCareerStats] = useState(() => loadCareerStats())
  const [gameArchive, setGameArchive] = useState(() => loadGameArchive())
  const [puzzleProgress, setPuzzleProgress] = useState(() => loadPuzzleProgress())

  // Dedicated Tactical Puzzles state (isolated from Play state)
  const dailyPuzzle = useMemo(() => getDailyPuzzle(), [])
  const [puzzleCategory, setPuzzleCategory] = useState('standard') // 'standard' | 'pocket'
  const [activePuzzle, setActivePuzzle] = useState(() => dailyPuzzle || PUZZLES[0])
  const [puzzleState, setPuzzleState] = useState(() => {
    const p = dailyPuzzle || PUZZLES[0]
    return fenToGameState(p.fen).state || createInitialGameState()
  })
  const [puzzleStep, setPuzzleStep] = useState(0)
  const [puzzleStatus, setPuzzleStatus] = useState('solving')
  const [puzzleSelectedSquare, setPuzzleSelectedSquare] = useState(null)
  const [puzzlePendingPromotion, setPuzzlePendingPromotion] = useState(null)
  const [puzzleHintArrow, setPuzzleHintArrow] = useState(null)
  const [puzzleShowHintText, setPuzzleShowHintText] = useState(false)
  const [puzzleFlipped, setPuzzleFlipped] = useState(() => {
    const p = dailyPuzzle || PUZZLES[0]
    return p.fen.split(' ')[1] === 'b'
  })
  const [puzzleTimerMode, setPuzzleTimerMode] = useState('untimed') // 'untimed' | 'blitz30' | 'rapid60'
  const [puzzleTimerRemainingMs, setPuzzleTimerRemainingMs] = useState(0)
  const [puzzleCleanAttempt, setPuzzleCleanAttempt] = useState(true)

  // Refs for StrictMode-safe side effects, async cancellation & session guards
  const historyRef = useRef(history)
  const clocksRef = useRef(clocks)
  const premoveRef = useRef(premove)
  const gameSessionIdRef = useRef(1)
  const ratedSessionIdRef = useRef(
    savedGame?.history?.[savedGame.history.length - 1]?.status !== 'playing' ? 1 : 0
  )
  const analysisAbortRef = useRef(null)
  const hintAbortRef = useRef(null)
  const dialogueTimerRef = useRef(null)
  const puzzleSessionRef = useRef(1)
  const puzzleTimersRef = useRef([])
  const toastTimersRef = useRef([])
  const premoveTimerRef = useRef(null)
  const commitMoveRef = useRef(null)
  const startNewGameRef = useRef(null)
  const acceptDrawGameRef = useRef(null)
  const handleClockTimeoutRef = useRef(null)
  const finalizeGameOnceRef = useRef(null)
  const mpRef = useRef(null)

  useEffect(() => {
    historyRef.current = history
  }, [history])

  useEffect(() => {
    clocksRef.current = clocks
  }, [clocks])

  useEffect(() => {
    premoveRef.current = premove
  }, [premove])

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const handleUnlock = () => {
      unlockAudio()
    }
    window.addEventListener('pointerdown', handleUnlock, { once: true, passive: true })
    window.addEventListener('keydown', handleUnlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', handleUnlock)
      window.removeEventListener('keydown', handleUnlock)
    }
  }, [])

  // Warm up Stockfish worker on mount & clean up workers/timers/aborts on unmount
  useEffect(() => {
    initStockfish().catch(() => {})
    return () => {
      analysisAbortRef.current?.abort()
      hintAbortRef.current?.abort()
      if (dialogueTimerRef.current) clearTimeout(dialogueTimerRef.current)
      if (premoveTimerRef.current) clearTimeout(premoveTimerRef.current)
      puzzleTimersRef.current.forEach((t) => clearTimeout(t))
      toastTimersRef.current.forEach((t) => clearTimeout(t))
      terminateStockfish()
    }
  }, [])

  // Toast helper
  const showToast = useCallback((message, tone = 'info', icon = null, durationMs = 3000) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    setToasts((prev) => [...prev.slice(-3), { id, message, tone, icon }])
    const t = setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id))
      toastTimersRef.current = toastTimersRef.current.filter((timer) => timer !== t)
    }, durationMs)
    toastTimersRef.current.push(t)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  // Bot transient dialogue helper
  const flashBotDialogue = useCallback((botId, event, durationMs = 4200) => {
    const text = getBotDialogue(botId, event)
    if (!text) return
    if (dialogueTimerRef.current) clearTimeout(dialogueTimerRef.current)
    setBotDialogue(text)
    dialogueTimerRef.current = setTimeout(() => {
      setBotDialogue(null)
    }, durationMs)
  }, [])

  // =========================================================================
  // 1v1 PeerJS Online Multiplayer Hook
  // =========================================================================
  const mp = useChessMultiplayer({
    onMatchStart: ({ myColor: assignedColor, opponentName: oppName, timeControlId: tcId, isRematch }) => {
      setAppMode('play')
      setSidePanelTab('moves')
      setGameMode('online')
      setPlayerColor(assignedColor)
      setTimeControlId(tcId)
      setShowOnlineModal(false)
      startNewGameRef.current?.({
        nextMode: 'online',
        nextPlayerColor: assignedColor,
        nextTimeControlId: tcId,
        silent: false,
      })
      showToast(
        isRematch
          ? `Rematch vs ${oppName}! You play ${assignedColor === 'w' ? 'White' : 'Black'}.`
          : `Connected vs ${oppName}! You play ${assignedColor === 'w' ? 'White' : 'Black'}.`,
        'success',
        '🌐',
        3800
      )
    },
    onRemoteMove: ({ from, to, promotion, clocks: remoteClocks }) => {
      const currentHistory = historyRef.current
      const current = currentHistory[currentHistory.length - 1]
      if (!current || current.status !== 'playing' || !from || !to) return
      const legal = getLegalMovesForSquare(current, from.r, from.c)
      const matched = legal.find((m) => m.to.r === to.r && m.to.c === to.c)
      if (!matched) return
      if (remoteClocks && typeof remoteClocks.w === 'number' && typeof remoteClocks.b === 'number') {
        clocksRef.current = remoteClocks
        setClocks(remoteClocks)
      }
      commitMoveRef.current?.(matched, promotion || 'q', { fromRemote: true })
    },
    onRemoteResign: ({ resigningColor }) => {
      const currentHistory = historyRef.current
      const last = currentHistory[currentHistory.length - 1]
      if (!last || last.status !== 'playing') return
      const resignedState = createResignedState(last, resigningColor)
      const nextHistory = [...currentHistory.slice(0, -1), resignedState]
      historyRef.current = nextHistory
      setHistory(nextHistory)
      setViewIndex(nextHistory.length - 1)
      playChessSound('victory', muted)
      showToast('Opponent resigned — You win!', 'success', '🏆', 4000)
      finalizeGameOnceRef.current?.(nextHistory, resignedState)
    },
    onRemoteDrawAccepted: () => {
      acceptDrawGameRef.current?.('Draw agreed with opponent.')
    },
    onRemoteDrawDeclined: () => {
      showToast('Opponent declined your draw offer.', 'warning', '🤝')
    },
    onRemoteTimeout: ({ timedOutColor }) => {
      handleClockTimeoutRef.current?.(timedOutColor, { fromRemote: true })
    },
    onOpponentDisconnected: ({ reason }) => {
      showToast(reason || 'Opponent disconnected.', 'warning', '📡', 4500)
      setGameMode('ai')
    },
  })

  useEffect(() => {
    mpRef.current = mp
  }, [mp])

  // Auto-open Online Modal if user arrived via a ?room=XXXXXX#chess invite link
  const autoOpenedInviteRef = useRef(false)
  useEffect(() => {
    if (mp.initialInviteCode && !autoOpenedInviteRef.current) {
      autoOpenedInviteRef.current = true
      const t = setTimeout(() => {
        setAppMode('play')
        setShowOnlineModal(true)
      }, 0)
      return () => clearTimeout(t)
    }
  }, [mp.initialInviteCode])

  const isOnlineMode = gameMode === 'online'
  const isOnlineConnected = isOnlineMode && mp.status === 'connected'

  // Derived Play state
  const activeTimeControl = useMemo(() => getTimeControlById(timeControlId), [timeControlId])
  const activeBot = useMemo(() => getBotById(selectedBotId), [selectedBotId])
  const liveState = history[history.length - 1]
  const safeViewIndex = clampIndex(viewIndex, history.length)
  const displayedState = history[safeViewIndex] || liveState
  const isViewingHistory = safeViewIndex < history.length - 1
  const isAIThinking =
    appMode === 'play' &&
    gameMode === 'ai' &&
    liveState.status === 'playing' &&
    liveState.turn !== playerColor

  // Live opening detection synced to viewIndex
  const currentOpening = useMemo(() => {
    if (history.length <= 1) return null
    return detectOpening(history.slice(0, safeViewIndex + 1))
  }, [history, safeViewIndex])

  // Full game review summary
  const analysisSummary = useMemo(
    () => (moveAnalyses.length > 0 ? summarizeGameAnalysis(moveAnalyses) : null),
    [moveAnalyses]
  )

  const currentMoveAnalysis = useMemo(
    () => moveAnalyses.find((a) => a.plyIndex === safeViewIndex) || null,
    [moveAnalyses, safeViewIndex]
  )

  const bestMoveSuggestion = useMemo(() => {
    if (!currentMoveAnalysis?.bestFromSquare || !currentMoveAnalysis?.bestToSquare) {
      return null
    }
    return {
      fromSquare: currentMoveAnalysis.bestFromSquare,
      toSquare: currentMoveAnalysis.bestToSquare,
      san: currentMoveAnalysis.bestSan,
      text: currentMoveAnalysis.suggestionText,
    }
  }, [currentMoveAnalysis])

  const activeHintArrow = useMemo(() => {
    if (!hintData || isViewingHistory) return null
    return {
      fromSquare: hintData.fromSquare,
      toSquare: hintData.toSquare,
    }
  }, [hintData, isViewingHistory])

  // Real-time Stockfish evaluation for displayed state (Play mode)
  useEffect(() => {
    if (appMode !== 'play' || isAnalyzingGame) return

    // If this ply already has full review eval, use it immediately without worker traffic
    const analyzed = moveAnalyses.find((a) => a.plyIndex === safeViewIndex)
    if (analyzed && typeof analyzed.evalAfter === 'number') {
      const timer = setTimeout(() => {
        if (analyzed.mateAfter !== null && analyzed.mateAfter !== undefined) {
          setIsMate(true)
          setMateIn(analyzed.mateAfter)
          setEvalScore(
            analyzed.mateAfter === 0
              ? analyzed.evalAfter
              : analyzed.mateAfter > 0
              ? 10
              : -10
          )
        } else {
          setIsMate(false)
          setMateIn(null)
          setEvalScore(analyzed.evalAfter)
        }
        setEvalDepth(11)
      }, 0)
      return () => clearTimeout(timer)
    }

    // Handle terminal checkmate/draw positions directly
    if (displayedState.status === 'checkmate') {
      const timer = setTimeout(() => {
        setIsMate(true)
        setMateIn(0)
        setEvalScore(displayedState.winner === 'w' ? 100 : -100)
        setEvalDepth(null)
      }, 0)
      return () => clearTimeout(timer)
    }
    if (isDrawStatus(displayedState.winner, displayedState.status)) {
      const timer = setTimeout(() => {
        setIsMate(false)
        setMateIn(null)
        setEvalScore(0)
        setEvalDepth(null)
      }, 0)
      return () => clearTimeout(timer)
    }

    const controller = new AbortController()
    const fen = stateToFen(displayedState)

    analyzePosition(fen, { depth: 10, movetime: 650, signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted || !res) return
        setEvalDepth(res.depth || 10)
        if (res.mate !== null && res.mate !== undefined) {
          setIsMate(true)
          setMateIn(res.mate)
          setEvalScore(
            res.mate === 0
              ? res.scoreCp
              : res.mate > 0
              ? 10
              : -10
          )
        } else {
          setIsMate(false)
          setMateIn(null)
          setEvalScore(res.scoreCp)
        }
      })
      .catch(() => {})

    return () => {
      controller.abort()
    }
  }, [appMode, displayedState, isAnalyzingGame, moveAnalyses, safeViewIndex])

  // Compute legal moves for selected square (Play mode)
  const legalMovesForSelected = useMemo(() => {
    if (appMode !== 'play' || !selectedSquare || isViewingHistory || liveState.status !== 'playing') {
      return []
    }
    if (gameMode === 'ai' && liveState.turn !== playerColor) {
      return []
    }
    if (gameMode === 'online' && (!isOnlineConnected || liveState.turn !== playerColor)) {
      return []
    }
    return getLegalMovesForSquare(liveState, selectedSquare.r, selectedSquare.c)
  }, [appMode, selectedSquare, isViewingHistory, liveState, gameMode, playerColor, isOnlineConnected])

  // Play sound for a newly executed move/state
  const triggerSoundForState = useCallback(
    (nextState, isPromotion = false) => {
      if (nextState.status !== 'playing') {
        if (isDrawStatus(nextState.winner, nextState.status)) {
          playChessSound('draw', muted)
        } else {
          const isUserWin =
            gameMode === 'ai'
              ? nextState.winner === playerColor
              : Boolean(nextState.winner && nextState.winner !== 'draw')
          playChessSound(isUserWin ? 'victory' : 'gameover', muted)
        }
      } else if (nextState.inCheck) {
        playChessSound('check', muted)
      } else if (isPromotion || nextState.lastMove?.promotion) {
        playChessSound('promote', muted)
      } else if (nextState.lastMove?.captured) {
        playChessSound('capture', muted)
      } else if (nextState.lastMove?.isCastle) {
        playChessSound('castle', muted)
      } else {
        playChessSound('move', muted)
      }
    },
    [muted, gameMode, playerColor]
  )

  // Finalize game ONCE per game session (StrictMode-safe, runs outside state updaters)
  const finalizeGameOnce = useCallback(
    (finalHistory, finalState) => {
      const sessionId = gameSessionIdRef.current
      if (ratedSessionIdRef.current === sessionId) return
      ratedSessionIdRef.current = sessionId

      const draw = isDrawStatus(finalState.winner, finalState.status)
      const isWin = gameMode === 'ai' ? finalState.winner === playerColor : false
      const resultKey = draw ? 'draw' : isWin ? 'win' : 'loss'

      let delta = 0
      let nextRating = playerRating

      if (gameMode === 'ai') {
        const expected = 1 / (1 + Math.pow(10, (activeBot.rating - playerRating) / 400))
        const actual = isWin ? 1 : draw ? 0.5 : 0
        delta = Math.round(32 * (actual - expected))
        nextRating = Math.max(100, playerRating + delta)
        setLastEloDelta(delta)
        if (delta !== 0) {
          setPlayerRating(nextRating)
        }

        const updatedStats = recordGameResult({
          result: resultKey,
          ratingAfter: nextRating,
          delta,
        })
        setCareerStats(updatedStats)

        // Contextual bot end-of-game line
        flashBotDialogue(
          activeBot.id,
          draw ? 'draw' : isWin ? 'lose' : 'win',
          5000
        )
      } else {
        setLastEloDelta(null)
      }

      // Archive completed game if at least 2 plies were played
      if (finalHistory.length >= 3) {
        const openingInfo = detectOpening(finalHistory)
        const whiteLabel =
          gameMode === 'ai'
            ? playerColor === 'w'
              ? 'You'
              : activeBot.name
            : 'Player 1'
        const blackLabel =
          gameMode === 'ai'
            ? playerColor === 'b'
              ? 'You'
              : activeBot.name
            : 'Player 2'
        const pgn = exportPgn(finalHistory, {
          white: whiteLabel,
          black: blackLabel,
          whiteElo: gameMode === 'ai' ? (playerColor === 'w' ? nextRating : activeBot.rating) : undefined,
          blackElo: gameMode === 'ai' ? (playerColor === 'b' ? nextRating : activeBot.rating) : undefined,
          timeControl: activeTimeControl.label,
        })

        const updatedArchive = saveCompletedGame({
          mode: gameMode,
          botId: gameMode === 'ai' ? activeBot.id : null,
          botName: gameMode === 'ai' ? activeBot.name : null,
          botAvatar: gameMode === 'ai' ? activeBot.avatar : null,
          botRating: gameMode === 'ai' ? activeBot.rating : null,
          playerColor,
          result: gameMode === 'ai' ? resultKey : draw ? 'draw' : 'win',
          status: finalState.status,
          winner: finalState.winner,
          movesCount: Math.ceil((finalHistory.length - 1) / 2),
          pgn,
          opening: openingInfo ? { eco: openingInfo.eco, name: openingInfo.name } : null,
          eloDelta: delta,
          ratingAfter: gameMode === 'ai' ? nextRating : null,
          timeControlLabel: activeTimeControl.label,
        })
        setGameArchive(updatedArchive)
      }

      setShowGameOverModal(true)
    },
    [gameMode, playerColor, playerRating, activeBot, activeTimeControl.label, flashBotDialogue]
  )

  useEffect(() => {
    finalizeGameOnceRef.current = finalizeGameOnce
  }, [finalizeGameOnce])

  // Commit a verified move cleanly (ALL side effects outside setState updaters!)
  const commitMove = useCallback(
    (move, promotionChoice = 'q', { fromPremove = false, fromRemote = false } = {}) => {
      const currentHistory = historyRef.current
      const current = currentHistory[currentHistory.length - 1]
      if (!current || current.status !== 'playing') return

      const moverColor = current.turn
      const nextState = executeMove(current, move, promotionChoice)
      const nextHistory = [...currentHistory, nextState]

      // Cancel any stale hint
      hintAbortRef.current?.abort()
      setHintData(null)
      setIsLoadingHint(false)

      // Apply Fischer increment to the side that just moved (once clocks have started)
      if (
        activeTimeControl.baseSeconds > 0 &&
        activeTimeControl.incrementSeconds > 0 &&
        currentHistory.length >= 2 &&
        nextState.status === 'playing'
      ) {
        const incremented = applyIncrement(
          clocksRef.current,
          moverColor,
          activeTimeControl.incrementSeconds
        )
        clocksRef.current = incremented
        setClocks(incremented)
      }

      // Broadcast local move to remote peer in 1v1 Online mode
      if (gameMode === 'online' && !fromRemote) {
        mpRef.current?.sendMove({
          from: move.from,
          to: move.to,
          promotion: promotionChoice,
          clocks: clocksRef.current,
        })
      }

      historyRef.current = nextHistory
      setHistory(nextHistory)
      setViewIndex(nextHistory.length - 1)
      setSelectedSquare(null)
      setPendingPromotion(null)
      setIsPlayingReplay(false)

      if (fromPremove) {
        playChessSound('premove', muted)
      } else {
        triggerSoundForState(nextState, Boolean(move.isPromotion))
      }

      // Contextual bot dialogue on notable bot moves
      if (
        gameMode === 'ai' &&
        moverColor !== playerColor &&
        nextState.status === 'playing'
      ) {
        if (nextState.inCheck) {
          flashBotDialogue(activeBot.id, 'check')
        } else if (nextState.lastMove?.captured && Math.random() < 0.45) {
          flashBotDialogue(activeBot.id, 'capture')
        }
      }

      if (nextState.status !== 'playing') {
        setPremove(null)
        finalizeGameOnce(nextHistory, nextState)
        return
      }

      // Execute queued premove if AI just moved and it's now the player's turn
      const queued = premoveRef.current
      if (
        queued &&
        gameMode === 'ai' &&
        nextState.turn === playerColor
      ) {
        premoveRef.current = null
        setPremove(null)
        const legals = getLegalMovesForSquare(nextState, queued.from.r, queued.from.c)
        const matched = legals.find(
          (m) => m.to.r === queued.to.r && m.to.c === queued.to.c
        )
        if (matched) {
          const sessionAtPremove = gameSessionIdRef.current
          if (premoveTimerRef.current) clearTimeout(premoveTimerRef.current)
          premoveTimerRef.current = setTimeout(() => {
            if (gameSessionIdRef.current !== sessionAtPremove) return
            commitMoveRef.current?.(matched, 'q', { fromPremove: true })
          }, 70)
        } else {
          playChessSound('illegal', muted)
        }
      }
    },
    [
      activeTimeControl.baseSeconds,
      activeTimeControl.incrementSeconds,
      muted,
      triggerSoundForState,
      gameMode,
      playerColor,
      activeBot.id,
      flashBotDialogue,
      finalizeGameOnce,
    ]
  )

  useEffect(() => {
    commitMoveRef.current = commitMove
  }, [commitMove])

  // Reset / start a new game cleanly (fixes showGameOverModal bug + stale closures)
  const startNewGame = useCallback(
    ({
      nextMode = gameMode,
      nextPlayerColor = playerColor,
      nextTimeControlId = timeControlId,
      nextBotId = selectedBotId,
      initialState = null,
      silent = false,
    } = {}) => {
      // Cancel all in-flight async tasks
      analysisAbortRef.current?.abort()
      hintAbortRef.current?.abort()
      cancelAnalysis()
      if (premoveTimerRef.current) clearTimeout(premoveTimerRef.current)

      gameSessionIdRef.current += 1
      const startState = initialState || createInitialGameState()
      const nextHistory = [startState]
      const tc = getTimeControlById(nextTimeControlId)
      const nextClocks = getInitialClocks(tc)
      const nextFlipped =
        nextMode === 'ai' || nextMode === 'online' ? nextPlayerColor === 'b' : false

      historyRef.current = nextHistory
      clocksRef.current = nextClocks
      premoveRef.current = null

      setHistory(nextHistory)
      setViewIndex(0)
      setSelectedSquare(null)
      setPendingPromotion(null)
      setPremove(null)
      setShowGameOverModal(false)
      setIsPlayingReplay(false)
      setMoveAnalyses([])
      setIsAnalyzingGame(false)
      setAnalysisProgress(0)
      setHintData(null)
      setIsLoadingHint(false)
      setEvalScore(0)
      setIsMate(false)
      setMateIn(null)
      setEvalDepth(null)
      setLastEloDelta(null)
      setClocks(nextClocks)
      setFlipped(nextFlipped)

      if (!silent) {
        playChessSound('gameStart', muted)
        if (nextMode === 'ai') {
          flashBotDialogue(nextBotId, 'greeting', 3800)
        } else {
          setBotDialogue(null)
        }
      }

      saveGameState({
        history: nextHistory,
        viewIndex: 0,
        gameMode: nextMode === 'online' ? 'ai' : nextMode,
        selectedBotId: nextBotId,
        playerColor: nextPlayerColor,
        playerRating,
        flipped: nextFlipped,
        timeControlId: tc.id,
        timeControlSeconds: tc.baseSeconds,
        incrementSeconds: tc.incrementSeconds,
        clocks: nextClocks,
        moveAnalyses: [],
        boardThemeId,
        pieceStyleId,
        muted,
      })
    },
    [
      gameMode,
      playerColor,
      timeControlId,
      selectedBotId,
      playerRating,
      boardThemeId,
      pieceStyleId,
      muted,
      flashBotDialogue,
    ]
  )

  useEffect(() => {
    startNewGameRef.current = startNewGame
  }, [startNewGame])

  // Auto-save game state to persistence layer
  useEffect(() => {
    if (gameMode === 'online') return
    const timer = setTimeout(() => {
      saveGameState({
        history,
        viewIndex: safeViewIndex,
        gameMode,
        selectedBotId,
        playerColor,
        playerRating,
        flipped,
        timeControlId: activeTimeControl.id,
        timeControlSeconds: activeTimeControl.baseSeconds,
        incrementSeconds: activeTimeControl.incrementSeconds,
        clocks,
        moveAnalyses,
        boardThemeId,
        pieceStyleId,
        muted,
      })
    }, 250)

    return () => clearTimeout(timer)
  }, [
    history,
    safeViewIndex,
    gameMode,
    selectedBotId,
    playerColor,
    playerRating,
    flipped,
    activeTimeControl.id,
    activeTimeControl.baseSeconds,
    activeTimeControl.incrementSeconds,
    clocks,
    moveAnalyses,
    boardThemeId,
    pieceStyleId,
    muted,
  ])

  // Full Game Review handler with cancellation + session guard
  const handleRunGameAnalysis = useCallback(async () => {
    const currentHistory = historyRef.current
    if (currentHistory.length <= 1 || isAnalyzingGame) return

    analysisAbortRef.current?.abort()
    const controller = new AbortController()
    analysisAbortRef.current = controller
    const sessionAtStart = gameSessionIdRef.current
    const plyCountAtStart = currentHistory.length

    setIsAnalyzingGame(true)
    setAnalysisProgress(0)

    try {
      const results = await analyzeGameHistory(
        currentHistory,
        (done, total) => {
          if (!controller.signal.aborted) {
            setAnalysisProgress(Math.round((done / total) * 100))
          }
        },
        { signal: controller.signal, depth: 10 }
      )

      if (
        controller.signal.aborted ||
        gameSessionIdRef.current !== sessionAtStart ||
        historyRef.current.length !== plyCountAtStart
      ) {
        return
      }

      setMoveAnalyses(results)
      showToast('Full Game Review complete!', 'success', '📊')
    } catch (err) {
      if (!controller.signal.aborted) {
        console.warn('Game analysis error:', err)
        showToast('Game analysis could not complete.', 'error')
      }
    } finally {
      if (analysisAbortRef.current === controller) {
        setIsAnalyzingGame(false)
      }
    }
  }, [isAnalyzingGame, showToast])

  const handleCancelGameAnalysis = useCallback(() => {
    analysisAbortRef.current?.abort()
    setIsAnalyzingGame(false)
    showToast('Game analysis stopped', 'info')
  }, [showToast])

  // GameOverModal CTA: close modal, switch to Review tab, trigger Stockfish analysis
  const handleOpenReviewFromModal = useCallback(() => {
    setShowGameOverModal(false)
    setSidePanelTab('review')
    if (moveAnalyses.length === 0 && !isAnalyzingGame && historyRef.current.length > 1) {
      handleRunGameAnalysis()
    }
  }, [moveAnalyses.length, isAnalyzingGame, handleRunGameAnalysis])

  // Clock timeout handler (runs cleanly outside any setState updater!)
  const handleClockTimeout = useCallback(
    (timedOutColor, { fromRemote = false } = {}) => {
      const currentHistory = historyRef.current
      const last = currentHistory[currentHistory.length - 1]
      if (!last || last.status !== 'playing') return

      if (gameMode === 'online' && !fromRemote) {
        mpRef.current?.sendTimeout(timedOutColor)
      }

      const timedOutState = createTimeoutState(last, timedOutColor)
      const nextHistory = [...currentHistory.slice(0, -1), timedOutState]

      historyRef.current = nextHistory
      setHistory(nextHistory)
      setViewIndex(nextHistory.length - 1)
      setPremove(null)
      playChessSound('gameover', muted)
      finalizeGameOnce(nextHistory, timedOutState)
    },
    [gameMode, muted, finalizeGameOnce]
  )

  useEffect(() => {
    handleClockTimeoutRef.current = handleClockTimeout
  }, [handleClockTimeout])

  // Chess clock countdown interval (pauses in Puzzles mode & when Untimed)
  useEffect(() => {
    if (
      appMode !== 'play' ||
      activeTimeControl.baseSeconds <= 0 ||
      liveState.status !== 'playing' ||
      history.length <= 1
    ) {
      return
    }

    const activeTurn = liveState.turn
    const interval = setInterval(() => {
      const prevClocks = clocksRef.current
      const remaining = Math.max(0, prevClocks[activeTurn] - 100)
      const nextClocks = { ...prevClocks, [activeTurn]: remaining }
      clocksRef.current = nextClocks
      setClocks(nextClocks)

      if (remaining <= 0) {
        clearInterval(interval)
        handleClockTimeout(activeTurn)
      }
    }, 100)

    return () => clearInterval(interval)
  }, [
    appMode,
    activeTimeControl.baseSeconds,
    liveState.status,
    liveState.turn,
    history.length,
    handleClockTimeout,
  ])

  // AI turn trigger using chess-core chooseBotMove + AbortController + session guard
  useEffect(() => {
    if (!isAIThinking) return

    const controller = new AbortController()
    const sessionAtStart = gameSessionIdRef.current
    const plyAtStart = historyRef.current.length

    const timer = setTimeout(async () => {
      if (controller.signal.aborted) return
      try {
        const aiMove = await chooseBotMove(liveState, activeBot, {
          signal: controller.signal,
        })

        if (
          controller.signal.aborted ||
          gameSessionIdRef.current !== sessionAtStart ||
          historyRef.current.length !== plyAtStart
        ) {
          return
        }

        if (aiMove) {
          commitMove(aiMove, aiMove.promotion || 'q')
        }
      } catch {
        // Fallback already handled inside chooseBotMove; prevent unhandled rejection
      }
    }, 340)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [isAIThinking, liveState, activeBot, commitMove])

  // Auto-replay runner (controlled by App so Space/Undo/NewGame stop it cleanly)
  useEffect(() => {
    if (appMode !== 'play' || !isPlayingReplay || safeViewIndex >= history.length - 1) {
      return
    }
    const timer = setTimeout(() => {
      const nextIdx = safeViewIndex + 1
      setViewIndex(nextIdx)
      if (nextIdx >= history.length - 1) {
        setIsPlayingReplay(false)
      }
    }, 1150)
    return () => clearTimeout(timer)
  }, [appMode, isPlayingReplay, safeViewIndex, history.length])

  const handleTogglePlayReplay = useCallback(() => {
    if (history.length <= 1) return
    if (safeViewIndex >= history.length - 1) {
      setViewIndex(0)
      setIsPlayingReplay(true)
    } else {
      setIsPlayingReplay((p) => !p)
    }
  }, [history.length, safeViewIndex])

  // Tactical Coach Hint handler (Play mode — disabled in 1v1 Online)
  const handleRequestHint = useCallback(async () => {
    if (appMode !== 'play' || isViewingHistory || liveState.status !== 'playing') return
    if (gameMode === 'online') return
    if (gameMode === 'ai' && liveState.turn !== playerColor) return
    if (isLoadingHint) return

    hintAbortRef.current?.abort()
    const controller = new AbortController()
    hintAbortRef.current = controller
    const sessionAtStart = gameSessionIdRef.current
    const plyAtStart = historyRef.current.length

    setIsLoadingHint(true)
    try {
      const fen = stateToFen(liveState)
      const hint = await getHint(fen, {
        depth: 11,
        movetime: 900,
        signal: controller.signal,
      })
      if (
        controller.signal.aborted ||
        gameSessionIdRef.current !== sessionAtStart ||
        historyRef.current.length !== plyAtStart
      ) {
        return
      }
      if (hint) {
        setHintData(hint)
        showToast(`Coach Hint: ${hint.san}`, 'info', '💡', 3200)
      } else {
        showToast('No hint available for this position.', 'warning')
      }
    } catch {
      if (!controller.signal.aborted) {
        showToast('Could not calculate hint right now.', 'error')
      }
    } finally {
      if (hintAbortRef.current === controller) {
        setIsLoadingHint(false)
      }
    }
  }, [appMode, isViewingHistory, liveState, gameMode, playerColor, isLoadingHint, showToast])

  // Board click & drop handlers (Play mode)
  const handleSquareClick = useCallback(
    (r, c, isDragStart = false) => {
      if (isViewingHistory || liveState.status !== 'playing') return
      if (gameMode === 'ai' && liveState.turn !== playerColor) return
      if (gameMode === 'online' && (!isOnlineConnected || liveState.turn !== playerColor)) return

      if (!isDragStart && selectedSquare) {
        const move = legalMovesForSelected.find((m) => m.to.r === r && m.to.c === c)
        if (move) {
          if (move.isPromotion) {
            setPendingPromotion(move)
          } else {
            commitMove(move)
          }
          return
        }
      }

      const clickedPiece = liveState.board[r][c]
      if (clickedPiece && clickedPiece.color === liveState.turn) {
        if (
          !isDragStart &&
          selectedSquare &&
          selectedSquare.r === r &&
          selectedSquare.c === c
        ) {
          setSelectedSquare(null)
        } else {
          setSelectedSquare({ r, c })
        }
      } else {
        setSelectedSquare(null)
      }
    },
    [
      isViewingHistory,
      liveState,
      gameMode,
      isOnlineConnected,
      playerColor,
      selectedSquare,
      legalMovesForSelected,
      commitMove,
    ]
  )

  const handlePieceDrop = useCallback(
    (fromR, fromC, toR, toC) => {
      if (isViewingHistory || liveState.status !== 'playing') return
      if (gameMode === 'ai' && liveState.turn !== playerColor) return
      if (gameMode === 'online' && (!isOnlineConnected || liveState.turn !== playerColor)) return

      const moves = getLegalMovesForSquare(liveState, fromR, fromC)
      const move = moves.find((m) => m.to.r === toR && m.to.c === toC)
      if (move) {
        if (move.isPromotion) {
          setPendingPromotion(move)
        } else {
          commitMove(move)
        }
      }
    },
    [isViewingHistory, liveState, gameMode, isOnlineConnected, playerColor, commitMove]
  )

  // Undo handler (disabled in 1v1 Online & after game over; truncates stale analyses; clears hint/premove/replay)
  const canUndo =
    gameMode !== 'online' &&
    liveState.status === 'playing' &&
    !isAIThinking &&
    history.length > 1 &&
    !(gameMode === 'ai' && history.length === 2 && playerColor === 'b')

  const handleUndo = useCallback(() => {
    if (!canUndo) return

    analysisAbortRef.current?.abort()
    hintAbortRef.current?.abort()
    setIsAnalyzingGame(false)
    setSelectedSquare(null)
    setPendingPromotion(null)
    setPremove(null)
    setHintData(null)
    setIsLoadingHint(false)
    setIsPlayingReplay(false)

    const currentHistory = historyRef.current
    const stepsBack =
      gameMode === 'ai'
        ? liveState.turn === playerColor && currentHistory.length >= 3
          ? 2
          : 1
        : 1

    const nextLen = Math.max(1, currentHistory.length - stepsBack)
    const nextHistory = currentHistory.slice(0, nextLen)
    historyRef.current = nextHistory
    setHistory(nextHistory)
    setViewIndex(nextHistory.length - 1)
    setMoveAnalyses((prev) => prev.filter((a) => a.plyIndex < nextLen))
    playChessSound('move', muted, 0.7)
  }, [canUndo, gameMode, liveState.turn, playerColor, muted])

  // Resign handler (StrictMode-safe outside setState updater)
  const handleResign = useCallback(() => {
    const currentHistory = historyRef.current
    const last = currentHistory[currentHistory.length - 1]
    if (!last || last.status !== 'playing') return

    const resigningColor =
      gameMode === 'ai' || gameMode === 'online' ? playerColor : last.turn
    if (gameMode === 'online') {
      mpRef.current?.sendResign()
    }
    const resignedState = createResignedState(last, resigningColor)
    const nextHistory = [...currentHistory.slice(0, -1), resignedState]

    historyRef.current = nextHistory
    setHistory(nextHistory)
    setViewIndex(nextHistory.length - 1)
    setPremove(null)
    setHintData(null)
    setIsPlayingReplay(false)
    playChessSound('gameover', muted)
    finalizeGameOnce(nextHistory, resignedState)
  }, [gameMode, playerColor, muted, finalizeGameOnce])

  // Draw Offer & Claim Draw handlers
  const canClaimDrawNow = useMemo(
    () => liveState.status === 'playing' && Boolean(canClaimDraw(liveState)),
    [liveState]
  )

  const acceptDrawGame = useCallback(
    (toastMsg) => {
      const currentHistory = historyRef.current
      const last = currentHistory[currentHistory.length - 1]
      if (!last || last.status !== 'playing') return

      const drawnState = createDrawAgreedState(last)
      const nextHistory = [...currentHistory.slice(0, -1), drawnState]
      historyRef.current = nextHistory
      setHistory(nextHistory)
      setViewIndex(nextHistory.length - 1)
      setPremove(null)
      setHintData(null)
      setIsPlayingReplay(false)
      playChessSound('draw', muted)
      if (toastMsg) showToast(toastMsg, 'info', '🤝')
      finalizeGameOnce(nextHistory, drawnState)
    },
    [muted, showToast, finalizeGameOnce]
  )

  useEffect(() => {
    acceptDrawGameRef.current = acceptDrawGame
  }, [acceptDrawGame])

  const handleOfferDraw = useCallback(() => {
    if (liveState.status !== 'playing' || history.length < 3) return
    if (gameMode === 'online') {
      mpRef.current?.sendOfferDraw()
      showToast('Draw offer sent to opponent.', 'info', '🤝')
      return
    }
    if (gameMode === '2p') {
      acceptDrawGame('Draw agreed by both players.')
      return
    }

    const botColor = playerColor === 'w' ? 'b' : 'w'
    const decision = evaluateBotDrawOffer(liveState, activeBot, evalScore, botColor)
    if (decision.accepted) {
      acceptDrawGame(`${activeBot.name} accepted your draw offer.`)
    } else {
      flashBotDialogue(activeBot.id, 'drawDecline', 4000)
      showToast(
        `${activeBot.name} declined the draw (${decision.reason})`,
        'warning',
        activeBot.avatar
      )
    }
  }, [
    liveState,
    history.length,
    gameMode,
    playerColor,
    activeBot,
    evalScore,
    acceptDrawGame,
    flashBotDialogue,
    showToast,
  ])

  const handleClaimDraw = useCallback(() => {
    if (!canClaimDrawNow) return
    acceptDrawGame('Draw claimed under FIDE rules.')
  }, [canClaimDrawNow, acceptDrawGame])

  // Mode / Bot / Color / Time Control handlers (no stale closures!)
  const handleLeaveOnlineRoom = useCallback(() => {
    mpRef.current?.leaveRoom()
    setGameMode('ai')
    showToast('Left 1v1 online room.', 'info', '🌐')
  }, [showToast])

  const handleCopyOnlineInviteLink = useCallback(async () => {
    const url = mpRef.current?.inviteUrl
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      showToast('Invite link copied!', 'success', '🔗')
    } catch {
      showToast('Could not copy invite link.', 'warning')
    }
  }, [showToast])

  const handleChangeGameMode = useCallback(
    (mode) => {
      if (gameMode === 'online' && mode !== 'online') {
        mpRef.current?.leaveRoom()
      }
      setGameMode(mode)
      startNewGame({ nextMode: mode })
    },
    [gameMode, startNewGame]
  )

  const handleSelectBot = useCallback(
    (botId) => {
      if (gameMode === 'online') {
        mpRef.current?.leaveRoom()
      }
      setSelectedBotId(botId)
      if (gameMode !== 'ai') {
        setGameMode('ai')
        startNewGame({ nextMode: 'ai', nextBotId: botId })
      } else if (historyRef.current.length <= 1 || liveState.status !== 'playing') {
        startNewGame({ nextMode: 'ai', nextBotId: botId })
      } else {
        flashBotDialogue(botId, 'greeting', 3500)
        const bot = getBotById(botId)
        showToast(`Switched opponent to ${bot.avatar} ${bot.name} (${bot.rating})`, 'info')
      }
      setSidePanelTab('moves')
    },
    [gameMode, liveState.status, startNewGame, flashBotDialogue, showToast]
  )

  const handleChangePlayerColor = useCallback(
    (color) => {
      setPlayerColor(color)
      startNewGame({ nextPlayerColor: color })
    },
    [startNewGame]
  )

  const handleChangeTimeControl = useCallback(
    (nextTcId) => {
      setTimeControlId(nextTcId)
      startNewGame({ nextTimeControlId: nextTcId })
    },
    [startNewGame]
  )

  // PGN & FEN Import / Export handlers
  const currentFen = useMemo(() => stateToFen(displayedState), [displayedState])
  const currentPgn = useMemo(() => {
    const whiteLabel =
      gameMode === 'ai' ? (playerColor === 'w' ? 'You' : activeBot.name) : 'Player 1'
    const blackLabel =
      gameMode === 'ai' ? (playerColor === 'b' ? 'You' : activeBot.name) : 'Player 2'
    return exportPgn(history, {
      white: whiteLabel,
      black: blackLabel,
      whiteElo: gameMode === 'ai' ? (playerColor === 'w' ? playerRating : activeBot.rating) : undefined,
      blackElo: gameMode === 'ai' ? (playerColor === 'b' ? playerRating : activeBot.rating) : undefined,
      timeControl: activeTimeControl.label,
    })
  }, [history, gameMode, playerColor, activeBot, playerRating, activeTimeControl.label])

  const handleLoadFen = useCallback(
    (fenString) => {
      const res = fenToGameState(fenString)
      if (!res.ok) return { ok: false, error: res.error }

      setAppMode('play')
      setSidePanelTab('moves')
      startNewGame({
        initialState: res.state,
        nextPlayerColor: gameMode === 'ai' ? res.state.turn : playerColor,
        silent: true,
      })
      if (gameMode === 'ai') {
        setPlayerColor(res.state.turn)
      }
      showToast('Custom FEN position loaded!', 'success', '♟️')
      return { ok: true }
    },
    [gameMode, playerColor, startNewGame, showToast]
  )

  const handleLoadPgn = useCallback(
    (pgnString, { openReview = true } = {}) => {
      const res = importPgn(pgnString)
      if (!res.ok) return { ok: false, error: res.error }

      analysisAbortRef.current?.abort()
      hintAbortRef.current?.abort()
      cancelAnalysis()

      gameSessionIdRef.current += 1
      const lastImported = res.history[res.history.length - 1]
      const resetClocks = getInitialClocks(activeTimeControl)
      clocksRef.current = resetClocks
      setClocks(resetClocks)

      // Mark imported completed games as already rated so they never alter Elo
      if (lastImported?.status !== 'playing') {
        ratedSessionIdRef.current = gameSessionIdRef.current
      } else if (gameMode === 'ai' && lastImported?.turn) {
        // Align playerColor to side-to-move so AI doesn't immediately auto-play onto imported PGN
        setPlayerColor(lastImported.turn)
      }

      historyRef.current = res.history
      setAppMode('play')
      setHistory(res.history)
      setViewIndex(res.history.length - 1)
      setSelectedSquare(null)
      setPendingPromotion(null)
      setPremove(null)
      setHintData(null)
      setShowGameOverModal(false)
      setIsPlayingReplay(false)
      setMoveAnalyses([])
      setIsAnalyzingGame(false)
      setAnalysisProgress(0)
      setEvalScore(0)
      setIsMate(false)
      setMateIn(null)
      setEvalDepth(null)
      setLastEloDelta(null)
      if (openReview) {
        setSidePanelTab('review')
      }
      showToast(
        `Loaded PGN (${res.history.length - 1} plies) — ready for replay & review!`,
        'success',
        '📥'
      )
      return { ok: true }
    },
    [activeTimeControl, gameMode, showToast]
  )

  const handleLoadArchivedGame = useCallback(
    (record) => {
      if (!record?.pgn) {
        showToast('This archived match has no saved PGN.', 'warning')
        return
      }
      handleLoadPgn(record.pgn, { openReview: true })
    },
    [handleLoadPgn, showToast]
  )

  const handleDeleteArchivedGame = useCallback(
    (id) => {
      const next = deleteArchivedGame(id)
      setGameArchive(next)
      showToast('Archived game removed', 'info')
    },
    [showToast]
  )

  // =========================================================================
  // Dedicated Tactical Puzzles Mode Handlers (8×8 Standard + N×N Pocket)
  // =========================================================================
  const puzzleProgressRef = useRef(puzzleProgress)
  useEffect(() => {
    puzzleProgressRef.current = puzzleProgress
  }, [puzzleProgress])

  const getTimerDurationMs = useCallback((mode) => {
    if (mode === 'blitz30') return 30000
    if (mode === 'rapid60') return 60000
    return 0
  }, [])

  const clearPuzzleTimers = useCallback(() => {
    puzzleTimersRef.current.forEach((t) => clearTimeout(t))
    puzzleTimersRef.current = []
  }, [])

  const loadPuzzle = useCallback(
    (puzzle, { nextTimerMode } = {}) => {
      if (!puzzle) return
      clearPuzzleTimers()
      puzzleSessionRef.current += 1

      const parsed = puzzle.isPocket
        ? parseMiniFen(puzzle.fen, puzzle.size)
        : fenToGameState(puzzle.fen)
      if (!parsed.ok) return

      const effectiveTimerMode = nextTimerMode ?? puzzleTimerMode
      setActivePuzzle(puzzle)
      setPuzzleCategory(puzzle.isPocket ? 'pocket' : 'standard')
      setPuzzleState(parsed.state)
      setPuzzleStep(0)
      setPuzzleStatus('solving')
      setPuzzleSelectedSquare(null)
      setPuzzlePendingPromotion(null)
      setPuzzleHintArrow(null)
      setPuzzleShowHintText(false)
      setPuzzleCleanAttempt(true)
      setPuzzleFlipped(parsed.state.turn === 'b')
      setPuzzleTimerRemainingMs(getTimerDurationMs(effectiveTimerMode))
    },
    [clearPuzzleTimers, puzzleTimerMode, getTimerDurationMs]
  )

  const handleChangePuzzleCategory = useCallback(
    (nextCat) => {
      setPuzzleCategory(nextCat)
      const list = nextCat === 'pocket' ? POCKET_PUZZLES : PUZZLES
      const solvedIds =
        nextCat === 'pocket'
          ? puzzleProgressRef.current.pocketSolvedIds || []
          : puzzleProgressRef.current.solvedIds || []
      const solvedSet = new Set(solvedIds)
      const firstUnsolved = list.find((p) => !solvedSet.has(p.id)) || list[0]
      loadPuzzle(firstUnsolved)
    },
    [loadPuzzle]
  )

  const handleChangePuzzleTimerMode = useCallback(
    (nextMode) => {
      setPuzzleTimerMode(nextMode)
      if (puzzleStatus === 'timeout' && activePuzzle) {
        loadPuzzle(activePuzzle, { nextTimerMode: nextMode })
      } else {
        setPuzzleTimerRemainingMs(getTimerDurationMs(nextMode))
      }
    },
    [puzzleStatus, activePuzzle, loadPuzzle, getTimerDurationMs]
  )

  // Live Blitz / Rapid puzzle pressure countdown
  const puzzleTimerTotalMs = getTimerDurationMs(puzzleTimerMode)
  useEffect(() => {
    if (
      appMode !== 'puzzles' ||
      puzzleTimerTotalMs <= 0 ||
      (puzzleStatus !== 'solving' && puzzleStatus !== 'wrong')
    ) {
      return
    }

    const sessionId = puzzleSessionRef.current
    const interval = setInterval(() => {
      if (puzzleSessionRef.current !== sessionId) return
      setPuzzleTimerRemainingMs((prev) => {
        const next = Math.max(0, prev - 100)
        if (next <= 0) {
          clearInterval(interval)
          setTimeout(() => {
            if (puzzleSessionRef.current !== sessionId) return
            setPuzzleStatus('timeout')
            setPuzzleSelectedSquare(null)
            setPuzzlePendingPromotion(null)
            playChessSound('gameover', muted)
            const cur = puzzleProgressRef.current
            const updated = savePuzzleProgress({
              ...cur,
              streak: 0,
              rating: Math.max(400, (cur.rating || 1000) - 6),
            })
            setPuzzleProgress(updated)
            showToast('Time expired! Hit Retry or Next.', 'warning', '⏱')
          }, 0)
        }
        return next
      })
    }, 100)

    return () => clearInterval(interval)
  }, [appMode, puzzleTimerTotalMs, puzzleStatus, muted, showToast])

  const puzzleLegalMovesForSelected = useMemo(() => {
    if (
      appMode !== 'puzzles' ||
      !puzzleSelectedSquare ||
      (puzzleStatus !== 'solving' && puzzleStatus !== 'wrong')
    ) {
      return []
    }
    if (activePuzzle?.isPocket) {
      return getMiniLegalMovesForSquare(puzzleState, puzzleSelectedSquare.r, puzzleSelectedSquare.c)
    }
    return getLegalMovesForSquare(puzzleState, puzzleSelectedSquare.r, puzzleSelectedSquare.c)
  }, [appMode, activePuzzle?.isPocket, puzzleSelectedSquare, puzzleStatus, puzzleState])

  const commitPuzzleMove = useCallback(
    (move, promo = 'q') => {
      if (!activePuzzle || (puzzleStatus !== 'solving' && puzzleStatus !== 'wrong')) return
      const isPocket = Boolean(activePuzzle.isPocket)
      const fromSq = isPocket
        ? miniCoordsToSquare(move.from.r, move.from.c, puzzleState.size)
        : coordsToSquare(move.from.r, move.from.c)
      const toSq = isPocket
        ? miniCoordsToSquare(move.to.r, move.to.c, puzzleState.size)
        : coordsToSquare(move.to.r, move.to.c)
      const uci = `${fromSq}${toSq}${move.isPromotion ? promo : ''}`

      const res = checkPuzzleMove(activePuzzle, puzzleStep, uci)
      setPuzzleSelectedSquare(null)
      setPuzzlePendingPromotion(null)

      if (res.status === 'wrong') {
        playChessSound('illegal', muted)
        setPuzzleStatus('wrong')
        setPuzzleCleanAttempt(false)
        const nextProgress = savePuzzleProgress({
          ...puzzleProgress,
          streak: 0,
          rating: Math.max(400, (puzzleProgress.rating || 1000) - 8),
        })
        setPuzzleProgress(nextProgress)
        return
      }

      const afterUserState = isPocket
        ? executeMiniMove(puzzleState, move, promo)
        : executeMove(puzzleState, move, promo)
      setPuzzleState(afterUserState)
      setPuzzleHintArrow(null)

      if (res.status === 'solved') {
        playChessSound('victory', muted)
        setPuzzleStep(res.nextStepIndex)
        setPuzzleStatus('solved')

        const solvedListKey = isPocket ? 'pocketSolvedIds' : 'solvedIds'
        const existingSolved = puzzleProgress[solvedListKey] || []
        const alreadySolved = existingSolved.includes(activePuzzle.id)
        const nextStreak = (puzzleProgress.streak || 0) + 1
        const tier = getPuzzleTier(activePuzzle)
        const baseGain = tier === 'master' ? 25 : tier === 'intense' ? 18 : 12
        const speedBonus = puzzleTimerTotalMs > 0 && puzzleCleanAttempt ? 6 : 0
        const eloGain = alreadySolved ? 0 : baseGain + speedBonus

        const nextProgress = savePuzzleProgress({
          ...puzzleProgress,
          [solvedListKey]: [...existingSolved, activePuzzle.id],
          streak: nextStreak,
          bestStreak: Math.max(puzzleProgress.bestStreak || 0, nextStreak),
          bestTimedStreak:
            puzzleTimerTotalMs > 0
              ? Math.max(puzzleProgress.bestTimedStreak || 0, nextStreak)
              : puzzleProgress.bestTimedStreak || 0,
          rating: (puzzleProgress.rating || 1000) + eloGain,
        })
        setPuzzleProgress(nextProgress)
        const gainText = eloGain > 0 ? ` (+${eloGain} Elo)` : ''
        showToast(`Challenge solved!${gainText} Streak: ${nextStreak} 🔥`, 'success', '🏆')
        return
      }

      // Multi-move puzzle: opponent forced reply
      triggerSoundForState(afterUserState, Boolean(move.isPromotion))
      setPuzzleStatus('correct')
      setPuzzleStep(puzzleStep + 1)

      if (res.nextOpponentUci) {
        const sessionId = puzzleSessionRef.current
        const t = setTimeout(() => {
          if (puzzleSessionRef.current !== sessionId) return
          const afterOpp = isPocket
            ? applyMiniUciMove(afterUserState, res.nextOpponentUci)
            : applyUciMove(afterUserState, res.nextOpponentUci)
          if (!afterOpp) return
          setPuzzleState(afterOpp)
          setPuzzleStep(res.nextStepIndex)
          playChessSound(afterOpp.lastMove?.captured ? 'capture' : 'move', muted)
          if (res.isComplete) {
            setPuzzleStatus('solved')
          } else {
            setPuzzleStatus('solving')
          }
        }, 420)
        puzzleTimersRef.current.push(t)
      }
    },
    [
      activePuzzle,
      puzzleStatus,
      puzzleStep,
      puzzleState,
      puzzleProgress,
      puzzleTimerTotalMs,
      puzzleCleanAttempt,
      muted,
      triggerSoundForState,
      showToast,
    ]
  )

  const handlePuzzleSquareClick = useCallback(
    (r, c, isDragStart = false) => {
      if (puzzleStatus !== 'solving' && puzzleStatus !== 'wrong') return
      if (!isDragStart && puzzleSelectedSquare) {
        const move = puzzleLegalMovesForSelected.find((m) => m.to.r === r && m.to.c === c)
        if (move) {
          if (move.isPromotion) {
            setPuzzlePendingPromotion(move)
          } else {
            commitPuzzleMove(move)
          }
          return
        }
      }

      const piece = puzzleState.board?.[r]?.[c]
      if (piece && piece.color === puzzleState.turn) {
        if (
          !isDragStart &&
          puzzleSelectedSquare &&
          puzzleSelectedSquare.r === r &&
          puzzleSelectedSquare.c === c
        ) {
          setPuzzleSelectedSquare(null)
        } else {
          setPuzzleSelectedSquare({ r, c })
        }
      } else {
        setPuzzleSelectedSquare(null)
      }
    },
    [puzzleStatus, puzzleSelectedSquare, puzzleLegalMovesForSelected, puzzleState, commitPuzzleMove]
  )

  const handlePuzzlePieceDrop = useCallback(
    (fromR, fromC, toR, toC) => {
      if (puzzleStatus !== 'solving' && puzzleStatus !== 'wrong') return
      const moves = activePuzzle?.isPocket
        ? getMiniLegalMovesForSquare(puzzleState, fromR, fromC)
        : getLegalMovesForSquare(puzzleState, fromR, fromC)
      const move = moves.find((m) => m.to.r === toR && m.to.c === toC)
      if (move) {
        if (move.isPromotion) {
          setPuzzlePendingPromotion(move)
        } else {
          commitPuzzleMove(move)
        }
      }
    },
    [puzzleStatus, activePuzzle?.isPocket, puzzleState, commitPuzzleMove]
  )

  const handlePuzzleHint = useCallback(() => {
    if (
      !activePuzzle ||
      puzzleStatus === 'solved' ||
      puzzleStatus === 'revealed' ||
      puzzleStatus === 'timeout'
    ) {
      return
    }
    const expectedUci = activePuzzle.solution?.[puzzleStep]
    setPuzzleShowHintText(true)
    setPuzzleCleanAttempt(false)
    if (expectedUci && expectedUci.length >= 4) {
      setPuzzleHintArrow({
        fromSquare: expectedUci.slice(0, 2),
        toSquare: expectedUci.slice(2, 4),
      })
    }
  }, [activePuzzle, puzzleStatus, puzzleStep])

  const handlePuzzleRevealSolution = useCallback(() => {
    if (!activePuzzle || puzzleStatus === 'solved' || puzzleStatus === 'revealed') return
    clearPuzzleTimers()
    setPuzzleStatus('revealed')
    setPuzzleShowHintText(true)
    setPuzzleHintArrow(null)
    setPuzzleCleanAttempt(false)

    const isPocket = Boolean(activePuzzle.isPocket)
    const sessionId = puzzleSessionRef.current
    const remaining = activePuzzle.solution.slice(puzzleStep)
    let runningState = puzzleState
    remaining.forEach((uci, idx) => {
      const t = setTimeout(() => {
        if (puzzleSessionRef.current !== sessionId) return
        const next = isPocket
          ? applyMiniUciMove(runningState, uci)
          : applyUciMove(runningState, uci)
        if (!next) return
        runningState = next
        setPuzzleState(next)
        setPuzzleStep(puzzleStep + idx + 1)
        playChessSound(next.lastMove?.captured ? 'capture' : 'move', muted)
      }, (idx + 1) * 480)
      puzzleTimersRef.current.push(t)
    })
  }, [activePuzzle, puzzleStatus, puzzleStep, puzzleState, clearPuzzleTimers, muted])

  const handleNextPuzzle = useCallback(() => {
    const isPocket = puzzleCategory === 'pocket'
    const list = isPocket ? POCKET_PUZZLES : PUZZLES
    const solvedSet = new Set(
      isPocket ? puzzleProgress.pocketSolvedIds || [] : puzzleProgress.solvedIds || []
    )
    const currentIdx = list.findIndex((p) => p.id === activePuzzle?.id)
    for (let offset = 1; offset <= list.length; offset++) {
      const candidate = list[(currentIdx + offset) % list.length]
      if (!solvedSet.has(candidate.id)) {
        loadPuzzle(candidate)
        return
      }
    }
    loadPuzzle(list[(currentIdx + 1) % list.length])
  }, [
    puzzleCategory,
    puzzleProgress.solvedIds,
    puzzleProgress.pocketSolvedIds,
    activePuzzle?.id,
    loadPuzzle,
  ])

  // =========================================================================
  // Global Keyboard Shortcuts
  // =========================================================================
  useEffect(() => {
    const handleKeyDown = (e) => {
      const target = e.target
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      if (isEditable) return

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault()
        setShowShortcutsModal((v) => !v)
        return
      }

      if (e.key === 'Escape') {
        if (showShortcutsModal) {
          setShowShortcutsModal(false)
          return
        }
        if (showStatsModal) {
          setShowStatsModal(false)
          return
        }
        if (importExportModal.open) {
          setImportExportModal((prev) => ({ ...prev, open: false }))
          return
        }
        if (showGameOverModal) {
          setShowGameOverModal(false)
          return
        }
        setSelectedSquare(null)
        setPremove(null)
        setHintData(null)
        setPuzzleSelectedSquare(null)
        return
      }

      if (
        showShortcutsModal ||
        showStatsModal ||
        showOnlineModal ||
        importExportModal.open ||
        showGameOverModal
      ) {
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return

      const lower = e.key.toLowerCase()

      if (lower === 'm') {
        e.preventDefault()
        setMuted((m) => !m)
        return
      }

      if (appMode === 'puzzles') {
        if (lower === 'f') {
          e.preventDefault()
          setPuzzleFlipped((f) => !f)
        } else if (lower === 'h') {
          e.preventDefault()
          handlePuzzleHint()
        }
        return
      }

      // Play mode shortcuts
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault()
          setIsPlayingReplay(false)
          setSelectedSquare(null)
          setViewIndex((v) => Math.max(0, v - 1))
          break
        case 'ArrowRight':
          e.preventDefault()
          setIsPlayingReplay(false)
          setSelectedSquare(null)
          setViewIndex((v) => Math.min(historyRef.current.length - 1, v + 1))
          break
        case 'Home':
        case 'ArrowUp':
          e.preventDefault()
          setIsPlayingReplay(false)
          setSelectedSquare(null)
          setViewIndex(0)
          break
        case 'End':
        case 'ArrowDown':
          e.preventDefault()
          setIsPlayingReplay(false)
          setSelectedSquare(null)
          setViewIndex(historyRef.current.length - 1)
          break
        case ' ':
          e.preventDefault()
          handleTogglePlayReplay()
          break
        default:
          if (lower === 'f') {
            e.preventDefault()
            setFlipped((f) => !f)
          } else if (lower === 'z') {
            e.preventDefault()
            handleUndo()
          } else if (lower === 'h') {
            e.preventDefault()
            handleRequestHint()
          } else if (lower === 'n') {
            if (gameMode === 'online') return
            e.preventDefault()
            const live = historyRef.current[historyRef.current.length - 1]
            if (live.status !== 'playing' || historyRef.current.length < 5) {
              startNewGame()
            } else {
              showToast('Click "New Game" in the panel to confirm restarting.', 'warning')
            }
          }
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    appMode,
    showShortcutsModal,
    showStatsModal,
    showOnlineModal,
    importExportModal.open,
    showGameOverModal,
    gameMode,
    handleTogglePlayReplay,
    handleUndo,
    handleRequestHint,
    handlePuzzleHint,
    startNewGame,
    showToast,
  ])

  // PlayerBar labels & material
  const materialAdvantage = useMemo(
    () => calculateMaterialAdvantage(displayedState.board),
    [displayedState.board]
  )

  const topColor = flipped ? 'w' : 'b'
  const bottomColor = flipped ? 'b' : 'w'

  const getPlayerLabel = (color) => {
    if (gameMode === 'online') {
      if (color === playerColor) {
        return `${mp.playerName || 'You'} (${color === 'w' ? 'White' : 'Black'})`
      }
      return mp.opponentName || 'Opponent'
    }
    if (gameMode === 'ai') {
      if (color === playerColor) {
        return `You (${color === 'w' ? 'White' : 'Black'})`
      }
      return activeBot.name
    }
    return color === 'w' ? 'Player 1 (White)' : 'Player 2 (Black)'
  }

  const getPlayerSubLabel = (color) => {
    if (gameMode === 'online') {
      if (color === playerColor) {
        return `1v1 Online · Room ${mp.roomCode || '—'}`
      }
      return typeof mp.pingMs === 'number'
        ? `Online Opponent · ${mp.pingMs}ms`
        : 'Online Opponent'
    }
    if (gameMode === 'ai') {
      if (color === playerColor) {
        return `${playerRating} Elo`
      }
      return `${activeBot.rating} Elo · ${activeBot.tier}`
    }
    return color === 'w' ? 'Local White' : 'Local Black'
  }

  const canPremove =
    appMode === 'play' &&
    gameMode === 'ai' &&
    !isViewingHistory &&
    liveState.status === 'playing' &&
    liveState.turn !== playerColor

  const puzzlePlayerColor = activePuzzle?.fen?.split(' ')[1] === 'b' ? 'b' : 'w'
  const puzzleMaterial = useMemo(
    () =>
      activePuzzle?.isPocket
        ? calculateMiniMaterialAdvantage(puzzleState.board)
        : calculateMaterialAdvantage(puzzleState.board),
    [activePuzzle?.isPocket, puzzleState.board]
  )
  const puzzleTopColor = puzzleFlipped ? 'w' : 'b'
  const puzzleBottomColor = puzzleFlipped ? 'b' : 'w'

  return (
    <div className="chess-game-root chess-club-bg min-h-screen lg:h-dvh text-stone-100 flex flex-col overflow-x-clip lg:overflow-hidden">
      {/* Top Navbar */}
      <header className="chess-navbar px-2.5 sm:px-5 py-2 sm:py-2.5 shrink-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          {/* Left: Back to Hub + Brand */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {onBackToHub && (
              <button
                type="button"
                onClick={onBackToHub}
                title="Back to Casual Games Hub"
                className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-amber-400/15 active:bg-amber-400/20 text-stone-100 border border-amber-300/20 hover:border-amber-300/45 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 shadow-xs"
              >
                <span aria-hidden="true" className="text-amber-300">←</span>
                <span className="sm:hidden">Hub</span>
                <span className="hidden sm:inline">Back to Hub</span>
              </button>
            )}

            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-amber-300/25 via-emerald-600/35 to-slate-900 border border-amber-300/40 flex items-center justify-center text-amber-200 font-bold text-base sm:text-lg shadow-[0_4px_14px_rgba(0,0,0,0.45)] shrink-0">
              ♞
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="chess-font-display chess-gold-text text-base sm:text-lg font-bold tracking-wide leading-tight truncate">
                  Play Chess
                </h1>
                <span className="hidden lg:inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Stockfish WASM
                </span>
              </div>
              <span className="hidden md:block text-[11px] text-slate-400 truncate mt-0.5">
                {appMode === 'puzzles'
                  ? `Tactical Trainer · Rating ${puzzleProgress.rating || 1000}`
                  : gameMode === 'online'
                  ? `🌐 1v1 vs ${mp.opponentName}${mp.roomCode ? ` · Room ${mp.roomCode}` : ''}`
                  : gameMode === 'ai'
                  ? `vs ${activeBot.avatar} ${activeBot.name} (${activeBot.rating} Elo)`
                  : '2-Player Local Pass & Play'}
              </span>
            </div>
          </div>

          {/* Center Mode Switcher (Desktop md+): Play | Puzzles */}
          <div className="hidden md:flex items-center chess-well p-1 rounded-xl text-xs font-semibold shrink-0">
            <button
              type="button"
              onClick={() => setAppMode('play')}
              className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                appMode === 'play'
                  ? 'bg-gradient-to-b from-amber-300/22 to-amber-500/12 text-amber-200 border border-amber-300/40 shadow-sm'
                  : 'text-slate-400 hover:text-stone-100 border border-transparent'
              }`}
            >
              <span>♟️</span>
              <span>Play</span>
            </button>
            <button
              type="button"
              onClick={() => setAppMode('puzzles')}
              className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                appMode === 'puzzles'
                  ? 'bg-gradient-to-b from-amber-300/22 to-amber-500/12 text-amber-200 border border-amber-300/40 shadow-sm'
                  : 'text-slate-400 hover:text-stone-100 border border-transparent'
              }`}
            >
              <span>🧩</span>
              <span>Puzzles</span>
            </button>
          </div>

          {/* Right Utility Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAppMode('play')
                setShowOnlineModal(true)
              }}
              title="1v1 Online Multiplayer (Create or Join Room)"
              aria-label="1v1 Online Multiplayer"
              className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 border ${
                isOnlineConnected
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45 shadow-xs'
                  : 'bg-amber-400/12 hover:bg-amber-400/22 text-amber-200 border-amber-300/35'
              }`}
            >
              <span>{isOnlineConnected ? '🟢' : '🌐'}</span>
              <span className="hidden sm:inline">
                {isOnlineConnected ? `Room ${mp.roomCode}` : '1v1 Online'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setImportExportModal({ open: true, tab: 'export' })}
              title="Export or Import PGN / FEN"
              aria-label="Export or Import PGN / FEN"
              className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] text-stone-200 border border-white/10 hover:border-amber-300/30 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5"
            >
              <span>📤</span>
              <span className="hidden lg:inline">PGN/FEN</span>
            </button>

            <button
              type="button"
              onClick={() => setShowStatsModal(true)}
              title="Career Stats & Game Archive"
              aria-label="Career Stats & Game Archive"
              className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] text-stone-200 border border-white/10 hover:border-amber-300/30 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5"
            >
              <span>📈</span>
              <span className="hidden sm:inline">Stats</span>
              <span className="hidden lg:inline font-mono text-[11px] text-amber-300 font-bold">
                {playerRating}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowShortcutsModal(true)}
              title="Keyboard Shortcuts (?)"
              aria-label="Keyboard Shortcuts"
              className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] text-slate-300 hover:text-amber-200 border border-white/10 hover:border-amber-300/30 text-xs font-mono font-bold flex items-center justify-center transition-all cursor-pointer"
            >
              ?
            </button>
          </div>
        </div>

        {/* Mobile / Compact Sub-row: Mode Switcher + Opponent Subtitle */}
        <div className="md:hidden max-w-7xl mx-auto mt-2 pt-2 border-t border-white/[0.07] flex items-center justify-between gap-2">
          <div className="flex items-center chess-well p-0.5 rounded-lg text-xs font-semibold shrink-0">
            <button
              type="button"
              onClick={() => setAppMode('play')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer flex items-center gap-1 ${
                appMode === 'play'
                  ? 'bg-gradient-to-b from-amber-300/22 to-amber-500/12 text-amber-200 border border-amber-300/40 shadow-xs'
                  : 'text-slate-400 hover:text-stone-100 border border-transparent'
              }`}
            >
              <span>♟️</span>
              <span>Play</span>
            </button>
            <button
              type="button"
              onClick={() => setAppMode('puzzles')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer flex items-center gap-1 ${
                appMode === 'puzzles'
                  ? 'bg-gradient-to-b from-amber-300/22 to-amber-500/12 text-amber-200 border border-amber-300/40 shadow-xs'
                  : 'text-slate-400 hover:text-stone-100 border border-transparent'
              }`}
            >
              <span>🧩</span>
              <span>Puzzles</span>
            </button>
          </div>

          <span className="text-[11px] text-slate-400 truncate min-w-0 text-right font-mono">
            {appMode === 'puzzles'
              ? `Rating ${puzzleProgress.rating || 1000}`
              : gameMode === 'ai'
              ? `vs ${activeBot.avatar} ${activeBot.name} (${activeBot.rating})`
              : '2P Local'}
          </span>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 py-2 sm:py-3 lg:py-4 flex flex-col lg:flex-row items-center lg:items-center justify-start lg:justify-center gap-3 sm:gap-4 lg:gap-6 min-h-0 overflow-visible">
        {appMode === 'play' ? (
          <>
            {/* Left Column: Online Banners + Top Player Bar + (EvalBar + Board) + Bottom Player Bar */}
            <div className="w-full max-w-[min(100%,620px)] lg:max-w-[min(100%,calc(100dvh-185px),620px)] flex flex-col items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Interactive Online Draw Offer Banner */}
              {isOnlineConnected && mp.incomingDrawOffer && liveState.status === 'playing' && (
                <div className="w-full px-3 py-2 rounded-xl bg-amber-950/75 border border-amber-400/50 flex items-center justify-between gap-2 text-xs shadow-lg animate-fade-in">
                  <span className="font-bold text-amber-100">
                    🤝 {mp.opponentName} offered a draw
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => mp.respondDrawOffer(true)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer transition-colors"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => mp.respondDrawOffer(false)}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-rose-700/70 text-stone-100 font-bold cursor-pointer transition-colors"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              )}

              {/* Interactive Online Rematch Banner */}
              {isOnlineConnected && mp.incomingRematchOffer && (
                <div className="w-full px-3 py-2 rounded-xl bg-emerald-950/75 border border-emerald-400/50 flex items-center justify-between gap-2 text-xs shadow-lg animate-fade-in">
                  <span className="font-bold text-emerald-100">
                    ⚔️ {mp.opponentName} wants a rematch!
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => mp.respondRematch(true)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer transition-colors"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => mp.respondRematch(false)}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-rose-700/70 text-stone-100 font-bold cursor-pointer transition-colors"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              )}

              <PlayerBar
                color={topColor}
                label={getPlayerLabel(topColor)}
                subLabel={getPlayerSubLabel(topColor)}
                avatar={
                  gameMode === 'ai' && topColor !== playerColor
                    ? activeBot.avatar
                    : null
                }
                isActiveTurn={
                  !isViewingHistory &&
                  liveState.status === 'playing' &&
                  liveState.turn === topColor
                }
                isAIThinking={
                  gameMode === 'ai' && topColor !== playerColor && isAIThinking
                }
                capturedPieces={displayedState.captured[topColor]}
                materialAdvantage={materialAdvantage[topColor]}
                timeMs={clocks[topColor]}
                isTimed={activeTimeControl.baseSeconds > 0}
                incrementSeconds={activeTimeControl.incrementSeconds}
                accuracy={analysisSummary ? analysisSummary.accuracy[topColor] : null}
                eloDelta={
                  gameMode === 'ai' && topColor === playerColor ? lastEloDelta : null
                }
                pieceStyleId={pieceStyleId}
                botDialogue={
                  gameMode === 'ai' && topColor !== playerColor ? botDialogue : null
                }
                muted={muted}
              />

              {/* Board Row with Vertical Evaluation Bar */}
              <div className="w-full min-w-0 flex items-stretch justify-center gap-1.5 sm:gap-2">
                <EvalBar
                  evalScore={evalScore}
                  isMate={isMate}
                  mateIn={mateIn}
                  flipped={flipped}
                  depth={evalDepth}
                  winner={displayedState.winner}
                />

                <Chessboard
                  gameState={displayedState}
                  flipped={flipped}
                  selectedSquare={selectedSquare}
                  legalMovesForSelected={legalMovesForSelected}
                  onSquareClick={handleSquareClick}
                  onPieceDrop={handlePieceDrop}
                  pendingPromotion={pendingPromotion}
                  onSelectPromotion={(type) => commitMove(pendingPromotion, type)}
                  onCancelPromotion={() => setPendingPromotion(null)}
                  disabled={
                    isViewingHistory ||
                    liveState.status !== 'playing' ||
                    (gameMode === 'ai' && liveState.turn !== playerColor) ||
                    (gameMode === 'online' && (!isOnlineConnected || liveState.turn !== playerColor))
                  }
                  gameMode={gameMode === 'online' ? 'ai' : gameMode}
                  playerColor={playerColor}
                  playerRating={playerRating}
                  showGameOverModal={showGameOverModal && !isViewingHistory}
                  onCloseGameOverModal={() => setShowGameOverModal(false)}
                  onOpenGameOverModal={() => setShowGameOverModal(true)}
                  onNewGame={() => {
                    if (gameMode === 'online') {
                      if (isOnlineConnected) {
                        mp.sendRematchOffer()
                        showToast('Rematch request sent!', 'info', '⚔️')
                      }
                      setShowGameOverModal(false)
                      return
                    }
                    startNewGame()
                  }}
                  bestMoveSuggestion={bestMoveSuggestion}
                  showBestMoveArrow={showBestMoveArrow}
                  hintArrow={activeHintArrow}
                  activeMoveAnalysis={currentMoveAnalysis}
                  boardThemeId={boardThemeId}
                  pieceStyleId={pieceStyleId}
                  premove={premove}
                  canPremove={canPremove}
                  onSetPremove={(pm) => {
                    setPremove(pm)
                  }}
                  onClearPremove={() => setPremove(null)}
                  eloDelta={lastEloDelta}
                  accuracySummary={analysisSummary?.accuracy || null}
                  onRunReview={handleOpenReviewFromModal}
                  isAnalyzingGame={isAnalyzingGame}
                  muted={muted}
                />
              </div>

              <PlayerBar
                color={bottomColor}
                label={getPlayerLabel(bottomColor)}
                subLabel={getPlayerSubLabel(bottomColor)}
                avatar={
                  gameMode === 'ai' && bottomColor !== playerColor
                    ? activeBot.avatar
                    : null
                }
                isActiveTurn={
                  !isViewingHistory &&
                  liveState.status === 'playing' &&
                  liveState.turn === bottomColor
                }
                isAIThinking={
                  gameMode === 'ai' && bottomColor !== playerColor && isAIThinking
                }
                capturedPieces={displayedState.captured[bottomColor]}
                materialAdvantage={materialAdvantage[bottomColor]}
                timeMs={clocks[bottomColor]}
                isTimed={activeTimeControl.baseSeconds > 0}
                incrementSeconds={activeTimeControl.incrementSeconds}
                accuracy={analysisSummary ? analysisSummary.accuracy[bottomColor] : null}
                eloDelta={
                  gameMode === 'ai' && bottomColor === playerColor ? lastEloDelta : null
                }
                pieceStyleId={pieceStyleId}
                botDialogue={
                  gameMode === 'ai' && bottomColor !== playerColor ? botDialogue : null
                }
                muted={muted}
              />
            </div>

            {/* Right Column: Side Panel */}
            <SidePanel
              gameState={displayedState}
              liveState={liveState}
              history={history}
              viewIndex={safeViewIndex}
              onSelectHistoryIndex={(idx) => {
                setSelectedSquare(null)
                setViewIndex(clampIndex(idx, history.length))
              }}
              activeTab={sidePanelTab}
              onChangeTab={setSidePanelTab}
              isPlayingReplay={isPlayingReplay}
              onTogglePlayReplay={handleTogglePlayReplay}
              onStopReplay={() => setIsPlayingReplay(false)}
              gameMode={gameMode}
              onChangeGameMode={handleChangeGameMode}
              selectedBotId={selectedBotId}
              onSelectBot={handleSelectBot}
              playerColor={playerColor}
              onChangePlayerColor={handleChangePlayerColor}
              playerRating={playerRating}
              onChangePlayerRating={setPlayerRating}
              timeControlId={timeControlId}
              onChangeTimeControl={handleChangeTimeControl}
              opening={currentOpening}
              onNewGame={() => startNewGame()}
              onUndo={handleUndo}
              onFlipBoard={() => setFlipped((f) => !f)}
              onResign={handleResign}
              onOfferDraw={handleOfferDraw}
              onClaimDraw={handleClaimDraw}
              canClaimDrawNow={canClaimDrawNow}
              onRequestHint={handleRequestHint}
              isLoadingHint={isLoadingHint}
              hintData={hintData}
              onClearHint={() => setHintData(null)}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
              canUndo={canUndo}
              onShowResultModal={() => {
                setViewIndex(history.length - 1)
                setShowGameOverModal(true)
              }}
              moveAnalyses={moveAnalyses}
              analysisSummary={analysisSummary}
              activeAnalysis={currentMoveAnalysis}
              isAnalyzingGame={isAnalyzingGame}
              analysisProgress={analysisProgress}
              onRunGameAnalysis={handleRunGameAnalysis}
              onCancelGameAnalysis={handleCancelGameAnalysis}
              showBestMoveArrow={showBestMoveArrow}
              onToggleBestMoveArrow={() => setShowBestMoveArrow((s) => !s)}
              boardThemeId={boardThemeId}
              onChangeBoardThemeId={setBoardThemeId}
              pieceStyleId={pieceStyleId}
              onChangePieceStyleId={setPieceStyleId}
              onOpenImportExport={(tab) => setImportExportModal({ open: true, tab })}
              onlineSession={{
                status: mp.status,
                roomCode: mp.roomCode,
                inviteUrl: mp.inviteUrl,
                playerName: mp.playerName,
                opponentName: mp.opponentName,
                pingMs: mp.pingMs,
                incomingDrawOffer: mp.incomingDrawOffer,
                drawOfferPending: mp.drawOfferPending,
                incomingRematchOffer: mp.incomingRematchOffer,
                rematchPending: mp.rematchPending,
              }}
              onOpenOnlineModal={() => setShowOnlineModal(true)}
              onLeaveOnlineRoom={handleLeaveOnlineRoom}
              onCopyInviteLink={handleCopyOnlineInviteLink}
              onRequestRematch={() => {
                mp.sendRematchOffer()
                showToast('Rematch request sent!', 'info', '⚔️')
              }}
            />
          </>
        ) : (
          <>
            {/* Puzzles Mode Left Column */}
            <div className="w-full max-w-[min(100%,620px)] lg:max-w-[min(100%,calc(100dvh-185px),620px)] flex flex-col items-center gap-1.5 sm:gap-2 shrink-0">
              <PlayerBar
                color={puzzleTopColor}
                label={
                  puzzleTopColor === puzzlePlayerColor
                    ? 'You (Solver)'
                    : 'Puzzle Opponent'
                }
                subLabel={
                  puzzleTopColor === puzzlePlayerColor
                    ? `Puzzle Elo ${puzzleProgress.rating || 1000}`
                    : `${activePuzzle?.rating || 1200} Elo · ${activePuzzle?.theme || 'Tactic'}`
                }
                avatar={puzzleTopColor !== puzzlePlayerColor ? '🧩' : null}
                isActiveTurn={
                  puzzleStatus === 'solving' && puzzleState.turn === puzzleTopColor
                }
                capturedPieces={puzzleState.captured[puzzleTopColor]}
                materialAdvantage={puzzleMaterial[puzzleTopColor]}
                isTimed={false}
                pieceStyleId={pieceStyleId}
                muted={muted}
              />

              <div className="w-full flex items-stretch justify-center">
                {activePuzzle?.isPocket ? (
                  <MiniChessboard
                    gameState={puzzleState}
                    flipped={puzzleFlipped}
                    selectedSquare={puzzleSelectedSquare}
                    legalMovesForSelected={puzzleLegalMovesForSelected}
                    onSquareClick={handlePuzzleSquareClick}
                    onPieceDrop={handlePuzzlePieceDrop}
                    pendingPromotion={puzzlePendingPromotion}
                    onSelectPromotion={(type) =>
                      commitPuzzleMove(puzzlePendingPromotion, type)
                    }
                    onCancelPromotion={() => setPuzzlePendingPromotion(null)}
                    disabled={
                      puzzleStatus !== 'solving' && puzzleStatus !== 'wrong'
                    }
                    hintArrow={puzzleHintArrow}
                    boardThemeId={boardThemeId}
                    pieceStyleId={pieceStyleId}
                    puzzleStatus={puzzleStatus}
                    muted={muted}
                  />
                ) : (
                  <Chessboard
                    gameState={puzzleState}
                    flipped={puzzleFlipped}
                    selectedSquare={puzzleSelectedSquare}
                    legalMovesForSelected={puzzleLegalMovesForSelected}
                    onSquareClick={handlePuzzleSquareClick}
                    onPieceDrop={handlePuzzlePieceDrop}
                    pendingPromotion={puzzlePendingPromotion}
                    onSelectPromotion={(type) =>
                      commitPuzzleMove(puzzlePendingPromotion, type)
                    }
                    onCancelPromotion={() => setPuzzlePendingPromotion(null)}
                    disabled={
                      puzzleStatus !== 'solving' && puzzleStatus !== 'wrong'
                    }
                    gameMode="ai"
                    playerColor={puzzlePlayerColor}
                    playerRating={puzzleProgress.rating || 1000}
                    showGameOverModal={false}
                    hintArrow={puzzleHintArrow}
                    boardThemeId={boardThemeId}
                    pieceStyleId={pieceStyleId}
                    isPuzzleMode={true}
                    puzzleStatus={puzzleStatus}
                    muted={muted}
                  />
                )}
              </div>

              <PlayerBar
                color={puzzleBottomColor}
                label={
                  puzzleBottomColor === puzzlePlayerColor
                    ? 'You (Solver)'
                    : 'Puzzle Opponent'
                }
                subLabel={
                  puzzleBottomColor === puzzlePlayerColor
                    ? `Puzzle Elo ${puzzleProgress.rating || 1000}`
                    : `${activePuzzle?.rating || 1200} Elo · ${activePuzzle?.theme || 'Tactic'}`
                }
                avatar={puzzleBottomColor !== puzzlePlayerColor ? '🧩' : null}
                isActiveTurn={
                  puzzleStatus === 'solving' && puzzleState.turn === puzzleBottomColor
                }
                capturedPieces={puzzleState.captured[puzzleBottomColor]}
                materialAdvantage={puzzleMaterial[puzzleBottomColor]}
                isTimed={false}
                pieceStyleId={pieceStyleId}
                muted={muted}
              />
            </div>

            {/* Puzzles Mode Right Column */}
            <PuzzlePanel
              puzzleCategory={puzzleCategory}
              onChangeCategory={handleChangePuzzleCategory}
              puzzles={puzzleCategory === 'pocket' ? POCKET_PUZZLES : PUZZLES}
              themes={puzzleCategory === 'pocket' ? POCKET_THEMES : PUZZLE_THEMES}
              dailyPuzzleId={puzzleCategory === 'pocket' ? null : dailyPuzzle?.id}
              activePuzzle={activePuzzle}
              puzzleStatus={puzzleStatus}
              puzzleStep={puzzleStep}
              totalSteps={activePuzzle?.solution?.length || 1}
              playerTurnColor={puzzlePlayerColor}
              puzzleProgress={puzzleProgress}
              showHintText={puzzleShowHintText}
              timerMode={puzzleTimerMode}
              timerRemainingMs={puzzleTimerRemainingMs}
              timerTotalMs={puzzleTimerTotalMs}
              onChangeTimerMode={handleChangePuzzleTimerMode}
              onSelectPuzzle={loadPuzzle}
              onRequestHint={handlePuzzleHint}
              onRevealSolution={handlePuzzleRevealSolution}
              onRetryPuzzle={() => loadPuzzle(activePuzzle)}
              onNextPuzzle={handleNextPuzzle}
              onBackToPlay={() => setAppMode('play')}
            />
          </>
        )}
      </main>

      {/* Modals */}
      <ImportExportModal
        isOpen={importExportModal.open}
        initialTab={importExportModal.tab}
        onClose={() => setImportExportModal((prev) => ({ ...prev, open: false }))}
        currentFen={currentFen}
        currentPgn={currentPgn}
        onLoadFen={handleLoadFen}
        onLoadPgn={handleLoadPgn}
        onCopySuccess={(msg) => showToast(msg, 'success', '📋')}
      />

      <StatsModal
        isOpen={showStatsModal}
        onClose={() => setShowStatsModal(false)}
        careerStats={careerStats}
        playerRating={playerRating}
        puzzleProgress={puzzleProgress}
        gameArchive={gameArchive}
        onLoadArchivedGame={handleLoadArchivedGame}
        onDeleteArchivedGame={handleDeleteArchivedGame}
      />

      <ShortcutsModal
        isOpen={showShortcutsModal}
        onClose={() => setShowShortcutsModal(false)}
      />

      <OnlineModal
        isOpen={showOnlineModal}
        onClose={() => {
          setShowOnlineModal(false)
          mp.clearInviteUrl()
        }}
        status={mp.status}
        roomCode={mp.roomCode}
        inviteUrl={mp.inviteUrl}
        error={mp.error}
        initialInviteCode={mp.initialInviteCode}
        defaultTimeControlId={timeControlId}
        onHostRoom={mp.hostRoom}
        onJoinRoom={mp.joinRoom}
        onCancelRoom={mp.leaveRoom}
        onClearError={mp.clearError}
        onCopySuccess={(msg) => showToast(msg, 'success', '📋')}
      />

      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
