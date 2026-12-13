import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RANKS, SUITS, getRankValue } from '../deck.js';
import { computeAiTurn, decideAiDiscard, decideAiDraw } from '../aiEngine.js';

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

describe('aiEngine across easy, normal, and hard difficulties', () => {
  const winningRummy10 = [
    makeCard('spades', '10'),
    makeCard('spades', 'J'),
    makeCard('spades', 'Q'),
    makeCard('spades', 'K'), // pure 4
    makeCard('hearts', '5'),
    makeCard('diamonds', '5'),
    makeCard('clubs', '5'), // set 3
    makeCard('clubs', '2'),
    makeCard('clubs', '4'),
    makeCard('none', 'Joker', 'j1'), // impure 3
  ];

  it('detects immediate Rummy Lite winning discard and returns grouped 4:3:3 melds', () => {
    const deadCard = makeCard('diamonds', '9');
    const hand11 = [...winningRummy10, deadCard];

    for (const difficulty of ['easy', 'normal', 'hard']) {
      const decision = decideAiDiscard(hand11, 'rummy_lite', difficulty, { rng: () => 0.1 });
      assert.equal(decision.isWin, true, `difficulty=${difficulty} must detect immediate win`);
      assert.equal(decision.card.id, deadCard.id);
      assert.ok(Array.isArray(decision.melds) && decision.melds.length === 3);
      assert.equal(decision.melds[0].length, 4);
      assert.equal(decision.melds[1].length, 3);
      assert.equal(decision.melds[2].length, 3);
    }
  });

  it('picks discard card in Rummy Lite when it completes a pure run or winning hand, and skips useless discards', () => {
    const almostWin = [...winningRummy10.slice(0, 9), makeCard('diamonds', '9')];
    const winningDiscard = winningRummy10[9]; // Joker completing 3rd meld

    assert.equal(
      decideAiDraw(almostWin, winningDiscard, 'rummy_lite', 'hard').source,
      'discard'
    );
    assert.equal(
      decideAiDraw(almostWin, winningDiscard, 'rummy_lite', 'normal').source,
      'discard'
    );

    // Pure sequence completion pickup (holding 4♥, 5♥ -> 6♥ on discard completes pure run)
    const needsPure = [
      makeCard('hearts', '4'),
      makeCard('hearts', '5'),
      makeCard('clubs', '9'),
      makeCard('diamonds', '9'),
      makeCard('spades', '9'),
      makeCard('spades', 'K'),
      makeCard('clubs', '2'),
      makeCard('diamonds', '3'),
      makeCard('spades', '7'),
      makeCard('clubs', 'J'),
    ];
    const pureCompleter = makeCard('hearts', '6');
    assert.equal(
      decideAiDraw(needsPure, pureCompleter, 'rummy_lite', 'hard').source,
      'discard'
    );

    // Isolated useless high card should NOT be picked in hard/normal Rummy Lite
    const isolatedCard = makeCard('diamonds', 'Q');
    assert.equal(
      decideAiDraw(needsPure, isolatedCard, 'rummy_lite', 'hard').source,
      'deck'
    );
  });

  it('respects forbiddenDiscardId and avoids breaking an existing pure sequence', () => {
    const handWithPure = [
      makeCard('hearts', '4'),
      makeCard('hearts', '5'),
      makeCard('hearts', '6'), // pure sequence!
      makeCard('clubs', '9'),
      makeCard('diamonds', '9'),
      makeCard('spades', '9'), // set
      makeCard('spades', 'K'), // high isolated deadwood (10)
      makeCard('diamonds', 'Q'), // high isolated deadwood (10)
      makeCard('clubs', '2'),
      makeCard('diamonds', '3'),
      makeCard('spades', '7'),
    ];

    const res = decideAiDiscard(handWithPure, 'rummy_lite', 'hard', {
      forbiddenDiscardId: 'spades_K',
      rng: () => 0.1,
    });
    assert.notEqual(res.card.id, 'spades_K', 'must respect forbiddenDiscardId');
    assert.ok(
      !['hearts_4', 'hearts_5', 'hearts_6'].includes(res.card.id),
      'must not break existing pure sequence'
    );
  });

  it('handles Royal Sequence draw & discard across easy, normal, and hard without picking duplicate ranks', () => {
    const seqHand = RANKS.slice(0, 12).map((r, i) => makeCard(SUITS[i % 4], r, `s_${r}`));
    seqHand.push(makeCard('spades', 'A', 'dup_A')); // 13 cards, missing K, duplicate A

    // Already holds '5' -> must draw from deck
    const duplicateDiscard = makeCard('clubs', '5', 'disc_5');
    for (const difficulty of ['easy', 'normal', 'hard']) {
      assert.equal(
        decideAiDraw(seqHand, duplicateDiscard, 'sequence', difficulty, { rng: () => 0.2 }).source,
        'deck'
      );
    }

    // Missing 'K' -> picks from discard and discards duplicate Ace to win!
    const missingKing = makeCard('hearts', 'K', 'disc_K');
    const turn = computeAiTurn(seqHand, missingKing, makeCard('clubs', '2'), 'sequence', 'hard', {
      rng: () => 0.2,
    });
    assert.equal(turn.drawDecision.source, 'discard');
    assert.equal(turn.discardDecision.isWin, true);
    assert.equal(turn.discardDecision.card.rank, 'A');
  });
});
