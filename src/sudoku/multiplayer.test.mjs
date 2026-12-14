import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MULTIPLAYER_ERROR_CODES,
  PEER_ID_PREFIX,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  buildSudokuInviteUrl,
  computeProgressMetrics,
  createHeartbeatMonitor,
  createMultiplayerError,
  extractRoomCodeFromSearch,
  generateRoomCode,
  isValidRoomCode,
  mapPeerError,
  normalizeRoomCode,
  peerIdToRoomCode,
  roomCodeToPeerId,
} from './multiplayer.js';

describe('Sudoku 1v1 Multiplayer Helpers', () => {
  it('generates 6-char unambiguous room codes excluding 0, O, 1, I', () => {
    for (let i = 0; i < 40; i += 1) {
      const code = generateRoomCode();
      assert.equal(code.length, ROOM_CODE_LENGTH);
      assert.equal(isValidRoomCode(code), true);
      assert.equal(/[0O1I]/.test(code), false);
      for (const ch of code) {
        assert.ok(ROOM_CODE_ALPHABET.includes(ch));
      }
    }
  });

  it('supports deterministic randomFn in generateRoomCode', () => {
    const seq = [0, 0.25, 0.5, 0.75, 0.99, 0.1];
    let idx = 0;
    const code = generateRoomCode(6, () => seq[idx++]);
    assert.equal(code.length, 6);
    assert.equal(isValidRoomCode(code), true);
  });

  it('normalizes raw codes, prefixed peer IDs, spaced codes, and invite URLs', () => {
    assert.equal(normalizeRoomCode(' ab2-3cd '), 'AB23CD');
    assert.equal(normalizeRoomCode(`${PEER_ID_PREFIX}k7m9p2`), 'K7M9P2');
    assert.equal(
      normalizeRoomCode('https://example.com/app/?room=x4y5z6#sudoku'),
      'X4Y5Z6'
    );
    assert.equal(normalizeRoomCode(''), '');
    assert.equal(normalizeRoomCode(null), '');
  });

  it('validates room codes and rejects ambiguous characters or wrong lengths', () => {
    assert.equal(isValidRoomCode('ABCDEF'), true);
    assert.equal(isValidRoomCode('234567'), true);
    assert.equal(isValidRoomCode('ABCDE0'), false);
    assert.equal(isValidRoomCode('ABCDEO'), false);
    assert.equal(isValidRoomCode('ABCDE1'), false);
    assert.equal(isValidRoomCode('ABCDEI'), false);
    assert.equal(isValidRoomCode('ABC'), false);
    assert.equal(isValidRoomCode('ABCDEFGH'), false);
  });

  it('converts between room codes and sudoku1v1- peer IDs', () => {
    assert.equal(roomCodeToPeerId('k7m9p2'), 'sudoku1v1-K7M9P2');
    assert.equal(roomCodeToPeerId('sudoku1v1-k7m9p2'), 'sudoku1v1-K7M9P2');
    assert.equal(roomCodeToPeerId('INVALID0'), null);

    assert.equal(peerIdToRoomCode('sudoku1v1-K7M9P2'), 'K7M9P2');
    assert.equal(peerIdToRoomCode('cardclash-K7M9P2'), '');
    assert.equal(peerIdToRoomCode('sudoku1v1-BAD'), '');
  });

  it('builds and parses #sudoku invite URLs with ?room= query param', () => {
    const url = buildSudokuInviteUrl('k7m9p2', 'https://games.example.com', '/casual/');
    assert.equal(url, 'https://games.example.com/casual/?room=K7M9P2#sudoku');
    assert.equal(buildSudokuInviteUrl('000000', 'https://games.example.com', '/'), '');

    assert.equal(extractRoomCodeFromSearch('?room=k7m9p2'), 'K7M9P2');
    assert.equal(extractRoomCodeFromSearch('?foo=1&room=sudoku1v1-ab23cd'), 'AB23CD');
    assert.equal(extractRoomCodeFromSearch('?room=INVALID0'), '');
    assert.equal(extractRoomCodeFromSearch(''), '');
  });

  it('maps PeerJS errors to structured multiplayer errors', () => {
    const notFound = mapPeerError({ type: 'peer-unavailable' });
    assert.equal(notFound.code, MULTIPLAYER_ERROR_CODES.ROOM_NOT_FOUND);

    const invalid = mapPeerError({ type: 'invalid-id' });
    assert.equal(invalid.code, MULTIPLAYER_ERROR_CODES.INVALID_CODE);

    const net = mapPeerError({ type: 'network', message: 'Offline' });
    assert.equal(net.code, MULTIPLAYER_ERROR_CODES.NETWORK);
    assert.equal(net.message, 'Offline');

    const alreadyMapped = mapPeerError(
      createMultiplayerError(MULTIPLAYER_ERROR_CODES.ROOM_FULL, 'Full')
    );
    assert.equal(alreadyMapped.code, MULTIPLAYER_ERROR_CODES.ROOM_FULL);
    assert.equal(alreadyMapped.message, 'Full');
  });

  it('computes accurate duel progress metrics from puzzle, board, and solution', () => {
    const puzzle = [
      [1, 0, 0],
      [0, 2, 0],
      [0, 0, 3],
    ];
    const solution = [
      [1, 3, 2],
      [3, 2, 1],
      [2, 1, 3],
    ];
    const board = [
      [1, 3, 9], // 1 correct, 1 wrong
      [3, 2, 0], // 1 correct
      [2, 0, 3], // 1 correct
    ];
    const metrics = computeProgressMetrics(puzzle, board, solution);
    assert.deepEqual(metrics, { filledCount: 3, totalEmpty: 6, percent: 50 });

    const solved = computeProgressMetrics(puzzle, solution, solution);
    assert.deepEqual(solved, { filledCount: 6, totalEmpty: 6, percent: 100 });
  });

  it('tracks heartbeat pong RTT cleanly', () => {
    let now = 1000;
    let lastRtt = null;
    const monitor = createHeartbeatMonitor({
      sendPing: () => {},
      onPong: (rtt) => {
        lastRtt = rtt;
      },
      onTimeout: () => {},
      nowFn: () => now,
    });
    now = 1042;
    const rtt = monitor.handlePong({ id: 1, ts: 1000 });
    assert.equal(rtt, 42);
    assert.equal(lastRtt, 42);
    monitor.stop();
  });
});
