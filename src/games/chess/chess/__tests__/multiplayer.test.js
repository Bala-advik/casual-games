import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  PEER_ID_PREFIX,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  CHESS_MP_ERROR_CODES,
  generateRoomCode,
  normalizeRoomCode,
  isValidRoomCode,
  roomCodeToPeerId,
  peerIdToRoomCode,
  buildChessInviteUrl,
  extractRoomCodeFromSearch,
  mapPeerError,
  createMultiplayerError,
  createHeartbeatMonitor,
} from '../multiplayer.js'

describe('Chess PeerJS multiplayer pure helpers', () => {
  it('uses distinct playchess- prefix and excludes ambiguous 0/O/1/I', () => {
    assert.equal(PEER_ID_PREFIX, 'playchess-')
    assert.equal(ROOM_CODE_LENGTH, 6)
    assert.equal(ROOM_CODE_ALPHABET.includes('0'), false)
    assert.equal(ROOM_CODE_ALPHABET.includes('O'), false)
    assert.equal(ROOM_CODE_ALPHABET.includes('1'), false)
    assert.equal(ROOM_CODE_ALPHABET.includes('I'), false)
  })

  it('generates valid 6-char room codes and supports deterministic randomFn', () => {
    for (let i = 0; i < 25; i++) {
      const code = generateRoomCode()
      assert.equal(code.length, 6)
      assert.equal(isValidRoomCode(code), true)
    }

    let step = 0
    const deterministic = generateRoomCode(6, () => {
      const val = step / ROOM_CODE_ALPHABET.length
      step += 1
      return val
    })
    assert.equal(deterministic, ROOM_CODE_ALPHABET.slice(0, 6))
  })

  it('normalizes raw codes, prefixed peer IDs, and full #chess invite URLs', () => {
    assert.equal(normalizeRoomCode(' ab-cd 23 '), 'ABCD23')
    assert.equal(normalizeRoomCode('playchess-k7m9p2'), 'K7M9P2')
    assert.equal(
      normalizeRoomCode('https://example.com/casual-games/?room=q8w7e6#chess'),
      'Q8W7E6'
    )
    assert.equal(normalizeRoomCode(''), '')
    assert.equal(normalizeRoomCode(null), '')
  })

  it('validates room codes strictly against unambiguous alphabet', () => {
    assert.equal(isValidRoomCode('K7M9P2'), true)
    assert.equal(isValidRoomCode('k7m-9p2'), true)
    assert.equal(isValidRoomCode('playchess-K7M9P2'), true)
    assert.equal(isValidRoomCode('https://app.test/?room=K7M9P2#chess'), true)

    assert.equal(isValidRoomCode('K7M0P2'), false) // contains 0
    assert.equal(isValidRoomCode('K7MOP2'), false) // contains O
    assert.equal(isValidRoomCode('K7M1P2'), false) // contains 1
    assert.equal(isValidRoomCode('K7MIP2'), false) // contains I
    assert.equal(isValidRoomCode('ABC23'), false) // too short
    assert.equal(isValidRoomCode('ABCD234'), false) // too long
  })

  it('converts between room codes and playchess- peer IDs', () => {
    assert.equal(roomCodeToPeerId('k7m9p2'), 'playchess-K7M9P2')
    assert.equal(roomCodeToPeerId('playchess-k7m9p2'), 'playchess-K7M9P2')
    assert.equal(roomCodeToPeerId('INVALID0'), null)

    assert.equal(peerIdToRoomCode('playchess-K7M9P2'), 'K7M9P2')
    assert.equal(peerIdToRoomCode('cardclash-K7M9P2'), '')
    assert.equal(peerIdToRoomCode('playchess-SHORT'), '')
  })

  it('builds shareable #chess invite URLs and extracts ?room= from search', () => {
    const url = buildChessInviteUrl('k7m9p2', 'https://play.example.com', '/games/')
    assert.equal(url, 'https://play.example.com/games/?room=K7M9P2#chess')
    assert.equal(buildChessInviteUrl('BAD000', 'https://play.example.com', '/'), '')

    assert.equal(extractRoomCodeFromSearch('?room=k7m9p2'), 'K7M9P2')
    assert.equal(extractRoomCodeFromSearch('?foo=1&room=Q8W7E6&bar=2'), 'Q8W7E6')
    assert.equal(extractRoomCodeFromSearch('?room=INVALID0'), '')
    assert.equal(extractRoomCodeFromSearch(''), '')
  })

  it('maps PeerJS errors into structured CHESS_MP_ERROR_CODES', () => {
    const notFound = mapPeerError({ type: 'peer-unavailable' })
    assert.equal(notFound.code, CHESS_MP_ERROR_CODES.ROOM_NOT_FOUND)

    const invalid = mapPeerError({ type: 'invalid-id' })
    assert.equal(invalid.code, CHESS_MP_ERROR_CODES.INVALID_CODE)

    const net = mapPeerError({ type: 'network', message: 'Socket closed' })
    assert.equal(net.code, CHESS_MP_ERROR_CODES.NETWORK)

    const existing = createMultiplayerError(CHESS_MP_ERROR_CODES.ROOM_FULL, 'Full room')
    assert.deepEqual(mapPeerError(existing), existing)
  })

  it('computes RTT latency on heartbeat pong responses', () => {
    let now = 1000
    let measuredRtt = null
    const monitor = createHeartbeatMonitor({
      sendPing: () => {},
      onPong: (rtt) => {
        measuredRtt = rtt
      },
      onTimeout: () => {},
      nowFn: () => now,
    })

    now = 1042
    const rtt = monitor.handlePong({ type: 'pong', id: 1, ts: 1000 })
    assert.equal(rtt, 42)
    assert.equal(measuredRtt, 42)
    monitor.stop()
  })
})
