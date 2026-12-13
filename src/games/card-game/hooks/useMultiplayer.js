import { useState, useEffect, useRef, useCallback } from 'react';
import {
  DEFAULT_HEARTBEAT_INTERVAL_MS,
  DEFAULT_HEARTBEAT_TIMEOUT_MS,
  DEFAULT_JOIN_TIMEOUT_MS,
  DEFAULT_MAX_HOST_RETRIES,
  DEFAULT_RECONNECT_GRACE_MS,
  MULTIPLAYER_ERROR_CODES,
  clearSessionInfo,
  createGuestPeer,
  createHeartbeatMonitor,
  createHostPeer,
  createMultiplayerError,
  generateSessionToken,
  isValidRoomCode,
  loadSessionInfo,
  normalizeRoomCode,
  safeCloseConnection,
  safeSend,
  saveSessionInfo,
} from '../utils/multiplayer';

const DEFAULT_LOBBY_SETTINGS = Object.freeze({
  numPlayers: 2,
  ruleset: 'sequence',
  difficulty: 'normal',
  wildJoker: false,
  turnTimerSec: 0,
  matchFormat: 'single',
  targetScore: 100,
  maxRounds: 1,
});

const EMPTY_CHAT_BUBBLES = Object.freeze({
  p1: null,
  p2: null,
  p3: null,
  p4: null,
});

const BOT_NAMES = ['Bot Alpha', 'CPU Master', 'AI Genius'];
const CHAT_TTL_MS = 5000;
const GUEST_RECONNECT_DELAYS_MS = [1500, 3500, 6000];

function seatOrder(id) {
  const num = Number.parseInt(String(id || '').replace(/^p/i, ''), 10);
  return Number.isNaN(num) ? 99 : num;
}

function sortRoster(players) {
  return [...players].sort((a, b) => seatOrder(a.id) - seatOrder(b.id));
}

function formatChatDisplay(text, emoji) {
  const cleanText = typeof text === 'string' ? text.trim() : '';
  const cleanEmoji = typeof emoji === 'string' ? emoji.trim() : '';
  if (cleanEmoji && cleanText) return `${cleanEmoji} ${cleanText}`;
  return cleanText || cleanEmoji;
}

function clampNumPlayers(value, minPlayers = 2) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return Math.max(2, minPlayers);
  return Math.max(Math.max(2, minPlayers), Math.min(4, Math.round(parsed)));
}

/**
 * React 19 Multiplayer hook managing authoritative Host & Guest PeerJS sessions.
 *
 * Options:
 * - onHostAction(senderId, action)
 * - onStateSync(sanitizedState, meta)
 * - onGameStart(payload)
 * - onPlayerBotTakeover(playerId, seatInfo)
 * - onPlayerReconnected(playerId, seatInfo)
 * - onPlayerDisconnected(playerId, info)
 * - onSyncRequest(playerId)
 * - onLobbyUpdate(lobbyPlayers, lobbySettings)
 * - onChat(bubble)
 * - initialSettings
 * - gracePeriodMs (default 20000)
 * - joinTimeoutMs (default 12000)
 * - heartbeatIntervalMs (default 5000)
 * - heartbeatTimeoutMs (default 15000)
 */
export function useMultiplayer(options = {}) {
  const {
    onHostAction,
    onStateSync,
    onGameStart,
    onPlayerBotTakeover,
    onPlayerReconnected,
    onPlayerDisconnected,
    onSyncRequest,
    onLobbyUpdate,
    onChat,
    initialSettings = null,
    gracePeriodMs = DEFAULT_RECONNECT_GRACE_MS,
    joinTimeoutMs = DEFAULT_JOIN_TIMEOUT_MS,
    heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS,
    heartbeatTimeoutMs = DEFAULT_HEARTBEAT_TIMEOUT_MS,
  } = options;

  // Public React state
  const [role, setRole] = useState('none');
  const [myPlayerId, setMyPlayerId] = useState('p1');
  const [roomCode, setRoomCode] = useState('');
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [error, setError] = useState(null);
  const [pingMs, setPingMs] = useState(null);
  const [lobbyPlayers, setLobbyPlayers] = useState([]);
  const [lobbySettings, setLobbySettings] = useState(() => ({
    ...DEFAULT_LOBBY_SETTINGS,
    ...(initialSettings || {}),
  }));
  const [disconnectedPlayers, setDisconnectedPlayers] = useState([]);
  const [chatBubbles, setChatBubbles] = useState({ ...EMPTY_CHAT_BUBBLES });

  // Ref-backed callbacks (updated in effect, never during render)
  const callbacksRef = useRef({
    onHostAction: null,
    onStateSync: null,
    onGameStart: null,
    onPlayerBotTakeover: null,
    onPlayerReconnected: null,
    onPlayerDisconnected: null,
    onSyncRequest: null,
    onLobbyUpdate: null,
    onChat: null,
  });

  useEffect(() => {
    callbacksRef.current = {
      onHostAction,
      onStateSync,
      onGameStart,
      onPlayerBotTakeover,
      onPlayerReconnected,
      onPlayerDisconnected,
      onSyncRequest,
      onLobbyUpdate,
      onChat,
    };
  }, [
    onHostAction,
    onStateSync,
    onGameStart,
    onPlayerBotTakeover,
    onPlayerReconnected,
    onPlayerDisconnected,
    onSyncRequest,
    onLobbyUpdate,
    onChat,
  ]);

  // Ref-backed protocol & session state (avoids stale closures & updater side effects)
  const roleRef = useRef('none');
  const myPlayerIdRef = useRef('p1');
  const roomCodeRef = useRef('');
  const playerNameRef = useRef('Player 1');
  const sessionTokenRef = useRef('');
  const inGameRef = useRef(false);

  const lobbyPlayersRef = useRef([]);
  const lobbySettingsRef = useRef({
    ...DEFAULT_LOBBY_SETTINGS,
    ...(initialSettings || {}),
  });

  // PeerJS handles & connection maps
  const hostHandleRef = useRef(null);
  const guestHandleRef = useRef(null);
  const guestConnsRef = useRef({});
  const guestHeartbeatsRef = useRef({});
  const guestPingsRef = useRef({});
  const guestHeartbeatRef = useRef(null);

  // Reconnection & session maps (host side)
  const sessionsByTokenRef = useRef({});
  const tokenByPlayerIdRef = useRef({});
  const disconnectTimersRef = useRef({});

  // Guest auto-reconnect controls
  const hostClosedIntentionallyRef = useRef(false);
  const leavingIntentionallyRef = useRef(false);
  const reconnectTimerRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);

  // State version & authoritative snapshot cache
  const stateVersionRef = useRef(0);
  const lastStateVersionRef = useRef(0);
  const lastRawStateRef = useRef(null);
  const lastSanitizeFnRef = useRef(null);

  // Chat TTL timers
  const chatTimersRef = useRef({});
  const chatSeqRef = useRef(0);

  // Ref for mutually recursive guest reconnect helper
  const connectGuestInternalRef = useRef(null);

  // --- Pure-ref utility helpers (bottom-up declaration order) ---

  const clearAllChatTimers = useCallback(() => {
    Object.values(chatTimersRef.current).forEach((id) => clearTimeout(id));
    chatTimersRef.current = {};
  }, []);

  const clearAllDisconnectTimers = useCallback(() => {
    Object.values(disconnectTimersRef.current).forEach((id) => clearTimeout(id));
    disconnectTimersRef.current = {};
  }, []);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const stopGuestHeartbeat = useCallback(() => {
    if (guestHeartbeatRef.current) {
      guestHeartbeatRef.current.stop();
      guestHeartbeatRef.current = null;
    }
  }, []);

  const stopHostGuestHeartbeat = useCallback((playerId) => {
    const monitor = guestHeartbeatsRef.current[playerId];
    if (monitor) {
      monitor.stop();
      delete guestHeartbeatsRef.current[playerId];
    }
    delete guestPingsRef.current[playerId];
  }, []);

  const updateHostAggregatePing = useCallback(() => {
    const values = Object.values(guestPingsRef.current).filter(
      (ms) => typeof ms === 'number' && Number.isFinite(ms)
    );
    if (values.length === 0) {
      setPingMs(null);
      return;
    }
    const avg = Math.round(values.reduce((acc, v) => acc + v, 0) / values.length);
    setPingMs(avg);
  }, []);

  const broadcastToGuests = useCallback((payload, excludePlayerId = null) => {
    Object.entries(guestConnsRef.current).forEach(([pid, conn]) => {
      if (excludePlayerId && pid === excludePlayerId) return;
      safeSend(conn, payload);
    });
  }, []);

  const commitLobbyState = useCallback(
    (nextPlayers, nextSettings = lobbySettingsRef.current, shouldBroadcast = true) => {
      const sorted = sortRoster(nextPlayers);
      lobbyPlayersRef.current = sorted;
      lobbySettingsRef.current = nextSettings;
      setLobbyPlayers(sorted);
      setLobbySettings(nextSettings);

      if (shouldBroadcast && roleRef.current === 'host') {
        broadcastToGuests({
          type: 'lobby_update',
          lobbyPlayers: sorted,
          lobbySettings: nextSettings,
        });
      }

      callbacksRef.current.onLobbyUpdate?.(sorted, nextSettings);
    },
    [broadcastToGuests]
  );

  const showChatBubble = useCallback((bubble) => {
    if (!bubble || !bubble.senderId) return;
    const senderId = bubble.senderId;

    if (chatTimersRef.current[senderId]) {
      clearTimeout(chatTimersRef.current[senderId]);
    }

    setChatBubbles((prev) => ({
      ...prev,
      [senderId]: bubble,
    }));

    chatTimersRef.current[senderId] = setTimeout(() => {
      delete chatTimersRef.current[senderId];
      setChatBubbles((prev) => {
        if (prev[senderId]?.id !== bubble.id) return prev;
        return {
          ...prev,
          [senderId]: null,
        };
      });
    }, CHAT_TTL_MS);

    callbacksRef.current.onChat?.(bubble);
  }, []);

  const sendSanitizedStateToGuest = useCallback((playerId, fullSync = false) => {
    const conn = guestConnsRef.current[playerId];
    if (!conn || !conn.open) return false;
    const rawState = lastRawStateRef.current;
    if (rawState == null) return false;

    const sanitizeFn = lastSanitizeFnRef.current;
    const sanitized =
      typeof sanitizeFn === 'function' ? sanitizeFn(rawState, playerId) : rawState;

    return safeSend(conn, {
      type: 'sync_state',
      state: sanitized,
      stateVersion: stateVersionRef.current,
      fullSync,
    });
  }, []);

  const teardownSession = useCallback(
    ({ notifyPeers = false, resetState = true, clearStoredSession = false, preserveError = false } = {}) => {
      leavingIntentionallyRef.current = true;
      clearReconnectTimer();
      clearAllDisconnectTimers();
      clearAllChatTimers();
      stopGuestHeartbeat();

      Object.keys(guestHeartbeatsRef.current).forEach((pid) => {
        guestHeartbeatsRef.current[pid]?.stop();
      });
      guestHeartbeatsRef.current = {};
      guestPingsRef.current = {};

      if (notifyPeers) {
        if (roleRef.current === 'host') {
          broadcastToGuests({ type: 'host_leaving' });
        } else if (roleRef.current === 'guest' && guestHandleRef.current) {
          guestHandleRef.current.send({ type: 'guest_leaving' });
        }
      }

      if (clearStoredSession && roomCodeRef.current) {
        clearSessionInfo(roomCodeRef.current);
      }

      Object.values(guestConnsRef.current).forEach((conn) => safeCloseConnection(conn));
      guestConnsRef.current = {};

      if (hostHandleRef.current) {
        hostHandleRef.current.destroy();
        hostHandleRef.current = null;
      }

      if (guestHandleRef.current) {
        guestHandleRef.current.destroy();
        guestHandleRef.current = null;
      }

      sessionsByTokenRef.current = {};
      tokenByPlayerIdRef.current = {};
      inGameRef.current = false;
      stateVersionRef.current = 0;
      lastStateVersionRef.current = 0;
      lastRawStateRef.current = null;
      lastSanitizeFnRef.current = null;
      reconnectAttemptsRef.current = 0;
      hostClosedIntentionallyRef.current = false;

      roleRef.current = 'none';
      myPlayerIdRef.current = 'p1';
      roomCodeRef.current = '';
      lobbyPlayersRef.current = [];

      if (resetState) {
        setRole('none');
        setMyPlayerId('p1');
        setRoomCode('');
        setConnectionStatus('disconnected');
        if (!preserveError) setError(null);
        setPingMs(null);
        setLobbyPlayers([]);
        setDisconnectedPlayers([]);
        setChatBubbles({ ...EMPTY_CHAT_BUBBLES });
      }
    },
    [broadcastToGuests, clearAllChatTimers, clearAllDisconnectTimers, clearReconnectTimer, stopGuestHeartbeat]
  );

  // --- Host-side guest lifecycle handlers ---

  const finalizeBotTakeover = useCallback(
    (playerId) => {
      if (disconnectTimersRef.current[playerId]) {
        clearTimeout(disconnectTimersRef.current[playerId]);
        delete disconnectTimersRef.current[playerId];
      }

      const token = tokenByPlayerIdRef.current[playerId];
      if (token) {
        delete sessionsByTokenRef.current[token];
        delete tokenByPlayerIdRef.current[playerId];
      }

      setDisconnectedPlayers((prev) => prev.filter((p) => p.id !== playerId));

      const existingSeat = lobbyPlayersRef.current.find((p) => p.id === playerId);
      const baseName = existingSeat?.name
        ? existingSeat.name.replace(/\s*\(AI\)$/i, '')
        : `Player ${seatOrder(playerId)}`;
      const botName = `${baseName} (AI)`;

      const updatedSeat = existingSeat
        ? { ...existingSeat, name: botName, isBot: true, connected: true, reconnecting: false }
        : { id: playerId, name: botName, isHost: false, isBot: true, connected: true, reconnecting: false };

      const nextPlayers = lobbyPlayersRef.current.map((p) =>
        p.id === playerId ? updatedSeat : p
      );

      commitLobbyState(nextPlayers, lobbySettingsRef.current, true);
      broadcastToGuests({
        type: 'player_bot_takeover',
        playerId,
        name: botName,
        lobbyPlayers: lobbyPlayersRef.current,
      });

      callbacksRef.current.onPlayerBotTakeover?.(playerId, updatedSeat);
    },
    [broadcastToGuests, commitLobbyState]
  );

  const handleHostGuestDisconnect = useCallback(
    (playerId, expectedConn = null, intentionalLeave = false) => {
      // Ignore stale connection close events after a player has already reconnected
      if (expectedConn && guestConnsRef.current[playerId] && guestConnsRef.current[playerId] !== expectedConn) {
        return;
      }

      const activeConn = guestConnsRef.current[playerId];
      if (activeConn) {
        delete guestConnsRef.current[playerId];
        safeCloseConnection(activeConn);
      }

      stopHostGuestHeartbeat(playerId);
      updateHostAggregatePing();

      const seat = lobbyPlayersRef.current.find((p) => p.id === playerId);
      if (!seat || seat.isBot) return;

      // Pre-game in lobby: free the seat cleanly without aborting lobby
      if (!inGameRef.current) {
        const token = tokenByPlayerIdRef.current[playerId];
        if (token) {
          delete sessionsByTokenRef.current[token];
          delete tokenByPlayerIdRef.current[playerId];
        }
        const nextPlayers = lobbyPlayersRef.current.filter((p) => p.id !== playerId);
        commitLobbyState(nextPlayers, lobbySettingsRef.current, true);
        return;
      }

      // Mid-game intentional leave: convert immediately to bot takeover
      if (intentionalLeave) {
        finalizeBotTakeover(playerId);
        return;
      }

      // Mid-game unexpected disconnect: start 20s grace period countdown
      if (disconnectTimersRef.current[playerId]) {
        return; // Already counting down
      }

      const disconnectedAt = Date.now();
      const graceEndsAt = disconnectedAt + gracePeriodMs;
      const remainingSeconds = Math.max(1, Math.ceil(gracePeriodMs / 1000));

      const nextPlayers = lobbyPlayersRef.current.map((p) =>
        p.id === playerId ? { ...p, connected: false, reconnecting: true } : p
      );
      commitLobbyState(nextPlayers, lobbySettingsRef.current, true);

      setDisconnectedPlayers((prev) => [
        ...prev.filter((p) => p.id !== playerId),
        {
          id: playerId,
          playerId,
          name: seat.name,
          disconnectedAt,
          graceEndsAt,
          remainingSeconds,
        },
      ]);

      broadcastToGuests({
        type: 'player_reconnecting',
        playerId,
        name: seat.name,
        disconnectedAt,
        graceEndsAt,
      });

      callbacksRef.current.onPlayerDisconnected?.(playerId, {
        name: seat.name,
        disconnectedAt,
        graceEndsAt,
      });

      disconnectTimersRef.current[playerId] = setTimeout(() => {
        finalizeBotTakeover(playerId);
      }, gracePeriodMs);
    },
    [
      broadcastToGuests,
      commitLobbyState,
      finalizeBotTakeover,
      gracePeriodMs,
      stopHostGuestHeartbeat,
      updateHostAggregatePing,
    ]
  );

  const attachGuestConnectionOnHost = useCallback(
    (playerId, conn, sessionToken, guestName, isReconnect) => {
      // If an older connection is lingering for this seat, close it cleanly first
      const previousConn = guestConnsRef.current[playerId];
      if (previousConn && previousConn !== conn) {
        safeCloseConnection(previousConn);
      }
      stopHostGuestHeartbeat(playerId);

      // Clear any active mid-game reconnect grace timer
      if (disconnectTimersRef.current[playerId]) {
        clearTimeout(disconnectTimersRef.current[playerId]);
        delete disconnectTimersRef.current[playerId];
      }
      setDisconnectedPlayers((prev) => prev.filter((p) => p.id !== playerId));

      guestConnsRef.current[playerId] = conn;
      sessionsByTokenRef.current[sessionToken] = {
        playerId,
        name: guestName,
        sessionToken,
      };
      tokenByPlayerIdRef.current[playerId] = sessionToken;

      const updatedSeat = {
        id: playerId,
        name: guestName,
        isHost: false,
        isBot: false,
        connected: true,
        reconnecting: false,
      };

      const exists = lobbyPlayersRef.current.some((p) => p.id === playerId);
      const nextPlayers = exists
        ? lobbyPlayersRef.current.map((p) => (p.id === playerId ? updatedSeat : p))
        : [...lobbyPlayersRef.current, updatedSeat];

      // Start heartbeat monitor for this guest
      const monitor = createHeartbeatMonitor({
        sendPing: (pingMsg) => safeSend(conn, pingMsg),
        onPong: (rtt) => {
          guestPingsRef.current[playerId] = rtt;
          updateHostAggregatePing();
        },
        onTimeout: () => {
          handleHostGuestDisconnect(playerId, conn, false);
        },
        intervalMs: heartbeatIntervalMs,
        timeoutMs: heartbeatTimeoutMs,
      });
      guestHeartbeatsRef.current[playerId] = monitor;
      monitor.start();

      // Update roster & notify everyone
      commitLobbyState(nextPlayers, lobbySettingsRef.current, false);

      // Send authoritative welcome packet to this guest first
      safeSend(conn, {
        type: 'welcome',
        playerId,
        roomCode: roomCodeRef.current,
        sessionToken,
        reconnected: isReconnect,
        inGame: inGameRef.current,
        lobbyPlayers: lobbyPlayersRef.current,
        lobbySettings: lobbySettingsRef.current,
      });

      // Sync updated roster to all other guests
      broadcastToGuests(
        {
          type: 'lobby_update',
          lobbyPlayers: lobbyPlayersRef.current,
          lobbySettings: lobbySettingsRef.current,
        },
        playerId
      );

      if (isReconnect) {
        broadcastToGuests(
          {
            type: 'player_reconnected',
            playerId,
            name: guestName,
            lobbyPlayers: lobbyPlayersRef.current,
          },
          playerId
        );
        if (inGameRef.current) {
          sendSanitizedStateToGuest(playerId, true);
        }
        callbacksRef.current.onPlayerReconnected?.(playerId, updatedSeat);
      }
    },
    [
      broadcastToGuests,
      commitLobbyState,
      handleHostGuestDisconnect,
      heartbeatIntervalMs,
      heartbeatTimeoutMs,
      sendSanitizedStateToGuest,
      stopHostGuestHeartbeat,
      updateHostAggregatePing,
    ]
  );

  const handleHostIncomingConnection = useCallback(
    (incomingConn) => {
      let assignedPlayerId = null;

      const rejectAndClose = (code, message) => {
        safeSend(incomingConn, {
          type: 'error',
          error: createMultiplayerError(code, message),
        });
        setTimeout(() => safeCloseConnection(incomingConn), 250);
      };

      const processHandshake = (payload) => {
        if (assignedPlayerId) return;

        const rawName = (payload?.name || incomingConn.metadata?.name || '').trim();
        const incomingToken = payload?.sessionToken || incomingConn.metadata?.sessionToken || '';

        // 1. Check if this is a valid reconnection for an existing session token
        const existingSession = incomingToken ? sessionsByTokenRef.current[incomingToken] : null;
        if (existingSession) {
          const seatId = existingSession.playerId;
          const seat = lobbyPlayersRef.current.find((p) => p.id === seatId);
          if (seat && !seat.isBot) {
            assignedPlayerId = seatId;
            const resolvedName = rawName || existingSession.name || `Player ${seatOrder(seatId)}`;
            attachGuestConnectionOnHost(seatId, incomingConn, incomingToken, resolvedName, true);
            return;
          }
        }

        // 2. New join attempt: block if match is already in progress
        if (inGameRef.current) {
          rejectAndClose(
            MULTIPLAYER_ERROR_CODES.ROOM_FULL,
            'This match is already in progress.'
          );
          return;
        }

        // 3. Find lowest open seat (prefer empty seat, else replace a bot seat in lobby)
        const maxPlayers = lobbySettingsRef.current.numPlayers;
        const occupiedMap = new Map(lobbyPlayersRef.current.map((p) => [p.id, p]));
        let freeSeatId = null;

        for (let i = 2; i <= maxPlayers; i++) {
          const candidateId = `p${i}`;
          if (!occupiedMap.has(candidateId)) {
            freeSeatId = candidateId;
            break;
          }
        }
        if (!freeSeatId) {
          for (let i = 2; i <= maxPlayers; i++) {
            const candidateId = `p${i}`;
            if (occupiedMap.get(candidateId)?.isBot) {
              freeSeatId = candidateId;
              break;
            }
          }
        }

        if (!freeSeatId) {
          rejectAndClose(
            MULTIPLAYER_ERROR_CODES.ROOM_FULL,
            'This room is full.'
          );
          return;
        }

        assignedPlayerId = freeSeatId;
        const token = incomingToken || generateSessionToken();
        const guestName = rawName || `Player ${seatOrder(freeSeatId)}`;
        attachGuestConnectionOnHost(freeSeatId, incomingConn, token, guestName, false);
      };

      incomingConn.on('data', (data) => {
        if (!data || typeof data !== 'object') return;

        if (assignedPlayerId && guestHeartbeatsRef.current[assignedPlayerId]) {
          guestHeartbeatsRef.current[assignedPlayerId].recordActivity();
        }

        switch (data.type) {
          case 'hello':
          case 'reconnect':
            processHandshake(data);
            break;
          case 'ping':
            safeSend(incomingConn, { type: 'pong', id: data.id, ts: data.ts });
            break;
          case 'pong':
            if (assignedPlayerId && guestHeartbeatsRef.current[assignedPlayerId]) {
              guestHeartbeatsRef.current[assignedPlayerId].handlePong(data);
            }
            break;
          case 'action':
            if (assignedPlayerId) {
              callbacksRef.current.onHostAction?.(assignedPlayerId, data.action ?? data.actionData);
            }
            break;
          case 'request_sync':
            if (assignedPlayerId) {
              sendSanitizedStateToGuest(assignedPlayerId, true);
              callbacksRef.current.onSyncRequest?.(assignedPlayerId);
            }
            break;
          case 'chat': {
            if (!assignedPlayerId) break;
            const seat = lobbyPlayersRef.current.find((p) => p.id === assignedPlayerId);
            const display = formatChatDisplay(data.text, data.emoji);
            if (!display) break;
            chatSeqRef.current += 1;
            const bubble = {
              id: data.id || `${assignedPlayerId}_${Date.now()}_${chatSeqRef.current}`,
              senderId: assignedPlayerId,
              senderName: seat?.name || `Player ${seatOrder(assignedPlayerId)}`,
              text: typeof data.text === 'string' ? data.text.trim() : '',
              emoji: typeof data.emoji === 'string' ? data.emoji.trim() || null : null,
              display,
              timestamp: Date.now(),
            };
            showChatBubble(bubble);
            broadcastToGuests({ type: 'chat', bubble }, assignedPlayerId);
            break;
          }
          case 'guest_leaving':
            if (assignedPlayerId) {
              handleHostGuestDisconnect(assignedPlayerId, incomingConn, true);
            }
            break;
          default:
            break;
        }
      });

      incomingConn.on('close', () => {
        if (assignedPlayerId) {
          handleHostGuestDisconnect(assignedPlayerId, incomingConn, false);
        }
      });

      incomingConn.on('error', () => {
        if (assignedPlayerId) {
          handleHostGuestDisconnect(assignedPlayerId, incomingConn, false);
        }
      });
    },
    [
      attachGuestConnectionOnHost,
      broadcastToGuests,
      handleHostGuestDisconnect,
      sendSanitizedStateToGuest,
      showChatBubble,
    ]
  );

  // --- Guest-side connection & reconnection handlers ---

  const scheduleGuestReconnect = useCallback(() => {
    if (leavingIntentionallyRef.current || hostClosedIntentionallyRef.current) return;
    if (roleRef.current !== 'guest' || !roomCodeRef.current) return;

    const attemptIdx = reconnectAttemptsRef.current;
    if (attemptIdx >= GUEST_RECONNECT_DELAYS_MS.length) {
      const lostErr = createMultiplayerError(
        MULTIPLAYER_ERROR_CODES.HOST_DISCONNECTED,
        'Lost connection to the host.'
      );
      setError(lostErr);
      teardownSession({ notifyPeers: false, resetState: true, clearStoredSession: false, preserveError: true });
      return;
    }

    reconnectAttemptsRef.current = attemptIdx + 1;
    setConnectionStatus('reconnecting');
    setPingMs(null);
    stopGuestHeartbeat();

    if (guestHandleRef.current) {
      guestHandleRef.current.destroy();
      guestHandleRef.current = null;
    }

    clearReconnectTimer();
    const delay = GUEST_RECONNECT_DELAYS_MS[attemptIdx];
    reconnectTimerRef.current = setTimeout(() => {
      reconnectTimerRef.current = null;
      connectGuestInternalRef.current?.({
        targetRoomCode: roomCodeRef.current,
        guestName: playerNameRef.current,
        token: sessionTokenRef.current,
        isReconnectAttempt: true,
      });
    }, delay);
  }, [clearReconnectTimer, stopGuestHeartbeat, teardownSession]);

  const connectGuestInternal = useCallback(
    ({ targetRoomCode, guestName, token, isReconnectAttempt }) => {
      const handle = createGuestPeer({
        roomCode: targetRoomCode,
        playerName: guestName,
        sessionToken: token,
        timeoutMs: joinTimeoutMs,
        onOpen: ({ conn, roomCode: normalized }) => {
          roomCodeRef.current = normalized;
          setRoomCode(normalized);
          safeSend(conn, {
            type: isReconnectAttempt ? 'reconnect' : 'hello',
            name: guestName,
            sessionToken: token,
          });
        },
        onData: (data) => {
          if (!data || typeof data !== 'object') return;
          guestHeartbeatRef.current?.recordActivity();

          switch (data.type) {
            case 'welcome': {
              reconnectAttemptsRef.current = 0;
              const assignedId = data.playerId || 'p2';
              const confirmedToken = data.sessionToken || token;
              const confirmedCode = data.roomCode || targetRoomCode;

              myPlayerIdRef.current = assignedId;
              sessionTokenRef.current = confirmedToken;
              roomCodeRef.current = confirmedCode;
              inGameRef.current = Boolean(data.inGame);

              setMyPlayerId(assignedId);
              setRoomCode(confirmedCode);
              setError(null);
              setConnectionStatus(data.inGame ? 'connected' : 'waiting');

              saveSessionInfo(confirmedCode, {
                sessionToken: confirmedToken,
                playerId: assignedId,
                playerName: guestName,
                role: 'guest',
              });

              if (Array.isArray(data.lobbyPlayers)) {
                commitLobbyState(
                  data.lobbyPlayers,
                  data.lobbySettings || lobbySettingsRef.current,
                  false
                );
              }

              // Start heartbeat monitor to host
              stopGuestHeartbeat();
              const monitor = createHeartbeatMonitor({
                sendPing: (pingMsg) => handle.send(pingMsg),
                onPong: (rtt) => setPingMs(rtt),
                onTimeout: () => {
                  if (inGameRef.current) {
                    scheduleGuestReconnect();
                  } else {
                    const timeoutErr = createMultiplayerError(
                      MULTIPLAYER_ERROR_CODES.HOST_DISCONNECTED,
                      'Host stopped responding.'
                    );
                    setError(timeoutErr);
                    teardownSession({
                      notifyPeers: false,
                      resetState: true,
                      clearStoredSession: true,
                      preserveError: true,
                    });
                  }
                },
                intervalMs: heartbeatIntervalMs,
                timeoutMs: heartbeatTimeoutMs,
              });
              guestHeartbeatRef.current = monitor;
              monitor.start();
              break;
            }
            case 'lobby_update': {
              if (Array.isArray(data.lobbyPlayers)) {
                commitLobbyState(
                  data.lobbyPlayers,
                  data.lobbySettings || lobbySettingsRef.current,
                  false
                );
              }
              break;
            }
            case 'game_start': {
              inGameRef.current = true;
              lastStateVersionRef.current = 0;
              setConnectionStatus('connected');
              setDisconnectedPlayers([]);
              if (Array.isArray(data.lobbyPlayers)) {
                commitLobbyState(
                  data.lobbyPlayers,
                  data.lobbySettings || lobbySettingsRef.current,
                  false
                );
              }
              callbacksRef.current.onGameStart?.({
                lobbyPlayers: data.lobbyPlayers || lobbyPlayersRef.current,
                lobbySettings: data.lobbySettings || lobbySettingsRef.current,
              });
              break;
            }
            case 'sync_state': {
              const version = typeof data.stateVersion === 'number' ? data.stateVersion : 0;
              const isFullSync = Boolean(data.fullSync);

              // Deduplicate stale/out-of-order packets unless explicit fullSync
              if (!isFullSync && version > 0 && version <= lastStateVersionRef.current) {
                break;
              }

              // Request a full resync if a stateVersion gap is detected
              if (
                !isFullSync &&
                lastStateVersionRef.current > 0 &&
                version > lastStateVersionRef.current + 1
              ) {
                handle.send({
                  type: 'request_sync',
                  lastVersion: lastStateVersionRef.current,
                  receivedVersion: version,
                });
              }

              if (data.state != null) {
                if (version > 0) {
                  lastStateVersionRef.current = version;
                }
                inGameRef.current = true;
                setConnectionStatus('connected');
                callbacksRef.current.onStateSync?.(data.state, {
                  stateVersion: version,
                  fullSync: isFullSync,
                });
              }
              break;
            }
            case 'ping':
              handle.send({ type: 'pong', id: data.id, ts: data.ts });
              break;
            case 'pong':
              guestHeartbeatRef.current?.handlePong(data);
              break;
            case 'chat':
              if (data.bubble) {
                showChatBubble(data.bubble);
              }
              break;
            case 'player_reconnecting': {
              const pid = data.playerId;
              if (!pid) break;
              const graceEndsAt = data.graceEndsAt || Date.now() + gracePeriodMs;
              const remainingSeconds = Math.max(
                0,
                Math.ceil((graceEndsAt - Date.now()) / 1000)
              );
              setDisconnectedPlayers((prev) => [
                ...prev.filter((p) => p.id !== pid),
                {
                  id: pid,
                  playerId: pid,
                  name: data.name || `Player ${seatOrder(pid)}`,
                  disconnectedAt: data.disconnectedAt || Date.now(),
                  graceEndsAt,
                  remainingSeconds,
                },
              ]);
              callbacksRef.current.onPlayerDisconnected?.(pid, {
                name: data.name,
                disconnectedAt: data.disconnectedAt,
                graceEndsAt,
              });
              break;
            }
            case 'player_reconnected': {
              const pid = data.playerId;
              if (pid) {
                setDisconnectedPlayers((prev) => prev.filter((p) => p.id !== pid));
                if (Array.isArray(data.lobbyPlayers)) {
                  commitLobbyState(data.lobbyPlayers, lobbySettingsRef.current, false);
                }
                const seat = lobbyPlayersRef.current.find((p) => p.id === pid);
                callbacksRef.current.onPlayerReconnected?.(pid, seat);
              }
              break;
            }
            case 'player_bot_takeover': {
              const pid = data.playerId;
              if (pid) {
                setDisconnectedPlayers((prev) => prev.filter((p) => p.id !== pid));
                if (Array.isArray(data.lobbyPlayers)) {
                  commitLobbyState(data.lobbyPlayers, lobbySettingsRef.current, false);
                }
                const seat = lobbyPlayersRef.current.find((p) => p.id === pid);
                callbacksRef.current.onPlayerBotTakeover?.(pid, seat);
              }
              break;
            }
            case 'host_leaving': {
              hostClosedIntentionallyRef.current = true;
              const hostErr = createMultiplayerError(
                MULTIPLAYER_ERROR_CODES.HOST_DISCONNECTED,
                'The host has closed the room.'
              );
              setError(hostErr);
              teardownSession({
                notifyPeers: false,
                resetState: true,
                clearStoredSession: true,
                preserveError: true,
              });
              break;
            }
            case 'error': {
              hostClosedIntentionallyRef.current = true;
              const structured =
                data.error && typeof data.error === 'object'
                  ? data.error
                  : createMultiplayerError(
                      MULTIPLAYER_ERROR_CODES.NETWORK,
                      data.message || 'Rejected by host.'
                    );
              setError(structured);
              teardownSession({
                notifyPeers: false,
                resetState: true,
                clearStoredSession: true,
                preserveError: true,
              });
              break;
            }
            default:
              break;
          }
        },
        onClose: () => {
          if (leavingIntentionallyRef.current || hostClosedIntentionallyRef.current) return;
          if (inGameRef.current) {
            scheduleGuestReconnect();
          } else {
            const hostErr = createMultiplayerError(
              MULTIPLAYER_ERROR_CODES.HOST_DISCONNECTED,
              'Connection to the host was closed.'
            );
            setError(hostErr);
            teardownSession({
              notifyPeers: false,
              resetState: true,
              clearStoredSession: true,
              preserveError: true,
            });
          }
        },
        onError: (structuredErr) => {
          if (leavingIntentionallyRef.current || hostClosedIntentionallyRef.current) return;

          if (
            isReconnectAttempt &&
            inGameRef.current &&
            structuredErr.code !== MULTIPLAYER_ERROR_CODES.ROOM_FULL &&
            structuredErr.code !== MULTIPLAYER_ERROR_CODES.INVALID_CODE
          ) {
            scheduleGuestReconnect();
            return;
          }

          setError(structuredErr);
          teardownSession({
            notifyPeers: false,
            resetState: true,
            clearStoredSession: false,
            preserveError: true,
          });
          setConnectionStatus('error');
        },
      });

      guestHandleRef.current = handle;
    },
    [
      commitLobbyState,
      gracePeriodMs,
      heartbeatIntervalMs,
      heartbeatTimeoutMs,
      joinTimeoutMs,
      scheduleGuestReconnect,
      showChatBubble,
      stopGuestHeartbeat,
      teardownSession,
    ]
  );

  useEffect(() => {
    connectGuestInternalRef.current = connectGuestInternal;
  }, [connectGuestInternal]);

  // Tick remainingSeconds down once per second whenever any player is in disconnect grace period
  const hasDisconnectedPlayers = disconnectedPlayers.length > 0;
  useEffect(() => {
    if (!hasDisconnectedPlayers) return undefined;
    const id = setInterval(() => {
      const now = Date.now();
      setDisconnectedPlayers((prev) =>
        prev.map((entry) => ({
          ...entry,
          remainingSeconds: Math.max(0, Math.ceil((entry.graceEndsAt - now) / 1000)),
        }))
      );
    }, 1000);
    return () => clearInterval(id);
  }, [hasDisconnectedPlayers]);

  // Clean up all PeerJS connections & timers on unmount and tab close/unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      teardownSession({ notifyPeers: true, resetState: false, clearStoredSession: false });
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', handleBeforeUnload);
      window.addEventListener('pagehide', handleBeforeUnload);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', handleBeforeUnload);
        window.removeEventListener('pagehide', handleBeforeUnload);
      }
      teardownSession({ notifyPeers: true, resetState: false, clearStoredSession: false });
    };
  }, [teardownSession]);

  // --- Public Hook API ---

  const clearError = useCallback(() => {
    setError(null);
    setConnectionStatus((prev) => (prev === 'error' ? 'disconnected' : prev));
  }, []);

  const leaveRoom = useCallback(() => {
    teardownSession({ notifyPeers: true, resetState: true, clearStoredSession: true });
  }, [teardownSession]);

  const hostRoom = useCallback(
    (params = {}) => {
      const { playerName = 'Player 1', settings = {} } = params || {};
      teardownSession({ notifyPeers: true, resetState: true, clearStoredSession: false });

      leavingIntentionallyRef.current = false;
      const cleanName = (playerName || '').trim() || 'Player 1';
      const mergedSettings = {
        ...DEFAULT_LOBBY_SETTINGS,
        ...lobbySettingsRef.current,
        ...(settings || {}),
      };
      mergedSettings.numPlayers = clampNumPlayers(mergedSettings.numPlayers, 2);

      roleRef.current = 'host';
      myPlayerIdRef.current = 'p1';
      playerNameRef.current = cleanName;
      inGameRef.current = false;

      setRole('host');
      setMyPlayerId('p1');
      setError(null);
      setConnectionStatus('connecting');

      const hostSeat = {
        id: 'p1',
        name: cleanName,
        isHost: true,
        isBot: false,
        connected: true,
        reconnecting: false,
      };
      commitLobbyState([hostSeat], mergedSettings, false);

      const handle = createHostPeer({
        maxRetries: DEFAULT_MAX_HOST_RETRIES,
        onOpen: ({ roomCode: assignedCode }) => {
          roomCodeRef.current = assignedCode;
          setRoomCode(assignedCode);
          setConnectionStatus('waiting');
          setError(null);
        },
        onConnection: handleHostIncomingConnection,
        onError: (structuredErr) => {
          setError(structuredErr);
          if (!roomCodeRef.current) {
            teardownSession({
              notifyPeers: false,
              resetState: true,
              clearStoredSession: false,
              preserveError: true,
            });
            setConnectionStatus('error');
          }
        },
      });

      hostHandleRef.current = handle;
    },
    [commitLobbyState, handleHostIncomingConnection, teardownSession]
  );

  const joinRoom = useCallback(
    (params = {}) => {
      const { roomCode: rawCode = '', playerName = 'Guest' } = params || {};
      const normalized = normalizeRoomCode(rawCode);

      if (!isValidRoomCode(normalized)) {
        setError(
          createMultiplayerError(
            MULTIPLAYER_ERROR_CODES.INVALID_CODE,
            'Please enter a valid 6-character room code (letters & numbers, no 0/O/1/I).'
          )
        );
        setConnectionStatus('error');
        return;
      }

      teardownSession({ notifyPeers: true, resetState: true, clearStoredSession: false });

      leavingIntentionallyRef.current = false;
      hostClosedIntentionallyRef.current = false;

      const cleanName = (playerName || '').trim() || 'Guest';
      const existingSession = loadSessionInfo(normalized);
      const token = existingSession?.sessionToken || generateSessionToken();

      roleRef.current = 'guest';
      roomCodeRef.current = normalized;
      playerNameRef.current = cleanName;
      sessionTokenRef.current = token;
      inGameRef.current = false;
      reconnectAttemptsRef.current = 0;

      setRole('guest');
      setRoomCode(normalized);
      setError(null);
      setConnectionStatus('connecting');

      connectGuestInternal({
        targetRoomCode: normalized,
        guestName: cleanName,
        token,
        isReconnectAttempt: Boolean(existingSession?.sessionToken),
      });
    },
    [connectGuestInternal, teardownSession]
  );

  const updateLobbySettings = useCallback(
    (partial = {}) => {
      if (roleRef.current !== 'host' || !partial || typeof partial !== 'object') return;

      const humanCount = lobbyPlayersRef.current.filter((p) => !p.isBot).length;
      const nextSettings = {
        ...lobbySettingsRef.current,
        ...partial,
      };
      nextSettings.numPlayers = clampNumPlayers(
        nextSettings.numPlayers,
        Math.max(2, humanCount)
      );

      // Prune bot seats that exceed the updated numPlayers cap
      const nextPlayers = lobbyPlayersRef.current.filter(
        (p) => !p.isBot || seatOrder(p.id) <= nextSettings.numPlayers
      );

      commitLobbyState(nextPlayers, nextSettings, true);
    },
    [commitLobbyState]
  );

  const fillEmptyWithBots = useCallback(() => {
    if (roleRef.current !== 'host') return lobbyPlayersRef.current;

    const maxPlayers = lobbySettingsRef.current.numPlayers;
    const occupied = new Set(lobbyPlayersRef.current.map((p) => p.id));
    const additions = [];

    for (let i = 2; i <= maxPlayers; i++) {
      const seatId = `p${i}`;
      if (!occupied.has(seatId)) {
        additions.push({
          id: seatId,
          name: BOT_NAMES[i - 2] || `AI Bot ${i}`,
          isHost: false,
          isBot: true,
          connected: true,
          reconnecting: false,
        });
      }
    }

    if (additions.length === 0) return lobbyPlayersRef.current;

    const nextPlayers = sortRoster([...lobbyPlayersRef.current, ...additions]);
    commitLobbyState(nextPlayers, lobbySettingsRef.current, true);
    return nextPlayers;
  }, [commitLobbyState]);

  const broadcastSanitizedState = useCallback((rawState, sanitizeFn) => {
    if (roleRef.current !== 'host' || rawState == null) return;

    stateVersionRef.current += 1;
    lastRawStateRef.current = rawState;
    lastSanitizeFnRef.current = typeof sanitizeFn === 'function' ? sanitizeFn : null;

    const version = stateVersionRef.current;
    Object.entries(guestConnsRef.current).forEach(([playerId, conn]) => {
      if (!conn || !conn.open) return;
      const sanitized =
        typeof sanitizeFn === 'function' ? sanitizeFn(rawState, playerId) : rawState;
      safeSend(conn, {
        type: 'sync_state',
        state: sanitized,
        stateVersion: version,
        fullSync: false,
      });
    });
  }, []);

  const startMultiplayerGame = useCallback(
    (initialRawState = null, sanitizeFn = null) => {
      if (roleRef.current !== 'host') return null;

      inGameRef.current = true;
      stateVersionRef.current = 0;
      setConnectionStatus('connected');
      setDisconnectedPlayers([]);

      const currentPlayers = lobbyPlayersRef.current;
      const currentSettings = lobbySettingsRef.current;

      broadcastToGuests({
        type: 'game_start',
        lobbyPlayers: currentPlayers,
        lobbySettings: currentSettings,
      });

      if (initialRawState != null) {
        broadcastSanitizedState(initialRawState, sanitizeFn);
      }

      const playerNames = {};
      const botIds = [];
      currentPlayers.forEach((p) => {
        playerNames[p.id] = p.name;
        if (p.isBot) botIds.push(p.id);
      });

      const summary = {
        lobbyPlayers: currentPlayers,
        lobbySettings: currentSettings,
        playerNames,
        botIds,
      };
      callbacksRef.current.onGameStart?.(summary);
      return summary;
    },
    [broadcastSanitizedState, broadcastToGuests]
  );

  const sendAction = useCallback((action) => {
    if (!action) return false;
    if (roleRef.current === 'guest') {
      return Boolean(guestHandleRef.current?.send({ type: 'action', action }));
    }
    if (roleRef.current === 'host') {
      callbacksRef.current.onHostAction?.(myPlayerIdRef.current, action);
      return true;
    }
    return false;
  }, []);

  const requestSync = useCallback(() => {
    if (roleRef.current !== 'guest' || !guestHandleRef.current) return false;
    return guestHandleRef.current.send({
      type: 'request_sync',
      lastVersion: lastStateVersionRef.current,
    });
  }, []);

  const sendChat = useCallback(
    (text = '', emoji = null) => {
      const display = formatChatDisplay(text, emoji);
      if (!display) return false;

      const senderId = myPlayerIdRef.current;
      const seat = lobbyPlayersRef.current.find((p) => p.id === senderId);
      const senderName = seat?.name || playerNameRef.current || `Player ${seatOrder(senderId)}`;

      chatSeqRef.current += 1;
      const bubble = {
        id: `${senderId}_${Date.now()}_${chatSeqRef.current}`,
        senderId,
        senderName,
        text: typeof text === 'string' ? text.trim() : '',
        emoji: typeof emoji === 'string' ? emoji.trim() || null : null,
        display,
        timestamp: Date.now(),
      };

      showChatBubble(bubble);

      if (roleRef.current === 'host') {
        broadcastToGuests({ type: 'chat', bubble });
        return true;
      }
      if (roleRef.current === 'guest' && guestHandleRef.current) {
        return guestHandleRef.current.send({
          type: 'chat',
          id: bubble.id,
          text: bubble.text,
          emoji: bubble.emoji,
        });
      }
      return true;
    },
    [broadcastToGuests, showChatBubble]
  );

  return {
    role,
    myPlayerId,
    roomCode,
    connectionStatus,
    error,
    pingMs,
    lobbyPlayers,
    lobbySettings,
    disconnectedPlayers,
    chatBubbles,
    hostRoom,
    joinRoom,
    leaveRoom,
    updateLobbySettings,
    fillEmptyWithBots,
    startMultiplayerGame,
    sendAction,
    broadcastSanitizedState,
    sendChat,
    clearError,
    requestSync,
  };
}

export default useMultiplayer;
