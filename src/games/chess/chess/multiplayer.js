import * as PeerJS from 'peerjs'

const Peer = PeerJS.Peer || PeerJS.default?.Peer || PeerJS.default

// Room code & protocol constants (distinct from Card Game & Sudoku prefixes)
export const PEER_ID_PREFIX = 'playchess-'
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const ROOM_CODE_LENGTH = 6
export const DEFAULT_MAX_HOST_RETRIES = 3
export const DEFAULT_JOIN_TIMEOUT_MS = 12000
export const DEFAULT_HEARTBEAT_INTERVAL_MS = 5000
export const DEFAULT_HEARTBEAT_TIMEOUT_MS = 16000

const ROOM_CODE_REGEX = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/

export const CHESS_MP_ERROR_CODES = Object.freeze({
  ROOM_NOT_FOUND: 'room-not-found',
  ROOM_FULL: 'room-full',
  TIMEOUT: 'timeout',
  NETWORK: 'network',
  OPPONENT_DISCONNECTED: 'opponent-disconnected',
  INVALID_CODE: 'invalid-code',
})

export function createMultiplayerError(code, message, details = null) {
  const err = {
    code: code || CHESS_MP_ERROR_CODES.NETWORK,
    message: message || 'Multiplayer connection error.',
  }
  if (details !== null && details !== undefined) {
    err.details = details
  }
  return err
}

export function mapPeerError(err) {
  if (
    err &&
    typeof err === 'object' &&
    typeof err.code === 'string' &&
    Object.values(CHESS_MP_ERROR_CODES).includes(err.code)
  ) {
    return createMultiplayerError(err.code, err.message)
  }

  const type = err?.type || ''
  switch (type) {
    case 'peer-unavailable':
      return createMultiplayerError(
        CHESS_MP_ERROR_CODES.ROOM_NOT_FOUND,
        'Room not found. Verify the 6-character code and make sure the host is online.'
      )
    case 'invalid-id':
    case 'invalid-key':
      return createMultiplayerError(
        CHESS_MP_ERROR_CODES.INVALID_CODE,
        'Invalid room code format.'
      )
    case 'unavailable-id':
      return createMultiplayerError(
        CHESS_MP_ERROR_CODES.NETWORK,
        'Room code is already in use. Please try creating a new room.'
      )
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
    case 'disconnected':
    case 'webrtc':
      return createMultiplayerError(
        CHESS_MP_ERROR_CODES.NETWORK,
        err?.message || 'Network connection to the signaling server failed.'
      )
    default:
      return createMultiplayerError(
        CHESS_MP_ERROR_CODES.NETWORK,
        err?.message || 'Unable to establish a multiplayer connection.'
      )
  }
}

/**
 * Generates an unambiguous 6-character room code (excludes 0/O/1/I).
 * Accepts optional `randomFn () => [0, 1)` for deterministic testing.
 */
export function generateRoomCode(length = ROOM_CODE_LENGTH, randomFn = null) {
  const targetLen = Number.isInteger(length) && length > 0 ? length : ROOM_CODE_LENGTH
  const alphabetLen = ROOM_CODE_ALPHABET.length
  let result = ''

  if (typeof randomFn === 'function') {
    for (let i = 0; i < targetLen; i++) {
      const r = Math.abs(Number(randomFn())) % 1
      const idx = Math.min(alphabetLen - 1, Math.floor(r * alphabetLen))
      result += ROOM_CODE_ALPHABET[idx]
    }
    return result
  }

  if (
    typeof globalThis !== 'undefined' &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const bytes = new Uint8Array(targetLen)
    globalThis.crypto.getRandomValues(bytes)
    for (let i = 0; i < targetLen; i++) {
      result += ROOM_CODE_ALPHABET[bytes[i] % alphabetLen]
    }
    return result
  }

  for (let i = 0; i < targetLen; i++) {
    const idx = Math.floor(Math.random() * alphabetLen)
    result += ROOM_CODE_ALPHABET[idx]
  }
  return result
}

/**
 * Normalizes a raw room code, prefixed peer ID (`playchess-XXXXXX`),
 * or full invite URL (`...?room=XXXXXX#chess`) into a clean uppercase string.
 */
export function normalizeRoomCode(input) {
  if (typeof input !== 'string') return ''
  let raw = input.trim()
  if (!raw) return ''

  const queryMatch = raw.match(/[?&]room=([^&#]+)/i)
  if (queryMatch && queryMatch[1]) {
    try {
      raw = decodeURIComponent(queryMatch[1]).trim()
    } catch {
      raw = queryMatch[1].trim()
    }
  }

  if (raw.toLowerCase().startsWith(PEER_ID_PREFIX)) {
    raw = raw.slice(PEER_ID_PREFIX.length)
  }

  return raw.replace(/[\s-]+/g, '').toUpperCase()
}

export function isValidRoomCode(input) {
  const normalized = normalizeRoomCode(input)
  return ROOM_CODE_REGEX.test(normalized)
}

export function roomCodeToPeerId(input) {
  const normalized = normalizeRoomCode(input)
  if (!ROOM_CODE_REGEX.test(normalized)) return null
  return `${PEER_ID_PREFIX}${normalized}`
}

export function peerIdToRoomCode(peerId) {
  if (typeof peerId !== 'string') return ''
  const trimmed = peerId.trim()
  if (!trimmed.toLowerCase().startsWith(PEER_ID_PREFIX)) return ''
  const normalized = normalizeRoomCode(trimmed)
  return ROOM_CODE_REGEX.test(normalized) ? normalized : ''
}

/**
 * Builds a shareable Chess invite URL that routes directly into `#chess` with `?room=CODE`.
 */
export function buildChessInviteUrl(code, origin = null, pathname = null) {
  const normalized = normalizeRoomCode(code)
  if (!ROOM_CODE_REGEX.test(normalized)) return ''

  const resolvedOrigin =
    typeof origin === 'string'
      ? origin
      : typeof window !== 'undefined' && window.location
      ? window.location.origin
      : ''
  const resolvedPath =
    typeof pathname === 'string'
      ? pathname
      : typeof window !== 'undefined' && window.location
      ? window.location.pathname
      : '/'

  return `${resolvedOrigin}${resolvedPath}?room=${normalized}#chess`
}

/**
 * Extracts and validates `?room=XXXXXX` from a URL search string.
 */
export function extractRoomCodeFromSearch(search = null) {
  const rawSearch =
    typeof search === 'string'
      ? search
      : typeof window !== 'undefined' && window.location
      ? window.location.search
      : ''
  if (!rawSearch) return ''
  const normalized = normalizeRoomCode(rawSearch)
  return ROOM_CODE_REGEX.test(normalized) ? normalized : ''
}

/**
 * Creates a heartbeat monitor (ping/pong RTT + silence timeout).
 */
export function createHeartbeatMonitor({
  sendPing,
  onTimeout,
  onPong,
  intervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS,
  timeoutMs = DEFAULT_HEARTBEAT_TIMEOUT_MS,
  nowFn = () => Date.now(),
}) {
  let timerId = null
  let running = false
  let lastActivityAt = nowFn()
  let pingSeq = 0
  let pendingPingId = null
  let pendingPingSentAt = 0

  const stop = () => {
    running = false
    if (timerId !== null) {
      clearInterval(timerId)
      timerId = null
    }
    pendingPingId = null
    pendingPingSentAt = 0
  }

  const recordActivity = () => {
    lastActivityAt = nowFn()
  }

  const handlePong = (msg) => {
    const now = nowFn()
    lastActivityAt = now
    if (!msg) return null

    let rtt = null
    if (typeof msg.ts === 'number' && Number.isFinite(msg.ts)) {
      rtt = Math.max(0, Math.round(now - msg.ts))
    } else if (pendingPingId !== null && msg.id === pendingPingId && pendingPingSentAt > 0) {
      rtt = Math.max(0, Math.round(now - pendingPingSentAt))
    }

    if (msg.id === pendingPingId) {
      pendingPingId = null
      pendingPingSentAt = 0
    }

    if (rtt !== null && typeof onPong === 'function') {
      onPong(rtt)
    }
    return rtt
  }

  const tick = () => {
    if (!running) return
    const now = nowFn()
    if (now - lastActivityAt >= timeoutMs) {
      stop()
      if (typeof onTimeout === 'function') {
        onTimeout()
      }
      return
    }

    pingSeq += 1
    pendingPingId = pingSeq
    pendingPingSentAt = now
    if (typeof sendPing === 'function') {
      sendPing({ type: 'ping', id: pingSeq, ts: now })
    }
  }

  const start = () => {
    stop()
    running = true
    lastActivityAt = nowFn()
    timerId = setInterval(tick, intervalMs)
  }

  return {
    start,
    stop,
    recordActivity,
    handlePong,
    isRunning: () => running,
  }
}

export function safeCloseConnection(conn) {
  if (!conn) return
  try {
    if (typeof conn.removeAllListeners === 'function') {
      conn.removeAllListeners()
    }
  } catch {
    // ignore cleanup errors
  }
  try {
    if (typeof conn.close === 'function') {
      conn.close()
    }
  } catch {
    // ignore close errors
  }
}

export function safeDestroyPeer(peer) {
  if (!peer) return
  try {
    if (typeof peer.removeAllListeners === 'function') {
      peer.removeAllListeners()
    }
  } catch {
    // ignore cleanup errors
  }
  try {
    if (!peer.destroyed && typeof peer.destroy === 'function') {
      peer.destroy()
    }
  } catch {
    // ignore destroy errors
  }
}

export function safeSend(conn, payload) {
  if (!conn || !conn.open) return false
  try {
    conn.send(payload)
    return true
  } catch {
    return false
  }
}

/**
 * Creates a Host PeerJS session (`playchess-<CODE>`).
 * Retries up to `maxRetries` times if an `unavailable-id` collision occurs.
 */
export function createChessHostPeer({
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
  let destroyed = false
  let opened = false
  let currentPeer = null
  let retriesUsed = 0

  const attemptCreate = (requestedCode) => {
    if (destroyed) return

    const normalized = requestedCode ? normalizeRoomCode(requestedCode) : ''
    const candidateCode = isValidRoomCode(normalized) ? normalized : generateRoomCode()
    const peerId = roomCodeToPeerId(candidateCode)

    let peer
    try {
      peer = new PeerClass(peerId, { debug: 1, ...peerOptions })
    } catch (err) {
      if (!destroyed && typeof onError === 'function') {
        onError(mapPeerError(err))
      }
      return
    }

    currentPeer = peer

    peer.on('open', (assignedId) => {
      if (destroyed) {
        safeDestroyPeer(peer)
        return
      }
      opened = true
      const finalCode = peerIdToRoomCode(assignedId) || candidateCode
      onOpen?.({ peer, peerId: assignedId, roomCode: finalCode })
    })

    peer.on('connection', (conn) => {
      if (destroyed) {
        safeCloseConnection(conn)
        return
      }
      onConnection?.(conn)
    })

    peer.on('disconnected', () => {
      if (destroyed) return
      onDisconnected?.()
    })

    peer.on('close', () => {
      if (destroyed) return
      onClose?.()
    })

    peer.on('error', (err) => {
      if (destroyed) return

      if (!opened && err?.type === 'unavailable-id' && retriesUsed < maxRetries) {
        retriesUsed += 1
        safeDestroyPeer(peer)
        currentPeer = null
        attemptCreate(null)
        return
      }

      onError?.(mapPeerError(err))
    })
  }

  attemptCreate(code)

  const destroy = () => {
    if (destroyed) return
    destroyed = true
    safeDestroyPeer(currentPeer)
    currentPeer = null
  }

  return {
    getPeer: () => currentPeer,
    destroy,
    leave: destroy,
  }
}

/**
 * Creates a Guest PeerJS session connecting to `playchess-<CODE>`.
 */
export function createChessGuestPeer({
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
  const normalizedCode = normalizeRoomCode(roomCode)
  const targetPeerId = roomCodeToPeerId(normalizedCode)

  let destroyed = false
  let connected = false
  let peer = null
  let conn = null
  let joinTimer = null

  const clearJoinTimer = () => {
    if (joinTimer !== null) {
      clearTimeout(joinTimer)
      joinTimer = null
    }
  }

  const destroy = () => {
    if (destroyed) return
    destroyed = true
    clearJoinTimer()
    safeCloseConnection(conn)
    conn = null
    safeDestroyPeer(peer)
    peer = null
  }

  if (!targetPeerId) {
    onError?.(
      createMultiplayerError(
        CHESS_MP_ERROR_CODES.INVALID_CODE,
        'Please enter a valid 6-character room code (letters & numbers, no 0/O/1/I).'
      )
    )
    return {
      getPeer: () => null,
      getConn: () => null,
      send: () => false,
      destroy,
      leave: destroy,
    }
  }

  joinTimer = setTimeout(() => {
    if (destroyed || connected) return
    destroy()
    onError?.(
      createMultiplayerError(
        CHESS_MP_ERROR_CODES.TIMEOUT,
        'Timed out connecting to the host. Check the room code and try again.'
      )
    )
  }, timeoutMs)

  try {
    peer = new PeerClass(undefined, { debug: 1, ...peerOptions })
  } catch (err) {
    destroy()
    onError?.(mapPeerError(err))
    return {
      getPeer: () => null,
      getConn: () => null,
      send: () => false,
      destroy,
      leave: destroy,
    }
  }

  peer.on('open', () => {
    if (destroyed) return
    try {
      conn = peer.connect(targetPeerId, {
        reliable: true,
        metadata: { name: playerName || 'Guest' },
      })
    } catch (err) {
      destroy()
      onError?.(mapPeerError(err))
      return
    }

    if (!conn) {
      destroy()
      onError?.(
        createMultiplayerError(
          CHESS_MP_ERROR_CODES.NETWORK,
          'Failed to open data channel to host.'
        )
      )
      return
    }

    conn.on('open', () => {
      if (destroyed) {
        safeCloseConnection(conn)
        return
      }
      connected = true
      clearJoinTimer()
      onOpen?.({ peer, conn, roomCode: normalizedCode, targetPeerId })
    })

    conn.on('data', (data) => {
      if (destroyed) return
      onData?.(data)
    })

    conn.on('close', () => {
      if (destroyed) return
      clearJoinTimer()
      onClose?.()
    })

    conn.on('error', (err) => {
      if (destroyed) return
      const mapped = mapPeerError(err)
      if (!connected) {
        destroy()
      }
      onError?.(mapped)
    })
  })

  peer.on('error', (err) => {
    if (destroyed) return
    const mapped = mapPeerError(err)
    if (!connected || mapped.code === CHESS_MP_ERROR_CODES.ROOM_NOT_FOUND) {
      destroy()
    }
    onError?.(mapped)
  })

  return {
    getPeer: () => peer,
    getConn: () => conn,
    send: (payload) => safeSend(conn, payload),
    destroy,
    leave: destroy,
  }
}
