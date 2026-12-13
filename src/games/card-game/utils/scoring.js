import { getCardPoints, getHandSequenceMapping, normalizeRuleset } from './deck.js';
import { findOptimalMelds, getMeldType } from './rummyLogic.js';

export const MAX_PENALTY_CAP = 80;
export const FIRST_TURN_DROP_PENALTY = 20;
export const MID_ROUND_DROP_PENALTY = 40;
export const WRONG_SHOW_PENALTY = 80;

/**
 * Returns the penalty point value of a single card.
 */
export function getCardPointValue(card, wildRank = null) {
  return getCardPoints(card, wildRank);
}

/**
 * Sums point values of an array of cards.
 */
export function calculateHandPoints(cards = [], wildRank = null) {
  if (!Array.isArray(cards)) return 0;
  return cards.reduce((sum, card) => sum + getCardPoints(card, wildRank), 0);
}

/**
 * Returns the drop penalty based on whether the player has taken any turn this round.
 * First-turn drop = 20 pts; mid-round drop = 40 pts.
 */
export function getDropPenalty(turnsTaken = 0) {
  return turnsTaken <= 0 ? FIRST_TURN_DROP_PENALTY : MID_ROUND_DROP_PENALTY;
}

/**
 * Penalty for an invalid / wrong declaration (capped at 80 pts).
 */
export function getWrongShowPenalty() {
  return WRONG_SHOW_PENALTY;
}

/**
 * Scores a completed Rummy Lite round.
 * - Winner receives 0 points.
 * - Dropped players receive their recorded drop penalty (20 or 40).
 * - Other players are scored on deadwood (best of their arranged valid melds vs optimal melds);
 *   without a Pure Sequence, all non-wild cards count, capped at MAX_PENALTY_CAP (80).
 */
export function scoreRummyRound({
  winnerId,
  playerIds = [],
  playerHands = {},
  playerMelds = {},
  droppedPlayers = {},
  wildRank = null,
}) {
  const roundPoints = {};
  const details = {};

  for (const pId of playerIds) {
    const hand = playerHands[pId] || [];
    const melds = playerMelds[pId] || [[], [], []];
    const allCards = [...melds.flat(), ...hand];

    if (pId === winnerId) {
      roundPoints[pId] = 0;
      details[pId] = {
        points: 0,
        rawPoints: 0,
        reason: 'winner',
        hasPureSequence: true,
        melds,
        unmeldedCards: [],
      };
      continue;
    }

    if (droppedPlayers[pId]) {
      const penalty = droppedPlayers[pId].penalty ?? MID_ROUND_DROP_PENALTY;
      roundPoints[pId] = penalty;
      details[pId] = {
        points: penalty,
        rawPoints: penalty,
        reason: droppedPlayers[pId].isFirstTurn ? 'first_drop' : 'mid_drop',
        hasPureSequence: false,
        melds,
        unmeldedCards: allCards,
      };
      continue;
    }

    // Evaluate manually arranged slots
    const capacities = [4, 3, 3];
    const arrangedValidCards = [];
    const arrangedUnmelded = [...hand];
    let arrangedHasPure = false;
    melds.forEach((slot, idx) => {
      const type = slot.length === capacities[idx] ? getMeldType(slot, { wildRank }) : 'invalid';
      if (type !== 'invalid') {
        arrangedValidCards.push(...slot);
        if (type === 'pure_run') arrangedHasPure = true;
      } else {
        arrangedUnmelded.push(...slot);
      }
    });

    const arrangedRaw = arrangedHasPure
      ? calculateHandPoints(arrangedUnmelded, wildRank)
      : calculateHandPoints(allCards, wildRank);

    // Also evaluate optimal solver so losers who kept cards in hand aren't unfairly penalized
    const optimal = findOptimalMelds(allCards, { wildRank });
    const optimalRaw = optimal.hasPureSequence
      ? optimal.deadwood
      : calculateHandPoints(allCards, wildRank);

    const useOptimal = optimalRaw <= arrangedRaw;
    const rawPoints = useOptimal ? optimalRaw : arrangedRaw;
    const points = Math.min(MAX_PENALTY_CAP, rawPoints);

    roundPoints[pId] = points;
    details[pId] = {
      points,
      rawPoints,
      reason: (useOptimal ? optimal.hasPureSequence : arrangedHasPure)
        ? 'deadwood'
        : 'no_pure_sequence',
      hasPureSequence: useOptimal ? optimal.hasPureSequence : arrangedHasPure,
      melds: useOptimal ? optimal.slots : melds,
      unmeldedCards: useOptimal ? optimal.unmeldedCards : arrangedUnmelded,
    };
  }

  return { roundPoints, details };
}

/**
 * Scores a completed Royal Sequence round.
 * - Winner receives 0 points.
 * - Dropped players receive their drop penalty.
 * - Other players pay the point sum of their redundant (duplicate-rank) cards,
 *   capped at MAX_PENALTY_CAP (80).
 */
export function scoreSequenceRound({
  winnerId,
  playerIds = [],
  playerHands = {},
  droppedPlayers = {},
  wildRank = null,
}) {
  const roundPoints = {};
  const details = {};

  for (const pId of playerIds) {
    const hand = playerHands[pId] || [];

    if (pId === winnerId) {
      roundPoints[pId] = 0;
      details[pId] = {
        points: 0,
        rawPoints: 0,
        reason: 'winner',
        matchedCount: 13,
        redundantCards: [],
      };
      continue;
    }

    if (droppedPlayers[pId]) {
      const penalty = droppedPlayers[pId].penalty ?? MID_ROUND_DROP_PENALTY;
      roundPoints[pId] = penalty;
      details[pId] = {
        points: penalty,
        rawPoints: penalty,
        reason: droppedPlayers[pId].isFirstTurn ? 'first_drop' : 'mid_drop',
        matchedCount: 0,
        redundantCards: [],
      };
      continue;
    }

    const seq = getHandSequenceMapping(hand, wildRank);
    const missingRanks = Math.max(0, 13 - seq.matchedCount);
    const duplicatePoints = calculateHandPoints(seq.redundantCards, wildRank);
    const rawPoints = duplicatePoints > 0 ? duplicatePoints : missingRanks * 5;
    const points = Math.min(MAX_PENALTY_CAP, rawPoints);

    roundPoints[pId] = points;
    details[pId] = {
      points,
      rawPoints,
      reason: 'incomplete_sequence',
      matchedCount: seq.matchedCount,
      redundantCards: seq.redundantCards,
    };
  }

  return { roundPoints, details };
}

/**
 * Dispatches round scoring based on ruleset ('rummy_lite' | 'sequence').
 */
export function scoreRound(params) {
  const mode = normalizeRuleset(params?.ruleset);
  if (mode === 'rummy_lite') {
    return scoreRummyRound(params);
  }
  return scoreSequenceRound(params);
}

/**
 * Computes sorted match standings (lowest cumulative penalty score leads).
 */
export function computeMatchStandings(
  matchScores = {},
  playerNames = {},
  botIds = [],
  targetScore = 100
) {
  const botSet = new Set(botIds || []);
  const playerIds = Object.keys(matchScores);

  const entries = playerIds.map((playerId) => {
    const score = Number(matchScores[playerId] ?? 0);
    const eliminated = targetScore > 0 && score >= targetScore;
    return {
      playerId,
      name: playerNames[playerId] || `Player ${playerId.replace('p', '')}`,
      score,
      isBot: botSet.has(playerId),
      eliminated,
      pointsToTarget: targetScore > 0 ? Math.max(0, targetScore - score) : null,
    };
  });

  entries.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    return a.playerId.localeCompare(b.playerId);
  });

  return entries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
    isLeader: idx === 0,
  }));
}
