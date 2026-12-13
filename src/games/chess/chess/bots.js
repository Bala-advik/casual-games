import { chooseAIMove } from './ai'
import { findLegalMove, getAllLegalMoves, stateToFen } from './engine'
import { getStockfishBestMove } from './stockfish'

/**
 * Bots roster starting from 400 Elo complete beginner up to 3200 Grandmaster.
 * Includes personality metadata, contextual dialogue, draw evaluation, and calibrated move selection.
 */

export const BOTS = [
  {
    id: 'sprout',
    name: 'Sprout',
    rating: 400,
    avatar: '🐣',
    tier: 'Beginner',
    style: 'Playful & Curious',
    tagline: 'Still learning which way the horsey jumps!',
    favoriteOpening: 'Wayward Queen Attack',
    accentColor: '#a3e635',
    description: 'Just learned how pieces move! Frequently makes gentle blunders.',
    skillLevel: 0,
    depth: 1,
    moveTime: 250,
    blunderRate: 0.55,
    dialogue: {
      greeting: ['Hi! Ready for a fun game?', 'Go easy on me, I just hatched!'],
      capture: ['Ooh, shiny piece! Mine now!', 'Wait, was that free?!'],
      check: ['Check! Look at me go!', 'Careful, your king looks nervous!'],
      win: ['Whoa, I actually won?! Best day ever!'],
      lose: ['Good game! You taught me a lot!', 'Rematch? I almost had you!'],
      draw: ['A tie! We both win, right?'],
      drawAccept: ['Sure, let us shake hands on a draw!'],
      drawDecline: ['Aww, I want to keep playing a little longer!'],
    },
  },
  {
    id: 'rusty',
    name: 'Rusty',
    rating: 600,
    avatar: '🐶',
    tier: 'Novice',
    style: 'Eager Chaser',
    tagline: 'Loves chasing pieces across the board.',
    favoriteOpening: "King's Pawn Game",
    accentColor: '#fbbf24',
    description: 'Knows the basic rules and captures, but still leaves pieces hanging.',
    skillLevel: 0,
    depth: 1,
    moveTime: 300,
    blunderRate: 0.35,
    dialogue: {
      greeting: ['Woof! Let us play some chess!', 'Ready to fetch some pawns!'],
      capture: ['Caught it! Good boy!', 'Nom nom, tasty piece!'],
      check: ['Bark! Watch your king!', 'Check! Where will you run?'],
      win: ['Tail wagging! What a match!'],
      lose: ['Ruff game! You played great!'],
      draw: ['Fair draw! Good match, friend!'],
      drawAccept: ['Woof! I will take a draw!'],
      drawDecline: ['No way, I sniff a winning move!'],
    },
  },
  {
    id: 'noob',
    name: 'Mittens',
    rating: 800,
    avatar: '🐱',
    tier: 'Casual',
    style: 'Cheeky & Tricky',
    tagline: 'Purrs softly while eyeing your undefended pawns.',
    favoriteOpening: 'Italian Game',
    accentColor: '#f472b6',
    description: 'Playful casual player with occasional surprise attacks.',
    skillLevel: 1,
    depth: 2,
    moveTime: 350,
    blunderRate: 0.15,
    dialogue: {
      greeting: ['Meow. Let us see what you have got.', 'Do not underestimate these paws.'],
      capture: ['Swiped that right off the board.', 'Meow! Leaving that undefended?'],
      check: ['Claws out — check!', 'Nowhere comfy for your king.'],
      win: ['Purr-fect victory. Better luck next time!'],
      lose: ['Hiss! Fine, you got me this time.'],
      draw: ['A peaceful nap in a drawn endgame.'],
      drawAccept: ['Fine, a draw works for me.'],
      drawDecline: ['Not yet — I am still toying with your position.'],
    },
  },
  {
    id: 'casual',
    name: 'Felix',
    rating: 1100,
    avatar: '🦊',
    tier: 'Club',
    style: 'Tactical & Sharp',
    tagline: 'Always hunting for forks, pins, and open diagonals.',
    favoriteOpening: 'Sicilian Defense',
    accentColor: '#fb923c',
    description: 'Fast learner who loves open positions and aggressive tactics.',
    skillLevel: 4,
    depth: 4,
    moveTime: 450,
    blunderRate: 0,
    dialogue: {
      greeting: ['Let us keep it sharp and tactical!', 'Hope you studied your tactics today.'],
      capture: ['Snagged! Watch those loose pieces.', 'Clever tactic, right?'],
      check: ['Check! Keeping the initiative.', 'Pressure on the king!'],
      win: ['Outfoxed! Great tactical battle.'],
      lose: ['Sharp play! You spotted my traps.'],
      draw: ['Dead even — well fought!'],
      drawAccept: ['Looks balanced. Draw accepted!'],
      drawDecline: ['Too much spice left on the board for a draw!'],
    },
  },
  {
    id: 'club',
    name: 'Leo',
    rating: 1450,
    avatar: '🦁',
    tier: 'Intermediate',
    style: 'Solid & Classical',
    tagline: 'Controls the center and castles early.',
    favoriteOpening: "Queen's Gambit",
    accentColor: '#eab308',
    description: 'Solid club player with steady defense and central control.',
    skillLevel: 8,
    depth: 6,
    moveTime: 600,
    blunderRate: 0,
    dialogue: {
      greeting: ['Welcome to the club. May the best strategy win.', 'Ready for a solid classical battle?'],
      capture: ['A clean positional gain.', 'Material counts in the endgame.'],
      check: ['Check — time to tighten the screws.', 'Forcing your king to respond.'],
      win: ['Solid fundamentals carried the day. Good game!'],
      lose: ['Well played! You outmaneuvered me cleanly.'],
      draw: ['Respectable draw. Cleanly played by both sides.'],
      drawAccept: ['Agreed — neither side can break through here.'],
      drawDecline: ['I still see winning chances. Let us play on.'],
    },
  },
  {
    id: 'advanced',
    name: 'Sophia',
    rating: 1800,
    avatar: '🦅',
    tier: 'Advanced',
    style: 'Relentless Attacker',
    tagline: 'Spots hanging tactics from miles away.',
    favoriteOpening: 'Ruy Lopez',
    accentColor: '#38bdf8',
    description: 'Sharp competitor who mercilessly punishes tactical mistakes.',
    skillLevel: 13,
    depth: 9,
    moveTime: 750,
    blunderRate: 0,
    dialogue: {
      greeting: ['Every tempo matters. Let us begin.', 'Bring your A-game — I will punish inaccuracies.'],
      capture: ['Calculated and collected.', 'That concession was costly.'],
      check: ['Check. Your defense is cracking.', 'Precision strike on the king.'],
      win: ['Clinical conversion. Ready for a rematch?'],
      lose: ['Impressive calculation! You earned that win.'],
      draw: ['Razor-thin margins. Well held!'],
      drawAccept: ['Fair enough, the position is objectively equal.'],
      drawDecline: ['My position is pressing — I decline the draw.'],
    },
  },
  {
    id: 'master',
    name: 'Viktor',
    rating: 2200,
    avatar: '🧙',
    tier: 'Master',
    style: 'Deep Positional',
    tagline: 'Endgame wizard with ice-cold calculation.',
    favoriteOpening: 'Catalan Opening',
    accentColor: '#a78bfa',
    description: 'FIDE Master with deep positional calculation and endgame mastery.',
    skillLevel: 17,
    depth: 12,
    moveTime: 900,
    blunderRate: 0,
    dialogue: {
      greeting: ['A quiet move often speaks the loudest.', 'Let us explore the truth of this position.'],
      capture: ['A small structural harvest.', 'Inevitably, the weakness falls.'],
      check: ['Check. The net tightens.', 'A precise intermezzo.'],
      win: ['Technique prevails in the end. Well fought.'],
      lose: ['Masterful play! You found ideas I overlooked.'],
      draw: ['A grandmaster-caliber balance.'],
      drawAccept: ['An honorable draw. Well played.'],
      drawDecline: ['There is still rich endgame play remaining.'],
    },
  },
  {
    id: 'stockfish_pro',
    name: 'Stockfish Max',
    rating: 3200,
    avatar: '⚡',
    tier: 'Grandmaster',
    style: 'Superhuman Engine',
    tagline: 'Pure silicon calculation at full strength.',
    favoriteOpening: 'Sicilian Najdorf',
    accentColor: '#34d399',
    description: 'World-champion open source chess engine at full strength.',
    skillLevel: 20,
    depth: 14,
    moveTime: 1100,
    blunderRate: 0,
    dialogue: {
      greeting: ['Engine online. Evaluation initialized.', 'Full depth engaged. Make your best move.'],
      capture: ['Material delta updated.', 'Tactical refutation executed.'],
      check: ['Forcing sequence active.', 'King safety compromised.'],
      win: ['Checkmate verified. Run Game Review to study the line.'],
      lose: ['Remarkable! You defeated full-strength Stockfish!'],
      draw: ['0.00 equilibrium achieved.'],
      drawAccept: ['Evaluation 0.00. Draw accepted.'],
      drawDecline: ['Winning advantage detected. Draw declined.'],
    },
  },
]

export function getBotById(id) {
  return BOTS.find((b) => b.id === id) || BOTS[4] // default to Leo (1450)
}

/**
 * Returns a contextual in-character dialogue line for a bot and event.
 * Supported events: 'greeting' | 'capture' | 'check' | 'win' | 'lose' | 'draw' | 'drawAccept' | 'drawDecline'
 */
export function getBotDialogue(botId, event) {
  const bot = typeof botId === 'object' && botId !== null ? botId : getBotById(botId)
  const pool = bot?.dialogue?.[event]
  if (!Array.isArray(pool) || pool.length === 0) return null
  return pool[Math.floor(Math.random() * pool.length)]
}

/**
 * Evaluates whether a bot accepts a human player's draw offer based on game phase and White-relative evalCp.
 * @param {object} state Current live game state
 * @param {object} bot Bot config object
 * @param {number} evalCp White-normalized evaluation in pawns (+ = White better, - = Black better)
 * @param {'w'|'b'} [botColor] Optional explicit bot color (defaults to opponent of player if omitted, or state.turn)
 */
export function evaluateBotDrawOffer(state, bot, evalCp = 0, botColor = null) {
  const resolvedBot = typeof bot === 'string' ? getBotById(bot) : (bot || BOTS[4])
  const color = botColor || state?.turn || 'b'
  const botEval = color === 'w' ? evalCp : -evalCp
  const fullMove = state?.fullMoveNumber || 1
  const halfMoveClock = state?.halfMoveClock || 0

  // Always accept if 50-move clock is high or bot is clearly worse
  if (halfMoveClock >= 60) {
    return {
      accepted: true,
      reason: 'Quiet position nearing 50-move rule.',
      message: getBotDialogue(resolvedBot, 'drawAccept'),
    }
  }

  if (botEval <= -1.2) {
    return {
      accepted: true,
      reason: `${resolvedBot.name} gladly accepts from a worse position.`,
      message: getBotDialogue(resolvedBot, 'drawAccept'),
    }
  }

  // Accept equal positions once out of the opening
  if (fullMove >= 15 && botEval <= 0.35) {
    return {
      accepted: true,
      reason: 'Position is roughly balanced.',
      message: getBotDialogue(resolvedBot, 'drawAccept'),
    }
  }

  // Beginner bots are more willing to agree to friendly draws
  if (resolvedBot.rating <= 800 && fullMove >= 8 && botEval <= 0.8) {
    return {
      accepted: true,
      reason: `${resolvedBot.name} agrees to a friendly draw.`,
      message: getBotDialogue(resolvedBot, 'drawAccept'),
    }
  }

  return {
    accepted: false,
    reason: fullMove < 15 ? 'Too early in the game.' : `${resolvedBot.name} prefers to play on.`,
    message: getBotDialogue(resolvedBot, 'drawDecline'),
  }
}

function getFallbackDifficulty(bot) {
  if (!bot) return 'medium'
  if (bot.rating <= 800) return 'easy'
  if (bot.rating >= 2000) return 'hard'
  return 'medium'
}

/**
 * Calibrated bot move selector combining beginner human-like blunders,
 * queued Stockfish depth+movetime search, and upgraded minimax fallback.
 */
export async function chooseBotMove(state, bot, { signal = null } = {}) {
  if (!state || state.status !== 'playing') return null
  if (signal?.aborted) return null

  const resolvedBot = typeof bot === 'string' ? getBotById(bot) : (bot || BOTS[4])

  // Authentic beginner simulation: low-Elo bots occasionally play a random legal move
  if (resolvedBot.blunderRate > 0 && Math.random() < resolvedBot.blunderRate) {
    const allLegals = getAllLegalMoves(state)
    if (allLegals.length > 0) {
      return allLegals[Math.floor(Math.random() * allLegals.length)]
    }
  }

  // Primary engine: Stockfish WASM with combined depth + movetime cap
  try {
    const fen = stateToFen(state)
    const sfResult = await getStockfishBestMove(fen, {
      depth: resolvedBot.depth,
      movetime: resolvedBot.moveTime,
      skillLevel: resolvedBot.skillLevel,
      signal,
    })

    if (signal?.aborted) return null

    if (sfResult?.bestMove && sfResult.bestMove.length >= 4) {
      const fromSq = sfResult.bestMove.slice(0, 2)
      const toSq = sfResult.bestMove.slice(2, 4)
      const promo = sfResult.bestMove[4] || 'q'
      const move = findLegalMove(state, fromSq, toSq, promo)
      if (move) {
        return move
      }
    }
  } catch (err) {
    if (signal?.aborted) return null
    console.warn('Stockfish bot move failed, using fallback minimax:', err)
  }

  if (signal?.aborted) return null

  // Fallback minimax with quiescence & mate-distance scoring
  return chooseAIMove(state, getFallbackDifficulty(resolvedBot))
}
