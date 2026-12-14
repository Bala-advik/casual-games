import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { generatePuzzle } from '../../../sudoku/generator';
import {
  DEFAULT_HEARTBEAT_INTERVAL_MS,
  DEFAULT_HEARTBEAT_TIMEOUT_MS,
  DEFAULT_JOIN_TIMEOUT_MS,
  MULTIPLAYER_ERROR_CODES,
  buildSudokuInviteUrl,
  createGuestPeer,
  createHeartbeatMonitor,
  createHostPeer,
  createMultiplayerError,
  extractRoomCodeFromSearch,
  isValidRoomCode,
  normalizeRoomCode,
  safeCloseConnection,
  safeSend,
} from '../../../sudoku/multiplayer';

const DEFAULT_SETTINGS = Object.freeze({
  mode: 'classic',
  size: 9,
  difficulty: 'easy',
});

const EMPTY_PROGRESS = Object.freeze({
  filledCount: 0,
  totalEmpty: 0,
  percent: 0,
  mistakes: 0,
  elapsedSec: 0,
});

function sanitizeSettings(raw) {
  const mode = ['classic', 'irregular', 'icebreaker', 'mini'].includes(raw?.mode)
    ? raw.mode
    : 'classic';
  const size =
    mode === 'mini'
      ? raw?.size === 6
        ? 6
        : 4
      : 9;
  const difficulty = ['easy', 'medium', 'hard', 'expert'].includes(raw?.difficulty)
    ? raw.difficulty
    : 'easy';
  return { mode, size, difficulty };
}

export function cleanRoomQueryParam() {
  if (typeof window === 'undefined' || !window.location || !window.history?.replaceState) {
    return;
  }
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('room')) return;
    url.searchParams.delete('room');
    const nextSearch = url.searchParams.toString();
    const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`;
    window.history.replaceState(window.history.state, '', nextUrl);
  } catch {
    // ignore URL rewrite errors
  }
}

export function useSudokuMultiplayer({ onMatchStart } = {}) {
  const [initialInviteCode] = useState(() => extractRoomCodeFromSearch());

  const [role, setRole] = useState('none'); // 'none' | 'host' | 'guest'
  const [status, setStatus] = useState('idle'); // 'idle' | 'hosting' | 'joining' | 'lobby' | 'playing' | 'finished' | 'error'
  const [roomCode, setRoomCode] = useState('');
  const [playerName, setPlayerName] = useState('Player 1');
  const [opponentName, setOpponentName] = useState('');
  const [opponentConnected, setOpponentConnected] = useState(false);
  const [pingMs, setPingMs] = useState(null);
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS }));
  const [opponentProgress, setOpponentProgress] = useState(() => ({ ...EMPTY_PROGRESS }));
  const [duelResult, setDuelResult] = useState(null);
  const [myRematchReady, setMyRematchReady] = useState(false);
  const [opponentRematchReady, setOpponentRematchReady] = useState(false);
  const [error, setError] = useState(null);

  // Refs to prevent stale closures inside PeerJS listeners
  const onMatchStartRef = useRef(onMatchStart);
  useEffect(() => {
    onMatchStartRef.current = onMatchStart;
  }, [onMatchStart]);

  const roleRef = useRef('none');
  const statusRef = useRef('idle');
  const roomCodeRef = useRef('');
  const playerNameRef = useRef('Player 1');
  const opponentNameRef = useRef('');
  const settingsRef = useRef({ ...DEFAULT_SETTINGS });
  const myProgressRef = useRef({ ...EMPTY_PROGRESS });
  const opponentProgressRef = useRef({ ...EMPTY_PROGRESS });
  const myRematchRef = useRef(false);
  const opponentRematchRef = useRef(false);
  const matchIdRef = useRef(0);

  const hostHandleRef = useRef(null);
  const guestHandleRef = useRef(null);
  const activeConnRef = useRef(null);
  const heartbeatRef = useRef(null);
  const leavingIntentionallyRef = useRef(false);

  const setStatusSynced = useCallback((nextStatus) => {
    statusRef.current = nextStatus;
    setStatus(nextStatus);
  }, []);

  const stopHeartbeat = useCallback(() => {
    if (heartbeatRef.current) {
      heartbeatRef.current.stop();
      heartbeatRef.current = null;
    }
  }, []);

  const sendToPeer = useCallback((payload) => {
    if (roleRef.current === 'host') {
      return safeSend(activeConnRef.current, payload);
    }
    if (roleRef.current === 'guest' && guestHandleRef.current) {
      return guestHandleRef.current.send(payload);
    }
    return false;
  }, []);

  const teardown = useCallback(
    ({ notifyPeer = false, resetState = true, preserveError = false } = {}) => {
      leavingIntentionallyRef.current = true;
      stopHeartbeat();

      if (notifyPeer) {
        sendToPeer({ type: 'leave' });
      }

      if (activeConnRef.current) {
        safeCloseConnection(activeConnRef.current);
        activeConnRef.current = null;
      }

      if (hostHandleRef.current) {
        hostHandleRef.current.destroy();
        hostHandleRef.current = null;
      }

      if (guestHandleRef.current) {
        guestHandleRef.current.destroy();
        guestHandleRef.current = null;
      }

      roleRef.current = 'none';
      roomCodeRef.current = '';
      opponentNameRef.current = '';
      myProgressRef.current = { ...EMPTY_PROGRESS };
      opponentProgressRef.current = { ...EMPTY_PROGRESS };
      myRematchRef.current = false;
      opponentRematchRef.current = false;

      if (resetState) {
        setRole('none');
        setStatusSynced(preserveError ? 'error' : 'idle');
        setRoomCode('');
        setOpponentName('');
        setOpponentConnected(false);
        setPingMs(null);
        setOpponentProgress({ ...EMPTY_PROGRESS });
        setDuelResult(null);
        setMyRematchReady(false);
        setOpponentRematchReady(false);
        if (!preserveError) {
          setError(null);
        }
      }
    },
    [sendToPeer, setStatusSynced, stopHeartbeat]
  );

  // Clean up PeerJS resources on unmount
  useEffect(() => {
    return () => {
      teardown({ notifyPeer: true, resetState: false });
    };
  }, [teardown]);

  const launchHostMatch = useCallback(() => {
    if (roleRef.current !== 'host' || !activeConnRef.current?.open) return;

    const currentSettings = sanitizeSettings(settingsRef.current);
    const puzzleData = generatePuzzle({
      mode: currentSettings.mode,
      size: currentSettings.size,
      difficulty: currentSettings.difficulty,
    });

    matchIdRef.current += 1;
    const nextMatchId = matchIdRef.current;

    myProgressRef.current = { ...EMPTY_PROGRESS };
    opponentProgressRef.current = { ...EMPTY_PROGRESS };
    myRematchRef.current = false;
    opponentRematchRef.current = false;

    setOpponentProgress({ ...EMPTY_PROGRESS });
    setDuelResult(null);
    setMyRematchReady(false);
    setOpponentRematchReady(false);
    setStatusSynced('playing');

    safeSend(activeConnRef.current, {
      type: 'start_match',
      puzzleData,
      settings: currentSettings,
      matchId: nextMatchId,
    });

    onMatchStartRef.current?.(puzzleData, currentSettings);
  }, [setStatusSynced]);

  const handlePeerDisconnect = useCallback(
    (intentionalLeave = false) => {
      if (leavingIntentionallyRef.current) return;

      stopHeartbeat();
      if (activeConnRef.current) {
        safeCloseConnection(activeConnRef.current);
        activeConnRef.current = null;
      }

      setOpponentConnected(false);
      setPingMs(null);
      opponentRematchRef.current = false;
      setOpponentRematchReady(false);

      const curStatus = statusRef.current;
      const curRole = roleRef.current;

      if (curStatus === 'playing') {
        const result = {
          winner: 'me',
          reason: intentionalLeave ? 'opponent-forfeit' : 'opponent-disconnected',
          myStats: { ...myProgressRef.current },
          opponentStats: { ...opponentProgressRef.current },
        };
        setDuelResult(result);
        setStatusSynced('finished');
        return;
      }

      if (curStatus === 'finished') {
        return;
      }

      if (curRole === 'host') {
        // Opponent left lobby: keep host room open for another challenger
        opponentNameRef.current = '';
        setOpponentName('');
        setStatusSynced('hosting');
        return;
      }

      // Guest lost connection to host before match started
      const discErr = createMultiplayerError(
        MULTIPLAYER_ERROR_CODES.OPPONENT_DISCONNECTED,
        intentionalLeave ? 'Host closed the room.' : 'Lost connection to the host.'
      );
      setError(discErr);
      teardown({ notifyPeer: false, resetState: true, preserveError: true });
    },
    [setStatusSynced, stopHeartbeat, teardown]
  );

  const startHeartbeatForConn = useCallback(
    (conn) => {
      stopHeartbeat();
      const monitor = createHeartbeatMonitor({
        sendPing: (pingMsg) => safeSend(conn, pingMsg),
        onPong: (rtt) => setPingMs(rtt),
        onTimeout: () => handlePeerDisconnect(false),
        intervalMs: DEFAULT_HEARTBEAT_INTERVAL_MS,
        timeoutMs: DEFAULT_HEARTBEAT_TIMEOUT_MS,
      });
      heartbeatRef.current = monitor;
      monitor.start();
    },
    [handlePeerDisconnect, stopHeartbeat]
  );

  const handleIncomingMessage = useCallback(
    (data, conn) => {
      if (!data || typeof data !== 'object') return;

      heartbeatRef.current?.recordActivity();

      switch (data.type) {
        case 'ping':
          safeSend(conn, { type: 'pong', id: data.id, ts: data.ts });
          break;

        case 'pong':
          heartbeatRef.current?.handlePong(data);
          break;

        case 'error': {
          const mapped = createMultiplayerError(
            data.error?.code || MULTIPLAYER_ERROR_CODES.NETWORK,
            data.error?.message || 'Connection rejected by host.'
          );
          setError(mapped);
          teardown({ notifyPeer: false, resetState: true, preserveError: true });
          break;
        }

        case 'welcome': {
          if (roleRef.current !== 'guest') return;
          const hostName = (data.hostName || 'Host').trim() || 'Host';
          const syncedSettings = sanitizeSettings(data.settings);
          opponentNameRef.current = hostName;
          settingsRef.current = syncedSettings;
          setOpponentName(hostName);
          setOpponentConnected(true);
          setSettings(syncedSettings);
          setStatusSynced('lobby');
          startHeartbeatForConn(conn);
          break;
        }

        case 'settings': {
          if (roleRef.current !== 'guest') return;
          const syncedSettings = sanitizeSettings(data.settings);
          settingsRef.current = syncedSettings;
          setSettings(syncedSettings);
          break;
        }

        case 'start_match': {
          if (roleRef.current !== 'guest' || !data.puzzleData) return;
          const syncedSettings = sanitizeSettings(data.settings || data.puzzleData);
          settingsRef.current = syncedSettings;
          myProgressRef.current = { ...EMPTY_PROGRESS };
          opponentProgressRef.current = { ...EMPTY_PROGRESS };
          myRematchRef.current = false;
          opponentRematchRef.current = false;

          setSettings(syncedSettings);
          setOpponentProgress({ ...EMPTY_PROGRESS });
          setDuelResult(null);
          setMyRematchReady(false);
          setOpponentRematchReady(false);
          setStatusSynced('playing');

          onMatchStartRef.current?.(data.puzzleData, syncedSettings);
          break;
        }

        case 'progress': {
          const nextOpp = {
            filledCount: Number(data.filledCount) || 0,
            totalEmpty: Number(data.totalEmpty) || 0,
            percent: Math.max(0, Math.min(100, Number(data.percent) || 0)),
            mistakes: Number(data.mistakes) || 0,
            elapsedSec: Number(data.elapsedSec) || 0,
          };
          opponentProgressRef.current = nextOpp;
          setOpponentProgress(nextOpp);
          break;
        }

        case 'finish': {
          if (statusRef.current !== 'playing') return;
          const oppStats = {
            filledCount: Number(data.filledCount) || opponentProgressRef.current.filledCount,
            totalEmpty: Number(data.totalEmpty) || opponentProgressRef.current.totalEmpty,
            percent:
              typeof data.percent === 'number'
                ? Math.max(0, Math.min(100, data.percent))
                : opponentProgressRef.current.percent,
            mistakes: Number(data.mistakes) || 0,
            elapsedSec: Number(data.elapsedSec) || 0,
          };
          opponentProgressRef.current = oppStats;
          setOpponentProgress(oppStats);

          const oppWon = data.outcome === 'won';
          const reason = oppWon
            ? 'opponent-solved'
            : data.outcome === 'lost'
              ? 'opponent-out-of-moves'
              : 'opponent-forfeit';

          setDuelResult({
            winner: oppWon ? 'opponent' : 'me',
            reason,
            myStats: { ...myProgressRef.current },
            opponentStats: oppStats,
          });
          setStatusSynced('finished');
          break;
        }

        case 'rematch_request': {
          opponentRematchRef.current = true;
          setOpponentRematchReady(true);
          if (roleRef.current === 'host' && myRematchRef.current) {
            launchHostMatch();
          }
          break;
        }

        case 'leave':
          handlePeerDisconnect(true);
          break;

        default:
          break;
      }
    },
    [handlePeerDisconnect, launchHostMatch, setStatusSynced, startHeartbeatForConn, teardown]
  );

  const hostRoom = useCallback(
    ({ playerName: nameInput = 'Player 1', settings: initialSettings = null } = {}) => {
      teardown({ notifyPeer: true, resetState: true });
      leavingIntentionallyRef.current = false;

      const cleanName = (nameInput || 'Player 1').trim().slice(0, 20) || 'Player 1';
      const nextSettings = sanitizeSettings(initialSettings || settingsRef.current);

      roleRef.current = 'host';
      playerNameRef.current = cleanName;
      settingsRef.current = nextSettings;

      setRole('host');
      setPlayerName(cleanName);
      setSettings(nextSettings);
      setError(null);
      setStatusSynced('hosting');

      hostHandleRef.current = createHostPeer({
        onOpen: ({ roomCode: assignedCode }) => {
          roomCodeRef.current = assignedCode;
          setRoomCode(assignedCode);
          setStatusSynced('hosting');
        },
        onConnection: (incomingConn) => {
          // Enforce strict 1v1: reject a 3rd peer with room-full
          if (activeConnRef.current && activeConnRef.current.open) {
            const rejectPayload = {
              type: 'error',
              error: createMultiplayerError(
                MULTIPLAYER_ERROR_CODES.ROOM_FULL,
                'This 1v1 Sudoku duel room is already full.'
              ),
            };
            const sendReject = () => {
              safeSend(incomingConn, rejectPayload);
              setTimeout(() => safeCloseConnection(incomingConn), 200);
            };
            if (incomingConn.open) {
              sendReject();
            } else {
              incomingConn.on('open', sendReject);
            }
            return;
          }

          activeConnRef.current = incomingConn;
          let accepted = false;

          const acceptGuest = (guestRawName) => {
            if (accepted) return;
            accepted = true;
            const cleanGuest = (guestRawName || incomingConn.metadata?.name || 'Guest')
              .trim()
              .slice(0, 20) || 'Guest';

            opponentNameRef.current = cleanGuest;
            setOpponentName(cleanGuest);
            setOpponentConnected(true);
            setStatusSynced('lobby');
            startHeartbeatForConn(incomingConn);

            safeSend(incomingConn, {
              type: 'welcome',
              roomCode: roomCodeRef.current,
              hostName: playerNameRef.current,
              settings: settingsRef.current,
              status: 'lobby',
            });
          };

          incomingConn.on('data', (data) => {
            if (data?.type === 'hello') {
              acceptGuest(data.name);
              return;
            }
            handleIncomingMessage(data, incomingConn);
          });

          incomingConn.on('open', () => {
            if (incomingConn.metadata?.name && !accepted) {
              // Wait briefly for explicit hello, fallback to metadata
              setTimeout(() => {
                if (!accepted && activeConnRef.current === incomingConn && incomingConn.open) {
                  acceptGuest(incomingConn.metadata?.name);
                }
              }, 400);
            }
          });

          incomingConn.on('close', () => {
            if (activeConnRef.current === incomingConn) {
              handlePeerDisconnect(false);
            }
          });

          incomingConn.on('error', () => {
            if (activeConnRef.current === incomingConn) {
              handlePeerDisconnect(false);
            }
          });
        },
        onError: (mappedErr) => {
          setError(mappedErr);
          teardown({ notifyPeer: false, resetState: true, preserveError: true });
        },
      });
    },
    [handleIncomingMessage, handlePeerDisconnect, setStatusSynced, startHeartbeatForConn, teardown]
  );

  const joinRoom = useCallback(
    ({ roomCode: rawCode, playerName: nameInput = 'Player 2' } = {}) => {
      const normalized = normalizeRoomCode(rawCode);
      if (!isValidRoomCode(normalized)) {
        setError(
          createMultiplayerError(
            MULTIPLAYER_ERROR_CODES.INVALID_CODE,
            'Enter a valid 6-character room code or paste an invite link.'
          )
        );
        setStatusSynced('error');
        return;
      }

      teardown({ notifyPeer: true, resetState: true });
      leavingIntentionallyRef.current = false;

      const cleanName = (nameInput || 'Player 2').trim().slice(0, 20) || 'Player 2';

      roleRef.current = 'guest';
      roomCodeRef.current = normalized;
      playerNameRef.current = cleanName;

      setRole('guest');
      setRoomCode(normalized);
      setPlayerName(cleanName);
      setError(null);
      setStatusSynced('joining');

      guestHandleRef.current = createGuestPeer({
        roomCode: normalized,
        playerName: cleanName,
        timeoutMs: DEFAULT_JOIN_TIMEOUT_MS,
        onOpen: ({ conn }) => {
          activeConnRef.current = conn;
          safeSend(conn, { type: 'hello', name: cleanName });
        },
        onData: (data) => {
          handleIncomingMessage(data, activeConnRef.current);
        },
        onClose: () => {
          handlePeerDisconnect(false);
        },
        onError: (mappedErr) => {
          setError(mappedErr);
          teardown({ notifyPeer: false, resetState: true, preserveError: true });
        },
      });
    },
    [handleIncomingMessage, handlePeerDisconnect, setStatusSynced, teardown]
  );

  const updateSettings = useCallback((partial) => {
    if (roleRef.current !== 'host') return;
    const merged = sanitizeSettings({ ...settingsRef.current, ...partial });
    settingsRef.current = merged;
    setSettings(merged);
    if (activeConnRef.current?.open) {
      safeSend(activeConnRef.current, { type: 'settings', settings: merged });
    }
  }, []);

  const startMatch = useCallback(() => {
    launchHostMatch();
  }, [launchHostMatch]);

  const sendProgress = useCallback(
    ({ filledCount, totalEmpty, percent, mistakes, elapsedSec }) => {
      const stats = {
        filledCount: Number(filledCount) || 0,
        totalEmpty: Number(totalEmpty) || 0,
        percent: Math.max(0, Math.min(100, Number(percent) || 0)),
        mistakes: Number(mistakes) || 0,
        elapsedSec: Number(elapsedSec) || 0,
      };
      myProgressRef.current = stats;

      if (statusRef.current !== 'playing') return;
      sendToPeer({
        type: 'progress',
        ...stats,
      });
    },
    [sendToPeer]
  );

  const reportFinish = useCallback(
    (outcome, stats) => {
      if (statusRef.current !== 'playing') return;
      const finalStats = {
        filledCount: Number(stats?.filledCount) || myProgressRef.current.filledCount,
        totalEmpty: Number(stats?.totalEmpty) || myProgressRef.current.totalEmpty,
        percent:
          typeof stats?.percent === 'number'
            ? Math.max(0, Math.min(100, stats.percent))
            : myProgressRef.current.percent,
        mistakes: Number(stats?.mistakes) || 0,
        elapsedSec: Number(stats?.elapsedSec) || 0,
      };
      myProgressRef.current = finalStats;

      sendToPeer({
        type: 'finish',
        outcome,
        ...finalStats,
      });

      const iWon = outcome === 'won';
      const reason = iWon ? 'solved' : outcome === 'lost' ? 'out-of-moves' : 'forfeit';

      setDuelResult({
        winner: iWon ? 'me' : 'opponent',
        reason,
        myStats: finalStats,
        opponentStats: { ...opponentProgressRef.current },
      });
      setStatusSynced('finished');
    },
    [sendToPeer, setStatusSynced]
  );

  const requestRematch = useCallback(() => {
    if (statusRef.current !== 'finished' || !opponentConnected) return;
    myRematchRef.current = true;
    setMyRematchReady(true);
    sendToPeer({ type: 'rematch_request' });

    if (roleRef.current === 'host' && opponentRematchRef.current) {
      launchHostMatch();
    }
  }, [launchHostMatch, opponentConnected, sendToPeer]);

  const leaveRoom = useCallback(() => {
    teardown({ notifyPeer: true, resetState: true });
    cleanRoomQueryParam();
  }, [teardown]);

  const clearError = useCallback(() => {
    setError(null);
    if (statusRef.current === 'error') {
      setStatusSynced('idle');
    }
  }, [setStatusSynced]);

  const inviteUrl = useMemo(() => {
    return roomCode ? buildSudokuInviteUrl(roomCode) : '';
  }, [roomCode]);

  const isDuelActive = status === 'playing' || status === 'finished';

  return {
    role,
    status,
    roomCode,
    inviteUrl,
    playerName,
    opponentName,
    opponentConnected,
    pingMs,
    settings,
    opponentProgress,
    duelResult,
    myRematchReady,
    opponentRematchReady,
    error,
    initialInviteCode,
    isDuelActive,
    hostRoom,
    joinRoom,
    updateSettings,
    startMatch,
    sendProgress,
    reportFinish,
    requestRematch,
    leaveRoom,
    clearError,
    cleanRoomQueryParam,
  };
}
