import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getRankValue } from '../deck.js';
import {
  analyzeRummyHand,
  autoArrangeMelds,
  calculateDeadwood,
  findOptimalMelds,
  getMeldType,
  isValidMeld,
  isValidRun,
  isValidSet,
  sortHandByMelds,
  validateArrangedRummyWin,
  validateRummyWin,
} from '../rummyLogic.js';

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

describe('rummyLogic rules, solver, and hand analysis', () => {
  it('validates pure and impure runs including Ace-low and Ace-high while rejecting K-A-2 wrap-around', () => {
    assert.equal(isValidRun([makeCard('hearts', 'A'), makeCard('hearts', '2'), makeCard('hearts', '3')], true), true);
    assert.equal(isValidRun([makeCard('spades', 'Q'), makeCard('spades', 'K'), makeCard('spades', 'A')], true), true);
    assert.equal(
      isValidRun([makeCard('spades', 'J'), makeCard('spades', 'Q'), makeCard('spades', 'K'), makeCard('spades', 'A')], true),
      true
    );

    // Wrap-around K-A-2 must always fail
    assert.equal(isValidRun([makeCard('hearts', 'K'), makeCard('hearts', 'A'), makeCard('hearts', '2')], false), false);
    assert.equal(isValidRun([makeCard('hearts', 'Q'), makeCard('hearts', 'K'), makeCard('hearts', 'A'), makeCard('hearts', '2')], false), false);

    // Impure run with Joker filling a gap
    const impure = [makeCard('clubs', '4'), makeCard('none', 'Joker', 'j1'), makeCard('clubs', '6')];
    assert.equal(isValidRun(impure, true), false);
    assert.equal(isValidRun(impure, false), true);
    assert.equal(getMeldType(impure), 'impure_run');

    // Mixed suits fail
    assert.equal(isValidRun([makeCard('clubs', '4'), makeCard('hearts', '5'), makeCard('clubs', '6')], false), false);
  });

  it('validates sets with distinct suits and rejects duplicate suits or all-joker melds', () => {
    assert.equal(isValidSet([makeCard('hearts', '9'), makeCard('diamonds', '9'), makeCard('clubs', '9')]), true);
    assert.equal(isValidSet([makeCard('hearts', '9'), makeCard('diamonds', '9'), makeCard('none', 'Joker', 'j1')]), true);

    // Duplicate suit in 2-deck game must fail set validation
    assert.equal(
      isValidSet([makeCard('hearts', '9', 'h9a'), makeCard('hearts', '9', 'h9b'), makeCard('clubs', '9')]),
      false
    );

    // All-joker runs & sets rejected by default
    const allJokers = [
      makeCard('none', 'Joker', 'j1'),
      makeCard('none', 'Joker', 'j2'),
      makeCard('none', 'Joker', 'j3'),
    ];
    assert.equal(isValidRun(allJokers, false), false);
    assert.equal(isValidSet(allJokers), false);
    assert.equal(isValidMeld(allJokers), false);
  });

  it('allows natural cut-wildRank cards inside a pure run while treating off-suit wildRank as impure', () => {
    const naturalPure = [makeCard('hearts', '6'), makeCard('hearts', '7'), makeCard('hearts', '8')];
    assert.equal(isValidRun(naturalPure, true, { wildRank: '7' }), true);
    assert.equal(getMeldType(naturalPure, { wildRank: '7' }), 'pure_run');

    const substitutedImpure = [makeCard('hearts', '6'), makeCard('spades', '7'), makeCard('hearts', '8')];
    assert.equal(isValidRun(substitutedImpure, true, { wildRank: '7' }), false);
    assert.equal(isValidRun(substitutedImpure, false, { wildRank: '7' }), true);
    assert.equal(getMeldType(substitutedImpure, { wildRank: '7' }), 'impure_run');

    const naturalWildSet = [makeCard('hearts', '7'), makeCard('diamonds', '7'), makeCard('clubs', '7')];
    assert.equal(isValidSet(naturalWildSet, { wildRank: '7' }), true);
  });

  it('solves optimal melds, deadwood, auto-arrange, and sortHandByMelds', () => {
    const winning10 = [
      makeCard('spades', '10'),
      makeCard('spades', 'J'),
      makeCard('spades', 'Q'),
      makeCard('spades', 'K'), // pure 4
      makeCard('hearts', '5'),
      makeCard('diamonds', '5'),
      makeCard('clubs', '5'), // set 3
      makeCard('clubs', '2'),
      makeCard('clubs', '4'),
      makeCard('none', 'Joker', 'j1'), // impure run 3
    ];

    const opt = findOptimalMelds(winning10);
    assert.equal(opt.isWinningHand, true);
    assert.equal(opt.hasPureSequence, true);
    assert.equal(opt.deadwood, 0);
    assert.equal(opt.unmeldedCards.length, 0);

    // 11-card hand autoArrange puts 4:3:3 into slots and leaves 1 unmelded card
    const extra = makeCard('diamonds', '9');
    const hand11 = [...winning10, extra];
    const arranged = autoArrangeMelds(hand11);
    assert.equal(arranged.melds[0].length, 4);
    assert.equal(arranged.melds[1].length, 3);
    assert.equal(arranged.melds[2].length, 3);
    assert.deepEqual(arranged.remaining.map((c) => c.id), ['diamonds_9']);
    assert.equal(arranged.deadwood, 9);

    // Conservation check on sortHandByMelds
    const sorted = sortHandByMelds(hand11);
    assert.equal(sorted.length, 11);
    assert.equal(new Set(sorted.map((c) => c.id)).size, 11);
    assert.equal(sorted[sorted.length - 1].id, 'diamonds_9');

    // Partial hand deadwood calculation
    const partial = [
      makeCard('hearts', '2'),
      makeCard('hearts', '3'),
      makeCard('hearts', '4'), // pure run (0 deadwood)
      makeCard('spades', 'K'), // 10 pts
      makeCard('clubs', '6'), // 6 pts
    ];
    assert.equal(calculateDeadwood(partial), 16);
  });

  it('strictly enforces the mandatory pure sequence requirement in analyzeRummyHand and validators', () => {
    // 3 valid melds (1 impure run with gap + 2 sets), NO pure sequence in ANY arrangement
    const noPureMelds = [
      [makeCard('hearts', '2'), makeCard('hearts', '4'), makeCard('hearts', '5'), makeCard('none', 'Joker', 'j1')],
      [makeCard('hearts', '8'), makeCard('diamonds', '8'), makeCard('clubs', '8')],
      [makeCard('spades', 'K'), makeCard('hearts', 'K'), makeCard('diamonds', 'K')],
    ];

    const arrangedCheck = validateArrangedRummyWin(noPureMelds);
    assert.equal(arrangedCheck.isWin, false);
    assert.match(arrangedCheck.error, /pure sequence/i);

    const anyOrderCheck = validateRummyWin(noPureMelds.flat());
    assert.equal(anyOrderCheck.isWin, false);

    // analyzeRummyHand MUST NOT report isReadyToDeclare without a pure sequence
    const analysis = analyzeRummyHand([makeCard('clubs', '3')], noPureMelds);
    assert.equal(analysis.hasPureSequence, false);
    assert.equal(analysis.isReadyToDeclare, false);
    assert.equal(analysis.canAutoDeclare, false);

    // Replace slot 0 joker with 5♥ -> now pure sequence!
    const validMelds = [
      [makeCard('hearts', '2'), makeCard('hearts', '3'), makeCard('hearts', '4'), makeCard('hearts', '5')],
      noPureMelds[1],
      noPureMelds[2],
    ];
    const validCheck = validateArrangedRummyWin(validMelds);
    assert.equal(validCheck.isWin, true);
    assert.equal(validCheck.hasPureSequence, true);

    const readyAnalysis = analyzeRummyHand([makeCard('clubs', '3')], validMelds);
    assert.equal(readyAnalysis.hasPureSequence, true);
    assert.equal(readyAnalysis.isReadyToDeclare, true);
    assert.equal(readyAnalysis.canAutoDeclare, true);
    assert.equal(readyAnalysis.deadwood, 0);
  });
});
