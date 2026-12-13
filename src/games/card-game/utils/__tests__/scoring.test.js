import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RANKS, SUITS, getRankValue } from '../deck.js';
import {
  FIRST_TURN_DROP_PENALTY,
  MAX_PENALTY_CAP,
  MID_ROUND_DROP_PENALTY,
  WRONG_SHOW_PENALTY,
  calculateHandPoints,
  computeMatchStandings,
  getCardPointValue,
  getDropPenalty,
  getWrongShowPenalty,
  scoreRummyRound,
  scoreSequenceRound,
} from '../scoring.js';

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

describe('scoring engine', () => {
  it('computes card point values, drop penalties, and wrong-show cap', () => {
    assert.equal(getCardPointValue(makeCard('spades', 'A')), 10);
    assert.equal(getCardPointValue(makeCard('hearts', 'J')), 10);
    assert.equal(getCardPointValue(makeCard('clubs', 'Q')), 10);
    assert.equal(getCardPointValue(makeCard('diamonds', 'K')), 10);
    assert.equal(getCardPointValue(makeCard('hearts', '5')), 5);
    assert.equal(getCardPointValue(makeCard('none', 'Joker')), 0);
    assert.equal(getCardPointValue(makeCard('hearts', '5'), '5'), 0);

    assert.equal(getDropPenalty(0), FIRST_TURN_DROP_PENALTY);
    assert.equal(getDropPenalty(0), 20);
    assert.equal(getDropPenalty(1), MID_ROUND_DROP_PENALTY);
    assert.equal(getDropPenalty(3), 40);
    assert.equal(getWrongShowPenalty(), WRONG_SHOW_PENALTY);
    assert.equal(getWrongShowPenalty(), 80);

    assert.equal(
      calculateHandPoints([makeCard('hearts', 'K'), makeCard('clubs', '4'), makeCard('none', 'Joker')]),
      14
    );
  });

  it('scores a Rummy Lite round with winner=0, pure-run deadwood reduction, no-pure cap, and drops', () => {
    const p1Melds = [
      [makeCard('hearts', '2'), makeCard('hearts', '3'), makeCard('hearts', '4'), makeCard('hearts', '5')],
      [makeCard('clubs', '7'), makeCard('diamonds', '7'), makeCard('spades', '7')],
      [makeCard('spades', 'J'), makeCard('spades', 'Q'), makeCard('spades', 'K')],
    ];

    // p2 has a pure run (2,3,4♠) + 2 unmelded cards (5♥ + 6♦ = 11 pts)
    const p2Hand = [
      makeCard('spades', '2'),
      makeCard('spades', '3'),
      makeCard('spades', '4'),
      makeCard('hearts', '5', 'p2_h5'),
      makeCard('diamonds', '6', 'p2_d6'),
    ];

    // p3 has NO pure sequence (3 sets: Kings, Jacks, 10s — no 3 consecutive same-suit cards) -> 90 raw pts capped at 80
    const p3Hand = [
      makeCard('hearts', 'K', 'k1'),
      makeCard('diamonds', 'K', 'k2'),
      makeCard('clubs', 'K', 'k3'),
      makeCard('hearts', 'J', 'j1'),
      makeCard('diamonds', 'J', 'j2'),
      makeCard('clubs', 'J', 'j3'),
      makeCard('hearts', '10', 't1'),
      makeCard('diamonds', '10', 't2'),
      makeCard('clubs', '10', 't3'),
    ];

    const res = scoreRummyRound({
      winnerId: 'p1',
      playerIds: ['p1', 'p2', 'p3', 'p4'],
      playerHands: { p1: [], p2: p2Hand, p3: p3Hand, p4: [] },
      playerMelds: { p1: p1Melds, p2: [[], [], []], p3: [[], [], []], p4: [[], [], []] },
      droppedPlayers: { p4: { penalty: 20, isFirstTurn: true } },
    });

    assert.equal(res.roundPoints.p1, 0);
    assert.equal(res.details.p1.reason, 'winner');
    assert.equal(res.roundPoints.p2, 11);
    assert.equal(res.details.p2.hasPureSequence, true);
    assert.equal(res.roundPoints.p3, MAX_PENALTY_CAP);
    assert.equal(res.details.p3.reason, 'no_pure_sequence');
    assert.equal(res.roundPoints.p4, 20);
    assert.equal(res.details.p4.reason, 'first_drop');
  });

  it('scores a Royal Sequence round based on redundant duplicate cards', () => {
    const winHand = RANKS.map((r, i) => makeCard(SUITS[i % 4], r, `w_${r}`));
    const loserHand = [
      ...RANKS.slice(0, 11).map((r, i) => makeCard(SUITS[i % 4], r, `l_${r}`)),
      makeCard('hearts', 'K', 'dup_K'), // 10 pts (unique -> matched K, wait: slice(0,11) has A..J, so K is matched, let's duplicate A & 9)
      makeCard('spades', 'A', 'dup_A'), // duplicate A = 10 pts
    ];
    // Replace K with duplicate 9 so we have 2 exact duplicates (A=10, 9=9 -> 19 pts)
    loserHand[11] = makeCard('clubs', '9', 'dup_9');

    const res = scoreSequenceRound({
      winnerId: 'p1',
      playerIds: ['p1', 'p2'],
      playerHands: { p1: winHand, p2: loserHand },
    });

    assert.equal(res.roundPoints.p1, 0);
    assert.equal(res.roundPoints.p2, 19);
    assert.equal(res.details.p2.redundantCards.length, 2);
  });

  it('computes match standings sorted ascending by penalty score with elimination flags', () => {
    const standings = computeMatchStandings(
      { p1: 45, p2: 105, p3: 15 },
      { p1: 'Alice', p2: 'Bot Alpha', p3: 'Bob' },
      ['p2'],
      100
    );

    assert.deepEqual(
      standings.map((s) => s.playerId),
      ['p3', 'p1', 'p2']
    );
    assert.equal(standings[0].isLeader, true);
    assert.equal(standings[0].rank, 1);
    assert.equal(standings[0].pointsToTarget, 85);
    assert.equal(standings[2].isBot, true);
    assert.equal(standings[2].eliminated, true);
    assert.equal(standings[2].pointsToTarget, 0);
  });
});
