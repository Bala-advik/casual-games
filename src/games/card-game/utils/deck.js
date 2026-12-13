// Card Constants & Core Deck Utilities
const ASSET_BASE_URL =
  typeof import.meta !== 'undefined' &&
  import.meta.env &&
  typeof import.meta.env.BASE_URL === 'string'
    ? import.meta.env.BASE_URL
    : '/';

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];

export const RULESETS = {
  SEQUENCE: 'sequence',
  RUMMY_LITE: 'rummy_lite',
};

export const SUIT_SYMBOLS = {
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  spades: '♠',
};

export const SUIT_COLORS = {
  hearts: 'text-red-500',
  diamonds: 'text-red-500',
  clubs: 'text-slate-200',
  spades: 'text-slate-200',
};

export const SUIT_COLORS_LIGHT = {
  hearts: 'text-rose-600',
  diamonds: 'text-rose-600',
  clubs: 'text-slate-900',
  spades: 'text-slate-900',
};

/**
 * Normalizes legacy or variant ruleset identifiers to canonical IDs:
 * 'sequence' | 'rummy_lite'
 */
export function normalizeRuleset(ruleset) {
  if (ruleset === 'rummy_lite') return 'rummy_lite';
  if (ruleset === 'sequence' || ruleset === 'royal_sequence') return 'sequence';
  return 'sequence';
}

/**
 * Numerical value for rank sorting (Ace = 1, Jack = 11, Queen = 12, King = 13, Joker = 99).
 */
export function getRankValue(rank) {
  switch (rank) {
    case 'A':
      return 1;
    case 'J':
      return 11;
    case 'Q':
      return 12;
    case 'K':
      return 13;
    case 'Joker':
      return 99;
    default: {
      const parsed = parseInt(rank, 10);
      return Number.isNaN(parsed) ? 0 : parsed;
    }
  }
}

/**
 * Checks whether a card acts as a wildcard (printed Joker or matches the cut Wild Rank).
 */
export function isWildCard(card, wildRank = null) {
  if (!card) return false;
  if (card.isJoker) return true;
  if (wildRank && card.rank === wildRank) return true;
  return false;
}

/**
 * Compact display label for logs, accessibility, and HUD badges.
 */
export function getCardLabel(card) {
  if (!card) return '';
  if (card.isJoker) return card.name || 'Joker';
  const symbol = SUIT_SYMBOLS[card.suit] || '';
  return `${card.rank}${symbol}`;
}

/**
 * Card penalty point value:
 * - Printed Joker or cut Wild Joker = 0 pts
 * - Ace, J, Q, K = 10 pts
 * - Number cards 2..10 = face value
 */
export function getCardPoints(card, wildRank = null) {
  if (!card || isWildCard(card, wildRank)) return 0;
  if (card.rank === 'A' || card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') {
    return 10;
  }
  const value = getRankValue(card.rank);
  return value >= 2 && value <= 10 ? value : 10;
}

/**
 * Generate a fresh deck:
 * - 2 decks (108 cards, 4 Jokers) for 4 players, Sequence mode, or when options.decks === 2
 * - 1 deck (54 cards, 2 Jokers) for 2-3 player Rummy Lite by default
 */
export function createDeck(numPlayers = 2, options = {}) {
  const {
    decks,
    ruleset,
    includeJokers = true,
    jokersPerDeck = 2,
  } = options || {};

  const normalizedRuleset = ruleset ? normalizeRuleset(ruleset) : null;
  let numDecks;
  if (Number.isInteger(decks) && decks >= 1) {
    numDecks = decks;
  } else if (numPlayers >= 4 || normalizedRuleset === 'sequence') {
    numDecks = 2;
  } else {
    numDecks = 1;
  }

  const deck = [];
  let idCounter = 0;

  for (let deckNum = 0; deckNum < numDecks; deckNum++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        let fileNameRank = rank;
        if (rank === 'A') fileNameRank = 'ace';
        else if (rank === 'J') fileNameRank = 'jack';
        else if (rank === 'Q') fileNameRank = 'queen';
        else if (rank === 'K') fileNameRank = 'king';

        const name = `${rank} of ${suit.charAt(0).toUpperCase() + suit.slice(1)}`;
        const svg = `${ASSET_BASE_URL}svgs/${fileNameRank}_of_${suit}.svg`;

        deck.push({
          id: `c_${deckNum}_${suit}_${rank}_${idCounter++}`,
          suit,
          rank,
          value: getRankValue(rank),
          isJoker: false,
          deckIndex: deckNum,
          name,
          svg,
        });
      }
    }
  }

  if (includeJokers && jokersPerDeck > 0) {
    for (let i = 0; i < numDecks; i++) {
      for (let j = 0; j < jokersPerDeck; j++) {
        const isRed = j % 2 === 0;
        deck.push({
          id: `joker_${isRed ? 'red' : 'black'}_${i}_${j}`,
          suit: 'none',
          rank: 'Joker',
          value: 99,
          isJoker: true,
          deckIndex: i,
          name: isRed ? 'Red Joker' : 'Black Joker',
          svg: `${ASSET_BASE_URL}svgs/${isRed ? 'joker_red' : 'joker_black'}.svg`,
        });
      }
    }
  }

  return deck;
}

/**
 * Fisher-Yates shuffle returning a new array. Accepts optional rng for deterministic tests.
 */
export function shuffle(array, rng = Math.random) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const shuffleDeck = shuffle;

/**
 * Deals `handSize` cards to `numPlayers` players ('p1'..'pN') without mutating input deck.
 */
export function dealCards(deck, numPlayers = 2, handSize = 13) {
  const remainingDeck = [...deck];
  const hands = { p1: [], p2: [], p3: [], p4: [] };
  const clampedPlayers = Math.max(2, Math.min(4, numPlayers));

  for (let i = 1; i <= clampedPlayers; i++) {
    const pId = `p${i}`;
    hands[pId] = remainingDeck.splice(0, handSize);
  }

  return { hands, remainingDeck };
}

/**
 * Cuts a face-up Wild Joker indicator card from the stock pile.
 * If the cut card is a printed Joker, Aces become the wild rank (classic Rummy rule).
 */
export function pickWildCard(deck) {
  const remainingDeck = [...deck];
  if (remainingDeck.length === 0) {
    return { wildCard: null, wildRank: null, remainingDeck };
  }

  // Prefer cutting a non-joker card so the indicator clearly shows a rank; fallback to top card
  const nonJokerIdx = remainingDeck.findIndex((c) => !c.isJoker);
  const cutIdx = nonJokerIdx !== -1 ? nonJokerIdx : 0;
  const [wildCard] = remainingDeck.splice(cutIdx, 1);
  const wildRank = wildCard.isJoker ? 'A' : wildCard.rank;

  return { wildCard, wildRank, remainingDeck };
}

/**
 * Check if a 13-card Sequence hand wins:
 * All non-wild cards have unique ranks (wilds fill any missing ranks).
 */
export function checkWinCondition(hand, wildRank = null) {
  if (!Array.isArray(hand) || hand.length !== 13) return false;
  const nonWilds = hand.filter((c) => !isWildCard(c, wildRank));
  const uniqueRanks = new Set(nonWilds.map((c) => c.rank));
  return uniqueRanks.size === nonWilds.length;
}

export const checkWin = checkWinCondition;

/**
 * Checks if a card is redundant (duplicate rank) in a Sequence hand.
 */
export function isRedundant(card, hand, wildRank = null) {
  if (!card || !Array.isArray(hand) || isWildCard(card, wildRank)) return false;
  let count = 0;
  for (const c of hand) {
    if (!isWildCard(c, wildRank) && c.rank === card.rank) {
      count++;
      if (count > 1) return true;
    }
  }
  return false;
}

/**
 * Map a player's hand to the 13 rank slots (A..K) for Sequence mode progress.
 */
export function getHandSequenceMapping(hand = [], wildRank = null) {
  const mapping = {};
  const usedCardIds = new Set();
  const wilds = hand.filter((c) => isWildCard(c, wildRank));
  let wildIndex = 0;

  // First pass: match natural cards to exact ranks
  for (const rank of RANKS) {
    const matchingCard = hand.find(
      (c) => !isWildCard(c, wildRank) && c.rank === rank && !usedCardIds.has(c.id)
    );
    if (matchingCard) {
      mapping[rank] = { matched: true, card: matchingCard, isWildcard: false };
      usedCardIds.add(matchingCard.id);
    } else {
      mapping[rank] = { matched: false, card: null, isWildcard: false };
    }
  }

  // Second pass: fill remaining empty slots with wildcards/jokers
  for (const rank of RANKS) {
    if (!mapping[rank].matched && wildIndex < wilds.length) {
      mapping[rank] = {
        matched: true,
        card: wilds[wildIndex],
        isWildcard: true,
        wildcardRank: rank,
      };
      usedCardIds.add(wilds[wildIndex].id);
      wildIndex++;
    }
  }

  const redundantCards = hand.filter(
    (c) => !usedCardIds.has(c.id) && !isWildCard(c, wildRank)
  );
  const unusedJokers = wilds.slice(wildIndex);
  const matchedCount = Object.values(mapping).filter((slot) => slot.matched).length;

  return {
    mapping,
    redundantCards,
    unusedJokers,
    matchedCount,
    isWin: matchedCount === RANKS.length,
  };
}

/**
 * Sort hand by Rank (A..K, then Suit, with Wilds/Jokers grouped at the end).
 */
export function sortHandByRank(hand, wildRank = null) {
  return [...hand].sort((a, b) => {
    const aWild = isWildCard(a, wildRank);
    const bWild = isWildCard(b, wildRank);
    if (aWild && !bWild) return 1;
    if (!aWild && bWild) return -1;
    if (aWild && bWild) {
      if (a.isJoker !== b.isJoker) return a.isJoker ? 1 : -1;
      if (a.value !== b.value) return a.value - b.value;
      return a.name.localeCompare(b.name);
    }

    if (a.value !== b.value) return a.value - b.value;
    if (a.suit !== b.suit) return a.suit.localeCompare(b.suit);
    return a.id.localeCompare(b.id);
  });
}

/**
 * Sort hand by Suit (Clubs, Diamonds, Hearts, Spades), then Rank, with Wilds/Jokers at the end.
 */
export function sortHandBySuit(hand, wildRank = null) {
  return [...hand].sort((a, b) => {
    const aWild = isWildCard(a, wildRank);
    const bWild = isWildCard(b, wildRank);
    if (aWild && !bWild) return 1;
    if (!aWild && bWild) return -1;
    if (aWild && bWild) {
      if (a.isJoker !== b.isJoker) return a.isJoker ? 1 : -1;
      if (a.value !== b.value) return a.value - b.value;
      return a.name.localeCompare(b.name);
    }

    if (a.suit !== b.suit) return a.suit.localeCompare(b.suit);
    if (a.value !== b.value) return a.value - b.value;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Backward-compatible basic PC discard evaluator.
 * Prefer `decideAiDiscard` from `src/utils/aiEngine.js` for difficulty-aware strategic AI.
 */
export function evaluatePcDiscard(hand, ruleset = 'sequence', wildRank = null) {
  if (!Array.isArray(hand) || hand.length === 0) return null;
  const mode = normalizeRuleset(ruleset);

  if (mode === 'rummy_lite') {
    const nonWilds = hand.filter((c) => !isWildCard(c, wildRank));
    if (nonWilds.length === 0) return hand[0];

    let bestDiscard = nonWilds[0];
    let minNeighbors = Infinity;

    for (const card of nonWilds) {
      let neighbors = 0;
      for (const other of nonWilds) {
        if (card.id === other.id) continue;
        if (card.suit === other.suit) {
          const dist = Math.abs(card.value - other.value);
          const aceDist = card.value === 1 ? Math.abs(14 - other.value) : other.value === 1 ? Math.abs(card.value - 14) : Infinity;
          if (Math.min(dist, aceDist) <= 2) neighbors++;
        }
        if (card.rank === other.rank && card.suit !== other.suit) neighbors++;
      }

      if (
        neighbors < minNeighbors ||
        (neighbors === minNeighbors && getCardPoints(card, wildRank) > getCardPoints(bestDiscard, wildRank))
      ) {
        minNeighbors = neighbors;
        bestDiscard = card;
      }
    }
    return bestDiscard;
  }

  const nonWilds = hand.filter((c) => !isWildCard(c, wildRank));
  const rankCounts = {};
  for (const card of nonWilds) {
    rankCounts[card.rank] = (rankCounts[card.rank] || 0) + 1;
  }

  const duplicates = nonWilds.filter((c) => rankCounts[c.rank] > 1);
  if (duplicates.length > 0) {
    duplicates.sort((a, b) => getCardPoints(b, wildRank) - getCardPoints(a, wildRank));
    return duplicates[0];
  }

  const wilds = hand.filter((c) => isWildCard(c, wildRank));
  if (wilds.length > 1) return wilds[0];

  const sortedNonWilds = [...nonWilds].sort((a, b) => getCardPoints(b, wildRank) - getCardPoints(a, wildRank));
  return sortedNonWilds[0] || hand[0];
}
