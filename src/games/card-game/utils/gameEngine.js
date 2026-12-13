import {
  checkWinCondition,
  createDeck,
  getCardLabel,
  normalizeRuleset,
  pickWildCard,
  shuffle,
  sortHandByRank,
  sortHandBySuit,
} from './deck.js';
import {
  autoArrangeMelds,
  findOptimalMelds,
  sortHandByMelds,
  validateArrangedRummyWin,
  validateRummyWin,
} from './rummyLogic.js';
import {
  computeMatchStandings,
  getDropPenalty,
  scoreRound,
} from './scoring.js';
import { decideAiDiscard } from './aiEngine.js';

const SLOT_CAPACITIES = [4, 3, 3];
const MAX_LOGS = 80;
const MAX_MELD_HISTORY = 15;

const DEFAULT_PLAYER_NAMES = {
  p1: 'Player 1',
  p2: 'Bot Alpha',
  p3: 'CPU Master',
  p4: 'AI Genius',
};

function makeEmptyHands() {
  return { p1: [], p2: [], p3: [], p4: [] };
}

function makeEmptyMelds() {
  return {
    p1: [[], [], []],
    p2: [[], [], []],
    p3: [[], [], []],
    p4: [[], [], []],
  };
}

function makeEmptyHistory() {
  return { p1: [], p2: [], p3: [], p4: [] };
}

function appendLog(logs, entry) {
  const nextEntry = {
    id: `${entry.turn || 0}_${Date.now()}_${logs.length}`,
    turn: entry.turn || 1,
    category: entry.category || 'system',
    text: entry.text,
    playerId: entry.playerId || null,
    timestamp: Date.now(),
  };
  return [nextEntry, ...logs].slice(0, MAX_LOGS);
}

function isPlayerEliminated(state, playerId) {
  return (
    Number(state?.targetScore || 0) > 0 &&
    Number(state?.matchScores?.[playerId] || 0) >= Number(state.targetScore)
  );
}

function getEligibleRoundPlayerIds(state) {
  const playerIds = state?.playerIds || [];
  if (Number(state?.targetScore || 0) <= 0) return playerIds;
  return playerIds.filter((id) => !isPlayerEliminated(state, id));
}

function getNextActivePlayer(state, fromPlayerId) {
  const activeSeats = state.playerIds.filter(
    (id) => !state.droppedPlayers[id] && !isPlayerEliminated(state, id)
  );
  if (activeSeats.length === 0) return fromPlayerId;

  const startIdx = state.playerIds.indexOf(fromPlayerId);
  for (let offset = 1; offset <= state.playerIds.length; offset++) {
    const candidate = state.playerIds[(startIdx + offset) % state.playerIds.length];
    if (!state.droppedPlayers[candidate] && !isPlayerEliminated(state, candidate)) {
      return candidate;
    }
  }
  return activeSeats[0];
}

function pushMeldSnapshot(meldHistory, playerId, hand, melds) {
  const prevStack = meldHistory[playerId] || [];
  const snapshot = {
    hand: [...hand],
    melds: melds.map((slot) => [...slot]),
  };
  return {
    ...meldHistory,
    [playerId]: [...prevStack.slice(-(MAX_MELD_HISTORY - 1)), snapshot],
  };
}

function resolveMatchConfig(payload = {}) {
  const matchFormat = payload.matchFormat || 'single';
  let maxRounds = payload.maxRounds;
  let targetScore = payload.targetScore;

  if (matchFormat === 'single') {
    maxRounds = 1;
    targetScore = 0;
  } else if (matchFormat === 'best_of_3') {
    maxRounds = maxRounds ?? 3;
    targetScore = targetScore ?? 0;
  } else if (matchFormat === 'target_100' || matchFormat === 'first_to_100') {
    maxRounds = maxRounds ?? 0;
    targetScore = targetScore ?? 100;
  } else {
    maxRounds = maxRounds ?? 1;
    targetScore = targetScore ?? 0;
  }

  return { matchFormat, maxRounds, targetScore };
}

function dealRoundState(baseState, { rng = Math.random, startingPlayerId = null } = {}) {
  const { numPlayers, ruleset, playerIds, botIds, wildJokerEnabled } = baseState;
  const eligibleIds = getEligibleRoundPlayerIds(baseState);
  const eliminatedPlayers = playerIds.filter((id) => !eligibleIds.includes(id));
  const dealTargets = eligibleIds.length > 0 ? eligibleIds : playerIds;
  const handSize = ruleset === 'rummy_lite' ? 10 : 13;
  const deck = shuffle(createDeck(numPlayers, { ruleset }), rng);

  // Deal ONLY to non-eliminated players so eliminated seats receive 0 cards
  let stock = [...deck];
  const dealtHands = makeEmptyHands();
  for (const pId of dealTargets) {
    dealtHands[pId] = stock.splice(0, handSize);
  }

  let wildCard = null;
  let wildRank = null;

  if (wildJokerEnabled) {
    const cut = pickWildCard(stock);
    wildCard = cut.wildCard;
    wildRank = cut.wildRank;
    stock = cut.remainingDeck;
  }

  const firstDiscard = stock.pop();
  const botSet = new Set(botIds);
  const sortedHands = makeEmptyHands();

  for (const pId of dealTargets) {
    sortedHands[pId] = botSet.has(pId)
      ? dealtHands[pId]
      : sortHandByRank(dealtHands[pId], wildRank);
  }

  const turnsTakenByPlayer = {};
  for (const pId of playerIds) {
    turnsTakenByPlayer[pId] = 0;
  }

  const activePlayer =
    startingPlayerId && dealTargets.includes(startingPlayerId)
      ? startingPlayerId
      : dealTargets[0];

  let logs = baseState.logs || [];
  logs = appendLog(logs, {
    turn: 1,
    category: 'system',
    text: `Round ${baseState.roundNumber} started (${ruleset === 'rummy_lite' ? 'Rummy Lite' : 'Royal Sequence'}).`,
  });
  if (eliminatedPlayers.length > 0) {
    const elimNames = eliminatedPlayers.map((id) => baseState.playerNames[id] || id).join(', ');
    logs = appendLog(logs, {
      turn: 1,
      category: 'system',
      text: `Eliminated (sitting out): ${elimNames}.`,
    });
  }
  if (wildCard) {
    logs = appendLog(logs, {
      turn: 1,
      category: 'system',
      text: `Wild Joker cut card: ${getCardLabel(wildCard)} (all ${wildRank}s are wild).`,
    });
  }
  if (firstDiscard) {
    logs = appendLog(logs, {
      turn: 1,
      category: 'system',
      text: `Discard pile opens with ${getCardLabel(firstDiscard)}.`,
    });
  }

  return {
    ...baseState,
    version: (baseState.version || 0) + 1,
    phase: 'playing',
    turnNumber: 1,
    turnsTakenByPlayer,
    deck: stock,
    discardPile: firstDiscard ? [firstDiscard] : [],
    wildCard,
    wildRank,
    playerHands: sortedHands,
    playerMelds: makeEmptyMelds(),
    meldHistory: makeEmptyHistory(),
    droppedPlayers: {},
    eliminatedPlayers,
    activePlayer,
    turnPhase: 'draw',
    newlyDrawnCardId: null,
    lastDrawnFromDiscardId: null,
    lastActionError: null,
    roundWinner: null,
    roundScores: null,
    logs,
  };
}

function finalizeRound(state, winnerId, winLogText) {
  const roundParticipants = getEligibleRoundPlayerIds(state);
  const scoring = scoreRound({
    ruleset: state.ruleset,
    winnerId,
    playerIds: roundParticipants,
    playerHands: state.playerHands,
    playerMelds: state.playerMelds,
    droppedPlayers: state.droppedPlayers,
    wildRank: state.wildRank,
  });

  // Preserve 0 round delta for already-eliminated players without mutating their matchScores
  for (const pId of state.playerIds) {
    if (!roundParticipants.includes(pId)) {
      scoring.roundPoints[pId] = 0;
      scoring.details[pId] = {
        points: 0,
        rawPoints: 0,
        reason: 'eliminated',
      };
    }
  }

  const nextMatchScores = { ...state.matchScores };
  for (const pId of roundParticipants) {
    nextMatchScores[pId] = (nextMatchScores[pId] || 0) + (scoring.roundPoints[pId] || 0);
  }

  const standings = computeMatchStandings(
    nextMatchScores,
    state.playerNames,
    state.botIds,
    state.targetScore
  );
  const nextEliminated = standings.filter((s) => s.eliminated).map((s) => s.playerId);

  // Determine whether the overall match is over
  const reachedMaxRounds = state.maxRounds > 0 && state.roundNumber >= state.maxRounds;
  const activeSurvivors =
    state.targetScore > 0 ? standings.filter((s) => !s.eliminated) : standings;
  const eliminatedDone = state.targetScore > 0 && activeSurvivors.length <= 1;
  const isMatchOver = state.matchFormat === 'single' || reachedMaxRounds || eliminatedDone;

  let matchWinner = null;
  if (isMatchOver) {
    if (state.matchFormat === 'single' && winnerId && winnerId !== 'draw') {
      matchWinner = winnerId;
    } else {
      matchWinner = standings[0]?.playerId || winnerId;
    }
  }

  const nextRoundHistory = [
    ...state.roundHistory,
    {
      roundNumber: state.roundNumber,
      winnerId,
      roundPoints: scoring.roundPoints,
    },
  ];

  const logs = appendLog(state.logs, {
    turn: state.turnNumber,
    category: 'declare',
    playerId: winnerId === 'draw' ? null : winnerId,
    text: winLogText,
  });

  return {
    ...state,
    version: state.version + 1,
    phase: isMatchOver ? 'game_over' : 'round_over',
    turnPhase: isMatchOver ? 'game_over' : 'round_over',
    newlyDrawnCardId: null,
    lastDrawnFromDiscardId: null,
    lastActionError: null,
    roundWinner: winnerId,
    matchWinner,
    roundScores: scoring,
    matchScores: nextMatchScores,
    eliminatedPlayers: nextEliminated,
    roundHistory: nextRoundHistory,
    logs,
  };
}

function resolveStalemateRound(state) {
  // Determine lowest deadwood/penalty among active non-dropped, non-eliminated players
  const activeSeats = state.playerIds.filter(
    (id) => !state.droppedPlayers[id] && !isPlayerEliminated(state, id)
  );
  const probe = scoreRound({
    ruleset: state.ruleset,
    winnerId: null,
    playerIds: activeSeats,
    playerHands: state.playerHands,
    playerMelds: state.playerMelds,
    droppedPlayers: state.droppedPlayers,
    wildRank: state.wildRank,
  });

  let bestId = activeSeats[0] || 'draw';
  let bestScore = Infinity;
  let tied = false;

  for (const pId of activeSeats) {
    const pts = probe.roundPoints[pId] ?? Infinity;
    if (pts < bestScore) {
      bestScore = pts;
      bestId = pId;
      tied = false;
    } else if (pts === bestScore) {
      tied = true;
    }
  }

  const winnerId = tied ? 'draw' : bestId;
  const logText =
    winnerId === 'draw'
      ? 'Deck exhausted — round ended in a draw!'
      : `Deck exhausted — ${state.playerNames[winnerId]} wins round on lowest deadwood!`;

  return finalizeRound(state, winnerId, logText);
}

/**
 * Creates the initial idle state before a match starts.
 */
export function createInitialState(overrides = {}) {
  const numPlayers = Math.max(2, Math.min(4, overrides.numPlayers ?? 2));
  const playerIds = Array.from({ length: numPlayers }, (_, i) => `p${i + 1}`);
  const ruleset = normalizeRuleset(overrides.ruleset);
  const { matchFormat, maxRounds, targetScore } = resolveMatchConfig(overrides);

  const matchScores = {};
  const turnsTakenByPlayer = {};
  for (const pId of playerIds) {
    matchScores[pId] = 0;
    turnsTakenByPlayer[pId] = 0;
  }

  return {
    version: 1,
    phase: 'welcome',
    gameMode: overrides.gameMode || 'pc',
    ruleset,
    difficulty: overrides.difficulty || 'normal',
    numPlayers,
    playerIds,
    botIds: overrides.botIds || (overrides.gameMode === 'pvp' ? [] : playerIds.slice(1)),
    playerNames: { ...DEFAULT_PLAYER_NAMES, ...(overrides.playerNames || {}) },
    matchFormat,
    maxRounds,
    targetScore,
    wildJokerEnabled: Boolean(overrides.wildJokerEnabled),
    turnTimerSec: Number(overrides.turnTimerSec || 0),
    roundNumber: 1,
    turnNumber: 1,
    turnsTakenByPlayer,
    deck: [],
    discardPile: [],
    wildCard: null,
    wildRank: null,
    playerHands: makeEmptyHands(),
    playerMelds: makeEmptyMelds(),
    meldHistory: makeEmptyHistory(),
    droppedPlayers: {},
    eliminatedPlayers: [],
    activePlayer: 'p1',
    turnPhase: 'draw',
    newlyDrawnCardId: null,
    lastDrawnFromDiscardId: null,
    lastActionError: null,
    roundWinner: null,
    matchWinner: null,
    roundScores: null,
    matchScores,
    roundHistory: [],
    logs: [],
  };
}

/**
 * Pure deterministic reducer for all single-player and host-authoritative PvP actions.
 */
export function gameReducer(state, action) {
  if (!action || !action.type) return state;

  switch (action.type) {
    case 'CLEAR_ERROR': {
      if (!state.lastActionError) return state;
      return { ...state, lastActionError: null };
    }

    case 'RESET_TO_WELCOME': {
      return createInitialState({
        ruleset: state.ruleset,
        difficulty: state.difficulty,
        numPlayers: state.numPlayers,
        playerNames: state.playerNames,
        matchFormat: state.matchFormat,
        wildJokerEnabled: state.wildJokerEnabled,
        turnTimerSec: state.turnTimerSec,
      });
    }

    case 'START_MATCH': {
      const payload = action.payload || {};
      const numPlayers = Math.max(2, Math.min(4, payload.numPlayers ?? state.numPlayers ?? 2));
      const playerIds = Array.from({ length: numPlayers }, (_, i) => `p${i + 1}`);
      const gameMode = payload.gameMode || 'pc';
      const ruleset = normalizeRuleset(payload.ruleset ?? state.ruleset);
      const botIds = Array.isArray(payload.botIds)
        ? payload.botIds.filter((id) => playerIds.includes(id))
        : gameMode === 'pc'
          ? playerIds.slice(1)
          : [];
      const { matchFormat, maxRounds, targetScore } = resolveMatchConfig(payload);

      const matchScores = {};
      for (const pId of playerIds) {
        matchScores[pId] = 0;
      }

      const base = createInitialState({
        gameMode,
        ruleset,
        difficulty: payload.difficulty || state.difficulty || 'normal',
        numPlayers,
        botIds,
        playerNames: { ...DEFAULT_PLAYER_NAMES, ...(payload.playerNames || {}) },
        matchFormat,
        maxRounds,
        targetScore,
        wildJokerEnabled: Boolean(payload.wildJokerEnabled),
        turnTimerSec: Number(payload.turnTimerSec || 0),
      });

      return dealRoundState(
        {
          ...base,
          roundNumber: 1,
          matchScores,
          roundHistory: [],
          logs: [],
        },
        { rng: payload.rng || Math.random, startingPlayerId: 'p1' }
      );
    }

    case 'NEXT_ROUND': {
      if (state.phase !== 'round_over') return state;
      const payload = action.payload || {};
      const nextRoundNumber = state.roundNumber + 1;

      // Filter out eliminated players if targetScore mode is active
      const activeSeats =
        state.targetScore > 0
          ? state.playerIds.filter((id) => (state.matchScores[id] || 0) < state.targetScore)
          : state.playerIds;

      if (activeSeats.length <= 1) {
        return {
          ...state,
          version: state.version + 1,
          phase: 'game_over',
          turnPhase: 'game_over',
          matchWinner: activeSeats[0] || state.roundWinner,
        };
      }

      const startPlayer = activeSeats[(nextRoundNumber - 1) % activeSeats.length];
      return dealRoundState(
        {
          ...state,
          roundNumber: nextRoundNumber,
        },
        { rng: payload.rng || Math.random, startingPlayerId: startPlayer }
      );
    }

    case 'DRAW_CARD': {
      const { playerId, source = 'deck', rng = Math.random } = action.payload || {};
      if (state.phase !== 'playing' || state.activePlayer !== playerId || state.turnPhase !== 'draw') {
        return state;
      }
      if (state.droppedPlayers[playerId] || isPlayerEliminated(state, playerId)) return state;

      let nextDeck = [...state.deck];
      let nextDiscard = [...state.discardPile];
      let logs = state.logs;
      let drawnCard;
      let lastDrawnFromDiscardId = null;

      if (source === 'discard') {
        if (nextDiscard.length === 0) {
          return {
            ...state,
            lastActionError: {
              playerId,
              code: 'empty_discard',
              message: 'Discard pile is empty.',
            },
          };
        }
        drawnCard = nextDiscard.pop();
        lastDrawnFromDiscardId = drawnCard.id;
        logs = appendLog(logs, {
          turn: state.turnNumber,
          category: 'draw',
          playerId,
          text: `${state.playerNames[playerId]} picked ${getCardLabel(drawnCard)} from Discard.`,
        });
      } else {
        if (nextDeck.length === 0) {
          if (nextDiscard.length > 1) {
            const top = nextDiscard[nextDiscard.length - 1];
            nextDeck = shuffle(nextDiscard.slice(0, -1), rng);
            nextDiscard = [top];
            logs = appendLog(logs, {
              turn: state.turnNumber,
              category: 'system',
              text: 'Draw deck exhausted — reshuffled discard pile.',
            });
          } else {
            return resolveStalemateRound({ ...state, logs });
          }
        }
        drawnCard = nextDeck.pop();
        logs = appendLog(logs, {
          turn: state.turnNumber,
          category: 'draw',
          playerId,
          text: `${state.playerNames[playerId]} drew from Deck.`,
        });
      }

      const nextHands = {
        ...state.playerHands,
        [playerId]: [...state.playerHands[playerId], drawnCard],
      };

      return {
        ...state,
        version: state.version + 1,
        deck: nextDeck,
        discardPile: nextDiscard,
        playerHands: nextHands,
        meldHistory: { ...state.meldHistory, [playerId]: [] },
        turnPhase: 'discard',
        newlyDrawnCardId: drawnCard.id,
        lastDrawnFromDiscardId,
        lastActionError: null,
        logs,
      };
    }

    case 'DISCARD_CARD': {
      const { playerId, cardId } = action.payload || {};
      if (state.phase !== 'playing' || state.activePlayer !== playerId || state.turnPhase !== 'discard') {
        return state;
      }

      const hand = state.playerHands[playerId] || [];
      const cardToDiscard = hand.find((c) => c.id === cardId);
      if (!cardToDiscard) return state;

      const nextHand = hand.filter((c) => c.id !== cardId);
      const isBot = state.botIds.includes(playerId);

      // Check if discarding this card wins immediately (bypasses forbidden re-discard guard)
      let winsOnDiscard = false;
      let botWinningMelds = null;

      if (state.ruleset === 'sequence') {
        winsOnDiscard = checkWinCondition(nextHand, state.wildRank);
      } else if (state.ruleset === 'rummy_lite') {
        if (isBot) {
          const allRemaining = [...state.playerMelds[playerId].flat(), ...nextHand];
          const winCheck = validateRummyWin(allRemaining, { wildRank: state.wildRank });
          if (winCheck.isWin) {
            winsOnDiscard = true;
            botWinningMelds = winCheck.melds;
          }
        } else if (nextHand.length === 0) {
          // Human already placed all 10 cards in valid melds and discarded the 11th card
          const arranged = validateArrangedRummyWin(state.playerMelds[playerId], {
            wildRank: state.wildRank,
          });
          if (arranged.isWin) {
            winsOnDiscard = true;
          }
        }
      }

      // Prevent discarding exact same card picked from discard pile on same turn (unless winning or only card)
      if (
        !winsOnDiscard &&
        state.lastDrawnFromDiscardId &&
        cardId === state.lastDrawnFromDiscardId &&
        hand.length > 1
      ) {
        return {
          ...state,
          lastActionError: {
            playerId,
            code: 'forbidden_discard',
            message: 'You cannot discard the exact card you just drew from the Discard Pile.',
          },
        };
      }

      const nextDiscard = [...state.discardPile, cardToDiscard];
      const nextHands = {
        ...state.playerHands,
        [playerId]: botWinningMelds ? [] : nextHand,
      };
      const nextMelds = botWinningMelds
        ? { ...state.playerMelds, [playerId]: botWinningMelds }
        : state.playerMelds;
      const nextTurnsTaken = {
        ...state.turnsTakenByPlayer,
        [playerId]: (state.turnsTakenByPlayer[playerId] || 0) + 1,
      };

      const baseAfterDiscard = {
        ...state,
        discardPile: nextDiscard,
        playerHands: nextHands,
        playerMelds: nextMelds,
        meldHistory: { ...state.meldHistory, [playerId]: [] },
        turnsTakenByPlayer: nextTurnsTaken,
        newlyDrawnCardId: null,
        lastDrawnFromDiscardId: null,
        lastActionError: null,
      };

      if (winsOnDiscard) {
        const modeLabel = state.ruleset === 'rummy_lite' ? 'Rummy Lite' : 'Royal Sequence';
        return finalizeRound(
          baseAfterDiscard,
          playerId,
          `${state.playerNames[playerId]} won Round ${state.roundNumber} (${modeLabel})!`
        );
      }

      const nextActivePlayer = getNextActivePlayer(state, playerId);
      const logs = appendLog(state.logs, {
        turn: state.turnNumber,
        category: 'discard',
        playerId,
        text: `${state.playerNames[playerId]} discarded ${getCardLabel(cardToDiscard)}.`,
      });

      return {
        ...baseAfterDiscard,
        version: state.version + 1,
        activePlayer: nextActivePlayer,
        turnPhase: 'draw',
        turnNumber: state.turnNumber + 1,
        logs,
      };
    }

    case 'DECLARE_WIN': {
      const { playerId, cardId } = action.payload || {};
      if (state.phase !== 'playing' || state.activePlayer !== playerId || state.turnPhase !== 'discard') {
        return state;
      }

      const hand = state.playerHands[playerId] || [];
      const cardToDiscard = hand.find((c) => c.id === cardId);
      if (!cardToDiscard) {
        return {
          ...state,
          lastActionError: {
            playerId,
            code: 'invalid_declare',
            message: 'Select 1 card from your hand to discard and declare win.',
          },
        };
      }

      const nextHand = hand.filter((c) => c.id !== cardId);

      if (state.ruleset === 'rummy_lite') {
        if (nextHand.length !== 0) {
          return {
            ...state,
            lastActionError: {
              playerId,
              code: 'invalid_declare',
              message: 'Place all 10 cards into the 4:3:3 meld slots before declaring win.',
            },
          };
        }

        const validation = validateArrangedRummyWin(state.playerMelds[playerId], {
          wildRank: state.wildRank,
        });

        if (!validation.isWin) {
          return {
            ...state,
            lastActionError: {
              playerId,
              code: 'invalid_declare',
              message: validation.error || 'Invalid Rummy declaration.',
            },
          };
        }

        const nextHands = { ...state.playerHands, [playerId]: [] };
        const nextMelds = { ...state.playerMelds, [playerId]: validation.melds };
        const nextDiscard = [...state.discardPile, cardToDiscard];

        return finalizeRound(
          {
            ...state,
            discardPile: nextDiscard,
            playerHands: nextHands,
            playerMelds: nextMelds,
          },
          playerId,
          `${state.playerNames[playerId]} declared a valid Rummy Lite win!`
        );
      }

      // Royal Sequence explicit declare
      if (!checkWinCondition(nextHand, state.wildRank)) {
        return {
          ...state,
          lastActionError: {
            playerId,
            code: 'invalid_declare',
            message: 'Your 13 cards do not form a complete A-K sequence yet.',
          },
        };
      }

      return finalizeRound(
        {
          ...state,
          discardPile: [...state.discardPile, cardToDiscard],
          playerHands: { ...state.playerHands, [playerId]: nextHand },
        },
        playerId,
        `${state.playerNames[playerId]} declared a Royal Sequence win!`
      );
    }

    case 'DROP_TO_MELD':
    case 'BATCH_DROP_TO_MELD': {
      if (state.phase !== 'playing' || state.ruleset !== 'rummy_lite') return state;
      const payload = action.payload || {};
      const { playerId, meldIndex } = payload;
      const cardIds =
        action.type === 'BATCH_DROP_TO_MELD'
          ? payload.cardIds || []
          : payload.cardId
            ? [payload.cardId]
            : [];

      if (meldIndex < 0 || meldIndex > 2 || cardIds.length === 0) return state;
      const hand = state.playerHands[playerId] || [];
      const melds = state.playerMelds[playerId] || [[], [], []];
      const uniqueIds = [...new Set(cardIds)];
      const cardsToMove = hand.filter((c) => uniqueIds.includes(c.id));

      if (cardsToMove.length === 0) return state;

      const capacity = SLOT_CAPACITIES[meldIndex];
      if (melds[meldIndex].length + cardsToMove.length > capacity) {
        return {
          ...state,
          lastActionError: {
            playerId,
            code: 'meld_capacity',
            message: `Slot ${meldIndex + 1} holds at most ${capacity} cards.`,
          },
        };
      }

      const moveSet = new Set(cardsToMove.map((c) => c.id));
      const nextHand = hand.filter((c) => !moveSet.has(c.id));
      const nextPlayerMelds = melds.map((slot, i) =>
        i === meldIndex ? [...slot, ...cardsToMove] : slot
      );

      return {
        ...state,
        version: state.version + 1,
        playerHands: { ...state.playerHands, [playerId]: nextHand },
        playerMelds: { ...state.playerMelds, [playerId]: nextPlayerMelds },
        meldHistory: pushMeldSnapshot(state.meldHistory, playerId, hand, melds),
        lastActionError: null,
      };
    }

    case 'RESTORE_FROM_MELD': {
      if (state.phase !== 'playing' || state.ruleset !== 'rummy_lite') return state;
      const { playerId, cardId, meldIndex } = action.payload || {};
      if (meldIndex < 0 || meldIndex > 2) return state;

      const hand = state.playerHands[playerId] || [];
      const melds = state.playerMelds[playerId] || [[], [], []];
      const card = melds[meldIndex].find((c) => c.id === cardId);
      if (!card) return state;

      const nextPlayerMelds = melds.map((slot, i) =>
        i === meldIndex ? slot.filter((c) => c.id !== cardId) : slot
      );
      const nextHand = [...hand, card];

      return {
        ...state,
        version: state.version + 1,
        playerHands: { ...state.playerHands, [playerId]: nextHand },
        playerMelds: { ...state.playerMelds, [playerId]: nextPlayerMelds },
        meldHistory: pushMeldSnapshot(state.meldHistory, playerId, hand, melds),
        lastActionError: null,
      };
    }

    case 'AUTO_ARRANGE_MELDS': {
      if (state.phase !== 'playing' || state.ruleset !== 'rummy_lite') return state;
      const { playerId } = action.payload || {};
      const hand = state.playerHands[playerId] || [];
      const melds = state.playerMelds[playerId] || [[], [], []];
      const allCards = [...melds.flat(), ...hand];
      if (allCards.length === 0) return state;

      const arranged = autoArrangeMelds(allCards, { wildRank: state.wildRank });

      return {
        ...state,
        version: state.version + 1,
        playerHands: { ...state.playerHands, [playerId]: arranged.remaining },
        playerMelds: { ...state.playerMelds, [playerId]: arranged.melds },
        meldHistory: pushMeldSnapshot(state.meldHistory, playerId, hand, melds),
        lastActionError: null,
      };
    }

    case 'UNDO_MELDS': {
      if (state.phase !== 'playing' || state.ruleset !== 'rummy_lite') return state;
      const { playerId } = action.payload || {};
      const stack = state.meldHistory[playerId] || [];
      if (stack.length === 0) return state;

      const lastSnapshot = stack[stack.length - 1];
      const currentCards = [...state.playerMelds[playerId].flat(), ...state.playerHands[playerId]];
      const snapCards = [...lastSnapshot.melds.flat(), ...lastSnapshot.hand];

      // Safety check: only undo if exact same set of cards is still held (no draw/discard happened since)
      if (currentCards.length !== snapCards.length) return state;
      const currentIds = new Set(currentCards.map((c) => c.id));
      if (!snapCards.every((c) => currentIds.has(c.id))) return state;

      return {
        ...state,
        version: state.version + 1,
        playerHands: { ...state.playerHands, [playerId]: lastSnapshot.hand },
        playerMelds: { ...state.playerMelds, [playerId]: lastSnapshot.melds },
        meldHistory: { ...state.meldHistory, [playerId]: stack.slice(0, -1) },
        lastActionError: null,
      };
    }

    case 'REORDER_HAND': {
      if (state.phase !== 'playing') return state;
      const { playerId, cardIds, newHand } = action.payload || {};
      const currentHand = state.playerHands[playerId] || [];
      const orderedIds = Array.isArray(cardIds)
        ? cardIds
        : Array.isArray(newHand)
          ? newHand.map((c) => c?.id)
          : null;

      if (!orderedIds || orderedIds.length !== currentHand.length) return state;

      // Strict anti-cheat permutation check
      const cardById = new Map(currentHand.map((c) => [c.id, c]));
      const seen = new Set();
      const validatedHand = [];
      for (const id of orderedIds) {
        if (!cardById.has(id) || seen.has(id)) return state;
        seen.add(id);
        validatedHand.push(cardById.get(id));
      }

      return {
        ...state,
        version: state.version + 1,
        playerHands: { ...state.playerHands, [playerId]: validatedHand },
      };
    }

    case 'SORT_HAND': {
      if (state.phase !== 'playing') return state;
      const { playerId, sortType = 'rank' } = action.payload || {};
      const currentHand = state.playerHands[playerId] || [];
      let sorted;
      if (sortType === 'suit') sorted = sortHandBySuit(currentHand, state.wildRank);
      else if (sortType === 'melds') sorted = sortHandByMelds(currentHand, { wildRank: state.wildRank });
      else sorted = sortHandByRank(currentHand, state.wildRank);

      return {
        ...state,
        version: state.version + 1,
        playerHands: { ...state.playerHands, [playerId]: sorted },
      };
    }

    case 'DROP_ROUND': {
      const { playerId } = action.payload || {};
      if (state.phase !== 'playing' || state.activePlayer !== playerId || state.turnPhase !== 'draw') {
        return state;
      }
      if (state.droppedPlayers[playerId] || isPlayerEliminated(state, playerId)) return state;

      const turnsTaken = state.turnsTakenByPlayer[playerId] || 0;
      const penalty = getDropPenalty(turnsTaken);
      const nextDropped = {
        ...state.droppedPlayers,
        [playerId]: {
          penalty,
          isFirstTurn: turnsTaken === 0,
          round: state.roundNumber,
        },
      };

      const logs = appendLog(state.logs, {
        turn: state.turnNumber,
        category: 'drop',
        playerId,
        text: `${state.playerNames[playerId]} dropped (${penalty} pts penalty).`,
      });

      const remainingActive = state.playerIds.filter(
        (id) => !nextDropped[id] && !isPlayerEliminated(state, id)
      );
      const updated = {
        ...state,
        droppedPlayers: nextDropped,
        logs,
      };

      if (remainingActive.length === 1) {
        const survivor = remainingActive[0];
        return finalizeRound(
          updated,
          survivor,
          `${state.playerNames[survivor]} wins Round ${state.roundNumber} by opponent drop!`
        );
      }

      const nextActive = getNextActivePlayer(updated, playerId);
      return {
        ...updated,
        version: state.version + 1,
        activePlayer: nextActive,
        turnPhase: 'draw',
        turnNumber: state.turnNumber + 1,
        lastActionError: null,
      };
    }

    case 'TURN_TIMEOUT': {
      const { playerId, rng = Math.random } = action.payload || {};
      if (state.phase !== 'playing' || state.activePlayer !== playerId) return state;

      let working = state;
      if (working.turnPhase === 'draw') {
        const drawSource = working.deck.length > 0 || working.discardPile.length > 1 ? 'deck' : 'discard';
        working = gameReducer(working, {
          type: 'DRAW_CARD',
          payload: { playerId, source: drawSource, rng },
        });
        if (working.phase !== 'playing') return working;
      }

      if (working.turnPhase === 'discard') {
        const hand = working.playerHands[playerId] || [];
        const aiPick = decideAiDiscard(hand, working.ruleset, 'normal', {
          wildRank: working.wildRank,
          forbiddenDiscardId: working.lastDrawnFromDiscardId,
          rng,
        });
        const cardToDrop = aiPick.card || hand[hand.length - 1];
        if (cardToDrop) {
          working = {
            ...working,
            logs: appendLog(working.logs, {
              turn: working.turnNumber,
              category: 'system',
              playerId,
              text: `${working.playerNames[playerId]} timed out — auto-played turn.`,
            }),
          };
          working = gameReducer(working, {
            type: 'DISCARD_CARD',
            payload: { playerId, cardId: cardToDrop.id },
          });
        }
      }

      return working;
    }

    case 'REPLACE_PLAYER_WITH_BOT': {
      const { playerId, botName } = action.payload || {};
      if (!state.playerIds.includes(playerId)) return state;

      const botIds = state.botIds.includes(playerId)
        ? state.botIds
        : [...state.botIds, playerId];
      const oldName = state.playerNames[playerId] || `Player ${playerId.replace('p', '')}`;
      const nextName =
        botName || (oldName.includes('(Bot)') ? oldName : `${oldName} (Bot)`);

      const logs = appendLog(state.logs, {
        turn: state.turnNumber,
        category: 'system',
        playerId,
        text: `${nextName} took over for disconnected player.`,
      });

      return {
        ...state,
        version: state.version + 1,
        botIds,
        playerNames: { ...state.playerNames, [playerId]: nextName },
        logs,
      };
    }

    default:
      return state;
  }
}

/**
 * Sanitizes authoritative host state before broadcasting to a specific player (`viewerId`).
 * - Never exposes unseen `deck` cards (exposes `deckCount` instead).
 * - Never exposes opponents' private hands or private melds during active play
 *   (exposes `opponentCardCounts` = hand + melds total so meld progress isn't leaked).
 * - Reveals all hands and melds once `phase === 'round_over' || phase === 'game_over'`.
 * - Includes bounded recent `logs` and viewer-scoped `canUndoMelds`.
 */
export function sanitizeStateForPlayer(state, viewerId) {
  const revealAll = state.phase === 'round_over' || state.phase === 'game_over';

  const sanitizedHands = makeEmptyHands();
  const sanitizedMelds = makeEmptyMelds();
  const opponentCardCounts = {};

  for (const pId of state.playerIds) {
    const hand = state.playerHands[pId] || [];
    const melds = state.playerMelds[pId] || [[], [], []];
    const totalCards = hand.length + melds.reduce((sum, slot) => sum + slot.length, 0);
    opponentCardCounts[pId] = totalCards;

    if (revealAll || pId === viewerId) {
      sanitizedHands[pId] = hand;
      sanitizedMelds[pId] = melds;
    }
  }

  return {
    version: state.version,
    phase: state.phase,
    gameMode: state.gameMode,
    ruleset: state.ruleset,
    difficulty: state.difficulty,
    numPlayers: state.numPlayers,
    playerIds: state.playerIds,
    botIds: state.botIds,
    playerNames: state.playerNames,
    matchFormat: state.matchFormat,
    maxRounds: state.maxRounds,
    targetScore: state.targetScore,
    wildJokerEnabled: state.wildJokerEnabled,
    turnTimerSec: state.turnTimerSec,
    roundNumber: state.roundNumber,
    turnNumber: state.turnNumber,
    turnsTakenByPlayer: state.turnsTakenByPlayer,
    deck: [],
    deckCount: state.deck.length,
    discardPile: state.discardPile,
    wildCard: state.wildCard,
    wildRank: state.wildRank,
    playerHands: sanitizedHands,
    playerMelds: sanitizedMelds,
    opponentCardCounts,
    canUndoMelds: (state.meldHistory?.[viewerId]?.length || 0) > 0,
    droppedPlayers: state.droppedPlayers,
    eliminatedPlayers: state.eliminatedPlayers || [],
    activePlayer: state.activePlayer,
    turnPhase: state.turnPhase,
    newlyDrawnCardId: state.activePlayer === viewerId ? state.newlyDrawnCardId : null,
    lastDrawnFromDiscardId:
      state.activePlayer === viewerId ? state.lastDrawnFromDiscardId : null,
    lastActionError:
      state.lastActionError && (!state.lastActionError.playerId || state.lastActionError.playerId === viewerId)
        ? state.lastActionError
        : null,
    roundWinner: state.roundWinner,
    matchWinner: state.matchWinner,
    roundScores: state.roundScores,
    matchScores: state.matchScores,
    roundHistory: state.roundHistory,
    logs: (state.logs || []).slice(0, 50),
  };
}

/**
 * Helper for UI: determines whether a player can currently undo a meld move.
 */
export function canPlayerUndoMelds(state, playerId) {
  if (!state) return false;
  if (typeof state.canUndoMelds === 'boolean') return state.canUndoMelds;
  return (state.meldHistory?.[playerId]?.length || 0) > 0;
}

/**
 * Helper for UI: resolves optimal deadwood for any player's full cards.
 */
export function getPlayerDeadwoodPreview(state, playerId) {
  if (!state || !playerId) return 0;
  const hand = state.playerHands?.[playerId] || [];
  const melds = state.playerMelds?.[playerId] || [[], [], []];
  return findOptimalMelds([...melds.flat(), ...hand], { wildRank: state.wildRank }).deadwood;
}
