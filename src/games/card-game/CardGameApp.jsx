import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import './card-game.css';

// Game Engine, Rules, AI, Scoring & Storage
import {
  SUIT_SYMBOLS,
  getCardLabel,
  getHandSequenceMapping,
  isWildCard,
  normalizeRuleset,
} from './utils/deck';
import { analyzeRummyHand, getMeldType, isValidMeld } from './utils/rummyLogic';
import { computeMatchStandings, getDropPenalty } from './utils/scoring';
import { decideAiDraw, decideAiDiscard } from './utils/aiEngine';
import {
  createInitialState,
  gameReducer,
  sanitizeStateForPlayer,
  canPlayerUndoMelds,
} from './utils/gameEngine';
import {
  loadPlayerName,
  savePlayerName,
  loadSettings,
  saveSettings,
  loadStats,
  recordMatchResult,
  resetStats,
} from './utils/storage';

// Themes & Procedural Audio
import {
  TABLE_THEMES,
  CARD_BACKS,
  getCardBackClass,
  loadThemePrefs,
  saveThemePrefs,
} from './utils/themes';
import {
  getSoundSettings,
  setSoundMuted,
  unlockAudio,
  playShuffle,
  playDeal,
  playCardSelect,
  playDraw,
  playDiscard,
  playMeld,
  playPureMeld,
  playTurnStart,
  playError,
  playVictory,
  playDefeat,
  playChat,
  playTimerTick,
} from './utils/sound';

// Multiplayer Hook
import { useMultiplayer } from './hooks/useMultiplayer';

// UI Components
import WelcomeScreen from './components/WelcomeScreen';
import TableControlsBar from './components/TableControlsBar';
import Card from './components/Card';
import RummyTracker from './components/RummyTracker';
import SequenceTracker from './components/SequenceTracker';
import ChatBubble from './components/ChatBubble';
import RulesModal from './components/RulesModal';
import GameLogs from './components/GameLogs';
import GameOverScreen from './components/GameOverScreen';
import ConfirmModal from './components/ConfirmModal';
import ShortcutsModal from './components/ShortcutsModal';
import StatsModal from './components/StatsModal';

const QUICK_EMOJIS = ['👍', '🔥', '😅', '😱', '🃏', '🎯'];

const QUICK_CHAT_PHRASES = [
  'Hello! 👋',
  'Nice move! 👍',
  'Close call! 😅',
  'Good game! 🤝',
  'Joker power! 🃏',
  'Almost there! 🎯',
];

const LIGHT_SUIT_COLORS = {
  hearts: 'text-rose-600',
  diamonds: 'text-rose-600',
  clubs: 'text-slate-900',
  spades: 'text-slate-900',
};

const ALLOWED_GUEST_ACTIONS = new Set([
  'DRAW_CARD',
  'DISCARD_CARD',
  'DECLARE_WIN',
  'DROP_TO_MELD',
  'BATCH_DROP_TO_MELD',
  'RESTORE_FROM_MELD',
  'AUTO_ARRANGE_MELDS',
  'UNDO_MELDS',
  'REORDER_HAND',
  'SORT_HAND',
  'DROP_ROUND',
]);

function isEditableTarget(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function getPreferredIsTouch() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}

export default function CardGameApp({ onBackToHub }) {
  // Persistent User Profile, Settings, Theme & Audio
  const [savedPlayerName, setSavedPlayerName] = useState(() => loadPlayerName());
  const [savedSettings, setSavedSettings] = useState(() => loadSettings());
  const [stats, setStats] = useState(() => loadStats());

  const [themePrefs, setThemePrefs] = useState(() => loadThemePrefs());
  const [soundMuted, setSoundMutedState] = useState(() => getSoundSettings().muted);
  const [isTouchDevice, setIsTouchDevice] = useState(() => getPreferredIsTouch());

  // Core Game State (authoritative on Solo/Host, sanitized snapshot on Guest)
  const [gameState, setGameState] = useState(() =>
    createInitialState({
      ...loadSettings(),
      playerNames: { p1: loadPlayerName() || 'Player 1' },
    })
  );
  const gameStateRef = useRef(gameState);

  // Local Table UI State
  const [selectedCardIds, setSelectedCardIds] = useState([]);
  const [focusedCardId, setFocusedCardId] = useState(null);
  const [highlightedRank, setHighlightedRank] = useState(null);
  const [activeSort, setActiveSort] = useState('rank');
  const [dealAnimStamp, setDealAnimStamp] = useState(0);

  // Drag & Drop State
  const [draggedCardId, setDraggedCardId] = useState(null);
  const [dragTargetId, setDragTargetId] = useState(null);
  const [dragInsertSide, setDragInsertSide] = useState(null);
  const [isDiscardDragOver, setIsDiscardDragOver] = useState(false);

  // Live Narration, Toasts & Panels
  const [pcStatus, setPcStatus] = useState('');
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const [showRules, setShowRules] = useState(false);
  const [rulesModalMode, setRulesModalMode] = useState(null);
  const [showLogs, setShowLogs] = useState(false);
  const [seenLogsCount, setSeenLogsCount] = useState(0);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showQuickChat, setShowQuickChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [showDiscardPeek, setShowDiscardPeek] = useState(false);
  const [showQuitConfirm, setShowQuitConfirm] = useState(false);
  const [showHubConfirm, setShowHubConfirm] = useState(false);
  const [showDropConfirm, setShowDropConfirm] = useState(false);
  const [localChatBubbles, setLocalChatBubbles] = useState({
    p1: null,
    p2: null,
    p3: null,
    p4: null,
  });

  // Turn Timer State (keyed to current turn so resets never need sync setState in effect)
  const [turnTimerState, setTurnTimerState] = useState({ key: '', remaining: 0 });

  // Refs for clean async timers, match recording & multiplayer role
  const aiTimersRef = useRef([]);
  const recordedMatchIdRef = useRef(null);
  const matchSeqRef = useRef(0);
  const prevTurnOwnerRef = useRef(null);
  const mpRoleRef = useRef('none');
  const mpMyPlayerIdRef = useRef('p1');
  const broadcastStateRef = useRef(null);
  const discardPeekRef = useRef(null);
  const chatPopoverRef = useRef(null);

  // Theme is applied declaratively via data-table-theme on .card-game-root so styles stay scoped

  // Listen for pointer type changes (touch vs fine pointer)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(pointer: coarse)');
    const onChange = (e) => setIsTouchDevice(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Cleanup toast & AI timers on unmount
  const clearAiTimers = useCallback(() => {
    aiTimersRef.current.forEach((id) => clearTimeout(id));
    aiTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearAiTimers();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [clearAiTimers]);

  // Close Discard Peek / Quick Chat popovers on outside click
  useEffect(() => {
    if (!showDiscardPeek && !showQuickChat) return undefined;
    const handleOutside = (e) => {
      if (showDiscardPeek && discardPeekRef.current && !discardPeekRef.current.contains(e.target)) {
        setShowDiscardPeek(false);
      }
      if (showQuickChat && chatPopoverRef.current && !chatPopoverRef.current.contains(e.target)) {
        setShowQuickChat(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showDiscardPeek, showQuickChat]);

  const showToast = useCallback((message, variant = 'error') => {
    if (!message) return;
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, variant });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  // Helper to record lifetime stats once per completed match
  const handlePhaseTransitionEffects = useCallback((prevState, nextState, viewerId) => {
    if (!nextState) return;

    // Surface error toast for this player
    if (
      nextState.lastActionError &&
      nextState.lastActionError !== prevState?.lastActionError &&
      (!nextState.lastActionError.playerId || nextState.lastActionError.playerId === viewerId)
    ) {
      playError();
      showToast(nextState.lastActionError.message, 'error');
    }

    // Round Over / Game Over transition
    const enteredEnd =
      prevState?.phase !== nextState.phase &&
      (nextState.phase === 'round_over' || nextState.phase === 'game_over');

    if (enteredEnd) {
      const effectiveWinner =
        nextState.phase === 'game_over'
          ? nextState.matchWinner || nextState.roundWinner
          : nextState.roundWinner;
      if (effectiveWinner === viewerId) {
        playVictory();
      } else {
        playDefeat();
      }

      if (nextState.phase === 'game_over') {
        const matchKey = `${matchSeqRef.current}_${nextState.roundNumber}_${nextState.version}`;
        if (recordedMatchIdRef.current !== matchKey) {
          recordedMatchIdRef.current = matchKey;
          const myRoundPts = nextState.roundScores?.roundPoints?.[viewerId] ?? 0;
          const myTotalPts = nextState.matchScores?.[viewerId] ?? myRoundPts;
          const updated = recordMatchResult({
            won: effectiveWinner === viewerId,
            ruleset: nextState.ruleset,
            mode: nextState.gameMode,
            numPlayers: nextState.numPlayers,
            difficulty: nextState.difficulty,
            score: myTotalPts,
            rounds: nextState.roundNumber,
            deadwood: effectiveWinner === viewerId ? 0 : myRoundPts,
          });
          setStats(updated);
        }
      }
    }

    // Entered fresh playing round (from welcome or round_over)
    if (prevState?.phase !== 'playing' && nextState.phase === 'playing') {
      matchSeqRef.current += 1;
      setDealAnimStamp((s) => s + 1);
      setSelectedCardIds([]);
      setHighlightedRank(null);
      setPcStatus('');
      playShuffle();
      setTimeout(() => playDeal(), 180);
    }

    // Turn start chime when activePlayer transitions to viewerId
    if (
      nextState.phase === 'playing' &&
      nextState.activePlayer === viewerId &&
      prevTurnOwnerRef.current !== null &&
      prevTurnOwnerRef.current !== viewerId
    ) {
      playTurnStart();
    }
    if (nextState.phase === 'playing') {
      prevTurnOwnerRef.current = nextState.activePlayer;
    } else {
      prevTurnOwnerRef.current = null;
    }
  }, [showToast]);

  // Authoritative local state commit (Solo or Host)
  const commitAuthoritativeState = useCallback(
    (nextState, { broadcast = true } = {}) => {
      const prevState = gameStateRef.current;
      gameStateRef.current = nextState;
      setGameState(nextState);

      const viewerId = mpRoleRef.current === 'none' ? 'p1' : mpMyPlayerIdRef.current;
      // Preserve valid selections without wiping user's hand picks unnecessarily
      const myNextHand = nextState.playerHands?.[viewerId] || [];
      const validIds = new Set(myNextHand.map((c) => c.id));
      setSelectedCardIds((prev) => {
        const filtered = prev.filter((id) => validIds.has(id));
        return filtered.length === prev.length ? prev : filtered;
      });

      handlePhaseTransitionEffects(prevState, nextState, viewerId);

      if (broadcast && mpRoleRef.current === 'host' && broadcastStateRef.current) {
        broadcastStateRef.current(nextState, sanitizeStateForPlayer);
      }
    },
    [handlePhaseTransitionEffects]
  );

  // Authoritative Host Action Processor (called by useMultiplayer on guest actions)
  const handleHostAction = useCallback(
    (senderId, rawAction) => {
      if (!rawAction || !ALLOWED_GUEST_ACTIONS.has(rawAction.type)) return;
      const safeAction = {
        type: rawAction.type,
        payload: {
          ...(rawAction.payload || {}),
          playerId: senderId,
        },
      };
      const current = gameStateRef.current;
      const next = gameReducer(current, safeAction);
      if (next !== current) {
        if (rawAction.type === 'DRAW_CARD') playDraw();
        else if (rawAction.type === 'DISCARD_CARD') playDiscard();
        commitAuthoritativeState(next, { broadcast: true });
      }
    },
    [commitAuthoritativeState]
  );

  // Guest State Sync Handler
  const handleGuestStateSync = useCallback(
    (sanitizedState) => {
      if (!sanitizedState) return;
      const prevState = gameStateRef.current;
      gameStateRef.current = sanitizedState;
      setGameState(sanitizedState);

      const viewerId = mpMyPlayerIdRef.current;
      const myHand = sanitizedState.playerHands?.[viewerId] || [];
      const validIds = new Set(myHand.map((c) => c.id));
      setSelectedCardIds((prev) => {
        const filtered = prev.filter((id) => validIds.has(id));
        return filtered.length === prev.length ? prev : filtered;
      });

      if (
        sanitizedState.phase === 'playing' &&
        prevState?.phase === 'playing' &&
        prevState?.version !== sanitizedState.version
      ) {
        if (sanitizedState.turnPhase === 'discard' && prevState.turnPhase === 'draw') {
          playDraw();
        } else if (sanitizedState.turnPhase === 'draw' && prevState.turnPhase === 'discard') {
          playDiscard();
        }
      }

      handlePhaseTransitionEffects(prevState, sanitizedState, viewerId);
    },
    [handlePhaseTransitionEffects]
  );

  // Host Bot Takeover when a disconnected guest exceeds 20s grace window
  const handlePlayerBotTakeover = useCallback(
    (playerId, seatInfo) => {
      const displayName = seatInfo?.name || playerId;
      if (mpRoleRef.current !== 'host') {
        showToast(`${displayName} took over for a disconnected player.`, 'info');
        return;
      }
      const current = gameStateRef.current;
      if (current.phase === 'welcome') return;
      const next = gameReducer(current, {
        type: 'REPLACE_PLAYER_WITH_BOT',
        payload: {
          playerId,
          botName: seatInfo?.name,
        },
      });
      commitAuthoritativeState(next, { broadcast: true });
      showToast(`${displayName} took over for a disconnected player.`, 'info');
    },
    [commitAuthoritativeState, showToast]
  );

  const handlePlayerReconnected = useCallback(
    (playerId, seatInfo) => {
      showToast(`${seatInfo?.name || playerId} reconnected!`, 'success');
      if (mpRoleRef.current === 'host' && broadcastStateRef.current) {
        broadcastStateRef.current(gameStateRef.current, sanitizeStateForPlayer);
      }
    },
    [showToast]
  );

  const handleSyncRequest = useCallback(() => {
    if (mpRoleRef.current === 'host' && broadcastStateRef.current) {
      broadcastStateRef.current(gameStateRef.current, sanitizeStateForPlayer);
    }
  }, []);

  const handleIncomingChat = useCallback(() => {
    playChat();
  }, []);

  // Initialize Multiplayer Hook
  const mp = useMultiplayer({
    onHostAction: handleHostAction,
    onStateSync: handleGuestStateSync,
    onPlayerBotTakeover: handlePlayerBotTakeover,
    onPlayerReconnected: handlePlayerReconnected,
    onSyncRequest: handleSyncRequest,
    onChat: handleIncomingChat,
    initialSettings: savedSettings,
  });

  // Sync multiplayer refs cleanly in effect
  useEffect(() => {
    mpRoleRef.current = mp.role;
    mpMyPlayerIdRef.current = mp.role === 'none' ? 'p1' : mp.myPlayerId;
    broadcastStateRef.current = mp.broadcastSanitizedState;
  }, [mp.role, mp.myPlayerId, mp.broadcastSanitizedState]);

  // Return Guest/Player to WelcomeScreen cleanly if PvP session drops mid-game
  useEffect(() => {
    if (gameState.phase === 'welcome' || gameState.gameMode !== 'pvp' || mp.role !== 'none') {
      return undefined;
    }

    const timer = setTimeout(() => {
      clearAiTimers();
      const reset = gameReducer(gameStateRef.current, { type: 'RESET_TO_WELCOME' });
      gameStateRef.current = reset;
      setGameState(reset);
      setSelectedCardIds([]);
      setHighlightedRank(null);
      setPcStatus('');
      setShowQuitConfirm(false);
      setShowDropConfirm(false);
      setShowLogs(false);
      setShowQuickChat(false);
      setShowDiscardPeek(false);
      playError();
      showToast(
        mp.error?.message || 'Disconnected from multiplayer room. Returned to main menu.',
        'error'
      );
    }, 0);

    return () => clearTimeout(timer);
  }, [clearAiTimers, gameState.gameMode, gameState.phase, mp.error, mp.role, showToast]);

  const myPlayerId = mp.role === 'none' ? 'p1' : mp.myPlayerId;
  const isPvp = gameState.gameMode === 'pvp' || mp.role !== 'none';
  const isHost = mp.role === 'host';
  const isGuest = mp.role === 'guest';

  // Unified Action Dispatcher (Solo/Host executes reducer; Guest sends to Host)
  const dispatchGameAction = useCallback(
    (action, { sfx } = {}) => {
      if (!action) return;
      if (mpRoleRef.current === 'guest') {
        mp.sendAction(action);
        if (sfx) sfx();
        return;
      }

      const current = gameStateRef.current;
      const next = gameReducer(current, action);
      if (next !== current) {
        if (sfx && !next.lastActionError) {
          sfx(next, current);
        }
        commitAuthoritativeState(next, { broadcast: mpRoleRef.current === 'host' });
      }
    },
    [commitAuthoritativeState, mp]
  );

  // --- Match Start / Lobby Handlers ---

  const handleStartPcGame = useCallback(
    (config = {}) => {
      clearAiTimers();
      mp.leaveRoom();
      const cleanName = (config.playerName || savedPlayerName || '').trim();
      if (cleanName) {
        savePlayerName(cleanName);
        setSavedPlayerName(cleanName);
      }

      const nextSettings = saveSettings({
        ruleset: normalizeRuleset(config.ruleset || 'sequence'),
        numPlayers: config.numPlayers || 2,
        difficulty: config.difficulty || 'normal',
        matchFormat: config.matchFormat || 'single',
        wildJokerEnabled: Boolean(config.wildJokerEnabled),
        turnTimerSec: Number(config.turnTimerSec || 0),
      });
      setSavedSettings(nextSettings);

      const numPlayers = nextSettings.numPlayers;
      const playerNames = {
        p1: cleanName || 'Player 1',
        p2: 'Bot Alpha',
        p3: 'CPU Master',
        p4: 'AI Genius',
      };

      const next = gameReducer(gameStateRef.current, {
        type: 'START_MATCH',
        payload: {
          gameMode: 'pc',
          ruleset: nextSettings.ruleset,
          numPlayers,
          difficulty: nextSettings.difficulty,
          matchFormat: nextSettings.matchFormat,
          maxRounds: config.maxRounds,
          targetScore: config.targetScore,
          wildJokerEnabled: nextSettings.wildJokerEnabled,
          turnTimerSec: nextSettings.turnTimerSec,
          playerNames,
        },
      });

      setSeenLogsCount(0);
      setActiveSort('rank');
      recordedMatchIdRef.current = null;
      commitAuthoritativeState(next, { broadcast: false });
    },
    [clearAiTimers, commitAuthoritativeState, mp, savedPlayerName]
  );

  const handleCreatePvp = useCallback(
    (config = {}) => {
      clearAiTimers();
      const cleanName = (config.playerName || savedPlayerName || '').trim();
      if (cleanName) {
        savePlayerName(cleanName);
        setSavedPlayerName(cleanName);
      }

      const nextSettings = saveSettings({
        ruleset: normalizeRuleset(config.ruleset || 'sequence'),
        numPlayers: config.numPlayers || 2,
        difficulty: config.difficulty || 'normal',
        matchFormat: config.matchFormat || 'single',
        wildJokerEnabled: Boolean(config.wildJokerEnabled),
        turnTimerSec: Number(config.turnTimerSec || 0),
      });
      setSavedSettings(nextSettings);

      mp.hostRoom({
        playerName: cleanName || 'Host',
        settings: {
          ...nextSettings,
          wildJoker: nextSettings.wildJokerEnabled,
          maxRounds: config.maxRounds,
          targetScore: config.targetScore,
        },
      });
    },
    [clearAiTimers, mp, savedPlayerName]
  );

  const handleJoinPvp = useCallback(
    ({ roomCode: code, playerName } = {}) => {
      clearAiTimers();
      const cleanName = (playerName || savedPlayerName || '').trim();
      if (cleanName) {
        savePlayerName(cleanName);
        setSavedPlayerName(cleanName);
      }
      mp.joinRoom({ roomCode: code, playerName: cleanName || 'Guest' });
    },
    [clearAiTimers, mp, savedPlayerName]
  );

  const handleStartPvpGame = useCallback(() => {
    if (mp.role !== 'host') return;
    clearAiTimers();

    const roster = mp.lobbyPlayers.length > 0 ? mp.lobbyPlayers : [];
    const settings = mp.lobbySettings || savedSettings;
    const playerNames = {};
    const botIds = [];
    roster.forEach((p) => {
      playerNames[p.id] = p.name;
      if (p.isBot) botIds.push(p.id);
    });

    const numPlayers = Math.max(2, roster.length || settings.numPlayers || 2);
    const next = gameReducer(gameStateRef.current, {
      type: 'START_MATCH',
      payload: {
        gameMode: 'pvp',
        ruleset: normalizeRuleset(settings.ruleset || 'sequence'),
        numPlayers,
        botIds,
        playerNames,
        difficulty: settings.difficulty || 'normal',
        matchFormat: settings.matchFormat || 'single',
        maxRounds: settings.maxRounds,
        targetScore: settings.targetScore,
        wildJokerEnabled: Boolean(settings.wildJokerEnabled ?? settings.wildJoker),
        turnTimerSec: Number(settings.turnTimerSec || 0),
      },
    });

    setSeenLogsCount(0);
    setActiveSort('rank');
    recordedMatchIdRef.current = null;
    commitAuthoritativeState(next, { broadcast: false });
    mp.startMultiplayerGame(next, sanitizeStateForPlayer);
  }, [clearAiTimers, commitAuthoritativeState, mp, savedSettings]);

  const handleNextRound = useCallback(() => {
    if (isGuest) return;
    clearAiTimers();
    const next = gameReducer(gameStateRef.current, { type: 'NEXT_ROUND' });
    setSelectedCardIds([]);
    setActiveSort('rank');
    commitAuthoritativeState(next, { broadcast: isHost });
  }, [clearAiTimers, commitAuthoritativeState, isGuest, isHost]);

  const handleRestartMatch = useCallback(() => {
    clearAiTimers();
    if (isPvp) {
      if (isHost) {
        handleStartPvpGame();
      }
      return;
    }

    const current = gameStateRef.current;
    handleStartPcGame({
      numPlayers: current.numPlayers,
      ruleset: current.ruleset,
      playerName: current.playerNames?.p1 || savedPlayerName,
      difficulty: current.difficulty,
      matchFormat: current.matchFormat,
      maxRounds: current.maxRounds,
      targetScore: current.targetScore,
      wildJokerEnabled: current.wildJokerEnabled,
      turnTimerSec: current.turnTimerSec,
    });
  }, [clearAiTimers, handleStartPcGame, handleStartPvpGame, isHost, isPvp, savedPlayerName]);

  const handleExecuteReturnToHub = useCallback(() => {
    clearAiTimers();
    mp.leaveRoom();
    setShowHubConfirm(false);
    onBackToHub?.();
  }, [clearAiTimers, mp, onBackToHub]);

  const handleExecuteQuit = useCallback(() => {
    clearAiTimers();
    mp.leaveRoom();
    const reset = gameReducer(gameStateRef.current, { type: 'RESET_TO_WELCOME' });
    gameStateRef.current = reset;
    setGameState(reset);
    setSelectedCardIds([]);
    setHighlightedRank(null);
    setPcStatus('');
    setShowQuitConfirm(false);
    setShowDropConfirm(false);
    setShowLogs(false);
    setShowQuickChat(false);
    setShowDiscardPeek(false);
    try {
      window.history.replaceState(
        {},
        document.title,
        `${window.location.pathname}${window.location.hash || ''}`
      );
    } catch {
      // Ignore history API restrictions
    }
  }, [clearAiTimers, mp]);

  // --- AI Bot Turn Execution (Solo & Host-owned bots in PvP) ---

  const isBotActiveTurn =
    gameState.phase === 'playing' &&
    !isGuest &&
    Array.isArray(gameState.botIds) &&
    gameState.botIds.includes(gameState.activePlayer);

  useEffect(() => {
    if (!isBotActiveTurn) return undefined;

    let cancelled = false;
    clearAiTimers();

    const botId = gameState.activePlayer;
    const botName = gameState.playerNames?.[botId] || botId;

    const runBotTurn = () => {
      const stateAtDraw = gameStateRef.current;
      if (
        cancelled ||
        stateAtDraw.phase !== 'playing' ||
        stateAtDraw.activePlayer !== botId ||
        stateAtDraw.turnPhase !== 'draw'
      ) {
        return;
      }

      const botHand = stateAtDraw.playerHands?.[botId] || [];
      const topDiscard = stateAtDraw.discardPile[stateAtDraw.discardPile.length - 1] || null;
      const drawDecision = decideAiDraw(
        botHand,
        topDiscard,
        stateAtDraw.ruleset,
        stateAtDraw.difficulty,
        { wildRank: stateAtDraw.wildRank }
      );

      const afterDraw = gameReducer(stateAtDraw, {
        type: 'DRAW_CARD',
        payload: { playerId: botId, source: drawDecision.source },
      });

      playDraw();
      setPcStatus(
        drawDecision.source === 'discard' && topDiscard
          ? `${botName} picked ${getCardLabel(topDiscard)} from Discard`
          : `${botName} drew from the Deck`
      );
      commitAuthoritativeState(afterDraw, { broadcast: mpRoleRef.current === 'host' });

      if (afterDraw.phase !== 'playing') return;

      const discardTimer = setTimeout(() => {
        if (cancelled) return;
        const stateAtDiscard = gameStateRef.current;
        if (
          stateAtDiscard.phase !== 'playing' ||
          stateAtDiscard.activePlayer !== botId ||
          stateAtDiscard.turnPhase !== 'discard'
        ) {
          return;
        }

        const freshHand = stateAtDiscard.playerHands?.[botId] || [];
        const discardDecision = decideAiDiscard(
          freshHand,
          stateAtDiscard.ruleset,
          stateAtDiscard.difficulty,
          {
            wildRank: stateAtDiscard.wildRank,
            forbiddenDiscardId: stateAtDiscard.lastDrawnFromDiscardId,
          }
        );

        const cardToDrop = discardDecision.card || freshHand[freshHand.length - 1];
        if (!cardToDrop) return;

        const afterDiscard = gameReducer(stateAtDiscard, {
          type: 'DISCARD_CARD',
          payload: { playerId: botId, cardId: cardToDrop.id },
        });

        playDiscard();
        setPcStatus(`${botName} discarded ${getCardLabel(cardToDrop)}`);
        commitAuthoritativeState(afterDiscard, { broadcast: mpRoleRef.current === 'host' });
      }, 950);

      aiTimersRef.current.push(discardTimer);
    };

    const drawTimer = setTimeout(runBotTurn, 850);
    aiTimersRef.current.push(drawTimer);

    return () => {
      cancelled = true;
      clearAiTimers();
    };
  }, [
    isBotActiveTurn,
    gameState.activePlayer,
    gameState.roundNumber,
    gameState.turnNumber,
    gameState.playerNames,
    clearAiTimers,
    commitAuthoritativeState,
  ]);

  // --- Turn Timer Countdown ---

  const turnKey = `${gameState.phase}_${gameState.roundNumber}_${gameState.turnNumber}_${gameState.activePlayer}`;
  const effectiveTurnTimeLeft =
    gameState.turnTimerSec > 0
      ? turnTimerState.key === turnKey
        ? turnTimerState.remaining
        : gameState.turnTimerSec
      : null;

  useEffect(() => {
    if (gameState.phase !== 'playing' || !gameState.turnTimerSec || gameState.turnTimerSec <= 0) {
      return undefined;
    }

    const activeSeat = gameState.activePlayer;
    let remaining = gameState.turnTimerSec;

    const interval = setInterval(() => {
      remaining = Math.max(0, remaining - 1);
      setTurnTimerState({ key: turnKey, remaining });

      if (remaining > 0 && remaining <= 5 && activeSeat === mpMyPlayerIdRef.current) {
        playTimerTick();
      }

      if (remaining === 0 && mpRoleRef.current !== 'guest') {
        clearInterval(interval);
        const latest = gameStateRef.current;
        if (latest.phase === 'playing' && latest.activePlayer === activeSeat) {
          const timedOut = gameReducer(latest, {
            type: 'TURN_TIMEOUT',
            payload: { playerId: activeSeat },
          });
          commitAuthoritativeState(timedOut, { broadcast: mpRoleRef.current === 'host' });
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [
    gameState.phase,
    gameState.turnTimerSec,
    gameState.activePlayer,
    turnKey,
    commitAuthoritativeState,
  ]);

  // --- Derived Table Data ---

  const isMyTurn = gameState.phase === 'playing' && gameState.activePlayer === myPlayerId;
  const myHand = useMemo(
    () => gameState.playerHands?.[myPlayerId] || [],
    [gameState.playerHands, myPlayerId]
  );
  const myMelds = useMemo(
    () => gameState.playerMelds?.[myPlayerId] || [[], [], []],
    [gameState.playerMelds, myPlayerId]
  );
  const isRummy = gameState.ruleset === 'rummy_lite';
  const deckCount =
    typeof gameState.deckCount === 'number'
      ? gameState.deckCount
      : (gameState.deck?.length ?? 0);
  const topDiscard =
    gameState.discardPile.length > 0
      ? gameState.discardPile[gameState.discardPile.length - 1]
      : null;
  const recentDiscards = useMemo(
    () => gameState.discardPile.slice(-5).reverse(),
    [gameState.discardPile]
  );

  const seqStats = useMemo(
    () => getHandSequenceMapping(myHand, gameState.wildRank),
    [myHand, gameState.wildRank]
  );

  const rummyAnalysis = useMemo(
    () => (isRummy ? analyzeRummyHand(myHand, myMelds, { wildRank: gameState.wildRank }) : null),
    [isRummy, myHand, myMelds, gameState.wildRank]
  );

  const selectedCards = useMemo(
    () => myHand.filter((c) => selectedCardIds.includes(c.id)),
    [myHand, selectedCardIds]
  );

  const selectedMeldPreview = useMemo(() => {
    if (!isRummy || (selectedCards.length !== 3 && selectedCards.length !== 4)) return null;
    const type = getMeldType(selectedCards, { wildRank: gameState.wildRank });
    if (type === 'pure_run') return { valid: true, label: 'Valid Pure Run ✓', isPure: true };
    if (type === 'impure_run') return { valid: true, label: 'Valid Impure Run ✓', isPure: false };
    if (type === 'set') return { valid: true, label: 'Valid Set ✓', isPure: false };
    return { valid: false, label: 'Not a valid Run or Set', isPure: false };
  }, [isRummy, selectedCards, gameState.wildRank]);

  const canUndoMelds = canPlayerUndoMelds(gameState, myPlayerId);
  const canDropRound =
    isRummy &&
    isMyTurn &&
    gameState.turnPhase === 'draw' &&
    !gameState.droppedPlayers?.[myPlayerId];
  const myDropPenalty = getDropPenalty(gameState.turnsTakenByPlayer?.[myPlayerId] || 0);

  const unreadLogsCount = showLogs
    ? 0
    : Math.max(0, (gameState.logs?.length || 0) - seenLogsCount);

  const mergedChatBubbles = isPvp ? mp.chatBubbles : localChatBubbles;

  const standingsForModal = useMemo(() => {
    if (gameState.phase !== 'round_over' && gameState.phase !== 'game_over') return [];
    const base = computeMatchStandings(
      gameState.matchScores || {},
      gameState.playerNames || {},
      gameState.botIds || [],
      gameState.targetScore || 0
    );
    const roundPts = gameState.roundScores?.roundPoints || {};
    return base.map((row) => ({
      ...row,
      totalScore: row.score,
      roundScore: roundPts[row.playerId] ?? 0,
    }));
  }, [
    gameState.phase,
    gameState.matchScores,
    gameState.playerNames,
    gameState.botIds,
    gameState.targetScore,
    gameState.roundScores,
  ]);

  // --- Player Table Actions ---

  const handleDrawCard = useCallback(
    (source) => {
      if (!isMyTurn || gameState.turnPhase !== 'draw') return;
      if (source === 'discard' && gameState.discardPile.length === 0) return;
      setShowDiscardPeek(false);
      dispatchGameAction(
        { type: 'DRAW_CARD', payload: { playerId: myPlayerId, source } },
        { sfx: () => playDraw() }
      );
    },
    [dispatchGameAction, gameState.discardPile.length, gameState.turnPhase, isMyTurn, myPlayerId]
  );

  const handleDiscardCard = useCallback(
    (cardId) => {
      if (!isMyTurn || gameState.turnPhase !== 'discard' || !cardId) return;
      dispatchGameAction(
        { type: 'DISCARD_CARD', payload: { playerId: myPlayerId, cardId } },
        { sfx: () => playDiscard() }
      );
    },
    [dispatchGameAction, gameState.turnPhase, isMyTurn, myPlayerId]
  );

  const handleDeclareWin = useCallback(() => {
    if (!isMyTurn || gameState.turnPhase !== 'discard') return;
    if (selectedCardIds.length !== 1) {
      playError();
      showToast('Select exactly 1 card to discard when declaring win.', 'error');
      return;
    }
    dispatchGameAction({
      type: 'DECLARE_WIN',
      payload: { playerId: myPlayerId, cardId: selectedCardIds[0] },
    });
  }, [dispatchGameAction, gameState.turnPhase, isMyTurn, myPlayerId, selectedCardIds, showToast]);

  const handleToggleCardSelect = useCallback(
    (cardId) => {
      playCardSelect();
      setFocusedCardId(cardId);
      setSelectedCardIds((prev) => {
        if (prev.includes(cardId)) {
          return prev.filter((id) => id !== cardId);
        }
        if (isRummy) {
          if (prev.length >= 4) {
            return [...prev.slice(1), cardId];
          }
          return [...prev, cardId];
        }
        return [cardId];
      });
    },
    [isRummy]
  );

  const handleDropToMeld = useCallback(
    (cardId, meldIndex) => {
      if (!isRummy || !cardId) return;
      dispatchGameAction(
        { type: 'DROP_TO_MELD', payload: { playerId: myPlayerId, cardId, meldIndex } },
        {
          sfx: (nextState) => {
            const slot = nextState?.playerMelds?.[myPlayerId]?.[meldIndex] || [];
            const type = getMeldType(slot, { wildRank: nextState?.wildRank });
            if (type === 'pure_run') playPureMeld();
            else playMeld();
          },
        }
      );
      setSelectedCardIds((prev) => prev.filter((id) => id !== cardId));
    },
    [dispatchGameAction, isRummy, myPlayerId]
  );

  const handleDropSelectedToSlot = useCallback(
    (meldIndex) => {
      if (!isRummy || selectedCardIds.length === 0) return;
      dispatchGameAction(
        {
          type: 'BATCH_DROP_TO_MELD',
          payload: { playerId: myPlayerId, cardIds: selectedCardIds, meldIndex },
        },
        {
          sfx: (nextState) => {
            const slot = nextState?.playerMelds?.[myPlayerId]?.[meldIndex] || [];
            const type = getMeldType(slot, { wildRank: nextState?.wildRank });
            if (type === 'pure_run') playPureMeld();
            else playMeld();
          },
        }
      );
      setSelectedCardIds([]);
    },
    [dispatchGameAction, isRummy, myPlayerId, selectedCardIds]
  );

  const handleMeldSelectedQuick = useCallback(() => {
    if (!isRummy) return;
    if (selectedCards.length !== 3 && selectedCards.length !== 4) {
      playError();
      showToast('Select 3 or 4 cards to meld into a slot.', 'error');
      return;
    }
    if (!isValidMeld(selectedCards, { wildRank: gameState.wildRank })) {
      playError();
      showToast('Selected cards do not form a valid Run or Set.', 'error');
      return;
    }
    const capacities = [4, 3, 3];
    const targetSlot = capacities.findIndex(
      (cap, idx) => cap === selectedCards.length && (myMelds[idx]?.length || 0) === 0
    );
    if (targetSlot === -1) {
      playError();
      showToast(`No empty ${selectedCards.length}-card meld slot available.`, 'error');
      return;
    }
    handleDropSelectedToSlot(targetSlot);
  }, [gameState.wildRank, handleDropSelectedToSlot, isRummy, myMelds, selectedCards, showToast]);

  const handleRestoreFromMeld = useCallback(
    (cardId, meldIndex) => {
      if (!isRummy) return;
      dispatchGameAction(
        { type: 'RESTORE_FROM_MELD', payload: { playerId: myPlayerId, cardId, meldIndex } },
        { sfx: () => playCardSelect() }
      );
    },
    [dispatchGameAction, isRummy, myPlayerId]
  );

  const handleAutoArrange = useCallback(() => {
    if (!isRummy) return;
    dispatchGameAction(
      { type: 'AUTO_ARRANGE_MELDS', payload: { playerId: myPlayerId } },
      {
        sfx: (nextState) => {
          const check = analyzeRummyHand(
            nextState?.playerHands?.[myPlayerId] || [],
            nextState?.playerMelds?.[myPlayerId] || [[], [], []],
            { wildRank: nextState?.wildRank }
          );
          if (check.hasPureSequence) playPureMeld();
          else playMeld();
        },
      }
    );
    setSelectedCardIds([]);
  }, [dispatchGameAction, isRummy, myPlayerId]);

  const handleUndoMelds = useCallback(() => {
    if (!isRummy) return;
    dispatchGameAction(
      { type: 'UNDO_MELDS', payload: { playerId: myPlayerId } },
      { sfx: () => playCardSelect() }
    );
  }, [dispatchGameAction, isRummy, myPlayerId]);

  const handleSortHand = useCallback(
    (sortType) => {
      setActiveSort(sortType);
      dispatchGameAction(
        { type: 'SORT_HAND', payload: { playerId: myPlayerId, sortType } },
        { sfx: () => playCardSelect() }
      );
    },
    [dispatchGameAction, myPlayerId]
  );

  const handleConfirmDropRound = useCallback(() => {
    setShowDropConfirm(false);
    dispatchGameAction(
      { type: 'DROP_ROUND', payload: { playerId: myPlayerId } },
      { sfx: () => playError() }
    );
  }, [dispatchGameAction, myPlayerId]);

  // --- Splice-Insert Hand Reordering & Touch Nudge ---

  const reorderHandByIds = useCallback(
    (nextCardIds) => {
      dispatchGameAction({
        type: 'REORDER_HAND',
        payload: { playerId: myPlayerId, cardIds: nextCardIds },
      });
    },
    [dispatchGameAction, myPlayerId]
  );

  const handleNudgeCard = useCallback(
    (cardId, delta) => {
      const idx = myHand.findIndex((c) => c.id === cardId);
      if (idx === -1) return;
      const targetIdx = idx + delta;
      if (targetIdx < 0 || targetIdx >= myHand.length) return;
      const ids = myHand.map((c) => c.id);
      const [moved] = ids.splice(idx, 1);
      ids.splice(targetIdx, 0, moved);
      playCardSelect();
      reorderHandByIds(ids);
    },
    [myHand, reorderHandByIds]
  );

  const handleCardDragStart = useCallback((e, cardId) => {
    setDraggedCardId(cardId);
  }, []);

  const handleCardDragOver = useCallback(
    (e, targetId) => {
      if (!draggedCardId || draggedCardId === targetId) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const side = e.clientX < rect.left + rect.width / 2 ? 'left' : 'right';
      setDragTargetId(targetId);
      setDragInsertSide(side);
    },
    [draggedCardId]
  );

  const handleCardDragLeave = useCallback((e, targetId) => {
    if (!e.currentTarget.contains(e.relatedTarget) && dragTargetId === targetId) {
      setDragTargetId(null);
      setDragInsertSide(null);
    }
  }, [dragTargetId]);

  const handleCardDragEnd = useCallback(() => {
    setDraggedCardId(null);
    setDragTargetId(null);
    setDragInsertSide(null);
    setIsDiscardDragOver(false);
  }, []);

  const handleCardDrop = useCallback(
    (e, targetId) => {
      const sourceId =
        draggedCardId || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('cardId');
      if (sourceId && sourceId !== targetId) {
        const ids = myHand.map((c) => c.id);
        const fromIdx = ids.indexOf(sourceId);
        const rawToIdx = ids.indexOf(targetId);
        if (fromIdx !== -1 && rawToIdx !== -1) {
          ids.splice(fromIdx, 1);
          const adjustedTarget = ids.indexOf(targetId);
          const insertIdx = dragInsertSide === 'right' ? adjustedTarget + 1 : adjustedTarget;
          ids.splice(insertIdx, 0, sourceId);
          playCardSelect();
          reorderHandByIds(ids);
        }
      }
      setDraggedCardId(null);
      setDragTargetId(null);
      setDragInsertSide(null);
    },
    [dragInsertSide, draggedCardId, myHand, reorderHandByIds]
  );

  // Drag-to-Discard Zone Handlers
  const handleDiscardZoneDragOver = (e) => {
    if (!isMyTurn || gameState.turnPhase !== 'discard') return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!isDiscardDragOver) setIsDiscardDragOver(true);
  };

  const handleDiscardZoneDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDiscardDragOver(false);
    }
  };

  const handleDiscardZoneDrop = (e) => {
    e.preventDefault();
    setIsDiscardDragOver(false);
    if (!isMyTurn || gameState.turnPhase !== 'discard') return;
    const cardId =
      draggedCardId || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('cardId');
    setDraggedCardId(null);
    setDragTargetId(null);
    setDragInsertSide(null);
    if (cardId) {
      handleDiscardCard(cardId);
    }
  };

  // --- Theme, Audio & Chat Handlers ---

  const handleChangeTheme = useCallback((themeId) => {
    setThemePrefs((prev) => {
      const next = { ...prev, themeId };
      saveThemePrefs(next);
      return next;
    });
  }, []);

  const handleChangeCardBack = useCallback((cardBackId) => {
    setThemePrefs((prev) => {
      const next = { ...prev, cardBackId };
      saveThemePrefs(next);
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setSoundMutedState((prev) => {
      const next = !prev;
      setSoundMuted(next);
      if (!next) playCardSelect();
      return next;
    });
  }, []);

  const handleSendChat = useCallback(
    (text = '', emoji = null) => {
      const cleanText = String(text || '').trim();
      const cleanEmoji = emoji ? String(emoji).trim() : null;
      if (!cleanText && !cleanEmoji) return;

      playChat();
      if (isPvp) {
        mp.sendChat(cleanText, cleanEmoji);
      } else {
        setLocalChatBubbles((prev) => ({
          ...prev,
          [myPlayerId]: {
            id: `${Date.now()}`,
            senderName: gameState.playerNames?.[myPlayerId] || 'You',
            text: cleanText,
            emoji: cleanEmoji,
          },
        }));
      }
      setChatInput('');
      setShowQuickChat(false);
    },
    [gameState.playerNames, isPvp, mp, myPlayerId]
  );

  const handleOpenLogs = useCallback(() => {
    setShowLogs((open) => {
      const next = !open;
      if (next) {
        setSeenLogsCount(gameStateRef.current.logs?.length || 0);
      }
      return next;
    });
  }, []);

  const handleResetStats = useCallback(() => {
    const fresh = resetStats();
    setStats(fresh);
    showToast('Lifetime statistics reset.', 'info');
  }, [showToast]);

  // --- Global Keyboard Shortcuts ---

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey) return;
      if (isEditableTarget(e.target)) return;

      const key = e.key;
      const lower = key.toLowerCase();

      if (key === 'Escape') {
        if (showQuitConfirm) setShowQuitConfirm(false);
        else if (showHubConfirm) setShowHubConfirm(false);
        else if (showDropConfirm) setShowDropConfirm(false);
        else if (showRules) setShowRules(false);
        else if (showShortcuts) setShowShortcuts(false);
        else if (showStats) setShowStats(false);
        else if (showLogs) setShowLogs(false);
        else if (showQuickChat) setShowQuickChat(false);
        else if (showDiscardPeek) setShowDiscardPeek(false);
        else if (selectedCardIds.length > 0) setSelectedCardIds([]);
        return;
      }

      if (key === '?') {
        e.preventDefault();
        setShowShortcuts((open) => !open);
        return;
      }

      // Skip gameplay shortcuts while any modal is open or not on table
      if (
        gameState.phase !== 'playing' ||
        showRules ||
        showShortcuts ||
        showStats ||
        showQuitConfirm ||
        showHubConfirm ||
        showDropConfirm
      ) {
        return;
      }

      if (lower === 'r') {
        e.preventDefault();
        setRulesModalMode(gameState.ruleset);
        setShowRules(true);
      } else if (lower === 'l') {
        e.preventDefault();
        handleOpenLogs();
      } else if (lower === 'd') {
        e.preventDefault();
        handleDrawCard('deck');
      } else if (lower === 'p') {
        e.preventDefault();
        handleDrawCard('discard');
      } else if (lower === '1') {
        e.preventDefault();
        handleSortHand('rank');
      } else if (lower === '2') {
        e.preventDefault();
        handleSortHand('suit');
      } else if (lower === '3' && isRummy) {
        e.preventDefault();
        handleSortHand('melds');
      } else if (lower === 'a' && isRummy) {
        e.preventDefault();
        handleAutoArrange();
      } else if (lower === 'u' && isRummy && canUndoMelds) {
        e.preventDefault();
        handleUndoMelds();
      } else if (lower === 'm' && isRummy) {
        e.preventDefault();
        handleMeldSelectedQuick();
      } else if (lower === 'w') {
        e.preventDefault();
        handleDeclareWin();
      } else if (lower === 'x' || key === 'Backspace' || key === 'Delete') {
        if (isMyTurn && gameState.turnPhase === 'discard' && selectedCardIds.length === 1) {
          e.preventDefault();
          handleDiscardCard(selectedCardIds[0]);
        }
      } else if ((key === 'ArrowLeft' || key === 'ArrowRight') && myHand.length > 0 && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        const curIdx = myHand.findIndex((c) => c.id === focusedCardId);
        const delta = key === 'ArrowLeft' ? -1 : 1;
        const nextIdx =
          curIdx === -1
            ? delta > 0
              ? 0
              : myHand.length - 1
            : (curIdx + delta + myHand.length) % myHand.length;
        const nextCard = myHand[nextIdx];
        if (nextCard) {
          setFocusedCardId(nextCard.id);
          const el = document.querySelector(`[data-card-id="${nextCard.id}"]`);
          if (el instanceof HTMLElement) el.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    canUndoMelds,
    focusedCardId,
    gameState.phase,
    gameState.ruleset,
    gameState.turnPhase,
    handleAutoArrange,
    handleDeclareWin,
    handleDiscardCard,
    handleDrawCard,
    handleMeldSelectedQuick,
    handleOpenLogs,
    handleSortHand,
    handleUndoMelds,
    isMyTurn,
    isRummy,
    myHand,
    selectedCardIds,
    showDiscardPeek,
    showDropConfirm,
    showLogs,
    showQuickChat,
    showQuitConfirm,
    showHubConfirm,
    showRules,
    showShortcuts,
    showStats,
  ]);

  // --- Computed Turn Status Banner ---

  const activePlayerName = gameState.playerNames?.[gameState.activePlayer] || 'Opponent';
  const cardBackClass = getCardBackClass(themePrefs.cardBackId);

  const turnBanner = useMemo(() => {
    if (isMyTurn) {
      if (gameState.turnPhase === 'draw') {
        return {
          badge: 'YOUR TURN · DRAW',
          detail: 'Draw from the Deck (D) or pick the open Discard card (P)',
          tone: 'emerald',
        };
      }
      return {
        badge: 'YOUR TURN · DISCARD',
        detail: isRummy
          ? rummyAnalysis?.isReadyToDeclare && myHand.length === 1
            ? 'All 3 melds valid with Pure Run — select your last card and Declare Win!'
            : 'Arrange 4:3:3 melds or select 1 card to discard (X)'
          : 'Select 1 card to discard (X), double-click, or drag to Discard Pile',
        tone: 'amber',
      };
    }

    return {
      badge: `${activePlayerName.toUpperCase()}'S TURN`,
      detail: pcStatus || `Waiting for ${activePlayerName} to play...`,
      tone: 'slate',
    };
  }, [
    activePlayerName,
    gameState.turnPhase,
    isMyTurn,
    isRummy,
    myHand.length,
    pcStatus,
    rummyAnalysis?.isReadyToDeclare,
  ]);

  const opponentIds = useMemo(
    () => (gameState.playerIds || []).filter((id) => id !== myPlayerId),
    [gameState.playerIds, myPlayerId]
  );

  const disconnectedByPlayerId = useMemo(() => {
    const map = {};
    (mp.disconnectedPlayers || []).forEach((d) => {
      map[d.playerId || d.id] = d;
    });
    return map;
  }, [mp.disconnectedPlayers]);

  return (
    <div
      data-table-theme={themePrefs.themeId}
      className="card-game-root h-dvh max-h-dvh bg-[var(--surface-bg,#06110d)] text-slate-100 flex flex-col font-sans select-none overflow-hidden"
    >
      {/* Welcome / Lobby Screen */}
      {gameState.phase === 'welcome' && (
        <WelcomeScreen
          onBackToHub={onBackToHub ? handleExecuteReturnToHub : undefined}
          onStartPc={handleStartPcGame}
          onCreatePvp={handleCreatePvp}
          onJoinPvp={handleJoinPvp}
          onStartPvpGame={
            mp.role === 'host' &&
            mp.lobbyPlayers.length >= (mp.lobbySettings?.numPlayers || 2)
              ? handleStartPvpGame
              : null
          }
          onLeaveLobby={() => mp.leaveRoom()}
          onFillWithBots={() => mp.fillEmptyWithBots()}
          onOpenStats={() => setShowStats(true)}
          onOpenRules={(mode) => {
            setRulesModalMode(mode || savedSettings.ruleset);
            setShowRules(true);
          }}
          onOpenShortcuts={() => setShowShortcuts(true)}
          connectionStatus={mp.connectionStatus}
          connectionState={mp.connectionStatus}
          roomCode={mp.roomCode}
          myRole={mp.role}
          lobbyPlayers={mp.lobbyPlayers}
          lobbySettings={mp.lobbySettings}
          connectedGuests={Math.max(0, mp.lobbyPlayers.length - 1)}
          expectedGuests={Math.max(1, (mp.lobbySettings?.numPlayers || 2) - 1)}
          lobbyError={mp.error}
          onClearError={() => mp.clearError()}
          initialPlayerName={savedPlayerName}
          initialSettings={savedSettings}
          stats={stats}
          themeId={themePrefs.themeId}
          cardBackId={themePrefs.cardBackId}
          onChangeTheme={handleChangeTheme}
          onChangeCardBack={handleChangeCardBack}
          themes={TABLE_THEMES}
          cardBacks={CARD_BACKS}
        />
      )}

      {/* Active Playing Table */}
      {gameState.phase === 'playing' && (
        <div className="flex-1 flex flex-col justify-between p-1.5 sm:p-2.5 md:p-3.5 relative max-w-7xl xl:max-w-[1440px] mx-auto w-full z-10 overflow-hidden gap-1.5 sm:gap-2">
          {/* Top HUD Controls Bar */}
          <TableControlsBar
            ruleset={gameState.ruleset}
            roundNumber={gameState.roundNumber}
            maxRounds={gameState.maxRounds > 1 ? gameState.maxRounds : null}
            targetScore={gameState.targetScore > 0 ? gameState.targetScore : null}
            wildCard={gameState.wildCard}
            turnNumber={gameState.turnNumber}
            turnTimeLeft={effectiveTurnTimeLeft}
            turnTimerSec={gameState.turnTimerSec}
            isMyTurn={isMyTurn}
            soundMuted={soundMuted}
            onToggleMute={handleToggleMute}
            themeId={themePrefs.themeId}
            cardBackId={themePrefs.cardBackId}
            onChangeTheme={handleChangeTheme}
            onChangeCardBack={handleChangeCardBack}
            themes={TABLE_THEMES}
            cardBacks={CARD_BACKS}
            onOpenRules={() => {
              setRulesModalMode(gameState.ruleset);
              setShowRules(true);
            }}
            onOpenLogs={handleOpenLogs}
            unreadLogsCount={unreadLogsCount}
            onOpenShortcuts={() => setShowShortcuts(true)}
            onOpenStats={() => setShowStats(true)}
            onRequestLeave={() => setShowQuitConfirm(true)}
            onBackToHub={onBackToHub ? () => setShowHubConfirm(true) : undefined}
            connectionStatus={isPvp ? mp.connectionStatus : null}
            roomCode={isPvp ? mp.roomCode : null}
            pingMs={isPvp ? mp.pingMs : null}
          />

          {/* Reconnection Grace Period Banner */}
          {mp.disconnectedPlayers.length > 0 && (
            <div
              role="status"
              aria-live="polite"
              className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-200 text-xs font-bold flex items-center justify-center gap-2 animate-fade-in"
            >
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" aria-hidden="true" />
              {mp.disconnectedPlayers.map((d) => (
                <span key={d.playerId || d.id}>
                  {d.name || d.playerId} disconnected — AI takeover in {d.remainingSeconds}s
                </span>
              ))}
            </div>
          )}

          {/* Felt Casino Table Surface */}
          <main className="table-felt flex-1 rounded-[1.5rem] sm:rounded-[2rem] p-2 sm:p-3.5 md:p-4 flex flex-col justify-between relative overflow-hidden min-h-0">
            <div aria-hidden="true" className="table-spotlight" />
            <div aria-hidden="true" className="table-emblem">
              ♠
            </div>

            {/* Opponent Seats Strip */}
            <div className="flex flex-wrap justify-center items-start gap-2 sm:gap-5 md:gap-7 lg:gap-8 z-10 relative pt-0.5">
              {opponentIds.map((pId) => {
                const isOppTurn = gameState.activePlayer === pId;
                const isBot = (gameState.botIds || []).includes(pId);
                const isDropped = Boolean(gameState.droppedPlayers?.[pId]);
                const disconnectInfo = disconnectedByPlayerId[pId];

                // Use combined hand + meld total so Rummy Lite meld progress is never leaked
                const totalCards =
                  typeof gameState.opponentCardCounts?.[pId] === 'number'
                    ? gameState.opponentCardCounts[pId]
                    : (gameState.playerHands?.[pId]?.length || 0) +
                      (gameState.playerMelds?.[pId] || []).reduce((sum, m) => sum + m.length, 0);

                return (
                  <div
                    key={pId}
                    className={`relative flex flex-col items-center gap-1 transition-all duration-300 ${
                      isOppTurn
                        ? 'scale-105 opacity-100'
                        : isDropped
                          ? 'scale-90 opacity-45'
                          : 'scale-95 opacity-80'
                    }`}
                  >
                    <ChatBubble
                      message={mergedChatBubbles[pId]}
                      position="bottom"
                      onClear={
                        isPvp
                          ? undefined
                          : () =>
                              setLocalChatBubbles((prev) => ({ ...prev, [pId]: null }))
                      }
                    />

                    <div
                      className={`px-2.5 py-1 rounded-full border text-[11px] sm:text-xs flex items-center gap-1.5 backdrop-blur-sm ${
                        isOppTurn
                          ? 'bg-amber-500/20 border-amber-400 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.45)]'
                          : 'bg-slate-950/80 border-white/10 text-slate-200'
                      }`}
                    >
                      {isOppTurn && (
                        <span className="flex h-2 w-2 relative" aria-hidden="true">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-amber-400" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-400" />
                        </span>
                      )}
                      <span aria-hidden="true">{isBot ? '🤖' : '🧑'}</span>
                      <span className="font-bold max-w-[90px] sm:max-w-[130px] truncate">
                        {gameState.playerNames?.[pId] || pId}
                      </span>
                      {isDropped && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 text-[10px] font-bold">
                          Dropped
                        </span>
                      )}
                      {disconnectInfo && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200 text-[10px] font-mono font-bold">
                          {disconnectInfo.remainingSeconds}s
                        </span>
                      )}
                    </div>

                    {/* Mini Fanned Opponent Card Stack + Accurate Total Card Count */}
                    <div
                      className="relative hidden sm:flex items-center justify-center mt-0.5"
                      aria-label={`${gameState.playerNames?.[pId] || pId} holds ${totalCards} cards`}
                    >
                      <div className="relative w-10 h-12 flex items-center justify-center">
                        <div
                          aria-hidden="true"
                          className={`absolute w-7 h-10 rounded ${cardBackClass} border border-white/80 shadow -rotate-12 -translate-x-1.5`}
                        />
                        <div
                          aria-hidden="true"
                          className={`absolute w-7 h-10 rounded ${cardBackClass} border border-white/80 shadow rotate-6 translate-x-1`}
                        />
                        <div
                          aria-hidden="true"
                          className={`relative w-7 h-10 rounded ${cardBackClass} border border-white/90 shadow-md`}
                        />
                      </div>
                      <span className="absolute -bottom-1.5 -right-2 min-w-[22px] h-[20px] px-1 bg-slate-950 border border-slate-600 text-slate-100 text-[11px] font-mono font-black rounded-full flex items-center justify-center shadow">
                        {totalCards}
                      </span>
                    </div>
                    <span className="sm:hidden text-[10px] font-mono font-bold text-slate-300 bg-slate-950/75 px-2 py-0.5 rounded-full border border-white/10">
                      {totalCards} cards
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Objective Tracker (Rummy Lite or Royal Sequence) */}
            <div className="my-1 z-10">
              {isRummy ? (
                <RummyTracker
                  hand={myHand}
                  melds={myMelds}
                  analysis={rummyAnalysis}
                  wildRank={gameState.wildRank}
                  selectedCount={selectedCardIds.length}
                  canUndo={canUndoMelds}
                  onDropToMeld={handleDropToMeld}
                  onRestoreFromMeld={handleRestoreFromMeld}
                  onDropSelectedToSlot={handleDropSelectedToSlot}
                  onAutoArrange={handleAutoArrange}
                  onUndoMelds={handleUndoMelds}
                />
              ) : (
                <SequenceTracker
                  mapping={seqStats.mapping}
                  redundantCards={seqStats.redundantCards}
                  unusedJokers={seqStats.unusedJokers}
                  wildRank={gameState.wildRank}
                  highlightedRank={highlightedRank}
                  onHighlightRank={setHighlightedRank}
                />
              )}
            </div>

            {/* Center Table Zone: Draw Deck | Turn & Action Console | Discard Pile */}
            <div className="my-1 flex justify-center items-center gap-2 sm:gap-6 md:gap-10 lg:gap-12 xl:gap-16 z-10 relative flex-1 min-h-0 px-0.5">
              {/* Draw Deck Stack */}
              <div className="flex flex-col items-center gap-1 shrink-0">
                <div className="pile-frame">
                  <button
                    type="button"
                    onClick={() => handleDrawCard('deck')}
                    disabled={!isMyTurn || gameState.turnPhase !== 'draw'}
                    aria-label={`Draw from Deck, ${deckCount} cards remaining`}
                    className={`playing-card-wrapper pile-card-size aspect-[2/3] no-hover-lift ${cardBackClass} deck-stack-depth rounded-[10px] md:rounded-xl flex items-center justify-center border-2 border-white/90 select-none transition-all disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isMyTurn && gameState.turnPhase === 'draw'
                        ? 'glow-active-zone cursor-pointer hover:scale-[1.03]'
                        : ''
                    }`}
                  >
                    <div className="bg-slate-950/85 backdrop-blur-sm rounded-lg px-2 py-1 text-center font-black text-[10px] sm:text-[11px] text-slate-100 shadow-lg border border-amber-300/25">
                      <div className="font-regal tracking-wider text-amber-200/90">DECK</div>
                      <div
                        className={`font-mono text-xs font-black ${
                          deckCount <= 8 ? 'text-rose-400 animate-pulse' : 'text-emerald-300'
                        }`}
                      >
                        {deckCount}
                      </div>
                    </div>
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-bold text-amber-200/85 tracking-wide">
                    Draw Deck
                  </span>
                  {deckCount <= 8 && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400/50 text-rose-200 text-[10px] font-black">
                      LOW
                    </span>
                  )}
                </div>
              </div>

              {/* Center Turn & Action Status Console */}
              <div
                aria-live="polite"
                className="luxury-glass flex flex-col items-center justify-center text-center px-2.5 py-2.5 sm:px-4 sm:py-3 md:px-5 md:py-3.5 rounded-2xl flex-1 min-w-0 max-w-[190px] sm:min-w-[220px] sm:max-w-[300px] md:min-w-[250px] md:max-w-[350px] lg:max-w-[380px] gap-1.5 sm:gap-2"
              >
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-black tracking-wider uppercase border ${
                    turnBanner.tone === 'emerald'
                      ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300 animate-pulse-turn'
                      : turnBanner.tone === 'amber'
                        ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
                        : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  {turnBanner.badge}
                </span>

                <p className="text-[11px] sm:text-xs text-slate-200 leading-snug font-medium">
                  {turnBanner.detail}
                </p>

                {/* Context-aware Primary Action inside Console */}
                {isMyTurn && gameState.turnPhase === 'discard' && (
                  <div className="w-full space-y-1.5">
                    {selectedMeldPreview && (
                      <div
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${
                          selectedMeldPreview.valid
                            ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                            : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                        }`}
                      >
                        {selectedMeldPreview.label}
                      </div>
                    )}

                    {selectedCardIds.length === 1 ? (
                      <button
                        type="button"
                        onClick={() => handleDiscardCard(selectedCardIds[0])}
                        className="w-full py-2 px-3 min-h-[38px] bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black rounded-xl shadow-[0_4px_16px_rgba(245,158,11,0.35)] active:scale-95 transition text-xs tracking-wide uppercase cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        Discard Selected
                      </button>
                    ) : isRummy && (selectedCardIds.length === 3 || selectedCardIds.length === 4) ? (
                      <button
                        type="button"
                        onClick={handleMeldSelectedQuick}
                        className="w-full py-2 px-3 min-h-[38px] bg-indigo-500 hover:bg-indigo-400 text-white font-black rounded-xl shadow-lg active:scale-95 transition text-xs tracking-wide uppercase cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        Meld {selectedCardIds.length} Cards
                      </button>
                    ) : (
                      <div className="py-1.5 px-2 bg-slate-900/75 text-slate-400 font-semibold rounded-xl border border-slate-700/70 border-dashed text-[11px]">
                        {selectedCardIds.length > 1
                          ? `${selectedCardIds.length} selected — select 1 to discard`
                          : 'Click a card below to select'}
                      </div>
                    )}
                  </div>
                )}

                {!isMyTurn && (
                  <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
                    <svg
                      className="animate-spin h-4 w-4 text-emerald-400 shrink-0"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    <span>Thinking...</span>
                  </div>
                )}
              </div>

              {/* Discard Pile + Drag-to-Discard Zone + History Peek */}
              <div className="flex flex-col items-center gap-1 relative shrink-0" ref={discardPeekRef}>
                <div
                  onDragOver={handleDiscardZoneDragOver}
                  onDragLeave={handleDiscardZoneDragLeave}
                  onDrop={handleDiscardZoneDrop}
                  className={`pile-frame relative transition-all ${
                    isDiscardDragOver
                      ? 'drop-zone-active scale-105 ring-4 ring-amber-400 shadow-[0_0_25px_rgba(251,191,36,0.6)]'
                      : isMyTurn && gameState.turnPhase === 'discard' && draggedCardId
                        ? 'drop-zone-glow ring-2 ring-amber-400/60'
                        : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleDrawCard('discard')}
                    disabled={!isMyTurn || gameState.turnPhase !== 'draw' || !topDiscard}
                    aria-label={
                      topDiscard
                        ? `Pick ${topDiscard.name} from Discard Pile (${gameState.discardPile.length} cards)`
                        : 'Discard Pile is empty'
                    }
                    className={`playing-card-wrapper pile-card-size aspect-[2/3] no-hover-lift discard-pile-stack rounded-[10px] md:rounded-xl overflow-hidden flex items-center justify-center relative select-none transition-all disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      topDiscard
                        ? 'bg-white border border-slate-300 shadow-[0_8px_22px_rgba(0,0,0,0.5)]'
                        : 'bg-slate-900/70 border-2 border-dashed border-slate-600'
                    } ${
                      isMyTurn && gameState.turnPhase === 'draw' && topDiscard
                        ? 'glow-active-zone cursor-pointer hover:scale-[1.03]'
                        : ''
                    }`}
                  >
                    {topDiscard ? (
                      <>
                        <img
                          src={topDiscard.svg}
                          alt={topDiscard.name}
                          draggable={false}
                          className="w-full h-full object-fill block pointer-events-none"
                        />
                        {isWildCard(topDiscard, gameState.wildRank) && (
                          <span className="pointer-events-none absolute top-1 left-1 px-1.5 sm:px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[9.5px] sm:text-[10px] lg:text-[11px] font-black uppercase shadow">
                            ★ Wild
                          </span>
                        )}
                        <span className="pointer-events-none absolute bottom-1 right-1 px-1.5 py-0.5 bg-slate-950/85 border border-white/15 rounded text-[10px] text-amber-300 font-mono font-black shadow">
                          {gameState.discardPile.length}
                        </span>
                      </>
                    ) : (
                      <span className="text-slate-400 font-bold text-xs text-center px-2">
                        Empty
                      </span>
                    )}

                    {isDiscardDragOver && (
                      <div className="absolute inset-0 bg-amber-500/80 flex items-center justify-center z-20">
                        <span className="text-slate-950 font-black text-xs uppercase tracking-wider">
                          Drop Here
                        </span>
                      </div>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-amber-200 tracking-wide">
                    Discard
                  </span>
                  {gameState.discardPile.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setShowDiscardPeek((open) => !open)}
                      aria-expanded={showDiscardPeek}
                      aria-label="Inspect recent discard pile cards"
                      className="px-1.5 py-0.5 rounded bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-200 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      History ({gameState.discardPile.length})
                    </button>
                  )}
                </div>

                {/* Recent Discard History Peek Popover */}
                {showDiscardPeek && recentDiscards.length > 0 && (
                  <div
                    role="dialog"
                    aria-label="Recent Discard Pile Cards"
                    className="absolute right-0 bottom-full mb-2 w-48 max-w-[calc(100vw-1.5rem)] bg-slate-900/95 backdrop-blur-xl border border-slate-700 rounded-xl shadow-2xl p-2.5 z-50 animate-fade-in"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                        Recent Discards
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        Top {recentDiscards.length}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {recentDiscards.map((c, idx) => (
                        <div
                          key={`${c.id}_${idx}`}
                          className="flex items-center justify-between px-2 py-1 rounded-lg bg-slate-950/75 border border-slate-800 text-xs"
                        >
                          <span className="font-bold text-slate-200 truncate">{c.name}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded bg-white text-[11px] font-black leading-none ${
                              c.isJoker
                                ? 'text-amber-800'
                                : LIGHT_SUIT_COLORS[c.suit] || 'text-slate-900'
                            }`}
                          >
                            {c.isJoker ? 'JK' : `${c.rank}${SUIT_SYMBOLS[c.suit] || ''}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </main>

          {/* Bottom Hand Dock & Action Bar */}
          <div className="flex flex-col items-center gap-1.5 z-20 relative">
            {/* Auto-dismissing Toast Notification */}
            {toast && (
              <div
                key={toast.id}
                role="alert"
                aria-live="assertive"
                className={`animate-toast-in absolute -top-14 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-2xl border backdrop-blur-md z-50 flex items-center gap-2 whitespace-nowrap max-w-[92vw] ${
                  toast.variant === 'success'
                    ? 'bg-emerald-950/95 border-emerald-400/70 text-emerald-200'
                    : toast.variant === 'info'
                      ? 'bg-sky-950/95 border-sky-400/70 text-sky-200'
                      : 'bg-rose-950/95 border-rose-400/80 text-rose-100'
                }`}
              >
                <span className="truncate">{toast.message}</span>
                <button
                  type="button"
                  onClick={() => setToast(null)}
                  aria-label="Dismiss notification"
                  className="text-current opacity-75 hover:opacity-100 font-black px-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Hand Actions Row */}
            <div className="w-full flex flex-wrap justify-between items-center gap-1.5 sm:gap-2 px-1">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => handleSortHand('rank')}
                  className={`px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-[38px] lg:min-h-[36px] rounded-xl text-xs font-bold border transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    activeSort === 'rank'
                      ? 'bg-slate-800 border-amber-400/70 text-amber-200'
                      : 'bg-slate-900/90 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  Sort Rank
                </button>
                <button
                  type="button"
                  onClick={() => handleSortHand('suit')}
                  className={`px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-[38px] lg:min-h-[36px] rounded-xl text-xs font-bold border transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    activeSort === 'suit'
                      ? 'bg-slate-800 border-amber-400/70 text-amber-200'
                      : 'bg-slate-900/90 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  Sort Suit
                </button>

                {isRummy && (
                  <button
                    type="button"
                    onClick={() => handleSortHand('melds')}
                    className={`px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-[38px] lg:min-h-[36px] rounded-xl text-xs font-bold border transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      activeSort === 'melds'
                        ? 'bg-indigo-500/25 border-indigo-400 text-indigo-200'
                        : 'bg-slate-900/90 border-indigo-500/50 text-indigo-300 hover:bg-slate-800'
                    }`}
                  >
                    Sort Melds
                  </button>
                )}

                {isRummy && (selectedCardIds.length === 3 || selectedCardIds.length === 4) && (
                  <button
                    type="button"
                    onClick={handleMeldSelectedQuick}
                    className="px-3 py-1.5 min-h-[34px] sm:min-h-[38px] lg:min-h-[36px] bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl text-xs shadow-[0_0_15px_rgba(99,102,241,0.5)] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    Meld ({selectedCardIds.length})
                  </button>
                )}

                {isRummy && isMyTurn && gameState.turnPhase === 'discard' && (
                  <button
                    type="button"
                    onClick={handleDeclareWin}
                    disabled={!(rummyAnalysis?.isReadyToDeclare && selectedCardIds.length === 1)}
                    title={
                      !rummyAnalysis?.isReadyToDeclare
                        ? 'Complete valid 4:3:3 melds including a Pure Run first'
                        : selectedCardIds.length !== 1
                          ? 'Select 1 final card to discard'
                          : 'Declare Rummy Lite Victory!'
                    }
                    className={`px-3.5 py-1.5 min-h-[34px] sm:min-h-[38px] lg:min-h-[36px] font-black rounded-xl text-xs transition cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                      rummyAnalysis?.isReadyToDeclare && selectedCardIds.length === 1
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.6)] animate-pulse'
                        : 'bg-slate-800 border border-slate-700 text-slate-400 opacity-65'
                    }`}
                  >
                    Declare Win
                  </button>
                )}

                {canDropRound && (
                  <button
                    type="button"
                    onClick={() => setShowDropConfirm(true)}
                    className="px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-[38px] lg:min-h-[36px] rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 text-xs font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                    title={`Drop this round for ${myDropPenalty} penalty points`}
                  >
                    Drop ({myDropPenalty}pt)
                  </button>
                )}
              </div>

              {/* Quick Emoji Reactions + Chat Popover Trigger */}
              <div className="flex items-center gap-1.5 relative" ref={chatPopoverRef}>
                <div className="hidden lg:flex items-center gap-1 bg-slate-900/80 border border-slate-800 rounded-xl px-1.5 py-1">
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => handleSendChat('', emoji)}
                      aria-label={`Send ${emoji} reaction`}
                      className="w-7 h-7 rounded-lg hover:bg-slate-800 flex items-center justify-center text-sm transition hover:scale-110 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowQuickChat((open) => !open)}
                  aria-expanded={showQuickChat}
                  aria-label="Open table chat and quick reactions"
                  className="px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-[38px] lg:min-h-[36px] rounded-xl bg-indigo-600/90 hover:bg-indigo-500 border border-indigo-400/50 text-white text-xs font-bold flex items-center gap-1.5 shadow transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <span aria-hidden="true">💬</span>
                  <span className="hidden sm:inline">Chat</span>
                </button>

                {showQuickChat && (
                  <div
                    role="dialog"
                    aria-label="Table Chat and Reactions"
                    className="absolute right-0 bottom-full mb-2 w-64 max-w-[calc(100vw-1.5rem)] bg-slate-900/98 backdrop-blur-xl border border-slate-700 rounded-2xl shadow-2xl p-3 z-50 space-y-2.5 animate-fade-in"
                  >
                    <div className="flex items-center justify-between gap-1">
                      {QUICK_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleSendChat('', emoji)}
                          aria-label={`React with ${emoji}`}
                          className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-700 flex items-center justify-center text-base transition cursor-pointer"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-1">
                      {QUICK_CHAT_PHRASES.map((phrase) => (
                        <button
                          key={phrase}
                          type="button"
                          onClick={() => handleSendChat(phrase)}
                          className="text-left text-[11px] font-bold text-slate-200 bg-slate-950/70 hover:bg-slate-800 border border-slate-800 px-2 py-1.5 rounded-lg truncate transition cursor-pointer"
                        >
                          {phrase}
                        </button>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSendChat(chatInput);
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        maxLength={48}
                        placeholder="Say something..."
                        aria-label="Chat message"
                        className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        Send
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>

            {/* Player Fanned Card Hand */}
            <div
              className="card-hand-container px-2 relative"
              style={{ '--card-count': Math.max(1, myHand.length) }}
            >
              <ChatBubble
                message={mergedChatBubbles[myPlayerId]}
                position="top"
                onClear={
                  isPvp
                    ? undefined
                    : () =>
                        setLocalChatBubbles((prev) => ({ ...prev, [myPlayerId]: null }))
                }
              />

              {myHand.map((card, index) => {
                const selectedIdx = selectedCardIds.indexOf(card.id);
                const isSelected = selectedIdx !== -1;
                const cardIsWild = isWildCard(card, gameState.wildRank);
                const isRedundantHighlight =
                  !isRummy && Boolean(highlightedRank && !cardIsWild && card.rank === highlightedRank);

                return (
                  <Card
                    key={`${dealAnimStamp}_${card.id}`}
                    card={card}
                    index={index}
                    totalCards={myHand.length}
                    isSelected={isSelected}
                    selectionOrder={isRummy && isSelected ? selectedIdx + 1 : null}
                    isNewlyDrawn={card.id === gameState.newlyDrawnCardId}
                    isWild={cardIsWild}
                    isRedundant={isRedundantHighlight}
                    isDragging={draggedCardId === card.id}
                    dragInsertSide={dragTargetId === card.id ? dragInsertSide : null}
                    cardBackTheme={themePrefs.cardBackId}
                    turnState={
                      isMyTurn
                        ? gameState.turnPhase === 'discard'
                          ? 'player_discard'
                          : 'player_draw'
                        : 'opponent_turn'
                    }
                    isSpacer={isRummy && myMelds.every((m) => m.length === 0) && (index === 4 || index === 7)}
                    showDiscardOverlay={!isRummy}
                    showMoveControls={isTouchDevice}
                    dealDelayMs={index * 28}
                    onSelect={handleToggleCardSelect}
                    onDiscard={handleDiscardCard}
                    onDragStart={handleCardDragStart}
                    onDragOver={handleCardDragOver}
                    onDragLeave={handleCardDragLeave}
                    onDragEnd={handleCardDragEnd}
                    onDrop={handleCardDrop}
                    onMoveLeft={(id) => handleNudgeCard(id, -1)}
                    onMoveRight={(id) => handleNudgeCard(id, 1)}
                    onFocusCard={setFocusedCardId}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Round Over / Game Over Screen */}
      {(gameState.phase === 'round_over' || gameState.phase === 'game_over') && (
        <GameOverScreen
          gameState={gameState.phase}
          isRoundOver={gameState.phase === 'round_over'}
          winner={gameState.roundWinner}
          matchWinner={gameState.matchWinner}
          myPlayerId={myPlayerId}
          playerNames={gameState.playerNames}
          playerHands={gameState.playerHands}
          playerMelds={gameState.playerMelds}
          botIds={gameState.botIds}
          isPvp={isPvp}
          isHost={isHost}
          ruleset={gameState.ruleset}
          wildRank={gameState.wildRank}
          roundNumber={gameState.roundNumber}
          maxRounds={gameState.maxRounds > 1 ? gameState.maxRounds : 1}
          targetScore={gameState.targetScore > 0 ? gameState.targetScore : null}
          roundScores={gameState.roundScores?.roundPoints || {}}
          matchScores={gameState.matchScores || {}}
          standings={standingsForModal}
          droppedPlayers={Object.keys(gameState.droppedPlayers || {})}
          onNextRound={handleNextRound}
          onRestart={handleRestartMatch}
          onMainMenu={() => setShowQuitConfirm(true)}
          onBackToHub={onBackToHub ? handleExecuteReturnToHub : undefined}
        />
      )}

      {/* Modals & Drawers */}
      {showLogs && (
        <GameLogs logs={gameState.logs || []} onClose={() => setShowLogs(false)} />
      )}

      {showRules && (
        <RulesModal
          ruleset={rulesModalMode || gameState.ruleset}
          onClose={() => setShowRules(false)}
          onOpenShortcuts={() => {
            setShowRules(false);
            setShowShortcuts(true);
          }}
        />
      )}

      {showShortcuts && (
        <ShortcutsModal
          ruleset={gameState.ruleset}
          onClose={() => setShowShortcuts(false)}
        />
      )}

      {showStats && (
        <StatsModal
          stats={stats}
          playerName={savedPlayerName || gameState.playerNames?.[myPlayerId] || 'Player 1'}
          onResetStats={handleResetStats}
          onClose={() => setShowStats(false)}
        />
      )}

      {showQuitConfirm && (
        <ConfirmModal
          title={gameState.phase === 'playing' ? 'Quit Match?' : 'Return to Main Menu?'}
          message={
            gameState.phase === 'playing'
              ? 'Are you sure you want to leave this match? Your current round progress will be lost.'
              : 'Leave the table and return to the main menu?'
          }
          confirmText={gameState.phase === 'playing' ? 'Yes, Quit' : 'Main Menu'}
          cancelText="Stay"
          variant="danger"
          onConfirm={handleExecuteQuit}
          onCancel={() => setShowQuitConfirm(false)}
        />
      )}

      {showHubConfirm && (
        <ConfirmModal
          title="Return to Casual Games Hub?"
          message="Leave the current card match and go back to the Casual Games hub? Your current round progress will be lost."
          confirmText="Back to Hub"
          cancelText="Keep Playing"
          variant="amber"
          onConfirm={handleExecuteReturnToHub}
          onCancel={() => setShowHubConfirm(false)}
        />
      )}

      {showDropConfirm && (
        <ConfirmModal
          title="Drop This Round?"
          message={`Dropping now ends your participation in Round ${gameState.roundNumber} with a ${myDropPenalty}-point penalty. Continue?`}
          confirmText={`Drop (${myDropPenalty} pts)`}
          cancelText="Keep Playing"
          variant="amber"
          onConfirm={handleConfirmDropRound}
          onCancel={() => setShowDropConfirm(false)}
        />
      )}
    </div>
  );
}
