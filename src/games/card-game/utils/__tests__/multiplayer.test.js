import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MULTIPLAYER_ERROR_CODES,
  PEER_ID_PREFIX,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  codeFromPeerId,
  createHeartbeatMonitor,
  generateRoomCode,
  isValidRoomCode,
  mapPeerError,
  normalizeRoomCode,
  peerIdFromCode,
} from '../multiplayer.js';

describe('multiplayer pure helpers and heartbeat monitor', () => {
  it('generates valid 6-char unambiguous room codes excluding 0, O, 1, I', () => {
    for (let i = 0; i < 20; i++) {
      const code = generateRoomCode();
      assert.equal(code.length, ROOM_CODE_LENGTH);
      assert.equal(isValidRoomCode(code), true);
      assert.ok(!/[0O1I]/.test(code), `code ${code} must not include ambiguous characters`);
      for (const ch of code) {
        assert.ok(ROOM_CODE_ALPHABET.includes(ch));
      }
    }

    const deterministic = generateRoomCode(6, () => 0);
    assert.equal(deterministic, ROOM_CODE_ALPHABET[0].repeat(6));
  });

  it('normalizes room codes from plain strings, dashes, peer IDs, and invite URLs', () => {
    assert.equal(normalizeRoomCode('  ab3-k9m  '), 'AB3K9M');
    assert.equal(normalizeRoomCode('cardclash-ab3k9m'), 'AB3K9M');
    assert.equal(normalizeRoomCode('CARDCLASH-XY78PQ'), 'XY78PQ');
    assert.equal(normalizeRoomCode('https://example.com/?room=ab3-k9m&foo=1'), 'AB3K9M');
    assert.equal(normalizeRoomCode(''), '');
    assert.equal(normalizeRoomCode(null), '');
  });

  it('validates codes and converts cleanly between room codes and PeerJS peer IDs', () => {
    assert.equal(isValidRoomCode('AB3K9M'), true);
    assert.equal(isValidRoomCode('cardclash-AB3K9M'), true);
    assert.equal(isValidRoomCode('AB0K9M'), false); // contains 0
    assert.equal(isValidRoomCode('ABOK9M'), false); // contains O
    assert.equal(isValidRoomCode('AB1K9M'), false); // contains 1
    assert.equal(isValidRoomCode('ABIK9M'), false); // contains I
    assert.equal(isValidRoomCode('SHORT'), false);

    assert.equal(peerIdFromCode('ab3-k9m'), `${PEER_ID_PREFIX}AB3K9M`);
    assert.equal(peerIdFromCode('invalid0'), null);

    assert.equal(codeFromPeerId('cardclash-AB3K9M'), 'AB3K9M');
    assert.equal(codeFromPeerId('other-AB3K9M'), '');
    assert.equal(codeFromPeerId('cardclash-BAD01I'), '');
  });

  it('maps PeerJS errors into structured multiplayer error objects', () => {
    assert.equal(
      mapPeerError({ type: 'peer-unavailable' }).code,
      MULTIPLAYER_ERROR_CODES.ROOM_NOT_FOUND
    );
    assert.equal(
      mapPeerError({ type: 'invalid-id' }).code,
      MULTIPLAYER_ERROR_CODES.INVALID_CODE
    );
    assert.equal(
      mapPeerError({ type: 'network', message: 'Socket dropped' }).code,
      MULTIPLAYER_ERROR_CODES.NETWORK
    );
    assert.equal(
      mapPeerError({ code: MULTIPLAYER_ERROR_CODES.ROOM_FULL, message: 'Full' }).code,
      MULTIPLAYER_ERROR_CODES.ROOM_FULL
    );
  });

  it('tracks heartbeat pings, pong RTT latency, and triggers timeout after silence', async () => {
    let fakeNow = 1000;
    const sentPings = [];
    const rtts = [];
    let timedOut = false;

    const monitor = createHeartbeatMonitor({
      sendPing: (msg) => sentPings.push(msg),
      onPong: (rtt) => rtts.push(rtt),
      onTimeout: () => {
        timedOut = true;
      },
      intervalMs: 15,
      timeoutMs: 100,
      nowFn: () => fakeNow,
    });

    monitor.start();
    assert.equal(monitor.isRunning(), true);

    // Wait for first ping tick
    await new Promise((resolve) => setTimeout(resolve, 25));
    assert.ok(sentPings.length >= 1, 'should emit ping');
    assert.equal(sentPings[0].type, 'ping');

    // Simulate pong 42ms later
    fakeNow = sentPings[0].ts + 42;
    const measured = monitor.handlePong({ type: 'pong', id: sentPings[0].id, ts: sentPings[0].ts });
    assert.equal(measured, 42);
    assert.equal(rtts[0], 42);
    assert.equal(timedOut, false);

    // Advance clock past timeoutMs without activity -> should fire onTimeout and stop
    fakeNow += 150;
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(timedOut, true);
    assert.equal(monitor.isRunning(), false);
    monitor.stop();
  });
});
