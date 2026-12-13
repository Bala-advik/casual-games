import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getRankValue } from '../deck.js';
import {
  canPlayerUndoMelds,
  createInitialState,
  gameReducer,
  sanitizeStateForPlayer,
} from '../gameEngine.js';

function makeCard(suit, rank, id) {
  const isJoker = rank === 'Joker';
  return {
    id: id || `${suit}_${rank}`,
    suit: isJoker ? 'none' : suit,
    rank,
    value: getRankValue(rank),
    isJoker,
    name: isJoker ? 'Red Joker' : `${rank} of ${suit}`,
    svg: '',
  };
}

const deterministicRng = () => 0.37;

describe('gameEngine reducer, anti-cheat, multi-round, and sanitization', () => {
  it('starts a match with wild joker cut card and deals proper hand sizes', () => {
    const s = gameReducer(createInitialState(), {
      type: 'START_MATCH',
      payload: {
        gameMode: 'pc',
        ruleset: 'rummy_lite',
        numPlayers: 3,
        wildJokerEnabled: true,
        matchFormat: 'best_of_3',
        playerNames: { p1: 'Alice' },
        rng: deterministicRng,
      },
    });

    assert.equal(s.phase, 'playing');
    assert.equal(s.playerNames.p1, 'Alice');
    assert.equal(s.playerHands.p1.length, 10);
    assert.equal(s.playerHands.p2.length, 10);
    assert.equal(s.playerHands.p3.length, 10);
    assert.equal(s.discardPile.length, 1);
    assert.ok(s.wildCard && s.wildRank);
    assert.equal(s.maxRounds, 3);
    assert.equal(s.turnPhase, 'draw');
  });

  it('handles deck draw, discard reshuffle, stalemate exhaustion, and forbidden immediate re-discard', () => {
    let s = gameReducer(createInitialState(), {
      type: 'START_MATCH',
      payload: { gameMode: 'pc', ruleset: 'rummy_lite', numPlayers: 2, rng: deterministicRng },
    });

    // Draw from discard -> immediate re-discard of exact same card must be blocked
    const topDiscard = s.discardPile[s.discardPile.length - 1];
    s = gameReducer(s, { type: 'DRAW_CARD', payload: { playerId: 'p1', source: 'discard' } });
    assert.equal(s.turnPhase, 'discard');
    assert.equal(s.lastDrawnFromDiscardId, topDiscard.id);

    const blocked = gameReducer(s, {
      type: 'DISCARD_CARD',
      payload: { playerId: 'p1', cardId: topDiscard.id },
    });
    assert.equal(blocked.lastActionError.code, 'forbidden_discard');
    assert.equal(blocked.activePlayer, 'p1');

    // Discard a different card -> advances turn to p2
    const otherCard = s.playerHands.p1.find((c) => c.id !== topDiscard.id);
    s = gameReducer(s, { type: 'DISCARD_CARD', payload: { playerId: 'p1', cardId: otherCard.id } });
    assert.equal(s.activePlayer, 'p2');
    assert.equal(s.turnPhase, 'draw');

    // Deck empty + multiple discards -> reshuffles discard pile
    const reshuffleSetup = {
      ...s,
      deck: [],
      discardPile: [makeCard('hearts', '2', 'd1'), makeCard('clubs', '3', 'd2'), makeCard('spades', '4', 'd3')],
    };
    const afterReshuffle = gameReducer(reshuffleSetup, {
      type: 'DRAW_CARD',
      payload: { playerId: 'p2', source: 'deck', rng: deterministicRng },
    });
    assert.equal(afterReshuffle.turnPhase, 'discard');
    assert.equal(afterReshuffle.discardPile.length, 1);
    assert.equal(afterReshuffle.discardPile[0].id, 'd3');

    // Deck empty + <=1 discard -> stalemate resolution (no softlock!)
    const stalemateSetup = { ...s, deck: [], discardPile: [makeCard('spades', '4', 'd3')] };
    const afterStalemate = gameReducer(stalemateSetup, {
      type: 'DRAW_CARD',
      payload: { playerId: 'p2', source: 'deck' },
    });
    assert.ok(afterStalemate.phase === 'game_over' || afterStalemate.phase === 'round_over');
  });

  it('supports atomic meld ops (DROP, BATCH_DROP, RESTORE, AUTO_ARRANGE, UNDO) and enforces anti-cheat REORDER_HAND', () => {
    let s = gameReducer(createInitialState(), {
      type: 'START_MATCH',
      payload: { gameMode: 'pvp', ruleset: 'rummy_lite', numPlayers: 2, rng: deterministicRng },
    });

    const p1Cards = s.playerHands.p1;
    // Batch drop 3 cards into slot 1 (capacity 3)
    const batchIds = [p1Cards[0].id, p1Cards[1].id, p1Cards[2].id];
    s = gameReducer(s, {
      type: 'BATCH_DROP_TO_MELD',
      payload: { playerId: 'p1', cardIds: batchIds, meldIndex: 1 },
    });
    assert.equal(s.playerMelds.p1[1].length, 3);
    assert.equal(s.playerHands.p1.length, 7);
    assert.equal(canPlayerUndoMelds(s, 'p1'), true);

    // Overfilling slot 1 must return error without mutating
    const overfill = gameReducer(s, {
      type: 'DROP_TO_MELD',
      payload: { playerId: 'p1', cardId: s.playerHands.p1[0].id, meldIndex: 1 },
    });
    assert.equal(overfill.lastActionError.code, 'meld_capacity');
    assert.equal(overfill.playerMelds.p1[1].length, 3);

    // Restore 1 card from slot 1
    s = gameReducer(s, {
      type: 'RESTORE_FROM_MELD',
      payload: { playerId: 'p1', cardId: batchIds[0], meldIndex: 1 },
    });
    assert.equal(s.playerMelds.p1[1].length, 2);
    assert.equal(s.playerHands.p1.length, 8);

    // Undo restores previous state (3 in slot 1, 7 in hand)
    s = gameReducer(s, { type: 'UNDO_MELDS', payload: { playerId: 'p1' } });
    assert.equal(s.playerMelds.p1[1].length, 3);
    assert.equal(s.playerHands.p1.length, 7);

    // Auto-arrange conserves all 10 cards
    s = gameReducer(s, { type: 'AUTO_ARRANGE_MELDS', payload: { playerId: 'p1' } });
    const totalAfterAuto =
      s.playerHands.p1.length + s.playerMelds.p1.reduce((acc, m) => acc + m.length, 0);
    assert.equal(totalAfterAuto, 10);

    // Anti-cheat REORDER_HAND: forged IDs rejected, valid permutation accepted
    const forged = gameReducer(s, {
      type: 'REORDER_HAND',
      payload: { playerId: 'p1', cardIds: s.playerHands.p1.map((_, i) => `fake_${i}`) },
    });
    assert.equal(forged, s);

    const reversedIds = [...s.playerHands.p1].reverse().map((c) => c.id);
    const reordered = gameReducer(s, {
      type: 'REORDER_HAND',
      payload: { playerId: 'p1', cardIds: reversedIds },
    });
    assert.deepEqual(
      reordered.playerHands.p1.map((c) => c.id),
      reversedIds
    );
  });

  it('authoritatively validates DECLARE_WIN (rejects bogus melds, accepts valid 4:3:3 with pure run) and progresses multi-round match', () => {
    const base = gameReducer(createInitialState(), {
      type: 'START_MATCH',
      payload: {
        gameMode: 'pvp',
        ruleset: 'rummy_lite',
        numPlayers: 2,
        matchFormat: 'best_of_3',
        maxRounds: 2,
        rng: deterministicRng,
      },
    });

    const discardCard = makeCard('diamonds', '9', 'disc_9');
    const bogusState = {
      ...base,
      turnPhase: 'discard',
      activePlayer: 'p1',
      playerHands: { ...base.playerHands, p1: [discardCard] },
      playerMelds: {
        ...base.playerMelds,
        p1: [
          [makeCard('hearts', '2'), makeCard('clubs', '7'), makeCard('spades', 'K'), makeCard('diamonds', '3')],
          [makeCard('hearts', '4'), makeCard('clubs', '4'), makeCard('diamonds', '4')],
          [makeCard('spades', '8'), makeCard('hearts', '8'), makeCard('clubs', '8')],
        ],
      },
    };

    const rejected = gameReducer(bogusState, {
      type: 'DECLARE_WIN',
      payload: { playerId: 'p1', cardId: discardCard.id },
    });
    assert.equal(rejected.phase, 'playing');
    assert.equal(rejected.lastActionError.code, 'invalid_declare');

    const validState = {
      ...bogusState,
      playerMelds: {
        ...bogusState.playerMelds,
        p1: [
          [makeCard('hearts', '2'), makeCard('hearts', '3'), makeCard('hearts', '4'), makeCard('hearts', '5')],
          [makeCard('clubs', '9'), makeCard('diamonds', '9', 'd9_set'), makeCard('spades', '9')],
          [makeCard('spades', 'J'), makeCard('spades', 'Q'), makeCard('none', 'Joker', 'j_w')],
        ],
      },
    };

    const round1Done = gameReducer(validState, {
      type: 'DECLARE_WIN',
      payload: { playerId: 'p1', cardId: discardCard.id },
    });
    assert.equal(round1Done.phase, 'round_over');
    assert.equal(round1Done.roundWinner, 'p1');
    assert.equal(round1Done.matchScores.p1, 0);
    assert.ok(round1Done.matchScores.p2 > 0);

    // Advance to round 2 and finish match via DROP_ROUND
    const round2 = gameReducer(round1Done, { type: 'NEXT_ROUND', payload: { rng: deterministicRng } });
    assert.equal(round2.phase, 'playing');
    assert.equal(round2.roundNumber, 2);

    const active = round2.activePlayer;
    const matchDone = gameReducer(round2, { type: 'DROP_ROUND', payload: { playerId: active } });
    assert.equal(matchDone.phase, 'game_over');
    assert.ok(matchDone.matchWinner);
  });

  it('handles TURN_TIMEOUT and REPLACE_PLAYER_WITH_BOT cleanly', () => {
    let s = gameReducer(createInitialState(), {
      type: 'START_MATCH',
      payload: { gameMode: 'pvp', ruleset: 'rummy_lite', numPlayers: 2, turnTimerSec: 30, rng: deterministicRng },
    });

    s = gameReducer(s, { type: 'TURN_TIMEOUT', payload: { playerId: 'p1', rng: deterministicRng } });
    assert.equal(s.activePlayer, 'p2');
    assert.equal(s.turnPhase, 'draw');

    s = gameReducer(s, { type: 'REPLACE_PLAYER_WITH_BOT', payload: { playerId: 'p2' } });
    assert.ok(s.botIds.includes('p2'));
    assert.match(s.playerNames.p2, /\(Bot\)/);
  });

  it('sanitizes state per viewer: strips deck, hides opponent hands/melds while exposing combined count, reveals on round_over', () => {
    let s = gameReducer(createInitialState(), {
      type: 'START_MATCH',
      payload: { gameMode: 'pvp', ruleset: 'rummy_lite', numPlayers: 2, rng: deterministicRng },
    });

    // p1 moves 3 cards into a private meld slot -> opponentCardCounts.p1 MUST still be 10 (no leak!)
    const moveIds = s.playerHands.p1.slice(0, 3).map((c) => c.id);
    s = gameReducer(s, {
      type: 'BATCH_DROP_TO_MELD',
      payload: { playerId: 'p1', cardIds: moveIds, meldIndex: 1 },
    });

    const guestView = sanitizeStateForPlayer(s, 'p2');
    assert.equal(guestView.deck.length, 0);
    assert.equal(guestView.deckCount, s.deck.length);
    assert.equal(guestView.playerHands.p1.length, 0);
    assert.deepEqual(guestView.playerMelds.p1, [[], [], []]);
    assert.equal(guestView.opponentCardCounts.p1, 10);
    assert.equal(guestView.playerHands.p2.length, 10);

    // On round_over / game_over, all hands and melds are revealed
    const overState = { ...s, phase: 'round_over', turnPhase: 'round_over' };
    const overView = sanitizeStateForPlayer(overState, 'p2');
    assert.equal(overView.playerHands.p1.length, 7);
    assert.equal(overView.playerMelds.p1[1].length, 3);
  });

  it('excludes eliminated players in targetScore NEXT_ROUND from dealing, turns, and further scoring', () => {
    const base = gameReducer(createInitialState(), {
      type: 'START_MATCH',
      payload: {
        gameMode: 'pc',
        ruleset: 'rummy_lite',
        numPlayers: 3,
        matchFormat: 'first_to_100',
        targetScore: 100,
        rng: deterministicRng,
      },
    });

    // Simulate end of round 1 where p2 hit 105 (eliminated), p1=10, p3=25
    const round1Ended = {
      ...base,
      phase: 'round_over',
      turnPhase: 'round_over',
      roundNumber: 1,
      matchScores: { p1: 10, p2: 105, p3: 25 },
      eliminatedPlayers: ['p2'],
    };

    let r2 = gameReducer(round1Ended, { type: 'NEXT_ROUND', payload: { rng: deterministicRng } });
    assert.equal(r2.phase, 'playing');
    assert.equal(r2.roundNumber, 2);
    assert.deepEqual(r2.eliminatedPlayers, ['p2']);
    assert.equal(r2.playerHands.p2.length, 0, 'eliminated player must receive 0 cards');
    assert.equal(r2.playerHands.p1.length, 10);
    assert.equal(r2.playerHands.p3.length, 10);
    assert.notEqual(r2.activePlayer, 'p2', 'eliminated player must not start turn');

    // Completing a full turn by p1 should skip p2 and advance directly to p3
    const p1TurnState = { ...r2, activePlayer: 'p1', turnPhase: 'draw' };
    r2 = gameReducer(p1TurnState, { type: 'DRAW_CARD', payload: { playerId: 'p1', source: 'deck' } });
    r2 = gameReducer(r2, {
      type: 'DISCARD_CARD',
      payload: { playerId: 'p1', cardId: r2.playerHands.p1[0].id },
    });
    assert.equal(r2.activePlayer, 'p3', 'turn advancement must skip eliminated p2');

    // If p3 drops, p1 wins immediately (only 1 non-eliminated survivor) and p2 matchScore remains 105
    const r2Done = gameReducer(r2, { type: 'DROP_ROUND', payload: { playerId: 'p3' } });
    assert.equal(r2Done.roundWinner, 'p1');
    assert.equal(r2Done.matchScores.p2, 105, 'eliminated player score must stay unchanged');
    assert.equal(r2Done.roundScores.roundPoints.p2, 0);
    assert.equal(r2Done.roundScores.details.p2.reason, 'eliminated');
  });

  it('clears meldHistory and canPlayerUndoMelds after DRAW_CARD and DISCARD_CARD', () => {
    let s = gameReducer(createInitialState(), {
      type: 'START_MATCH',
      payload: { gameMode: 'pc', ruleset: 'rummy_lite', numPlayers: 2, rng: deterministicRng },
    });

    // Place a card into a meld during draw phase -> canUndo is true
    s = gameReducer(s, {
      type: 'DROP_TO_MELD',
      payload: { playerId: 'p1', cardId: s.playerHands.p1[0].id, meldIndex: 0 },
    });
    assert.equal(canPlayerUndoMelds(s, 'p1'), true);
    assert.equal(sanitizeStateForPlayer(s, 'p1').canUndoMelds, true);

    // DRAW_CARD must clear meldHistory[p1]
    s = gameReducer(s, { type: 'DRAW_CARD', payload: { playerId: 'p1', source: 'deck' } });
    assert.equal(canPlayerUndoMelds(s, 'p1'), false);
    assert.equal(sanitizeStateForPlayer(s, 'p1').canUndoMelds, false);

    // Place another card during discard phase -> canUndo becomes true again
    s = gameReducer(s, {
      type: 'DROP_TO_MELD',
      payload: { playerId: 'p1', cardId: s.playerHands.p1[0].id, meldIndex: 0 },
    });
    assert.equal(canPlayerUndoMelds(s, 'p1'), true);

    // DISCARD_CARD must clear meldHistory[p1]
    s = gameReducer(s, {
      type: 'DISCARD_CARD',
      payload: { playerId: 'p1', cardId: s.playerHands.p1[0].id },
    });
    assert.equal(canPlayerUndoMelds(s, 'p1'), false);
    assert.equal(sanitizeStateForPlayer(s, 'p1').canUndoMelds, false);
  });
});
