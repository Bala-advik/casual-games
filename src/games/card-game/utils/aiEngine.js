import {
  checkWinCondition,
  getCardPoints,
  isWildCard,
  normalizeRuleset,
} from './deck.js';
import { findOptimalMelds, validateRummyWin } from './rummyLogic.js';

const VALID_DIFFICULTIES = new Set(['easy', 'normal', 'hard']);

function normalizeDifficulty(difficulty) {
  return VALID_DIFFICULTIES.has(difficulty) ? difficulty : 'normal';
}

/**
 * Counts near-meld synergies (suited adjacent/1-gap connectors & rank pairs) among unmelded cards.
 */
function evaluatePartialMeldSynergy(unmeldedCards, wildRank = null) {
  const naturals = unmeldedCards.filter((c) => !isWildCard(c, wildRank));
  let synergy = 0;

  for (let i = 0; i < naturals.length; i++) {
    const a = naturals[i];
    for (let j = i + 1; j < naturals.length; j++) {
      const b = naturals[j];
      if (a.suit === b.suit) {
        const directDist = Math.abs(a.value - b.value);
        const aceDist =
          a.value === 1
            ? Math.abs(14 - b.value)
            : b.value === 1
              ? Math.abs(a.value - 14)
              : Infinity;
        const dist = Math.min(directDist, aceDist);
        if (dist === 1) synergy += 10; // strong suited connector (helps pure runs!)
        else if (dist === 2) synergy += 5; // 1-gap suited connector
      } else if (a.rank === b.rank) {
        synergy += 7; // rank pair of different suits (helps sets)
      }
    }
  }

  return synergy;
}

/**
 * Computes a heuristic utility score for a 10-card Rummy Lite hand (higher is better).
 */
export function evaluateRummyHandUtility(hand, options = {}) {
  const { wildRank = null } = options;
  const optimal = findOptimalMelds(hand, { wildRank });

  if (optimal.isWinningHand) {
    return {
      utility: 10000,
      optimal,
    };
  }

  const wildCount = hand.filter((c) => isWildCard(c, wildRank)).length;
  const partialSynergy = evaluatePartialMeldSynergy(optimal.unmeldedCards, wildRank);

  const utility =
    -optimal.deadwood * 2.5 +
    (optimal.hasPureSequence ? 55 : 0) +
    optimal.melds.length * 22 +
    partialSynergy +
    wildCount * 18;

  return {
    utility,
    optimal,
  };
}

/**
 * Decides whether AI should draw from the Draw Deck or Discard Pile.
 * Returns { source: 'deck' | 'discard', reason: string }.
 */
export function decideAiDraw(
  hand = [],
  topDiscard = null,
  ruleset = 'sequence',
  difficulty = 'normal',
  options = {}
) {
  const mode = normalizeRuleset(ruleset);
  const level = normalizeDifficulty(difficulty);
  const { wildRank = null, rng = Math.random } = options;

  if (!topDiscard) {
    return { source: 'deck', reason: 'Discard pile is empty' };
  }

  // Royal Sequence mode: take discard if it is wild or fills a missing rank
  if (mode === 'sequence') {
    const isWild = isWildCard(topDiscard, wildRank);
    const existingRanks = new Set(
      hand.filter((c) => !isWildCard(c, wildRank)).map((c) => c.rank)
    );
    const isNeeded = isWild || !existingRanks.has(topDiscard.rank);

    if (!isNeeded) {
      return { source: 'deck', reason: 'Discard rank already held' };
    }

    if (level === 'easy' && !isWild && rng() > 0.65) {
      return { source: 'deck', reason: 'Easy AI skipped open discard' };
    }

    return {
      source: 'discard',
      reason: isWild ? 'Picked wildcard from discard' : `Needed missing rank ${topDiscard.rank}`,
    };
  }

  // Rummy Lite mode: evaluate deadwood/meld improvement & pure run progress
  if (isWildCard(topDiscard, wildRank)) {
    if (level === 'easy' && rng() > 0.75) {
      return { source: 'deck', reason: 'Easy AI skipped open wildcard' };
    }
    return { source: 'discard', reason: 'Picked wildcard from discard' };
  }

  const currentEval = evaluateRummyHandUtility(hand, { wildRank });
  const extendedHand = [...hand, topDiscard];

  let bestAfterUtility = -Infinity;
  let bestAfterDeadwood = Infinity;
  let gainsPureSequence = false;
  let winsImmediately = false;

  for (let i = 0; i < extendedHand.length; i++) {
    const candidateDiscard = extendedHand[i];
    // Cannot immediately re-discard the exact card just picked unless winning
    if (candidateDiscard.id === topDiscard.id) continue;

    const remaining = extendedHand.filter((c) => c.id !== candidateDiscard.id);
    if (remaining.length === 10 && validateRummyWin(remaining, { wildRank }).isWin) {
      winsImmediately = true;
      break;
    }

    const postEval = evaluateRummyHandUtility(remaining, { wildRank });
    if (postEval.utility > bestAfterUtility) {
      bestAfterUtility = postEval.utility;
      bestAfterDeadwood = postEval.optimal.deadwood;
      gainsPureSequence =
        !currentEval.optimal.hasPureSequence && postEval.optimal.hasPureSequence;
    }
  }

  if (winsImmediately) {
    if (level === 'easy' && rng() > 0.85) {
      return { source: 'deck', reason: 'Easy AI missed winning pickup' };
    }
    return { source: 'discard', reason: 'Completes winning Rummy hand' };
  }

  if (gainsPureSequence && (level === 'hard' || level === 'normal')) {
    return { source: 'discard', reason: 'Completes required Pure Sequence' };
  }

  const deadwoodDrop = currentEval.optimal.deadwood - bestAfterDeadwood;
  const utilityGain = bestAfterUtility - currentEval.utility;

  if (level === 'hard') {
    if (deadwoodDrop >= 5 || utilityGain >= 14) {
      return { source: 'discard', reason: `Improves melds/deadwood (-${Math.max(0, deadwoodDrop)} pts)` };
    }
  } else if (level === 'normal') {
    if (deadwoodDrop >= 8 || utilityGain >= 18) {
      return { source: 'discard', reason: 'Reduces deadwood and strengthens melds' };
    }
  } else if (level === 'easy') {
    if ((deadwoodDrop >= 12 || utilityGain >= 24) && rng() < 0.65) {
      return { source: 'discard', reason: 'Improves hand' };
    }
  }

  return { source: 'deck', reason: 'Draw from unseen deck' };
}

/**
 * Decides which card AI should discard.
 * Returns { card, isWin: boolean, melds: Array | null, reason: string }.
 */
export function decideAiDiscard(
  hand = [],
  ruleset = 'sequence',
  difficulty = 'normal',
  options = {}
) {
  if (!Array.isArray(hand) || hand.length === 0) {
    return { card: null, isWin: false, melds: null, reason: 'Empty hand' };
  }

  const mode = normalizeRuleset(ruleset);
  const level = normalizeDifficulty(difficulty);
  const {
    wildRank = null,
    forbiddenDiscardId = null,
    opponentPickedCards = [],
    rng = Math.random,
  } = options;

  const eligible = hand.filter((c) => c.id !== forbiddenDiscardId);
  const candidates = eligible.length > 0 ? eligible : hand;

  // Royal Sequence discard strategy
  if (mode === 'sequence') {
    // 1. Check immediate win
    for (const candidate of candidates) {
      const remaining = hand.filter((c) => c.id !== candidate.id);
      if (checkWinCondition(remaining, wildRank)) {
        return {
          card: candidate,
          isWin: true,
          melds: null,
          reason: 'Completes A-K Royal Sequence',
        };
      }
    }

    const nonWilds = candidates.filter((c) => !isWildCard(c, wildRank));
    const rankCounts = {};
    for (const c of hand) {
      if (!isWildCard(c, wildRank)) {
        rankCounts[c.rank] = (rankCounts[c.rank] || 0) + 1;
      }
    }

    const duplicates = nonWilds.filter((c) => rankCounts[c.rank] > 1);
    if (duplicates.length > 0) {
      if (level === 'easy') {
        const chosen = duplicates[Math.floor(rng() * duplicates.length)];
        return { card: chosen, isWin: false, melds: null, reason: 'Discarded duplicate rank' };
      }
      // Normal & Hard discard highest point duplicate to minimize penalty exposure
      duplicates.sort((a, b) => getCardPoints(b, wildRank) - getCardPoints(a, wildRank));
      return {
        card: duplicates[0],
        isWin: false,
        melds: null,
        reason: 'Discarded highest-point duplicate rank',
      };
    }

    // No duplicates among non-wilds: discard highest point non-wild (or spare wild if all wilds)
    if (nonWilds.length > 0) {
      nonWilds.sort((a, b) => getCardPoints(b, wildRank) - getCardPoints(a, wildRank));
      return { card: nonWilds[0], isWin: false, melds: null, reason: 'Discarded highest-point card' };
    }

    return { card: candidates[0], isWin: false, melds: null, reason: 'Discarded fallback card' };
  }

  // Rummy Lite discard strategy
  // 1. Immediate win check (checks all candidates; also checks forbidden card ONLY if it wins!)
  for (const candidate of hand) {
    const remaining = hand.filter((c) => c.id !== candidate.id);
    if (remaining.length === 10) {
      const winCheck = validateRummyWin(remaining, { wildRank });
      if (winCheck.isWin) {
        return {
          card: candidate,
          isWin: true,
          melds: winCheck.melds,
          reason: 'Completes valid 4:3:3 Rummy melds with Pure Sequence',
        };
      }
    }
  }

  // 2. Evaluate post-discard utility for each eligible candidate
  const allWilds = candidates.every((c) => isWildCard(c, wildRank));
  const scored = candidates.map((candidate) => {
    const remaining = hand.filter((c) => c.id !== candidate.id);
    const postEval = evaluateRummyHandUtility(remaining, { wildRank });
    let score = postEval.utility;

    // Never discard a wild card if natural cards exist
    if (!allWilds && isWildCard(candidate, wildRank)) {
      score -= 120;
    }

    // Slight preference to shed high-point deadwood cards
    score += getCardPoints(candidate, wildRank) * (level === 'hard' ? 0.6 : 0.35);

    // On hard mode, avoid feeding cards related to what opponents recently picked from discard
    if (level === 'hard' && Array.isArray(opponentPickedCards) && opponentPickedCards.length > 0) {
      for (const picked of opponentPickedCards) {
        if (!picked) continue;
        if (picked.rank === candidate.rank) score -= 10;
        if (picked.suit === candidate.suit && Math.abs(picked.value - candidate.value) <= 2) {
          score -= 12;
        }
      }
    }

    return {
      card: candidate,
      score,
      deadwood: postEval.optimal.deadwood,
      hasPureSequence: postEval.optimal.hasPureSequence,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  let chosen = scored[0];
  if (level === 'normal' && scored.length > 1) {
    // Small natural variety when top 2 discards are nearly tied
    if (scored[0].score - scored[1].score <= 4 && rng() < 0.2) {
      chosen = scored[1];
    }
  } else if (level === 'easy' && scored.length > 1) {
    const poolSize = Math.min(3, scored.length);
    const safePool = scored.slice(0, poolSize).filter((x) => !isWildCard(x.card, wildRank));
    const pool = safePool.length > 0 ? safePool : scored.slice(0, poolSize);
    chosen = pool[Math.floor(rng() * pool.length)];
  }

  return {
    card: chosen.card,
    isWin: false,
    melds: null,
    reason: `Minimizes deadwood (${chosen.deadwood} pts)`,
  };
}

/**
 * Convenience helper executing a full AI turn (draw + discard) against known top cards.
 */
export function computeAiTurn(
  hand,
  topDiscard,
  deckTopCard,
  ruleset = 'sequence',
  difficulty = 'normal',
  options = {}
) {
  const drawDecision = decideAiDraw(hand, topDiscard, ruleset, difficulty, options);
  const drawnCard = drawDecision.source === 'discard' && topDiscard ? topDiscard : deckTopCard;
  const handAfterDraw = drawnCard ? [...hand, drawnCard] : [...hand];

  const discardDecision = decideAiDiscard(handAfterDraw, ruleset, difficulty, {
    ...options,
    forbiddenDiscardId: drawDecision.source === 'discard' && topDiscard ? topDiscard.id : null,
  });

  return {
    drawDecision,
    drawnCard,
    discardDecision,
  };
}
