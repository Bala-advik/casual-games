import * as PeerJS from 'peerjs';

const Peer = PeerJS.Peer || PeerJS.default?.Peer || PeerJS.default;

// Room code & protocol constants
export const PEER_ID_PREFIX = 'cardclash-';
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const DEFAULT_MAX_HOST_RETRIES = 3;
export const DEFAULT_JOIN_TIMEOUT_MS = 12000;
export const DEFAULT_HEARTBEAT_INTERVAL_MS = 5000;
export const DEFAULT_HEARTBEAT_TIMEOUT_MS = 15000;
export const DEFAULT_RECONNECT_GRACE_MS = 20000;

const ROOM_CODE_REGEX = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const SESSION_STORAGE_PREFIX = 'cardclash_mp_session_';

export const MULTIPLAYER_ERROR_CODES = Object.freeze({
  ROOM_NOT_FOUND: 'room-not-found',
  ROOM_FULL: 'room-full',
  TIMEOUT: 'timeout',
  NETWORK: 'network',
  HOST_DISCONNECTED: 'host-disconnected',
  INVALID_CODE: 'invalid-code',
});

/**
 * Create a structured multiplayer error object.
 * @param {'room-not-found'|'room-full'|'timeout'|'network'|'host-disconnected'|'invalid-code'} code
 * @param {string} message
 * @param {unknown} [details]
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
 * @param {any} err
 */
export function mapPeerError(err) {
  if (err && typeof err === 'object' && typeof err.code === 'string' && Object.values(MULTIPLAYER_ERROR_CODES).includes(err.code)) {
    return createMultiplayerError(err.code, err.message);
  }

  const type = err?.type || '';
  switch (type) {
    case 'peer-unavailable':
      return createMultiplayerError(
        MULTIPLAYER_ERROR_CODES.ROOM_NOT_FOUND,
        'Room not found. Verify the 6-character code and make sure the host is online.'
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
        'Room code is already in use. Please try hosting again.'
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
 * Generate a cryptographically-backed (when available) 6-char room code
 * using uppercase alphanumerics excluding ambiguous 0/O/1/I.
 * Accepts an optional randomFn () => [0, 1) for deterministic testing.
 */
export function generateRoomCode(length = ROOM_CODE_LENGTH, randomFn = null) {
  const targetLen = Number.isInteger(length) && length > 0 ? length : ROOM_CODE_LENGTH;
  const alphabetLen = ROOM_CODE_ALPHABET.length;
  let result = '';

  if (typeof randomFn === 'function') {
    for (let i = 0; i < targetLen; i++) {
      const r = Math.abs(Number(randomFn())) % 1;
      const idx = Math.min(alphabetLen - 1, Math.floor(r * alphabetLen));
      result += ROOM_CODE_ALPHABET[idx];
    }
    return result;
  }

  if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(targetLen);
    globalThis.crypto.getRandomValues(bytes);
    for (let i = 0; i < targetLen; i++) {
      result += ROOM_CODE_ALPHABET[bytes[i] % alphabetLen];
    }
    return result;
  }

  for (let i = 0; i < targetLen; i++) {
    const idx = Math.floor(Math.random() * alphabetLen);
    result += ROOM_CODE_ALPHABET[idx];
  }
  return result;
}

/**
 * Normalize user-entered room code, pasted full peer ID (`cardclash-XXXXXX`),
 * or pasted invite link (`...?room=XXXXXX`) into a clean uppercase string.
 */
export function normalizeRoomCode(input) {
  if (typeof input !== 'string') return '';
  let raw = input.trim();
  if (!raw) return '';

  // Support pasting an invite URL containing ?room=...
  const queryMatch = raw.match(/[?&]room=([^&#]+)/i);
  if (queryMatch && queryMatch[1]) {
    try {
      raw = decodeURIComponent(queryMatch[1]).trim();
    } catch {
      raw = queryMatch[1].trim();
    }
  }

  // Strip optional cardclash- prefix (case-insensitive)
  if (raw.toLowerCase().startsWith(PEER_ID_PREFIX)) {
    raw = raw.slice(PEER_ID_PREFIX.length);
  }

  // Remove spaces and hyphens, then uppercase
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
 * Convert a room code (or full `cardclash-<CODE>` string) into a PeerJS peer ID.
 * Returns null if the code is invalid.
 */
export function peerIdFromCode(input) {
  const normalized = normalizeRoomCode(input);
  if (!ROOM_CODE_REGEX.test(normalized)) return null;
  return `${PEER_ID_PREFIX}${normalized}`;
}

/**
 * Extract a normalized 6-char room code from a PeerJS peer ID (`cardclash-<CODE>`).
 * Returns '' if the peer ID does not match the expected prefix/code format.
 */
export function codeFromPeerId(peerId) {
  if (typeof peerId !== 'string') return '';
  const trimmed = peerId.trim();
  if (!trimmed.toLowerCase().startsWith(PEER_ID_PREFIX)) return '';
  const normalized = normalizeRoomCode(trimmed);
  return ROOM_CODE_REGEX.test(normalized) ? normalized : '';
}

/**
 * Generate a unique session token for reconnection handshakes.
 */
export function generateSessionToken() {
  if (typeof globalThis !== 'undefined' && globalThis.crypto) {
    if (typeof globalThis.crypto.randomUUID === 'function') {
      return `sess_${globalThis.crypto.randomUUID()}`;
    }
    if (typeof globalThis.crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      globalThis.crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `sess_${hex}`;
    }
  }
  return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Safely persist session reconnection metadata in sessionStorage.
 */
export function saveSessionInfo(roomCode, sessionInfo) {
  const normalized = normalizeRoomCode(roomCode);
  if (!normalized || !sessionInfo) return false;
  try {
    if (typeof sessionStorage === 'undefined') return false;
    const payload = {
      ...sessionInfo,
      roomCode: normalized,
      savedAt: Date.now(),
    };
    sessionStorage.setItem(`${SESSION_STORAGE_PREFIX}${normalized}`, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely load session reconnection metadata from sessionStorage.
 */
export function loadSessionInfo(roomCode) {
  const normalized = normalizeRoomCode(roomCode);
  if (!normalized) return null;
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(`${SESSION_STORAGE_PREFIX}${normalized}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.sessionToken !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Safely clear stored session reconnection metadata.
 */
export function clearSessionInfo(roomCode) {
  const normalized = normalizeRoomCode(roomCode);
  if (!normalized) return false;
  try {
    if (typeof sessionStorage === 'undefined') return false;
    sessionStorage.removeItem(`${SESSION_STORAGE_PREFIX}${normalized}`);
    return true;
  } catch {
    return false;
  }
}

/**
 * Create a heartbeat monitor (5s ping interval, 15s silence timeout by default).
 * Tracks round-trip latency (`pingMs`) on matching pong responses.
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
 * Create a Host PeerJS session using a short 6-char room code (`cardclash-<CODE>`).
 * Automatically retries up to `maxRetries` times if `unavailable-id` collision occurs.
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
    const peerId = peerIdFromCode(candidateCode);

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
      const finalCode = codeFromPeerId(assignedId) || candidateCode;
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
 * Create a Guest PeerJS session connecting to a host's 6-char room code (`cardclash-<CODE>`).
 * Enforces a join timeout (default 12s) with full cleanup and structured errors.
 */
export function createGuestPeer({
  roomCode,
  playerName = 'Guest',
  sessionToken = '',
  timeoutMs = DEFAULT_JOIN_TIMEOUT_MS,
  peerOptions = {},
  PeerClass = Peer,
  onOpen,
  onData,
  onClose,
  onError,
} = {}) {
  const normalizedCode = normalizeRoomCode(roomCode);
  const targetPeerId = peerIdFromCode(normalizedCode);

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
          sessionToken: sessionToken || undefined,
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
        onError(createMultiplayerError(MULTIPLAYER_ERROR_CODES.NETWORK, 'Failed to open data channel to host.'));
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

// Legacy compatibility exports (kept so existing App.jsx builds cleanly until integration)
export function initPeer(onOpen, onConnection, onError) {
  try {
    const peer = new Peer(undefined, { debug: 1 });
    peer.on('open', (id) => onOpen?.(id));
    peer.on('connection', (conn) => onConnection?.(conn));
    peer.on('error', (err) => onError?.(err));
    return peer;
  } catch (error) {
    onError?.(error);
    return null;
  }
}

export function connectToHost(peerInstance, hostId, playerName, onConnOpen, onData, onConnClose, onError) {
  try {
    const conn = peerInstance.connect(hostId, {
      reliable: true,
      metadata: { name: playerName || 'Guest' },
    });
    conn.on('open', () => onConnOpen?.(conn));
    conn.on('data', (data) => onData?.(data));
    conn.on('close', () => onConnClose?.());
    conn.on('error', (err) => onError?.(err));
    return conn;
  } catch (error) {
    onError?.(error);
    return null;
  }
}
