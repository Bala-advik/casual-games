import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import {
  CHESS_MP_ERROR_CODES,
  DEFAULT_HEARTBEAT_INTERVAL_MS,
  DEFAULT_HEARTBEAT_TIMEOUT_MS,
  DEFAULT_JOIN_TIMEOUT_MS,
  buildChessInviteUrl,
  createChessGuestPeer,
  createChessHostPeer,
  createHeartbeatMonitor,
  createMultiplayerError,
  extractRoomCodeFromSearch,
  normalizeRoomCode,
  safeCloseConnection,
  safeSend,
} from '../chess/multiplayer'

function resolveHostColor(colorChoice) {
  if (colorChoice === 'w') return 'w'
  if (colorChoice === 'b') return 'b'
  return Math.random() < 0.5 ? 'w' : 'b'
}

function cleanRoomQueryFromUrl() {
  if (typeof window === 'undefined' || !window.history || !window.location) return
  try {
    const url = new URL(window.location.href)
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room')
      const nextUrl = `${url.pathname}${url.search}${url.hash}`
      window.history.replaceState({}, '', nextUrl)
    }
  } catch {
    // ignore URL cleanup errors
  }
}

export function useChessMultiplayer(options = {}) {
  const {
    onMatchStart,
    onRemoteMove,
    onRemoteResign,
    onRemoteDrawAccepted,
    onRemoteDrawDeclined,
    onRemoteTimeout,
    onOpponentDisconnected,
  } = options

  const [role, setRole] = useState('none') // 'none' | 'host' | 'guest'
  const [status, setStatus] = useState('idle') // 'idle' | 'hosting' | 'joining' | 'connected' | 'error'
  const [roomCode, setRoomCode] = useState('')
  const [playerName, setPlayerName] = useState('Player 1')
  const [opponentName, setOpponentName] = useState('Opponent')
  const [myColor, setMyColor] = useState('w')
  const [timeControlId, setTimeControlId] = useState('rapid_10_0')
  const [pingMs, setPingMs] = useState(null)
  const [error, setError] = useState(null)

  const [incomingDrawOffer, setIncomingDrawOffer] = useState(false)
  const [drawOfferPending, setDrawOfferPending] = useState(false)
  const [incomingRematchOffer, setIncomingRematchOffer] = useState(false)
  const [rematchPending, setRematchPending] = useState(false)
  const [initialInviteCode, setInitialInviteCode] = useState(() =>
    extractRoomCodeFromSearch()
  )

  const callbacksRef = useRef({})
  useEffect(() => {
    callbacksRef.current = {
      onMatchStart,
      onRemoteMove,
      onRemoteResign,
      onRemoteDrawAccepted,
      onRemoteDrawDeclined,
      onRemoteTimeout,
      onOpponentDisconnected,
    }
  }, [
    onMatchStart,
    onRemoteMove,
    onRemoteResign,
    onRemoteDrawAccepted,
    onRemoteDrawDeclined,
    onRemoteTimeout,
    onOpponentDisconnected,
  ])

  const roleRef = useRef('none')
  const statusRef = useRef('idle')
  const myColorRef = useRef('w')
  const timeControlIdRef = useRef('rapid_10_0')
  const playerNameRef = useRef('Player 1')
  const opponentNameRef = useRef('Opponent')
  const hostHandleRef = useRef(null)
  const guestHandleRef = useRef(null)
  const activeConnRef = useRef(null)
  const heartbeatRef = useRef(null)
  const leavingIntentionallyRef = useRef(false)

  const stopHeartbeat = useCallback(() => {
    if (heartbeatRef.current) {
      heartbeatRef.current.stop()
      heartbeatRef.current = null
    }
  }, [])

  const teardown = useCallback(
    ({ notifyPeer = false, resetState = true, preserveError = false } = {}) => {
      leavingIntentionallyRef.current = true
      stopHeartbeat()

      if (notifyPeer && activeConnRef.current) {
        safeSend(activeConnRef.current, { type: 'leave' })
      }

      if (activeConnRef.current) {
        safeCloseConnection(activeConnRef.current)
        activeConnRef.current = null
      }

      if (hostHandleRef.current) {
        hostHandleRef.current.destroy()
        hostHandleRef.current = null
      }

      if (guestHandleRef.current) {
        guestHandleRef.current.destroy()
        guestHandleRef.current = null
      }

      roleRef.current = 'none'
      statusRef.current = preserveError ? 'error' : 'idle'

      if (resetState) {
        setRole('none')
        setStatus(preserveError ? 'error' : 'idle')
        setRoomCode('')
        setOpponentName('Opponent')
        setPingMs(null)
        setIncomingDrawOffer(false)
        setDrawOfferPending(false)
        setIncomingRematchOffer(false)
        setRematchPending(false)
        if (!preserveError) setError(null)
      }
    },
    [stopHeartbeat]
  )

  const sendPayload = useCallback((payload) => {
    return safeSend(activeConnRef.current, payload)
  }, [])

  const handleDisconnectEvent = useCallback(
    (reason = 'Opponent disconnected.') => {
      if (leavingIntentionallyRef.current) return
      const wasConnected = statusRef.current === 'connected'
      stopHeartbeat()

      if (activeConnRef.current) {
        safeCloseConnection(activeConnRef.current)
        activeConnRef.current = null
      }
      if (hostHandleRef.current) {
        hostHandleRef.current.destroy()
        hostHandleRef.current = null
      }
      if (guestHandleRef.current) {
        guestHandleRef.current.destroy()
        guestHandleRef.current = null
      }

      roleRef.current = 'none'
      statusRef.current = 'idle'
      setRole('none')
      setStatus('idle')
      setRoomCode('')
      setPingMs(null)
      setIncomingDrawOffer(false)
      setDrawOfferPending(false)
      setIncomingRematchOffer(false)
      setRematchPending(false)

      if (wasConnected) {
        callbacksRef.current.onOpponentDisconnected?.({ reason })
      }
    },
    [stopHeartbeat]
  )

  const startHeartbeatForConn = useCallback(
    (conn) => {
      stopHeartbeat()
      const monitor = createHeartbeatMonitor({
        sendPing: (pingMsg) => safeSend(conn, pingMsg),
        onPong: (rtt) => setPingMs(rtt),
        onTimeout: () => {
          handleDisconnectEvent('Connection timed out (opponent went offline).')
        },
        intervalMs: DEFAULT_HEARTBEAT_INTERVAL_MS,
        timeoutMs: DEFAULT_HEARTBEAT_TIMEOUT_MS,
      })
      heartbeatRef.current = monitor
      monitor.start()
    },
    [stopHeartbeat, handleDisconnectEvent]
  )

  const handleProtocolMessage = useCallback(
    (data, conn) => {
      if (!data || typeof data !== 'object') return
      heartbeatRef.current?.recordActivity()

      switch (data.type) {
        case 'ping':
          safeSend(conn, { type: 'pong', id: data.id, ts: data.ts })
          break

        case 'pong':
          heartbeatRef.current?.handlePong(data)
          break

        case 'match_start': {
          const assignedColor = data.guestColor === 'b' ? 'b' : 'w'
          const oppName = (data.hostName || 'Host').trim() || 'Host'
          const tcId = data.timeControlId || 'rapid_10_0'

          myColorRef.current = assignedColor
          opponentNameRef.current = oppName
          timeControlIdRef.current = tcId
          statusRef.current = 'connected'

          setMyColor(assignedColor)
          setOpponentName(oppName)
          setTimeControlId(tcId)
          setStatus('connected')
          setError(null)
          setIncomingDrawOffer(false)
          setDrawOfferPending(false)
          setIncomingRematchOffer(false)
          setRematchPending(false)

          startHeartbeatForConn(conn)
          callbacksRef.current.onMatchStart?.({
            myColor: assignedColor,
            opponentName: oppName,
            timeControlId: tcId,
            isRematch: false,
          })
          break
        }

        case 'move':
          setIncomingDrawOffer(false)
          setDrawOfferPending(false)
          callbacksRef.current.onRemoteMove?.({
            from: data.from,
            to: data.to,
            promotion: data.promotion || 'q',
            clocks: data.clocks || null,
          })
          break

        case 'draw_offer':
          setIncomingDrawOffer(true)
          break

        case 'draw_response':
          setDrawOfferPending(false)
          setIncomingDrawOffer(false)
          if (data.accepted) {
            callbacksRef.current.onRemoteDrawAccepted?.()
          } else {
            callbacksRef.current.onRemoteDrawDeclined?.()
          }
          break

        case 'resign': {
          setIncomingDrawOffer(false)
          setDrawOfferPending(false)
          const opponentColor = myColorRef.current === 'w' ? 'b' : 'w'
          callbacksRef.current.onRemoteResign?.({
            resigningColor: opponentColor,
            winnerColor: myColorRef.current,
          })
          break
        }

        case 'timeout':
          callbacksRef.current.onRemoteTimeout?.({
            timedOutColor: data.timedOutColor,
          })
          break

        case 'rematch_offer':
          setIncomingRematchOffer(true)
          break

        case 'rematch_decline':
          setRematchPending(false)
          setIncomingRematchOffer(false)
          break

        case 'rematch_start': {
          const nextMyColor =
            roleRef.current === 'host'
              ? data.hostColor === 'b'
                ? 'b'
                : 'w'
              : data.guestColor === 'b'
              ? 'b'
              : 'w'
          const nextTc = data.timeControlId || timeControlIdRef.current
          myColorRef.current = nextMyColor
          timeControlIdRef.current = nextTc
          setMyColor(nextMyColor)
          setTimeControlId(nextTc)
          setIncomingDrawOffer(false)
          setDrawOfferPending(false)
          setIncomingRematchOffer(false)
          setRematchPending(false)
          callbacksRef.current.onMatchStart?.({
            myColor: nextMyColor,
            opponentName: opponentNameRef.current,
            timeControlId: nextTc,
            isRematch: true,
          })
          break
        }

        case 'leave':
          handleDisconnectEvent(`${opponentNameRef.current} left the match.`)
          break

        case 'error': {
          const errObj = data.error || createMultiplayerError(CHESS_MP_ERROR_CODES.NETWORK, 'Connection rejected.')
          setError(errObj)
          teardown({ notifyPeer: false, resetState: true, preserveError: true })
          break
        }

        default:
          break
      }
    },
    [startHeartbeatForConn, handleDisconnectEvent, teardown]
  )

  const hostRoom = useCallback(
    ({ playerName: rawName = 'Host', colorChoice = 'random', timeControlId: tcId = 'rapid_10_0' } = {}) => {
      teardown({ notifyPeer: true, resetState: true })
      leavingIntentionallyRef.current = false

      const cleanName = String(rawName || '').trim() || 'Host'
      const resolvedHostColor = resolveHostColor(colorChoice)
      const resolvedGuestColor = resolvedHostColor === 'w' ? 'b' : 'w'

      roleRef.current = 'host'
      statusRef.current = 'hosting'
      playerNameRef.current = cleanName
      myColorRef.current = resolvedHostColor
      timeControlIdRef.current = tcId

      setRole('host')
      setStatus('hosting')
      setPlayerName(cleanName)
      setMyColor(resolvedHostColor)
      setTimeControlId(tcId)
      setError(null)

      const handle = createChessHostPeer({
        onOpen: ({ roomCode: assignedCode }) => {
          setRoomCode(assignedCode)
        },
        onConnection: (incomingConn) => {
          // Enforce strict 1v1: reject any 3rd peer if a guest is already connected
          if (activeConnRef.current && activeConnRef.current.open) {
            const sendFullAndClose = () => {
              safeSend(incomingConn, {
                type: 'error',
                error: createMultiplayerError(
                  CHESS_MP_ERROR_CODES.ROOM_FULL,
                  'This 1v1 Chess room is already full.'
                ),
              })
              setTimeout(() => safeCloseConnection(incomingConn), 250)
            }
            if (incomingConn.open) {
              sendFullAndClose()
            } else {
              incomingConn.on('open', sendFullAndClose)
            }
            return
          }

          activeConnRef.current = incomingConn
          let handshakeCompleted = false

          const acceptGuest = (guestRawName) => {
            if (handshakeCompleted) return
            handshakeCompleted = true
            const cleanGuest = String(guestRawName || '').trim() || 'Guest'
            opponentNameRef.current = cleanGuest
            statusRef.current = 'connected'

            setOpponentName(cleanGuest)
            setStatus('connected')
            setError(null)

            safeSend(incomingConn, {
              type: 'match_start',
              hostName: playerNameRef.current,
              guestName: cleanGuest,
              hostColor: myColorRef.current,
              guestColor: resolvedGuestColor,
              timeControlId: timeControlIdRef.current,
            })

            startHeartbeatForConn(incomingConn)
            callbacksRef.current.onMatchStart?.({
              myColor: myColorRef.current,
              opponentName: cleanGuest,
              timeControlId: timeControlIdRef.current,
              isRematch: false,
            })
          }

          incomingConn.on('data', (msg) => {
            if (msg?.type === 'hello') {
              acceptGuest(msg.name || incomingConn.metadata?.name)
              return
            }
            handleProtocolMessage(msg, incomingConn)
          })

          incomingConn.on('close', () => {
            if (activeConnRef.current === incomingConn) {
              handleDisconnectEvent(`${opponentNameRef.current} disconnected.`)
            }
          })

          incomingConn.on('error', () => {
            if (activeConnRef.current === incomingConn) {
              handleDisconnectEvent('Connection to opponent lost.')
            }
          })
        },
        onError: (mappedErr) => {
          setError(mappedErr)
          teardown({ notifyPeer: false, resetState: true, preserveError: true })
        },
      })

      hostHandleRef.current = handle
    },
    [teardown, startHeartbeatForConn, handleProtocolMessage, handleDisconnectEvent]
  )

  const joinRoom = useCallback(
    ({ roomCode: rawCode, playerName: rawName = 'Guest' } = {}) => {
      teardown({ notifyPeer: true, resetState: true })
      leavingIntentionallyRef.current = false

      const cleanName = String(rawName || '').trim() || 'Guest'
      const normalized = normalizeRoomCode(rawCode)

      roleRef.current = 'guest'
      statusRef.current = 'joining'
      playerNameRef.current = cleanName

      setRole('guest')
      setStatus('joining')
      setRoomCode(normalized)
      setPlayerName(cleanName)
      setError(null)

      const handle = createChessGuestPeer({
        roomCode: normalized,
        playerName: cleanName,
        timeoutMs: DEFAULT_JOIN_TIMEOUT_MS,
        onOpen: ({ conn, roomCode: confirmedCode }) => {
          activeConnRef.current = conn
          setRoomCode(confirmedCode)
          safeSend(conn, { type: 'hello', name: cleanName })
        },
        onData: (msg) => {
          handleProtocolMessage(msg, activeConnRef.current)
        },
        onClose: () => {
          handleDisconnectEvent(`${opponentNameRef.current} disconnected.`)
        },
        onError: (mappedErr) => {
          setError(mappedErr)
          teardown({ notifyPeer: false, resetState: true, preserveError: true })
        },
      })

      guestHandleRef.current = handle
    },
    [teardown, handleProtocolMessage, handleDisconnectEvent]
  )

  const leaveRoom = useCallback(() => {
    cleanRoomQueryFromUrl()
    setInitialInviteCode('')
    teardown({ notifyPeer: true, resetState: true })
  }, [teardown])

  const clearError = useCallback(() => {
    setError(null)
    if (statusRef.current === 'error') {
      statusRef.current = 'idle'
      setStatus('idle')
    }
  }, [])

  const clearInviteUrl = useCallback(() => {
    cleanRoomQueryFromUrl()
    setInitialInviteCode('')
  }, [])

  const sendMove = useCallback(
    ({ from, to, promotion = 'q', clocks = null }) => {
      setIncomingDrawOffer(false)
      setDrawOfferPending(false)
      return sendPayload({
        type: 'move',
        from,
        to,
        promotion,
        clocks,
      })
    },
    [sendPayload]
  )

  const sendOfferDraw = useCallback(() => {
    setDrawOfferPending(true)
    return sendPayload({ type: 'draw_offer' })
  }, [sendPayload])

  const respondDrawOffer = useCallback(
    (accepted) => {
      setIncomingDrawOffer(false)
      sendPayload({ type: 'draw_response', accepted: Boolean(accepted) })
      if (accepted) {
        callbacksRef.current.onRemoteDrawAccepted?.()
      }
    },
    [sendPayload]
  )

  const sendResign = useCallback(() => {
    setIncomingDrawOffer(false)
    setDrawOfferPending(false)
    return sendPayload({ type: 'resign' })
  }, [sendPayload])

  const sendTimeout = useCallback(
    (timedOutColor) => {
      return sendPayload({ type: 'timeout', timedOutColor })
    },
    [sendPayload]
  )

  const sendRematchOffer = useCallback(() => {
    setRematchPending(true)
    return sendPayload({ type: 'rematch_offer' })
  }, [sendPayload])

  const respondRematch = useCallback(
    (accepted) => {
      setIncomingRematchOffer(false)
      if (!accepted) {
        sendPayload({ type: 'rematch_decline' })
        return
      }

      // Swap colors on rematch
      const nextMyColor = myColorRef.current === 'w' ? 'b' : 'w'
      const nextHostColor = roleRef.current === 'host' ? nextMyColor : myColorRef.current
      const nextGuestColor = nextHostColor === 'w' ? 'b' : 'w'
      const tcId = timeControlIdRef.current

      myColorRef.current = nextMyColor
      setMyColor(nextMyColor)
      setRematchPending(false)
      setIncomingDrawOffer(false)
      setDrawOfferPending(false)

      sendPayload({
        type: 'rematch_start',
        hostColor: nextHostColor,
        guestColor: nextGuestColor,
        timeControlId: tcId,
      })

      callbacksRef.current.onMatchStart?.({
        myColor: nextMyColor,
        opponentName: opponentNameRef.current,
        timeControlId: tcId,
        isRematch: true,
      })
    },
    [sendPayload]
  )

  // Clean up PeerJS session and timers on unmount
  useEffect(() => {
    return () => {
      teardown({ notifyPeer: true, resetState: false })
    }
  }, [teardown])

  const inviteUrl = useMemo(() => buildChessInviteUrl(roomCode), [roomCode])

  return {
    role,
    status,
    roomCode,
    inviteUrl,
    playerName,
    opponentName,
    myColor,
    timeControlId,
    pingMs,
    error,
    incomingDrawOffer,
    drawOfferPending,
    incomingRematchOffer,
    rematchPending,
    initialInviteCode,
    hostRoom,
    joinRoom,
    leaveRoom,
    clearError,
    clearInviteUrl,
    sendMove,
    sendOfferDraw,
    respondDrawOffer,
    sendResign,
    sendTimeout,
    sendRematchOffer,
    respondRematch,
  }
}
