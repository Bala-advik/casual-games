import { getCardPoints, isWildCard, sortHandBySuit } from './deck.js';

const SLOT_CAPACITIES = [4, 3, 3];

function parseOptions(optionsOrWildRank) {
  if (typeof optionsOrWildRank === 'string') {
    return { wildRank: optionsOrWildRank, allowAllWilds: false, minRunLength: 3, maxRunLength: 4 };
  }
  const opts = optionsOrWildRank || {};
  return {
    wildRank: opts.wildRank || null,
    allowAllWilds: Boolean(opts.allowAllWilds),
    minRunLength: opts.minRunLength ?? 3,
    maxRunLength: opts.maxRunLength ?? 4,
  };
}

function countGaps(sortedValues) {
  let gaps = 0;
  for (let i = 0; i < sortedValues.length - 1; i++) {
    const diff = sortedValues[i + 1] - sortedValues[i];
    if (diff <= 0) return Infinity;
    gaps += diff - 1;
  }
  return gaps;
}

/**
 * Checks if cards form a strict natural pure sequence (no printed jokers,
 * same suit, strictly consecutive ranks; supports Ace-low A-2-3 and Ace-high Q-K-A,
 * disallows wrap-around Q-K-A-2).
 * Note: A cut Wild Rank card used in its own natural suit & rank counts as natural in a Pure Run.
 */
function isNaturalPureRun(cards, minLen, maxLen) {
  if (!Array.isArray(cards) || cards.length < minLen || cards.length > maxLen) return false;
  if (cards.some((c) => !c || c.isJoker)) return false;

  const suit = cards[0].suit;
  if (!suit || suit === 'none' || !cards.every((c) => c.suit === suit)) return false;

  const values = cards.map((c) => c.value).sort((a, b) => a - b);
  if (countGaps(values) === 0) return true;

  // Check Ace-high (e.g. Q-K-A or J-Q-K-A) without wrap-around
  if (values[0] === 1) {
    const aceHigh = [...values.slice(1), 14];
    if (countGaps(aceHigh) === 0) return true;
  }

  return false;
}

/**
 * Checks if a group of cards is a valid Run (Sequence).
 * - Same suit, consecutive ranks (length 3 or 4 by default; configurable via options).
 * - Supports Ace-low (A-2-3) and Ace-high (Q-K-A), never wrap-around (K-A-2).
 * - When `isPureCheck === true`, no printed jokers or wild substitutions are allowed.
 * - Disallows all-wild/all-joker melds unless `options.allowAllWilds === true` (requires >= 1 natural card).
 */
export function isValidRun(cards, isPureCheck = false, options = {}) {
  const { wildRank, allowAllWilds, minRunLength, maxRunLength } = parseOptions(options);
  if (!Array.isArray(cards) || cards.length < minRunLength || cards.length > maxRunLength) {
    return false;
  }

  // Always check natural pure run first (also handles a cut wildRank card used naturally)
  if (isNaturalPureRun(cards, minRunLength, maxRunLength)) {
    return true;
  }
  if (isPureCheck) {
    return false;
  }

  const wilds = cards.filter((c) => isWildCard(c, wildRank));
  const naturals = cards.filter((c) => !isWildCard(c, wildRank));

  if (naturals.length === 0) {
    return allowAllWilds;
  }

  const suit = naturals[0].suit;
  if (!suit || suit === 'none' || !naturals.every((c) => c.suit === suit)) {
    return false;
  }

  const values = naturals.map((c) => c.value).sort((a, b) => a - b);
  let minGaps = countGaps(values);

  if (values[0] === 1) {
    const aceHigh = [...values.slice(1), 14];
    minGaps = Math.min(minGaps, countGaps(aceHigh));
  }

  return minGaps <= wilds.length;
}

/**
 * Checks if a group of cards is a valid Set (Trial).
 * - Length 3 or 4, same rank, all distinct suits.
 * - Wilds/Jokers can substitute missing suits, but >= 1 natural card is required
 *   (unless `options.allowAllWilds === true`).
 * - A natural set of the cut wildRank (e.g., 7♥ 7♦ 7♣ when wildRank='7') is valid.
 */
export function isValidSet(cards, options = {}) {
  const { wildRank, allowAllWilds } = parseOptions(options);
  if (!Array.isArray(cards) || (cards.length !== 3 && cards.length !== 4)) {
    return false;
  }

  // Check natural set (covers cut-wildRank cards forming a natural set of their own rank)
  if (cards.every((c) => c && !c.isJoker)) {
    const rank = cards[0].rank;
    const allSameRank = cards.every((c) => c.rank === rank);
    const distinctSuits = new Set(cards.map((c) => c.suit));
    if (allSameRank && distinctSuits.size === cards.length) {
      return true;
    }
  }

  const naturals = cards.filter((c) => !isWildCard(c, wildRank));
  if (naturals.length === 0) {
    return allowAllWilds;
  }

  const rank = naturals[0].rank;
  if (!naturals.every((c) => c.rank === rank)) return false;

  const suits = new Set(naturals.map((c) => c.suit));
  return suits.size === naturals.length;
}

/**
 * Classifies a group of cards into 'pure_run' | 'impure_run' | 'set' | 'invalid'.
 */
export function getMeldType(cards, options = {}) {
  if (isValidRun(cards, true, options)) return 'pure_run';
  if (isValidRun(cards, false, options)) return 'impure_run';
  if (isValidSet(cards, options)) return 'set';
  return 'invalid';
}

/**
 * Checks if a group of cards is a valid meld (Run or Set).
 */
export function isValidMeld(cards, options = {}) {
  return getMeldType(cards, options) !== 'invalid';
}

/**
 * Orders cards inside a valid meld cleanly for presentation (sequential order for runs, suit order for sets).
 */
export function sortMeldCards(cards, options = {}) {
  if (!Array.isArray(cards) || cards.length <= 1) return [...(cards || [])];
  const { wildRank } = parseOptions(options);
  const type = getMeldType(cards, options);

  if (type === 'pure_run') {
    const sorted = [...cards].sort((a, b) => a.value - b.value);
    if (sorted[0].value === 1 && sorted[sorted.length - 1].value === 13) {
      const [ace, ...rest] = sorted;
      return [...rest, ace];
    }
    return sorted;
  }

  if (type === 'impure_run') {
    const wilds = cards.filter((c) => isWildCard(c, wildRank));
    const naturals = cards.filter((c) => !isWildCard(c, wildRank)).sort((a, b) => a.value - b.value);
    if (naturals.length === 0) return [...cards];

    // Decide Ace-low vs Ace-high
    let orderedNaturals = naturals.map((c) => ({ card: c, effVal: c.value }));
    const lowGaps = countGaps(orderedNaturals.map((x) => x.effVal));
    if (orderedNaturals[0].effVal === 1) {
      const highCandidate = [
        ...orderedNaturals.slice(1),
        { card: orderedNaturals[0].card, effVal: 14 },
      ];
      if (countGaps(highCandidate.map((x) => x.effVal)) < lowGaps) {
        orderedNaturals = highCandidate;
      }
    }

    const arranged = [];
    let wildIdx = 0;
    for (let i = 0; i < orderedNaturals.length; i++) {
      arranged.push(orderedNaturals[i].card);
      if (i < orderedNaturals.length - 1) {
        const gap = orderedNaturals[i + 1].effVal - orderedNaturals[i].effVal - 1;
        for (let g = 0; g < gap && wildIdx < wilds.length; g++) {
          arranged.push(wilds[wildIdx++]);
        }
      }
    }
    while (wildIdx < wilds.length) {
      arranged.push(wilds[wildIdx++]);
    }
    return arranged;
  }

  // Set or fallback
  return [...cards].sort((a, b) => {
    const aW = isWildCard(a, wildRank);
    const bW = isWildCard(b, wildRank);
    if (aW !== bW) return aW ? 1 : -1;
    return (a.suit || '').localeCompare(b.suit || '');
  });
}

/**
 * Validates whether an arranged 4:3:3 meld structure (either nested [slot4, slot3a, slot3b]
 * or flat 10-card array) satisfies the Rummy Lite win condition (all 3 valid melds + >= 1 pure run).
 */
export function validateArrangedRummyWin(meldsOrFlatHand, options = {}) {
  let groups;
  if (
    Array.isArray(meldsOrFlatHand) &&
    meldsOrFlatHand.length === 3 &&
    meldsOrFlatHand.every((g) => Array.isArray(g))
  ) {
    groups = meldsOrFlatHand;
  } else if (Array.isArray(meldsOrFlatHand) && meldsOrFlatHand.length === 10) {
    groups = [
      meldsOrFlatHand.slice(0, 4),
      meldsOrFlatHand.slice(4, 7),
      meldsOrFlatHand.slice(7, 10),
    ];
  } else {
    return {
      isWin: false,
      error: 'Hand must be arranged into 4, 3, and 3 card meld slots (10 cards total).',
      melds: null,
      slotTypes: ['invalid', 'invalid', 'invalid'],
      hasPureSequence: false,
    };
  }

  if (groups[0].length !== 4 || groups[1].length !== 3 || groups[2].length !== 3) {
    return {
      isWin: false,
      error: 'Meld slots must contain exactly 4, 3, and 3 cards.',
      melds: null,
      slotTypes: groups.map((g) => getMeldType(g, options)),
      hasPureSequence: false,
    };
  }

  // Verify no duplicate card IDs across groups
  const flat = [...groups[0], ...groups[1], ...groups[2]];
  const idSet = new Set(flat.map((c) => c?.id));
  if (idSet.size !== 10 || idSet.has(undefined)) {
    return {
      isWin: false,
      error: 'Duplicate or invalid cards detected in melds.',
      melds: null,
      slotTypes: ['invalid', 'invalid', 'invalid'],
      hasPureSequence: false,
    };
  }

  const slotTypes = groups.map((g) => getMeldType(g, options));
  if (slotTypes[0] === 'invalid') {
    return {
      isWin: false,
      error: 'First slot (4 cards) does not form a valid run or set.',
      melds: null,
      slotTypes,
      hasPureSequence: false,
    };
  }
  if (slotTypes[1] === 'invalid') {
    return {
      isWin: false,
      error: 'Second slot (3 cards) does not form a valid run or set.',
      melds: null,
      slotTypes,
      hasPureSequence: false,
    };
  }
  if (slotTypes[2] === 'invalid') {
    return {
      isWin: false,
      error: 'Third slot (3 cards) does not form a valid run or set.',
      melds: null,
      slotTypes,
      hasPureSequence: false,
    };
  }

  const hasPureSequence = slotTypes.some((t) => t === 'pure_run');
  if (!hasPureSequence) {
    return {
      isWin: false,
      error: 'At least one pure sequence (run without jokers) is required.',
      melds: null,
      slotTypes,
      hasPureSequence: false,
    };
  }

  return {
    isWin: true,
    error: null,
    melds: groups.map((g) => sortMeldCards(g, options)),
    slotTypes,
    hasPureSequence: true,
  };
}

/**
 * Generates all valid 3-card and 4-card candidate melds as bitmasks over `hand`.
 */
function generateValidMeldCandidates(hand, options) {
  const n = hand.length;
  const { wildRank } = parseOptions(options);
  const candidates = [];

  // 3-card subsets
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        const cards = [hand[i], hand[j], hand[k]];
        const type = getMeldType(cards, options);
        if (type !== 'invalid') {
          const mask = (1 << i) | (1 << j) | (1 << k);
          const points =
            getCardPoints(cards[0], wildRank) +
            getCardPoints(cards[1], wildRank) +
            getCardPoints(cards[2], wildRank);
          candidates.push({
            mask,
            size: 3,
            type,
            isPure: type === 'pure_run',
            points,
            cards,
          });
        }
      }
    }
  }

  // 4-card subsets
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        for (let l = k + 1; l < n; l++) {
          const cards = [hand[i], hand[j], hand[k], hand[l]];
          const type = getMeldType(cards, options);
          if (type !== 'invalid') {
            const mask = (1 << i) | (1 << j) | (1 << k) | (1 << l);
            const points =
              getCardPoints(cards[0], wildRank) +
              getCardPoints(cards[1], wildRank) +
              getCardPoints(cards[2], wildRank) +
              getCardPoints(cards[3], wildRank);
            candidates.push({
              mask,
              size: 4,
              type,
              isPure: type === 'pure_run',
              points,
              cards,
            });
          }
        }
      }
    }
  }

  return candidates;
}

/**
 * Exact backtracking validator: checks whether a 10-card hand can be partitioned
 * into a winning 4:3:3 meld combination (with at least one pure sequence) regardless of order.
 */
export function validateRummyWin(hand, options = {}) {
  if (!Array.isArray(hand) || hand.length !== 10) {
    return { isWin: false, melds: null, hasPureSequence: false };
  }

  const allMask = (1 << 10) - 1;
  const candidates = generateValidMeldCandidates(hand, options);
  const fourMelds = candidates.filter((c) => c.size === 4);
  const threeMelds = candidates.filter((c) => c.size === 3);

  // Index 3-card melds by bitmask for O(1) complement lookup
  const threeByMask = new Map();
  for (const m of threeMelds) {
    threeByMask.set(m.mask, m);
  }

  for (const m4 of fourMelds) {
    const rem6Mask = allMask ^ m4.mask;
    for (const m3a of threeMelds) {
      if ((m3a.mask & rem6Mask) !== m3a.mask) continue;
      const m3bMask = rem6Mask ^ m3a.mask;
      if (m3bMask < m3a.mask) continue; // Avoid checking symmetric (A,B) and (B,A) twice
      const m3b = threeByMask.get(m3bMask);
      if (!m3b) continue;

      if (m4.isPure || m3a.isPure || m3b.isPure) {
        return {
          isWin: true,
          melds: [
            sortMeldCards(m4.cards, options),
            sortMeldCards(m3a.cards, options),
            sortMeldCards(m3b.cards, options),
          ],
          hasPureSequence: true,
        };
      }
    }
  }

  return { isWin: false, melds: null, hasPureSequence: false };
}

/**
 * Exact backtracking solver that finds the optimal disjoint meld partition fitting
 * the 4:3:3 slot structure (at most one 4-card meld and two 3-card melds) to minimize deadwood
 * and prioritize having a Pure Sequence.
 */
export function findOptimalMelds(hand = [], options = {}) {
  const { wildRank } = parseOptions(options);
  if (!Array.isArray(hand) || hand.length === 0) {
    return {
      melds: [],
      slots: [[], [], []],
      unmeldedCards: [],
      deadwood: 0,
      hasPureSequence: false,
      isWinningHand: false,
    };
  }

  // Fast path: check exact 10-card winning hand first
  if (hand.length === 10) {
    const winCheck = validateRummyWin(hand, options);
    if (winCheck.isWin) {
      return {
        melds: winCheck.melds,
        slots: winCheck.melds,
        unmeldedCards: [],
        deadwood: 0,
        hasPureSequence: true,
        isWinningHand: true,
      };
    }
  }

  // Limit bitmask search safely (standard hands are <= 14 cards)
  if (hand.length > 20) {
    const totalPts = hand.reduce((sum, c) => sum + getCardPoints(c, wildRank), 0);
    return {
      melds: [],
      slots: [[], [], []],
      unmeldedCards: [...hand],
      deadwood: totalPts,
      hasPureSequence: false,
      isWinningHand: false,
    };
  }

  const totalHandPoints = hand.reduce((sum, c) => sum + getCardPoints(c, wildRank), 0);
  const candidates = generateValidMeldCandidates(hand, options);
  const fourMelds = candidates.filter((c) => c.size === 4);
  const threeMelds = candidates.filter((c) => c.size === 3);

  // Rank a candidate selection (higher score is better)
  const scoreSelection = (chosenMelds) => {
    let meldedPoints = 0;
    let meldedCount = 0;
    let hasPure = false;
    let pureCount = 0;
    for (const m of chosenMelds) {
      meldedPoints += m.points;
      meldedCount += m.size;
      if (m.isPure) {
        hasPure = true;
        pureCount++;
      }
    }
    const deadwood = totalHandPoints - meldedPoints;
    const isWin =
      hand.length === 10 &&
      chosenMelds.length === 3 &&
      meldedCount === 10 &&
      hasPure;

    // Composite priority:
    // 1. Exact win
    // 2. Lowest deadwood (weighted heavily) + pure sequence bonus
    // 3. More melded cards & pure sequences
    const composite =
      (isWin ? 1_000_000 : 0) +
      (hasPure ? 250 : 0) +
      (1000 - deadwood) * 10 +
      meldedCount * 15 +
      pureCount * 5;

    return { composite, deadwood, hasPure, isWin };
  };

  let bestChosen = [];
  let bestScore = scoreSelection([]);

  const consider = (chosen) => {
    const s = scoreSelection(chosen);
    if (s.composite > bestScore.composite) {
      bestScore = s;
      bestChosen = chosen;
    }
  };

  // Option A: 0 four-card melds, 1..2 three-card melds
  for (let i = 0; i < threeMelds.length; i++) {
    const m3a = threeMelds[i];
    consider([m3a]);
    for (let j = i + 1; j < threeMelds.length; j++) {
      const m3b = threeMelds[j];
      if ((m3a.mask & m3b.mask) === 0) {
        consider([m3a, m3b]);
      }
    }
  }

  // Option B: 1 four-card meld + 0..2 three-card melds
  for (let f = 0; f < fourMelds.length; f++) {
    const m4 = fourMelds[f];
    consider([m4]);

    // Filter compatible 3-card melds once per 4-card meld for speed
    const compatThrees = [];
    for (let i = 0; i < threeMelds.length; i++) {
      if ((m4.mask & threeMelds[i].mask) === 0) {
        compatThrees.push(threeMelds[i]);
      }
    }

    for (let i = 0; i < compatThrees.length; i++) {
      const m3a = compatThrees[i];
      consider([m4, m3a]);
      for (let j = i + 1; j < compatThrees.length; j++) {
        const m3b = compatThrees[j];
        if ((m3a.mask & m3b.mask) === 0) {
          consider([m4, m3a, m3b]);
        }
      }
    }
  }

  // Map bestChosen into the 4:3:3 slot layout
  const slots = [[], [], []];
  let usedMask = 0;
  let threeSlotCursor = 1;
  const sortedMelds = [];

  // Place 4-card meld in slot 0 first, then 3-card melds in slots 1 and 2
  const fourSelected = bestChosen.find((m) => m.size === 4);
  if (fourSelected) {
    const ordered = sortMeldCards(fourSelected.cards, options);
    slots[0] = ordered;
    sortedMelds.push(ordered);
    usedMask |= fourSelected.mask;
  }

  for (const m of bestChosen) {
    if (m.size === 3 && threeSlotCursor <= 2) {
      const ordered = sortMeldCards(m.cards, options);
      slots[threeSlotCursor++] = ordered;
      sortedMelds.push(ordered);
      usedMask |= m.mask;
    }
  }

  const unmeldedCards = [];
  for (let i = 0; i < hand.length; i++) {
    if ((usedMask & (1 << i)) === 0) {
      unmeldedCards.push(hand[i]);
    }
  }

  return {
    melds: sortedMelds,
    slots,
    unmeldedCards,
    deadwood: bestScore.deadwood,
    hasPureSequence: bestScore.hasPure,
    isWinningHand: bestScore.isWin,
  };
}

/**
 * Calculates minimum unmelded deadwood points for a hand.
 */
export function calculateDeadwood(hand, options = {}) {
  return findOptimalMelds(hand, options).deadwood;
}

/**
 * Automatically arranges a hand into the optimal 4:3:3 meld slots plus remaining cards.
 * Guarantees strict card conservation (every card appears in exactly one slot or remaining).
 */
export function autoArrangeMelds(hand, options = {}) {
  const { wildRank } = parseOptions(options);
  const optimal = findOptimalMelds(hand, options);
  const remaining = sortHandBySuit(optimal.unmeldedCards, wildRank);

  return {
    melds: optimal.slots,
    remaining,
    hasPureSequence: optimal.hasPureSequence,
    deadwood: optimal.deadwood,
    isWinningHand: optimal.isWinningHand,
  };
}

/**
 * Genuine meld-aware hand sort: places discovered valid melds first (cleanly ordered),
 * followed by remaining unmelded cards grouped by suit and rank (wilds at the end).
 */
export function sortHandByMelds(hand, options = {}) {
  if (!Array.isArray(hand) || hand.length === 0) return [];
  const { wildRank } = parseOptions(options);
  const { melds, unmeldedCards } = findOptimalMelds(hand, options);
  const flatMelds = melds.flat();
  const sortedRemainder = sortHandBySuit(unmeldedCards, wildRank);
  return [...flatMelds, ...sortedRemainder];
}

/**
 * Analyzes a player's current Rummy Lite hand + meld slots for HUD rendering and declare checks.
 */
export function analyzeRummyHand(hand = [], melds = [[], [], []], options = {}) {
  const safeMelds = [
    Array.isArray(melds?.[0]) ? melds[0] : [],
    Array.isArray(melds?.[1]) ? melds[1] : [],
    Array.isArray(melds?.[2]) ? melds[2] : [],
  ];
  const safeHand = Array.isArray(hand) ? hand : [];

  const slotStates = SLOT_CAPACITIES.map((capacity, index) => {
    const cards = safeMelds[index];
    const isFull = cards.length === capacity;
    const type = isFull ? getMeldType(cards, options) : 'incomplete';
    const isValid = isFull && type !== 'invalid';
    const isPureRun = isFull && type === 'pure_run';
    return {
      index,
      capacity,
      count: cards.length,
      isFull,
      type,
      isValid,
      isPureRun,
      missingCount: Math.max(0, capacity - cards.length),
    };
  });

  const hasPureSequence = slotStates.some((s) => s.isPureRun);
  const allSlotsValid = slotStates.every((s) => s.isValid);
  const isReadyToDeclare = allSlotsValid && hasPureSequence;
  const totalCards = safeHand.length + safeMelds[0].length + safeMelds[1].length + safeMelds[2].length;

  // Compute live deadwood: cards in valid filled slots contribute 0;
  // evaluate optimal deadwood across remaining cards (hand + incomplete/invalid slots)
  let deadwood = 0;
  if (!(isReadyToDeclare && safeHand.length <= 1)) {
    const unconfirmedCards = [...safeHand];
    slotStates.forEach((slot, idx) => {
      if (!slot.isValid) {
        unconfirmedCards.push(...safeMelds[idx]);
      }
    });
    deadwood = calculateDeadwood(unconfirmedCards, options);
  }

  const canAutoDeclare = isReadyToDeclare && safeHand.length === 1;

  return {
    slotStates,
    hasPureSequence,
    isReadyToDeclare,
    deadwood,
    totalCards,
    canAutoDeclare,
  };
}
