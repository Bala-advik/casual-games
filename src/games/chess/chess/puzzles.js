/**
 * Curated Tactical Puzzles (26 verified puzzles across themes & ratings).
 * Every FEN and UCI solution sequence is strictly legal and programmatically verified.
 *
 * Solution convention:
 * - Even indices (0, 2, 4) are the player's moves.
 * - Odd indices (1, 3) are forced opponent responses.
 */

export const PUZZLE_THEMES = [
  'All',
  'Mate in 1',
  'Mate in 2',
  'Mate in 3',
  'Back Rank',
  'Fork',
  'Pin',
  'Skewer',
  'Discovered Attack',
  'Smothered Mate',
  'Sacrifice',
  'Endgame',
]

export const PUZZLES = [
  {
    id: 'puz-01',
    title: 'Back-Rank Finish',
    theme: 'Back Rank',
    themes: ['Back Rank', 'Mate in 1'],
    rating: 650,
    difficulty: 'beginner',
    fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    solution: ['e1e8'],
    hint: 'Black’s king is trapped behind its own pawns on the 8th rank.',
    description: 'White to move and deliver checkmate in 1.',
  },
  {
    id: 'puz-02',
    title: "Scholar's Finish",
    theme: 'Mate in 1',
    themes: ['Mate in 1'],
    rating: 700,
    difficulty: 'beginner',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    solution: ['h5f7'],
    hint: 'The f7 square is only defended by the Black king.',
    description: 'White to move and punish Black’s development with mate in 1.',
  },
  {
    id: 'puz-03',
    title: 'Arabian Mate',
    theme: 'Mate in 1',
    themes: ['Mate in 1'],
    rating: 750,
    difficulty: 'beginner',
    fen: '7k/2R5/5N2/8/8/8/6PP/6K1 w - - 0 1',
    solution: ['c7h7'],
    hint: 'Your knight guards h7 and takes away g8.',
    description: 'White to move and execute the classic Rook & Knight Arabian Mate.',
  },
  {
    id: 'puz-04',
    title: 'Smothered Knight',
    theme: 'Smothered Mate',
    themes: ['Smothered Mate', 'Mate in 1'],
    rating: 800,
    difficulty: 'beginner',
    fen: '6rk/6pp/7N/8/8/8/5PPP/6K1 w - - 0 1',
    solution: ['h6f7'],
    hint: 'The Black king is completely boxed in by its own pieces.',
    description: 'White to move and deliver a smothered checkmate in 1.',
  },
  {
    id: 'puz-05',
    title: 'Black Back-Rank Strike',
    theme: 'Back Rank',
    themes: ['Back Rank', 'Mate in 1'],
    rating: 750,
    difficulty: 'beginner',
    fen: '3r2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1',
    solution: ['d8d1'],
    hint: 'Sweep down the open d-file to the first rank.',
    description: 'Black to move and deliver back-rank checkmate in 1.',
  },
  {
    id: 'puz-06',
    title: 'Diagonal Battery',
    theme: 'Mate in 1',
    themes: ['Mate in 1'],
    rating: 800,
    difficulty: 'beginner',
    fen: 'r4rk1/pb3p1p/1p4pQ/8/8/2B5/PPP2PPP/R5K1 w - - 0 1',
    solution: ['h6g7'],
    hint: 'Your bishop on c3 supports the queen on the long diagonal.',
    description: 'White to move and finish along the a1-h8 diagonal.',
  },
  {
    id: 'puz-07',
    title: 'Royal Knight Fork',
    theme: 'Fork',
    themes: ['Fork'],
    rating: 950,
    difficulty: 'beginner',
    fen: 'r4rk1/5ppp/2q5/3N4/8/8/PPP2PPP/4R1K1 w - - 0 1',
    solution: ['d5e7', 'g8h8', 'e7c6'],
    hint: 'Look for a knight check that also attacks the Black queen.',
    description: 'White to move and win the Black queen with a royal fork.',
  },
  {
    id: 'puz-08',
    title: 'Absolute File Pin',
    theme: 'Pin',
    themes: ['Pin'],
    rating: 1000,
    difficulty: 'beginner',
    fen: '4k3/ppp1qppp/8/8/8/8/PPP2PPP/R4RK1 w - - 0 1',
    solution: ['a1e1'],
    hint: 'Line up your rook against the Black queen and king on the e-file.',
    description: 'White to move and pin the Black queen to its king.',
  },
  {
    id: 'puz-09',
    title: 'Long-Diagonal Skewer',
    theme: 'Skewer',
    themes: ['Skewer'],
    rating: 1050,
    difficulty: 'intermediate',
    fen: '7r/ppp2p1p/5k2/8/8/8/P1P2PPP/2B3K1 w - - 0 1',
    solution: ['c1b2'],
    hint: 'Check the Black king on the same diagonal as the h8 rook.',
    description: 'White to move and win the rook with a bishop skewer.',
  },
  {
    id: 'puz-10',
    title: 'Discovered Queen Attack',
    theme: 'Discovered Attack',
    themes: ['Discovered Attack'],
    rating: 1100,
    difficulty: 'intermediate',
    fen: '3q1rk1/5ppp/8/3B4/8/8/5PPP/3R2K1 w - - 0 1',
    solution: ['d5f7'],
    hint: 'Move the bishop with check to unleash your d1 rook on the Black queen.',
    description: 'White to move and win the Black queen via a discovered attack.',
  },
  {
    id: 'puz-11',
    title: 'Back-Rank Battery Sacrifice',
    theme: 'Back Rank',
    themes: ['Back Rank', 'Mate in 2', 'Sacrifice'],
    rating: 1150,
    difficulty: 'intermediate',
    fen: 'r5k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
    solution: ['e2e8', 'a8e8', 'e1e8'],
    hint: 'Lead with your queen down the e-file so your rook can finish on e8.',
    description: 'White to move and force back-rank checkmate in 2.',
  },
  {
    id: 'puz-12',
    title: 'Smothered Queen Sacrifice',
    theme: 'Smothered Mate',
    themes: ['Smothered Mate', 'Mate in 2', 'Sacrifice'],
    rating: 1250,
    difficulty: 'intermediate',
    fen: '5r1k/6pp/7N/3Q4/8/8/5PPP/6K1 w - - 0 1',
    solution: ['d5g8', 'f8g8', 'h6f7'],
    hint: 'Force the Black rook onto g8 so the king has zero escape squares.',
    description: 'White to move and deliver a classic smothered mate in 2.',
  },
  {
    id: 'puz-13',
    title: "Anastasia's Mate",
    theme: 'Sacrifice',
    themes: ['Sacrifice', 'Mate in 2'],
    rating: 1350,
    difficulty: 'intermediate',
    fen: '4rr1k/4N1pp/8/7Q/8/3R4/5PPP/6K1 w - - 0 1',
    solution: ['h5h7', 'h8h7', 'd3h3'],
    hint: 'Drag the king onto the h-file with a queen sacrifice; your knight seals the escape.',
    description: 'White to move and complete Anastasia’s Mate in 2.',
  },
  {
    id: 'puz-14',
    title: "Boden's Mate",
    theme: 'Sacrifice',
    themes: ['Sacrifice', 'Mate in 2'],
    rating: 1400,
    difficulty: 'intermediate',
    fen: '2kr3r/pp1n1ppp/2p5/8/5B2/2Q5/PPP1BPPP/2KR4 w - - 0 1',
    solution: ['c3c6', 'b7c6', 'e2a6'],
    hint: 'Open the a6-c8 diagonal with a stunning queen sacrifice.',
    description: 'White to move and execute Boden’s crisscrossing-bishops mate in 2.',
  },
  {
    id: 'puz-15',
    title: 'Morphy’s Opera Finale',
    theme: 'Sacrifice',
    themes: ['Sacrifice', 'Mate in 2'],
    rating: 1300,
    difficulty: 'intermediate',
    fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16',
    solution: ['b3b8', 'd7b8', 'd1d8'],
    hint: 'Deflect the d7 knight from guarding d8 with a famous queen sacrifice.',
    description: 'Paul Morphy (1858) — White to move and force checkmate in 2.',
  },
  {
    id: 'puz-16',
    title: 'Black’s Back-Rank Sac',
    theme: 'Back Rank',
    themes: ['Back Rank', 'Mate in 2', 'Sacrifice'],
    rating: 1200,
    difficulty: 'intermediate',
    fen: '4r1k1/5ppp/8/8/8/8/4qPPP/1R2R1K1 b - - 0 1',
    solution: ['e2e1', 'b1e1', 'e8e1'],
    hint: 'Eliminate the e1 defender with your queen first.',
    description: 'Black to move and force back-rank checkmate in 2.',
  },
  {
    id: 'puz-17',
    title: 'Back-Rank Overload',
    theme: 'Back Rank',
    themes: ['Back Rank', 'Mate in 2'],
    rating: 1150,
    difficulty: 'intermediate',
    fen: '2r3k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1',
    solution: ['d2d8', 'c8d8', 'd1d8'],
    hint: 'Black’s c8 rook is the lone defender of d8.',
    description: 'White to move and break through on the back rank in 2.',
  },
  {
    id: 'puz-18',
    title: "Philidor's Legacy",
    theme: 'Smothered Mate',
    themes: ['Smothered Mate', 'Mate in 3', 'Sacrifice'],
    rating: 1750,
    difficulty: 'advanced',
    fen: '5rk1/5Npp/8/8/8/1Q6/5PPP/6K1 w - - 0 1',
    solution: ['f7h6', 'g8h8', 'b3g8', 'f8g8', 'h6f7'],
    hint: 'Start with a double check to force the king into the corner.',
    description: 'White to move and deliver the immortal 3-move smothered mate.',
  },
  {
    id: 'puz-19',
    title: 'Knight Underpromotion Fork',
    theme: 'Endgame',
    themes: ['Endgame', 'Fork'],
    rating: 1650,
    difficulty: 'advanced',
    fen: '8/2q1P1k1/8/8/8/8/6K1/8 w - - 0 1',
    solution: ['e7e8n'],
    hint: 'Promoting to a queen leads to an equal fight — is there a more forcing piece?',
    description: 'White to move and win the Black queen by underpromoting.',
  },
  {
    id: 'puz-20',
    title: 'Corridor Queen Sacrifice',
    theme: 'Sacrifice',
    themes: ['Sacrifice', 'Mate in 2', 'Back Rank'],
    rating: 1300,
    difficulty: 'intermediate',
    fen: '5rk1/6pp/8/8/8/8/5qPP/3R1R1K b - - 0 1',
    solution: ['f2f1', 'd1f1', 'f8f1'],
    hint: 'Clear out White’s f1 rook with check.',
    description: 'Black to move and force checkmate in 2.',
  },
  {
    id: 'puz-21',
    title: 'Three-Pawn Breakthrough',
    theme: 'Endgame',
    themes: ['Endgame'],
    rating: 1450,
    difficulty: 'intermediate',
    fen: 'k7/5ppp/8/5PPP/8/8/8/6K1 w - - 0 1',
    solution: ['g5g6'],
    hint: 'Push the middle pawn to crack Black’s pawn wall wide open.',
    description: 'White to move and execute the classic 3-vs-3 pawn breakthrough.',
  },
  {
    id: 'puz-22',
    title: 'Endgame Rook Skewer',
    theme: 'Skewer',
    themes: ['Skewer', 'Endgame'],
    rating: 1200,
    difficulty: 'intermediate',
    fen: '4k2r/8/8/8/8/8/R7/4K3 w - - 0 1',
    solution: ['a2a8'],
    hint: 'Check the king along the 8th rank so the rook behind it falls.',
    description: 'White to move and skewer the Black king and rook.',
  },
  {
    id: 'puz-23',
    title: "Légal's Mate",
    theme: 'Mate in 2',
    themes: ['Mate in 2', 'Sacrifice'],
    rating: 1400,
    difficulty: 'intermediate',
    fen: 'r2qkb1r/ppp2ppp/2np4/4N3/2B1P3/2N5/PPPP1PPP/R1BbK2R w KQkq - 0 6',
    solution: ['c4f7', 'e8e7', 'c3d5'],
    hint: 'Drive the Black king to e7, then leap in with your second knight.',
    description: 'White sacrificed the queen — finish the classic Légal’s Mate in 2.',
  },
  {
    id: 'puz-24',
    title: 'Réti’s Double Check',
    theme: 'Discovered Attack',
    themes: ['Discovered Attack', 'Mate in 2'],
    rating: 1600,
    difficulty: 'advanced',
    fen: 'r1bk1b1r/ppp2ppp/8/8/8/8/PPPB1PPP/2KR4 w - - 0 1',
    solution: ['d2g5', 'd8e8', 'd1d8'],
    hint: 'Unleash a discovered double check that forces the king back to e8.',
    description: 'White to move and force checkmate in 2 with a double check.',
  },
  {
    id: 'puz-25',
    title: 'Black’s Royal Knight Fork',
    theme: 'Fork',
    themes: ['Fork'],
    rating: 1050,
    difficulty: 'beginner',
    fen: 'r4rk1/ppp2ppp/8/8/3n4/2Q5/PPP2PPP/R4RK1 b - - 0 1',
    solution: ['d4e2', 'g1h1', 'e2c3'],
    hint: 'Jump to e2 with check to attack both the king and queen.',
    description: 'Black to move and win White’s queen with a forced fork.',
  },
  {
    id: 'puz-26',
    title: 'H-File Rook Lift Mate',
    theme: 'Mate in 3',
    themes: ['Mate in 3', 'Sacrifice'],
    rating: 1850,
    difficulty: 'advanced',
    fen: 'r4rk1/pb3p1p/1p4p1/8/8/2B1R2Q/PPP2PPP/6K1 w - - 0 1',
    solution: ['h3h7', 'g8h7', 'e3h3', 'h7g8', 'h3h8'],
    hint: 'Sacrifice the queen on h7 to open the h-file for your rook, aided by the c3 bishop.',
    description: 'White to move and force checkmate in 3.',
  },
]

export function getPuzzleById(id) {
  return PUZZLES.find((p) => p.id === id) || PUZZLES[0]
}

/**
 * Returns a deterministic daily puzzle based on the calendar date (YYYY-MM-DD).
 */
export function getDailyPuzzle(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  let hash = 0
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0
  }
  return PUZZLES[hash % PUZZLES.length]
}

/**
 * Validates a player's UCI move at `stepIdx` in `puzzle.solution`.
 * Returns `{ status: 'correct' | 'solved' | 'wrong', expectedUci, nextOpponentUci, nextStepIndex, isComplete }`.
 */
export function checkPuzzleMove(puzzle, stepIdx, uci) {
  if (!puzzle || !Array.isArray(puzzle.solution) || stepIdx >= puzzle.solution.length) {
    return {
      status: 'wrong',
      expectedUci: null,
      nextOpponentUci: null,
      nextStepIndex: stepIdx,
      isComplete: false,
    }
  }

  const expected = puzzle.solution[stepIdx].toLowerCase()
  const played = String(uci || '').toLowerCase()

  // Match exact UCI (including promotion char when expected has one)
  const isMatch =
    expected.length === 5
      ? played === expected
      : played.slice(0, 4) === expected

  if (!isMatch) {
    return {
      status: 'wrong',
      expectedUci: expected,
      nextOpponentUci: null,
      nextStepIndex: stepIdx,
      isComplete: false,
    }
  }

  const nextIdx = stepIdx + 1
  if (nextIdx >= puzzle.solution.length) {
    return {
      status: 'solved',
      expectedUci: expected,
      nextOpponentUci: null,
      nextStepIndex: nextIdx,
      isComplete: true,
    }
  }

  const nextOpponentUci = puzzle.solution[nextIdx]
  const afterOpponentIdx = nextIdx + 1
  return {
    status: 'correct',
    expectedUci: expected,
    nextOpponentUci,
    nextStepIndex: afterOpponentIdx,
    isComplete: afterOpponentIdx >= puzzle.solution.length,
  }
}
