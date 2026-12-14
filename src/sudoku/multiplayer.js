import * as PeerJS from 'peerjs';

const Peer = PeerJS.Peer || PeerJS.default?.Peer || PeerJS.default;

export const PEER_ID_PREFIX = 'sudoku1v1-';
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const DEFAULT_MAX_HOST_RETRIES = 3;
export const DEFAULT_JOIN_TIMEOUT_MS = 12000;
export const DEFAULT_HEARTBEAT_INTERVAL_MS = 5000;
export const DEFAULT_HEARTBEAT_TIMEOUT_MS = 15000;

const ROOM_CODE_REGEX = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

export const MULTIPLAYER_ERROR_CODES = Object.freeze({
  ROOM_NOT_FOUND: 'room-not-found',
  ROOM_FULL: 'room-full',
  TIMEOUT: 'timeout',
  NETWORK: 'network',
  OPPONENT_DISCONNECTED: 'opponent-disconnected',
  INVALID_CODE: 'invalid-code',
});

/**
 * Create a structured multiplayer error object.
 */
export function createMultiplayerError(code, message, details = null) {
  const err = {
    code: code || MULTIPLAYER_ERROR_CODES.NETWORK,
    message: message || 'Multiplayer connection error.',
  };
  if (details !== null && details !== undefined) {
    err.details = details;
  }
  return err;
}

/**
 * Map a PeerJS or generic error into a structured multiplayer error.
 */
export function mapPeerError(err) {
  if (
    err &&
    typeof err === 'object' &&
    typeof err.code === 'string' &&
    Object.values(MULTIPLAYER_ERROR_CODES).includes(err.code)
  ) {
    return createMultiplayerError(err.code, err.message);
  }

  const type = err?.type || '';
  switch (type) {
    case 'peer-unavailable':
      return createMultiplayerError(
        MULTIPLAYER_ERROR_CODES.ROOM_NOT_FOUND,
        'Room not found. Double-check the 6-character code and make sure the host is online.'
      );
    case 'invalid-id':
    case 'invalid-key':
      return createMultiplayerError(
        MULTIPLAYER_ERROR_CODES.INVALID_CODE,
        'Invalid room code format.'
      );
    case 'unavailable-id':
      return createMultiplayerError(
        MULTIPLAYER_ERROR_CODES.NETWORK,
        'Room code is already in use. Please try creating a room again.'
      );
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
    case 'disconnected':
    case 'webrtc':
      return createMultiplayerError(
        MULTIPLAYER_ERROR_CODES.NETWORK,
        err?.message || 'Network connection to the signaling server failed.'
      );
    default:
      return createMultiplayerError(
        MULTIPLAYER_ERROR_CODES.NETWORK,
        err?.message || 'Unable to establish a multiplayer connection.'
      );
  }
}

/**
 * Generate a 6-char room code using unambiguous uppercase alphanumerics (excluding 0/O/1/I).
 * Accepts an optional randomFn () => [0, 1) for deterministic testing.
 */
export function generateRoomCode(length = ROOM_CODE_LENGTH, randomFn = null) {
  const targetLen = Number.isInteger(length) && length > 0 ? length : ROOM_CODE_LENGTH;
  const alphabetLen = ROOM_CODE_ALPHABET.length;
  let result = '';

  if (typeof randomFn === 'function') {
    for (let i = 0; i < targetLen; i += 1) {
      const r = Math.abs(Number(randomFn())) % 1;
      const idx = Math.min(alphabetLen - 1, Math.floor(r * alphabetLen));
      result += ROOM_CODE_ALPHABET[idx];
    }
    return result;
  }

  if (
    typeof globalThis !== 'undefined' &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const bytes = new Uint8Array(targetLen);
    globalThis.crypto.getRandomValues(bytes);
    for (let i = 0; i < targetLen; i += 1) {
      result += ROOM_CODE_ALPHABET[bytes[i] % alphabetLen];
    }
    return result;
  }

  for (let i = 0; i < targetLen; i += 1) {
    const idx = Math.floor(Math.random() * alphabetLen);
    result += ROOM_CODE_ALPHABET[idx];
  }
  return result;
}

/**
 * Normalize a user-entered room code, pasted full peer ID (`sudoku1v1-XXXXXX`),
 * or pasted invite link (`...?room=XXXXXX#sudoku`) into a clean uppercase string.
 */
export function normalizeRoomCode(input) {
  if (typeof input !== 'string') return '';
  let raw = input.trim();
  if (!raw) return '';

  const queryMatch = raw.match(/[?&]room=([^&#]+)/i);
  if (queryMatch && queryMatch[1]) {
    try {
      raw = decodeURIComponent(queryMatch[1]).trim();
    } catch {
      raw = queryMatch[1].trim();
    }
  }

  if (raw.toLowerCase().startsWith(PEER_ID_PREFIX)) {
    raw = raw.slice(PEER_ID_PREFIX.length);
  }

  return raw.replace(/[\s-]+/g, '').toUpperCase();
}

/**
 * Validate whether a raw or normalized room code is a valid 6-char unambiguous code.
 */
export function isValidRoomCode(input) {
  const normalized = normalizeRoomCode(input);
  return ROOM_CODE_REGEX.test(normalized);
}

/**
 * Convert a room code (or full `sudoku1v1-<CODE>` string) into a PeerJS peer ID.
 * Returns null if invalid.
 */
export function roomCodeToPeerId(input) {
  const normalized = normalizeRoomCode(input);
  if (!ROOM_CODE_REGEX.test(normalized)) return null;
  return `${PEER_ID_PREFIX}${normalized}`;
}

/**
 * Extract a normalized 6-char room code from a PeerJS peer ID (`sudoku1v1-<CODE>`).
 */
export function peerIdToRoomCode(peerId) {
  if (typeof peerId !== 'string') return '';
  const trimmed = peerId.trim();
  if (!trimmed.toLowerCase().startsWith(PEER_ID_PREFIX)) return '';
  const normalized = normalizeRoomCode(trimmed);
  return ROOM_CODE_REGEX.test(normalized) ? normalized : '';
}

/**
 * Build a shareable Sudoku 1v1 invite URL:
 * `${origin}${pathname}?room=${code}#sudoku`
 */
export function buildSudokuInviteUrl(roomCode, origin = null, pathname = null) {
  const normalized = normalizeRoomCode(roomCode);
  if (!ROOM_CODE_REGEX.test(normalized)) return '';

  const resolvedOrigin =
    typeof origin === 'string'
      ? origin
      : typeof window !== 'undefined' && window.location
        ? window.location.origin
        : '';
  const resolvedPath =
    typeof pathname === 'string'
      ? pathname
      : typeof window !== 'undefined' && window.location
        ? window.location.pathname
        : '/';

  return `${resolvedOrigin}${resolvedPath}?room=${normalized}#sudoku`;
}

/**
 * Extract a valid room code from a URL search string (e.g. `?room=ABCDEF`).
 */
export function extractRoomCodeFromSearch(search = null) {
  const rawSearch =
    typeof search === 'string'
      ? search
      : typeof window !== 'undefined' && window.location
        ? window.location.search
        : '';
  if (!rawSearch) return '';

  const match = rawSearch.match(/[?&]room=([^&#]+)/i);
  if (!match || !match[1]) return '';

  let decoded;
  try {
    decoded = decodeURIComponent(match[1]);
  } catch {
    decoded = match[1];
  }
  const normalized = normalizeRoomCode(decoded);
  return ROOM_CODE_REGEX.test(normalized) ? normalized : '';
}

/**
 * Compute live duel progress metrics based on correctly filled empty cells.
 */
export function computeProgressMetrics(puzzle, board, solution) {
  if (!Array.isArray(puzzle) || !Array.isArray(board) || !Array.isArray(solution)) {
    return { filledCount: 0, totalEmpty: 0, percent: 0 };
  }

  const size = puzzle.length;
  let totalEmpty = 0;
  let filledCount = 0;

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if ((puzzle[r]?.[c] ?? 0) === 0) {
        totalEmpty += 1;
        const val = board[r]?.[c] ?? 0;
        if (val > 0 && val === solution[r]?.[c]) {
          filledCount += 1;
        }
      }
    }
  }

  const percent =
    totalEmpty === 0 ? 100 : Math.min(100, Math.round((filledCount / totalEmpty) * 100));

  return { filledCount, totalEmpty, percent };
}

/**
 * Create a heartbeat monitor (5s ping interval, 15s silence timeout by default).
 */
export function createHeartbeatMonitor({
  sendPing,
  onTimeout,
  onPong,
  intervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS,
  timeoutMs = DEFAULT_HEARTBEAT_TIMEOUT_MS,
  nowFn = () => Date.now(),
}) {
  let timerId = null;
  let running = false;
  let lastActivityAt = nowFn();
  let pingSeq = 0;
  let pendingPingId = null;
  let pendingPingSentAt = 0;

  const stop = () => {
    running = false;
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    pendingPingId = null;
    pendingPingSentAt = 0;
  };

  const recordActivity = () => {
    lastActivityAt = nowFn();
  };

  const handlePong = (msg) => {
    const now = nowFn();
    lastActivityAt = now;
    if (!msg) return null;

    let rtt = null;
    if (typeof msg.ts === 'number' && Number.isFinite(msg.ts)) {
      rtt = Math.max(0, Math.round(now - msg.ts));
    } else if (pendingPingId !== null && msg.id === pendingPingId && pendingPingSentAt > 0) {
      rtt = Math.max(0, Math.round(now - pendingPingSentAt));
    }

    if (msg.id === pendingPingId) {
      pendingPingId = null;
      pendingPingSentAt = 0;
    }

    if (rtt !== null && typeof onPong === 'function') {
      onPong(rtt);
    }
    return rtt;
  };

  const tick = () => {
    if (!running) return;
    const now = nowFn();
    if (now - lastActivityAt >= timeoutMs) {
      stop();
      if (typeof onTimeout === 'function') {
        onTimeout();
      }
      return;
    }

    pingSeq += 1;
    pendingPingId = pingSeq;
    pendingPingSentAt = now;
    if (typeof sendPing === 'function') {
      sendPing({ type: 'ping', id: pingSeq, ts: now });
    }
  };

  const start = () => {
    stop();
    running = true;
    lastActivityAt = nowFn();
    timerId = setInterval(tick, intervalMs);
  };

  return {
    start,
    stop,
    recordActivity,
    handlePong,
    isRunning: () => running,
  };
}

/**
 * Safely close a PeerJS DataConnection without throwing.
 */
export function safeCloseConnection(conn) {
  if (!conn) return;
  try {
    if (typeof conn.removeAllListeners === 'function') {
      conn.removeAllListeners();
    }
  } catch {
    // ignore listener cleanup errors
  }
  try {
    if (typeof conn.close === 'function') {
      conn.close();
    }
  } catch {
    // ignore close errors
  }
}

/**
 * Safely destroy a PeerJS Peer instance without throwing.
 */
export function safeDestroyPeer(peer) {
  if (!peer) return;
  try {
    if (typeof peer.removeAllListeners === 'function') {
      peer.removeAllListeners();
    }
  } catch {
    // ignore listener cleanup errors
  }
  try {
    if (!peer.destroyed && typeof peer.destroy === 'function') {
      peer.destroy();
    }
  } catch {
    // ignore destroy errors
  }
}

/**
 * Safely send a payload over an open PeerJS DataConnection.
 */
export function safeSend(conn, payload) {
  if (!conn || !conn.open) return false;
  try {
    conn.send(payload);
    return true;
  } catch {
    return false;
  }
}

/**
 * Create a 1v1 Host PeerJS session using `sudoku1v1-<CODE>`.
 * Automatically retries up to `maxRetries` times on `unavailable-id` collision.
 */
export function createHostPeer({
  code = null,
  maxRetries = DEFAULT_MAX_HOST_RETRIES,
  peerOptions = {},
  PeerClass = Peer,
  onOpen,
  onConnection,
  onError,
  onDisconnected,
  onClose,
} = {}) {
  let destroyed = false;
  let opened = false;
  let currentPeer = null;
  let retriesUsed = 0;

  const attemptCreate = (requestedCode) => {
    if (destroyed) return;

    const normalized = requestedCode ? normalizeRoomCode(requestedCode) : '';
    const candidateCode = isValidRoomCode(normalized) ? normalized : generateRoomCode();
    const peerId = roomCodeToPeerId(candidateCode);

    let peer;
    try {
      peer = new PeerClass(peerId, { debug: 1, ...peerOptions });
    } catch (err) {
      if (!destroyed && typeof onError === 'function') {
        onError(mapPeerError(err));
      }
      return;
    }

    currentPeer = peer;

    peer.on('open', (assignedId) => {
      if (destroyed) {
        safeDestroyPeer(peer);
        return;
      }
      opened = true;
      const finalCode = peerIdToRoomCode(assignedId) || candidateCode;
      if (typeof onOpen === 'function') {
        onOpen({ peer, peerId: assignedId, roomCode: finalCode });
      }
    });

    peer.on('connection', (conn) => {
      if (destroyed) {
        safeCloseConnection(conn);
        return;
      }
      if (typeof onConnection === 'function') {
        onConnection(conn);
      }
    });

    peer.on('disconnected', () => {
      if (destroyed) return;
      if (typeof onDisconnected === 'function') {
        onDisconnected();
      }
    });

    peer.on('close', () => {
      if (destroyed) return;
      if (typeof onClose === 'function') {
        onClose();
      }
    });

    peer.on('error', (err) => {
      if (destroyed) return;

      if (!opened && err?.type === 'unavailable-id' && retriesUsed < maxRetries) {
        retriesUsed += 1;
        safeDestroyPeer(peer);
        currentPeer = null;
        attemptCreate(null);
        return;
      }

      if (typeof onError === 'function') {
        onError(mapPeerError(err));
      }
    });
  };

  attemptCreate(code);

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    safeDestroyPeer(currentPeer);
    currentPeer = null;
  };

  return {
    getPeer: () => currentPeer,
    destroy,
    leave: destroy,
  };
}

/**
 * Create a 1v1 Guest PeerJS session connecting to `sudoku1v1-<CODE>`.
 * Enforces a join timeout (default 12s) with full cleanup and structured errors.
 */
export function createGuestPeer({
  roomCode,
  playerName = 'Guest',
  timeoutMs = DEFAULT_JOIN_TIMEOUT_MS,
  peerOptions = {},
  PeerClass = Peer,
  onOpen,
  onData,
  onClose,
  onError,
} = {}) {
  const normalizedCode = normalizeRoomCode(roomCode);
  const targetPeerId = roomCodeToPeerId(normalizedCode);

  let destroyed = false;
  let connected = false;
  let peer = null;
  let conn = null;
  let joinTimer = null;

  const clearJoinTimer = () => {
    if (joinTimer !== null) {
      clearTimeout(joinTimer);
      joinTimer = null;
    }
  };

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    clearJoinTimer();
    safeCloseConnection(conn);
    conn = null;
    safeDestroyPeer(peer);
    peer = null;
  };

  if (!targetPeerId) {
    if (typeof onError === 'function') {
      onError(
        createMultiplayerError(
          MULTIPLAYER_ERROR_CODES.INVALID_CODE,
          'Please enter a valid 6-character room code (letters & numbers, no 0/O/1/I).'
        )
      );
    }
    return {
      getPeer: () => null,
      getConn: () => null,
      send: () => false,
      destroy,
      leave: destroy,
    };
  }

  joinTimer = setTimeout(() => {
    if (destroyed || connected) return;
    destroy();
    if (typeof onError === 'function') {
      onError(
        createMultiplayerError(
          MULTIPLAYER_ERROR_CODES.TIMEOUT,
          'Timed out waiting to connect to the host. Check the room code and try again.'
        )
      );
    }
  }, timeoutMs);

  try {
    peer = new PeerClass(undefined, { debug: 1, ...peerOptions });
  } catch (err) {
    destroy();
    if (typeof onError === 'function') {
      onError(mapPeerError(err));
    }
    return {
      getPeer: () => null,
      getConn: () => null,
      send: () => false,
      destroy,
      leave: destroy,
    };
  }

  peer.on('open', () => {
    if (destroyed) return;
    try {
      conn = peer.connect(targetPeerId, {
        reliable: true,
        metadata: {
          name: playerName || 'Guest',
        },
      });
    } catch (err) {
      destroy();
      if (typeof onError === 'function') {
        onError(mapPeerError(err));
      }
      return;
    }

    if (!conn) {
      destroy();
      if (typeof onError === 'function') {
        onError(
          createMultiplayerError(
            MULTIPLAYER_ERROR_CODES.NETWORK,
            'Failed to open data channel to host.'
          )
        );
      }
      return;
    }

    conn.on('open', () => {
      if (destroyed) {
        safeCloseConnection(conn);
        return;
      }
      connected = true;
      clearJoinTimer();
      if (typeof onOpen === 'function') {
        onOpen({ peer, conn, roomCode: normalizedCode, targetPeerId });
      }
    });

    conn.on('data', (data) => {
      if (destroyed) return;
      if (typeof onData === 'function') {
        onData(data);
      }
    });

    conn.on('close', () => {
      if (destroyed) return;
      clearJoinTimer();
      if (typeof onClose === 'function') {
        onClose();
      }
    });

    conn.on('error', (err) => {
      if (destroyed) return;
      const mapped = mapPeerError(err);
      if (!connected) {
        destroy();
      }
      if (typeof onError === 'function') {
        onError(mapped);
      }
    });
  });

  peer.on('error', (err) => {
    if (destroyed) return;
    const mapped = mapPeerError(err);
    if (!connected || mapped.code === MULTIPLAYER_ERROR_CODES.ROOM_NOT_FOUND) {
      destroy();
    }
    if (typeof onError === 'function') {
      onError(mapped);
    }
  });

  return {
    getPeer: () => peer,
    getConn: () => conn,
    send: (payload) => safeSend(conn, payload),
    destroy,
    leave: destroy,
  };
}
