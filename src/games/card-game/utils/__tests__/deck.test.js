import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  RANKS,
  SUITS,
  checkWinCondition,
  createDeck,
  dealCards,
  getCardLabel,
  getCardPoints,
  getHandSequenceMapping,
  getRankValue,
  isRedundant,
  isWildCard,
  normalizeRuleset,
  pickWildCard,
  shuffle,
  sortHandByRank,
  sortHandBySuit,
} from '../deck.js';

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

describe('deck utilities', () => {
  it('normalizes legacy and canonical ruleset IDs', () => {
    assert.equal(normalizeRuleset('sequence'), 'sequence');
    assert.equal(normalizeRuleset('royal_sequence'), 'sequence');
    assert.equal(normalizeRuleset('rummy_lite'), 'rummy_lite');
    assert.equal(normalizeRuleset('unknown'), 'sequence');
  });

  it('creates 1-deck (54 cards) vs 2-deck (108 cards) consistently', () => {
    const rummy2p = createDeck(2, { ruleset: 'rummy_lite' });
    assert.equal(rummy2p.length, 54);
    assert.equal(rummy2p.filter((c) => c.isJoker).length, 2);
    assert.equal(new Set(rummy2p.map((c) => c.id)).size, 54);

    const rummy3p = createDeck(3, { ruleset: 'rummy_lite' });
    assert.equal(rummy3p.length, 54);

    const rummy4p = createDeck(4, { ruleset: 'rummy_lite' });
    assert.equal(rummy4p.length, 108);
    assert.equal(rummy4p.filter((c) => c.isJoker).length, 4);
    assert.equal(new Set(rummy4p.map((c) => c.id)).size, 108);

    const seq2p = createDeck(2, { ruleset: 'sequence' });
    assert.equal(seq2p.length, 108);
    assert.equal(seq2p.filter((c) => c.isJoker).length, 4);

    const customNoJokers = createDeck(2, { decks: 1, includeJokers: false });
    assert.equal(customNoJokers.length, 52);
  });

  it('shuffles without losing or duplicating cards and deals cleanly', () => {
    const deck = createDeck(2, { ruleset: 'rummy_lite' });
    const shuffled = shuffle(deck, () => 0.42);
    assert.equal(shuffled.length, deck.length);
    assert.equal(new Set(shuffled.map((c) => c.id)).size, deck.length);

    const { hands, remainingDeck } = dealCards(shuffled, 3, 10);
    assert.equal(hands.p1.length, 10);
    assert.equal(hands.p2.length, 10);
    assert.equal(hands.p3.length, 10);
    assert.equal(hands.p4.length, 0);
    assert.equal(remainingDeck.length, 24);
  });

  it('picks a cut wild card and handles joker-only fallback cleanly', () => {
    const deck = [makeCard('none', 'Joker', 'j1'), makeCard('hearts', '7', 'h7'), makeCard('spades', 'K', 'sk')];
    const { wildCard, wildRank, remainingDeck } = pickWildCard(deck);
    assert.equal(wildCard.id, 'h7');
    assert.equal(wildRank, '7');
    assert.equal(remainingDeck.length, 2);
    assert.ok(!remainingDeck.some((c) => c.id === 'h7'));

    const onlyJokers = [makeCard('none', 'Joker', 'j1')];
    const jokerCut = pickWildCard(onlyJokers);
    assert.equal(jokerCut.wildRank, 'A');
    assert.equal(jokerCut.remainingDeck.length, 0);
  });

  it('identifies wild cards and calculates card point values accurately', () => {
    const joker = makeCard('none', 'Joker', 'j1');
    const ace = makeCard('spades', 'A');
    const king = makeCard('hearts', 'K');
    const seven = makeCard('diamonds', '7');
    const two = makeCard('clubs', '2');

    assert.equal(isWildCard(joker), true);
    assert.equal(isWildCard(seven, '7'), true);
    assert.equal(isWildCard(seven, '8'), false);
    assert.equal(isWildCard(ace, null), false);

    assert.equal(getCardPoints(joker), 0);
    assert.equal(getCardPoints(seven, '7'), 0);
    assert.equal(getCardPoints(seven, null), 7);
    assert.equal(getCardPoints(two), 2);
    assert.equal(getCardPoints(ace), 10);
    assert.equal(getCardPoints(king), 10);
    assert.equal(getCardLabel(ace), 'A♠');
    assert.equal(getCardLabel(joker), 'Red Joker');
  });

  it('sorts hands by rank and by suit with wildcards/jokers at the end', () => {
    const hand = [
      makeCard('none', 'Joker', 'j1'),
      makeCard('spades', 'K'),
      makeCard('hearts', '7'),
      makeCard('clubs', '2'),
      makeCard('hearts', 'A'),
    ];

    const byRank = sortHandByRank(hand, '7');
    assert.deepEqual(
      byRank.map((c) => c.rank),
      ['A', '2', 'K', '7', 'Joker']
    );

    const bySuit = sortHandBySuit(hand, '7');
    assert.deepEqual(
      bySuit.map((c) => `${c.suit}:${c.rank}`),
      ['clubs:2', 'hearts:A', 'spades:K', 'hearts:7', 'none:Joker']
    );
  });

  it('evaluates Royal Sequence win condition, mapping, and redundant cards', () => {
    const completeHand = RANKS.map((rank, i) => makeCard(SUITS[i % 4], rank, `c_${rank}`));
    assert.equal(checkWinCondition(completeHand), true);

    const withJokerWin = [
      ...RANKS.slice(0, 12).map((rank, i) => makeCard(SUITS[i % 4], rank, `c_${rank}`)),
      makeCard('none', 'Joker', 'j1'),
    ];
    assert.equal(checkWinCondition(withJokerWin), true);

    const dupHand = [
      ...RANKS.slice(0, 12).map((rank, i) => makeCard(SUITS[i % 4], rank, `c_${rank}`)),
      makeCard('spades', 'A', 'dup_A'),
    ];
    assert.equal(checkWinCondition(dupHand), false);
    assert.equal(isRedundant(dupHand[0], dupHand), true);
    assert.equal(isRedundant(dupHand[1], dupHand), false);

    const mapped = getHandSequenceMapping(dupHand);
    assert.equal(mapped.isWin, false);
    assert.equal(mapped.matchedCount, 12);
    assert.equal(mapped.redundantCards.length, 1);
    assert.equal(mapped.redundantCards[0].id, 'dup_A');

    // Wild rank substitutes missing King
    const wildWin = [
      ...RANKS.slice(0, 12).map((rank, i) => makeCard(SUITS[i % 4], rank, `w_${rank}`)),
      makeCard('spades', '5', 'extra_5'),
    ];
    assert.equal(checkWinCondition(wildWin, '5'), true);
    const wildMap = getHandSequenceMapping(wildWin, '5');
    assert.equal(wildMap.isWin, true);
    assert.equal(wildMap.mapping.K.isWildcard, true);
  });
});
