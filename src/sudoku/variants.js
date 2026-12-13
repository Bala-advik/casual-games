/**
 * Metadata for all Sudoku modes, difficulties, and mini grid sizes.
 */

export const DIFFICULTIES = {
  easy: {
    id: 'easy',
    key: 'easy',
    label: 'Easy',
    stars: 1,
    xp: 200,
  },
  medium: {
    id: 'medium',
    key: 'medium',
    label: 'Medium',
    stars: 2,
    xp: 300,
  },
  hard: {
    id: 'hard',
    key: 'hard',
    label: 'Hard',
    stars: 3,
    xp: 400,
  },
  expert: {
    id: 'expert',
    key: 'expert',
    label: 'Expert',
    stars: 4,
    xp: 500,
  },
};

export const MINI_SIZES = [
  {
    size: 3,
    key: 'mini3',
    statKey: 'mini3',
    label: '3×3',
    title: '3×3 Quick',
    description: 'Latin square sprint — place 1 to 3 in every row and column.',
    boxRows: 1,
    boxCols: 3,
    difficulties: ['easy', 'medium', 'hard'],
    xpMultiplier: 0.4,
  },
  {
    size: 4,
    key: 'mini4',
    statKey: 'mini4',
    label: '4×4',
    title: '4×4 Mini',
    description: 'Compact 4×4 board with 2×2 boxes.',
    boxRows: 2,
    boxCols: 2,
    difficulties: ['easy', 'medium', 'hard'],
    xpMultiplier: 0.6,
  },
  {
    size: 6,
    key: 'mini6',
    statKey: 'mini6',
    label: '6×6',
    title: '6×6 Mid',
    description: 'Mid-sized 6×6 challenge with 2×3 boxes.',
    boxRows: 2,
    boxCols: 3,
    difficulties: ['easy', 'medium', 'hard'],
    xpMultiplier: 0.8,
  },
];

export const MODES = {
  classic: {
    id: 'classic',
    key: 'classic',
    title: 'Classic',
    description: 'Traditional 9×9 Sudoku with 3×3 regions.',
    size: 9,
    boxRows: 3,
    boxCols: 3,
    difficulties: ['easy', 'medium', 'hard', 'expert'],
  },
  irregular: {
    id: 'irregular',
    key: 'irregular',
    title: 'Irregular',
    description: '9×9 Jigsaw Sudoku divided into 9 organic polyomino regions.',
    size: 9,
    boxRows: 3,
    boxCols: 3,
    difficulties: ['easy', 'medium', 'hard', 'expert'],
  },
  icebreaker: {
    id: 'icebreaker',
    key: 'icebreaker',
    title: 'Ice Breaker',
    description: 'Crack and shatter frozen tiles before you run out of moves.',
    size: 9,
    boxRows: 3,
    boxCols: 3,
    difficulties: ['easy', 'medium', 'hard', 'expert'],
  },
  mini: {
    id: 'mini',
    key: 'mini',
    title: 'Mini Sudoku',
    description: 'Fast bite-sized 3×3, 4×4, and 6×6 Sudoku puzzles.',
    size: 4,
    sizes: [3, 4, 6],
    difficulties: ['easy', 'medium', 'hard'],
  },
};

/**
 * Returns the stats dictionary key for a given mode & grid size.
 * @param {string} mode
 * @param {number} [size=9]
 * @returns {'classic'|'irregular'|'icebreaker'|'mini3'|'mini4'|'mini6'}
 */
export function getModeStatKey(mode, size = 9) {
  if (mode === 'mini3' || mode === 'mini4' || mode === 'mini6') {
    return mode;
  }
  if (mode === 'mini') {
    if (size === 3) return 'mini3';
    if (size === 6) return 'mini6';
    return 'mini4';
  }
  if (mode === 'irregular') return 'irregular';
  if (mode === 'icebreaker') return 'icebreaker';
  return 'classic';
}

/**
 * Returns { boxRows, boxCols } for a given grid size.
 * @param {number} size
 * @returns {{ boxRows: number, boxCols: number }}
 */
export function getBoxDimensions(size) {
  if (size === 3) return { boxRows: 1, boxCols: 3 };
  if (size === 4) return { boxRows: 2, boxCols: 2 };
  if (size === 6) return { boxRows: 2, boxCols: 3 };
  return { boxRows: 3, boxCols: 3 };
}
