import { hashString, mulberry32, shuffleWithRng } from './prng.js';
import { DIFFICULTIES, MINI_SIZES, getBoxDimensions } from './variants.js';

/**
 * Six verified, contiguous 9-region polyomino templates for 9x9 Irregular Sudoku.
 * Every region 0..8 has exactly 9 orthogonally connected cells.
 */
export const IRREGULAR_TEMPLATES = [
  // Template 0: Ribbon Waves
  [
    [0, 0, 0, 0, 1, 1, 1, 1, 2],
    [0, 0, 0, 1, 1, 1, 2, 2, 2],
    [0, 0, 3, 3, 1, 1, 2, 2, 2],
    [3, 3, 3, 3, 4, 4, 2, 2, 5],
    [3, 3, 3, 4, 4, 4, 5, 5, 5],
    [6, 6, 4, 4, 4, 5, 5, 5, 5],
    [6, 6, 6, 4, 7, 7, 5, 8, 8],
    [6, 6, 6, 7, 7, 7, 8, 8, 8],
    [6, 7, 7, 7, 7, 8, 8, 8, 8],
  ],
  // Template 1: Stepped Terraces
  [
    [0, 0, 0, 1, 1, 1, 1, 1, 2],
    [0, 0, 0, 0, 1, 1, 2, 2, 2],
    [0, 0, 3, 3, 1, 1, 2, 2, 2],
    [3, 3, 3, 3, 4, 2, 2, 5, 5],
    [3, 3, 3, 4, 4, 4, 5, 5, 5],
    [6, 6, 4, 4, 4, 5, 5, 5, 5],
    [6, 6, 6, 4, 4, 7, 7, 8, 8],
    [6, 6, 6, 7, 7, 7, 8, 8, 8],
    [6, 7, 7, 7, 7, 8, 8, 8, 8],
  ],
  // Template 2: Horizontal S-Curves
  [
    [0, 0, 0, 1, 1, 1, 1, 2, 2],
    [0, 0, 1, 1, 1, 2, 2, 2, 2],
    [0, 0, 0, 1, 1, 2, 2, 2, 5],
    [0, 3, 3, 3, 4, 4, 4, 5, 5],
    [3, 3, 3, 4, 4, 4, 5, 5, 5],
    [3, 3, 6, 4, 4, 4, 5, 5, 5],
    [3, 6, 6, 6, 7, 7, 8, 8, 8],
    [6, 6, 6, 7, 7, 7, 7, 8, 8],
    [6, 6, 7, 7, 7, 8, 8, 8, 8],
  ],
  // Template 3: Organic Jigsaw
  [
    [0, 0, 0, 0, 0, 1, 1, 2, 2],
    [0, 0, 1, 1, 1, 1, 2, 2, 2],
    [0, 0, 1, 1, 1, 2, 2, 2, 2],
    [3, 3, 3, 3, 4, 4, 4, 5, 5],
    [3, 3, 3, 4, 4, 4, 5, 5, 5],
    [3, 3, 6, 4, 4, 4, 5, 5, 5],
    [6, 6, 6, 6, 7, 7, 7, 5, 8],
    [6, 6, 6, 7, 7, 7, 8, 8, 8],
    [6, 7, 7, 7, 8, 8, 8, 8, 8],
  ],
  // Template 4: Winding Staircase
  [
    [0, 0, 0, 1, 1, 1, 2, 2, 2],
    [0, 0, 0, 0, 1, 1, 1, 2, 2],
    [0, 0, 3, 3, 1, 1, 2, 2, 2],
    [3, 3, 3, 3, 1, 4, 2, 5, 5],
    [3, 3, 3, 4, 4, 4, 5, 5, 5],
    [6, 6, 4, 4, 4, 5, 5, 5, 5],
    [6, 6, 6, 4, 4, 7, 7, 8, 8],
    [6, 6, 6, 7, 7, 7, 8, 8, 8],
    [6, 7, 7, 7, 7, 8, 8, 8, 8],
  ],
  // Template 5: Arch & Valley
  [
    [0, 0, 0, 0, 0, 1, 1, 1, 2],
    [0, 0, 0, 1, 1, 1, 2, 2, 2],
    [0, 3, 3, 3, 1, 1, 2, 2, 2],
    [3, 3, 3, 4, 1, 4, 2, 2, 5],
    [3, 3, 3, 4, 4, 4, 5, 5, 5],
    [6, 6, 4, 4, 4, 5, 5, 5, 5],
    [6, 6, 6, 4, 7, 7, 5, 8, 8],
    [6, 6, 6, 7, 7, 7, 8, 8, 8],
    [6, 7, 7, 7, 7, 8, 8, 8, 8],
  ],
];

const TARGET_GIVENS = {
  9: { easy: 40, medium: 33, hard: 28, expert: 24 },
  6: { easy: 18, medium: 14, hard: 11, expert: 11 },
  4: { easy: 9, medium: 7, hard: 5, expert: 5 },
  3: { easy: 5, medium: 4, hard: 3, expert: 3 },
};

const ICEBREAKER_CONFIG = {
  easy: { targetIce: 6, solidCount: 2, extraMoves: 6 },
  medium: { targetIce: 8, solidCount: 3, extraMoves: 7 },
  hard: { targetIce: 10, solidCount: 5, extraMoves: 8 },
  expert: { targetIce: 12, solidCount: 7, extraMoves: 9 },
};

const POPCOUNT_TABLE = new Uint8Array(512);
for (let i = 0; i < 512; i += 1) {
  let x = i;
  let c = 0;
  while (x) {
    x &= x - 1;
    c += 1;
  }
  POPCOUNT_TABLE[i] = c;
}

function cloneGrid(grid) {
  return grid.map((row) => row.slice());
}

/**
 * Apply a random dihedral transform (rotation/reflection/transpose) to a 9x9 template.
 */
function transformTemplate(template, rng) {
  const n = template.length;
  const doTranspose = rng() < 0.5;
  const doFlipH = rng() < 0.5;
  const doFlipV = rng() < 0.5;
  const rot = Math.floor(rng() * 4);

  let grid = cloneGrid(template);

  if (doTranspose) {
    const t = Array.from({ length: n }, () => new Array(n));
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        t[c][r] = grid[r][c];
      }
    }
    grid = t;
  }

  for (let k = 0; k < rot; k += 1) {
    const next = Array.from({ length: n }, () => new Array(n));
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        next[c][n - 1 - r] = grid[r][c];
      }
    }
    grid = next;
  }

  if (doFlipH) {
    grid = grid.map((row) => row.slice().reverse());
  }
  if (doFlipV) {
    grid = grid.slice().reverse();
  }

  // Normalize region IDs 0..8 in row-major first-seen order for clean styling
  const remap = new Map();
  let nextId = 0;
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      const oldId = grid[r][c];
      if (!remap.has(oldId)) {
        remap.set(oldId, nextId);
        nextId += 1;
      }
      grid[r][c] = remap.get(oldId);
    }
  }

  return grid;
}

/**
 * Build standard region matrix for a given mode & size.
 */
function buildRegions(mode, size, rng) {
  if (mode === 'irregular' && size === 9) {
    const idx = Math.floor(rng() * IRREGULAR_TEMPLATES.length);
    return transformTemplate(IRREGULAR_TEMPLATES[idx], rng);
  }

  if (size === 3) {
    // 3x3 Mini Sudoku uses row/col Latin square rules and a single-group visual
    return [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
  }

  const { boxRows, boxCols } = getBoxDimensions(size);
  const boxesPerRow = size / boxCols;
  const regions = Array.from({ length: size }, () => new Array(size).fill(0));
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      regions[r][c] = Math.floor(r / boxRows) * boxesPerRow + Math.floor(c / boxCols);
    }
  }
  return regions;
}

/**
 * Fast bitmask MRV solver that fills a complete valid solution grid.
 */
function generateSolvedGrid(size, regions, useRegions, rng) {
  const fullMask = (1 << size) - 1;
  const digits = Array.from({ length: size }, (_, i) => i + 1);

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const board = Array.from({ length: size }, () => new Array(size).fill(0));
    const rowMask = new Int32Array(size);
    const colMask = new Int32Array(size);
    const regMask = new Int32Array(size);
    const emptyCells = [];
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        emptyCells.push([r, c, regions[r][c]]);
      }
    }

    let nodes = 0;
    const maxNodes = attempt < 25 ? 6000 : 40000;

    function backtrack(remaining) {
      if (remaining === 0) return true;
      nodes += 1;
      if (nodes > maxNodes) return false;

      // Pick empty cell with Minimum Remaining Values (MRV)
      let bestIdx = -1;
      let bestCount = size + 1;
      let bestAvail = 0;

      for (let i = 0; i < remaining; i += 1) {
        const cell = emptyCells[i];
        const r = cell[0];
        const c = cell[1];
        const reg = cell[2];
        const used = rowMask[r] | colMask[c] | (useRegions ? regMask[reg] : 0);
        const avail = fullMask & ~used;
        const cnt = POPCOUNT_TABLE[avail];
        if (cnt === 0) return false;
        if (cnt < bestCount) {
          bestCount = cnt;
          bestIdx = i;
          bestAvail = avail;
          if (cnt === 1) break;
        }
      }

      // Swap chosen cell to the end of active window
      const chosen = emptyCells[bestIdx];
      emptyCells[bestIdx] = emptyCells[remaining - 1];
      emptyCells[remaining - 1] = chosen;

      const [r, c, reg] = chosen;

      // Extract candidate digits and shuffle them with rng
      const candidates = [];
      for (let d = 0; d < size; d += 1) {
        if (bestAvail & (1 << d)) {
          candidates.push(digits[d]);
        }
      }
      const order = candidates.length > 1 ? shuffleWithRng(candidates, rng) : candidates;

      for (let i = 0; i < order.length; i += 1) {
        const val = order[i];
        const bit = 1 << (val - 1);
        board[r][c] = val;
        rowMask[r] |= bit;
        colMask[c] |= bit;
        if (useRegions) regMask[reg] |= bit;

        if (backtrack(remaining - 1)) return true;

        board[r][c] = 0;
        rowMask[r] ^= bit;
        colMask[c] ^= bit;
        if (useRegions) regMask[reg] ^= bit;
      }

      // Restore swap
      emptyCells[remaining - 1] = emptyCells[bestIdx];
      emptyCells[bestIdx] = chosen;
      return false;
    }

    if (backtrack(emptyCells.length)) {
      return board;
    }
  }

  throw new Error(`Failed to generate solved ${size}x${size} Sudoku grid.`);
}

/**
 * Counts solutions up to `limit` using bitmask MRV backtracking.
 * Returns { count, timedOut }.
 */
export function countSolutions(grid, regions, size, useRegions = size !== 3, limit = 2, nodeBudget = 3500) {
  const fullMask = (1 << size) - 1;
  const rowMask = new Int32Array(size);
  const colMask = new Int32Array(size);
  const regMask = new Int32Array(size);
  const emptyCells = [];

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const val = grid[r][c];
      const reg = regions[r][c];
      if (val !== 0) {
        const bit = 1 << (val - 1);
        if (
          (rowMask[r] & bit) ||
          (colMask[c] & bit) ||
          (useRegions && (regMask[reg] & bit))
        ) {
          return { count: 0, timedOut: false };
        }
        rowMask[r] |= bit;
        colMask[c] |= bit;
        if (useRegions) regMask[reg] |= bit;
      } else {
        emptyCells.push([r, c, reg]);
      }
    }
  }

  let count = 0;
  let nodes = 0;
  let timedOut = false;

  function search(remaining) {
    if (remaining === 0) {
      count += 1;
      return;
    }
    nodes += 1;
    if (nodes > nodeBudget) {
      timedOut = true;
      return;
    }

    let bestIdx = -1;
    let bestCount = size + 1;
    let bestAvail = 0;

    for (let i = 0; i < remaining; i += 1) {
      const cell = emptyCells[i];
      const r = cell[0];
      const c = cell[1];
      const reg = cell[2];
      const used = rowMask[r] | colMask[c] | (useRegions ? regMask[reg] : 0);
      const avail = fullMask & ~used;
      const cnt = POPCOUNT_TABLE[avail];
      if (cnt === 0) return;
      if (cnt < bestCount) {
        bestCount = cnt;
        bestIdx = i;
        bestAvail = avail;
        if (cnt === 1) break;
      }
    }

    const chosen = emptyCells[bestIdx];
    emptyCells[bestIdx] = emptyCells[remaining - 1];
    emptyCells[remaining - 1] = chosen;

    const [r, c, reg] = chosen;
    let avail = bestAvail;
    while (avail && count < limit && !timedOut) {
      const bit = avail & -avail;
      avail ^= bit;

      rowMask[r] |= bit;
      colMask[c] |= bit;
      if (useRegions) regMask[reg] |= bit;

      search(remaining - 1);

      rowMask[r] ^= bit;
      colMask[c] ^= bit;
      if (useRegions) regMask[reg] ^= bit;
    }

    emptyCells[remaining - 1] = emptyCells[bestIdx];
    emptyCells[bestIdx] = chosen;
  }

  search(emptyCells.length);
  return { count, timedOut };
}

/**
 * Carves clues from a solved board while preserving a guaranteed unique solution.
 */
function carvePuzzle(solution, regions, size, difficulty, useRegions, rng) {
  const puzzle = cloneGrid(solution);
  const totalCells = size * size;
  const targetGivens = (TARGET_GIVENS[size] && TARGET_GIVENS[size][difficulty]) || Math.floor(totalCells * 0.45);
  const targetRemovals = totalCells - targetGivens;

  const coords = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      coords.push([r, c]);
    }
  }
  const order = shuffleWithRng(coords, rng);

  let removed = 0;
  const nodeBudget = size === 9 ? 2500 : 5000;

  for (let i = 0; i < order.length && removed < targetRemovals; i += 1) {
    const [r, c] = order[i];
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;

    const { count, timedOut } = countSolutions(puzzle, regions, size, useRegions, 2, nodeBudget);
    if (!timedOut && count === 1) {
      removed += 1;
    } else {
      puzzle[r][c] = backup;
    }
  }

  return puzzle;
}

/**
 * Builds an Ice Breaker iceMap (0 = clear, 1 = cracked ice, 2 = solid ice)
 * where every solid ice tile is guaranteed to have an orthogonally adjacent
 * empty non-solid cell so it can always be cracked.
 */
function buildIceBreakerMap(puzzle, difficulty, rng) {
  const size = puzzle.length;
  const cfg = ICEBREAKER_CONFIG[difficulty] || ICEBREAKER_CONFIG.easy;
  const iceMap = Array.from({ length: size }, () => new Array(size).fill(0));

  const emptyCells = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (puzzle[r][c] === 0) {
        emptyCells.push([r, c]);
      }
    }
  }

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  const isEmpty = (r, c) =>
    r >= 0 && r < size && c >= 0 && c < size && puzzle[r][c] === 0;

  const targetIce = Math.min(cfg.targetIce, Math.max(1, emptyCells.length - 4));
  const desiredSolid = Math.min(cfg.solidCount, targetIce);

  const shuffled = shuffleWithRng(emptyCells, rng);
  const reservedOpen = new Set(); // empty cells kept non-solid to guarantee cracking access
  const used = new Set();

  let solidPlaced = 0;
  for (let i = 0; i < shuffled.length && solidPlaced < desiredSolid; i += 1) {
    const [r, c] = shuffled[i];
    const key = `${r},${c}`;
    if (used.has(key) || reservedOpen.has(key)) continue;

    // Find an orthogonally adjacent empty cell that is not solid ice
    const openNeighbors = [];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (isEmpty(nr, nc) && iceMap[nr][nc] !== 2) {
        openNeighbors.push(`${nr},${nc}`);
      }
    }

    if (openNeighbors.length > 0) {
      iceMap[r][c] = 2;
      used.add(key);
      // Reserve one neighbor so it cannot become solid ice later
      reservedOpen.add(openNeighbors[0]);
      solidPlaced += 1;
    }
  }

  let totalPlaced = solidPlaced;
  for (let i = 0; i < shuffled.length && totalPlaced < targetIce; i += 1) {
    const [r, c] = shuffled[i];
    const key = `${r},${c}`;
    if (used.has(key)) continue;
    iceMap[r][c] = 1;
    used.add(key);
    totalPlaced += 1;
  }

  const movesLimit = totalPlaced + cfg.extraMoves;
  return { iceMap, targetIce: totalPlaced, movesLimit };
}

/**
 * Counts how many cells in iceMap still have ice (> 0).
 * @param {number[][]|null} iceMap
 * @returns {number}
 */
export function countRemainingIce(iceMap) {
  if (!iceMap) return 0;
  let count = 0;
  for (let r = 0; r < iceMap.length; r += 1) {
    const row = iceMap[r];
    for (let c = 0; c < row.length; c += 1) {
      if (row[c] > 0) count += 1;
    }
  }
  return count;
}

/**
 * Applies an Ice Breaker move when the player places a digit at (row, col).
 * - Pure function: returns a new iceMap without mutating the input.
 * - If isCorrect is true:
 *   - If (row, col) has cracked ice (1), it shatters to 0.
 *   - Solid ice (2) blocks direct entry; it must be cracked by an adjacent cell first.
 *   - Every orthogonally adjacent iced cell loses 1 ice layer (2 -> 1 cracked, 1 -> 0 shattered).
 *
 * @param {number[][]|null} iceMap
 * @param {number} row
 * @param {number} col
 * @param {boolean} isCorrect
 * @returns {{ iceMap: number[][]|null, shatteredCells: string[], crackedCells: string[], clearedDelta: number, remaining: number }}
 */
export function applyIceBreakerMove(iceMap, row, col, isCorrect) {
  if (!iceMap) {
    return {
      iceMap: null,
      shatteredCells: [],
      crackedCells: [],
      clearedDelta: 0,
      remaining: 0,
    };
  }

  const nextIceMap = cloneGrid(iceMap);
  const shatteredCells = [];
  const crackedCells = [];

  if (!isCorrect) {
    return {
      iceMap: nextIceMap,
      shatteredCells,
      crackedCells,
      clearedDelta: 0,
      remaining: countRemainingIce(nextIceMap),
    };
  }

  const size = nextIceMap.length;
  if (row >= 0 && row < size && col >= 0 && col < size) {
    // Direct entry on cracked ice (1) shatters it; solid ice (2) blocks direct entry
    if (nextIceMap[row][col] === 1) {
      nextIceMap[row][col] = 0;
      shatteredCells.push(`${row},${col}`);
    } else if (nextIceMap[row][col] === 2) {
      return {
        iceMap: nextIceMap,
        shatteredCells,
        crackedCells,
        clearedDelta: 0,
        remaining: countRemainingIce(nextIceMap),
      };
    }

    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];

    for (const [dr, dc] of dirs) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      if (nextIceMap[nr][nc] === 2) {
        nextIceMap[nr][nc] = 1;
        crackedCells.push(`${nr},${nc}`);
      } else if (nextIceMap[nr][nc] === 1) {
        nextIceMap[nr][nc] = 0;
        shatteredCells.push(`${nr},${nc}`);
      }
    }
  }

  return {
    iceMap: nextIceMap,
    shatteredCells,
    crackedCells,
    clearedDelta: shatteredCells.length,
    remaining: countRemainingIce(nextIceMap),
  };
}

/**
 * Compute XP reward for a puzzle configuration.
 */
function computePuzzleXp(mode, size, difficulty) {
  const diffMeta = DIFFICULTIES[difficulty] || DIFFICULTIES.easy;
  if (mode === 'mini') {
    const miniMeta = MINI_SIZES.find((m) => m.size === size);
    const mult = miniMeta ? miniMeta.xpMultiplier : 0.6;
    return Math.max(50, Math.round((diffMeta.xp * mult) / 25) * 25);
  }
  return diffMeta.xp;
}

/**
 * Generates a guaranteed-valid, uniquely solvable Sudoku puzzle for any supported mode & size.
 * @param {object} [options]
 * @param {'classic'|'irregular'|'icebreaker'|'mini'} [options.mode='classic']
 * @param {'easy'|'medium'|'hard'|'expert'} [options.difficulty='easy']
 * @param {3|4|6|9} [options.size=9]
 * @param {string|null} [options.dateKey=null]
 * @param {string|number|null} [options.seed=null]
 */
export function generatePuzzle({
  mode = 'classic',
  difficulty = 'easy',
  size = 9,
  dateKey = null,
  seed = null,
} = {}) {
  const normalizedMode =
    mode === 'irregular' || mode === 'icebreaker' || mode === 'mini'
      ? mode
      : 'classic';

  let actualSize = 9;
  if (normalizedMode === 'mini') {
    actualSize = size === 3 || size === 4 || size === 6 ? size : 4;
  }

  let actualDifficulty = DIFFICULTIES[difficulty] ? difficulty : 'easy';
  if (normalizedMode === 'mini' && actualDifficulty === 'expert') {
    actualDifficulty = 'hard';
  }

  const actualSeed =
    seed !== null && seed !== undefined
      ? seed
      : dateKey
        ? `daily:${dateKey}:${normalizedMode}:${actualSize}:${actualDifficulty}`
        : `${normalizedMode}:${actualSize}:${actualDifficulty}:${Date.now()}:${Math.floor(Math.random() * 1e9)}`;

  const rng = mulberry32(hashString(actualSeed));
  const { boxRows, boxCols } = getBoxDimensions(actualSize);
  const useRegions = actualSize !== 3;

  const regions = buildRegions(normalizedMode, actualSize, rng);
  const solution = generateSolvedGrid(actualSize, regions, useRegions, rng);
  const puzzle = carvePuzzle(solution, regions, actualSize, actualDifficulty, useRegions, rng);

  let iceMap = null;
  let targetIce = 0;
  let movesLimit = null;

  if (normalizedMode === 'icebreaker') {
    const iceData = buildIceBreakerMap(puzzle, actualDifficulty, rng);
    iceMap = iceData.iceMap;
    targetIce = iceData.targetIce;
    movesLimit = iceData.movesLimit;
  }

  const xp = computePuzzleXp(normalizedMode, actualSize, actualDifficulty);
  const id = `${normalizedMode}-${actualSize}-${actualDifficulty}-${hashString(actualSeed).toString(36)}`;

  return {
    id,
    mode: normalizedMode,
    size: actualSize,
    boxRows,
    boxCols,
    difficulty: actualDifficulty,
    regions,
    puzzle,
    solution,
    iceMap,
    targetIce,
    movesLimit,
    seed: actualSeed,
    dateKey: dateKey || null,
    xp,
  };
}

/**
 * Returns a Set of "r,c" keys for all cells currently in conflict with
 * another cell in the same row, column, or (for size > 3) region.
 *
 * @param {number[][]} board
 * @param {number[][]} regions
 * @param {number} [size]
 * @param {string} [mode]
 * @returns {Set<string>}
 */
export function getConflicts(board, regions, size, mode) {
  const conflicts = new Set();
  if (!board || board.length === 0) return conflicts;

  const n = size || board.length;
  const checkRegions = n !== 3 && Boolean(regions) && mode !== 'latin3';

  // Row conflicts
  for (let r = 0; r < n; r += 1) {
    const seen = new Map();
    for (let c = 0; c < n; c += 1) {
      const val = board[r][c];
      if (!val) continue;
      if (seen.has(val)) {
        conflicts.add(`${r},${c}`);
        conflicts.add(seen.get(val));
      } else {
        seen.set(val, `${r},${c}`);
      }
    }
  }

  // Column conflicts
  for (let c = 0; c < n; c += 1) {
    const seen = new Map();
    for (let r = 0; r < n; r += 1) {
      const val = board[r][c];
      if (!val) continue;
      if (seen.has(val)) {
        conflicts.add(`${r},${c}`);
        conflicts.add(seen.get(val));
      } else {
        seen.set(val, `${r},${c}`);
      }
    }
  }

  // Region conflicts
  if (checkRegions) {
    const regionSeen = Array.from({ length: n }, () => new Map());
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        const val = board[r][c];
        if (!val) continue;
        const reg = regions[r]?.[c];
        if (reg == null || reg < 0 || reg >= n) continue;
        const map = regionSeen[reg];
        if (map.has(val)) {
          conflicts.add(`${r},${c}`);
          conflicts.add(map.get(val));
        } else {
          map.set(val, `${r},${c}`);
        }
      }
    }
  }

  return conflicts;
}

/**
 * Returns remaining unplaced count per digit { 1: n, ..., size: n }.
 * @param {number[][]} board
 * @param {number} [size]
 * @returns {Record<number, number>}
 */
export function getRemainingCounts(board, size) {
  const n = size || (board ? board.length : 9);
  const placed = {};
  for (let d = 1; d <= n; d += 1) {
    placed[d] = 0;
  }

  if (board) {
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        const val = board[r]?.[c];
        if (val >= 1 && val <= n) {
          placed[val] += 1;
        }
      }
    }
  }

  const remaining = {};
  for (let d = 1; d <= n; d += 1) {
    remaining[d] = Math.max(0, n - placed[d]);
  }
  return remaining;
}

/**
 * Returns true if every cell in board matches solution.
 * @param {number[][]} board
 * @param {number[][]} solution
 * @returns {boolean}
 */
export function isBoardSolved(board, solution) {
  if (!board || !solution || board.length !== solution.length) return false;
  const n = solution.length;
  for (let r = 0; r < n; r += 1) {
    if (!board[r] || board[r].length !== n) return false;
    for (let c = 0; c < n; c += 1) {
      if (board[r][c] === 0 || board[r][c] !== solution[r][c]) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Picks a helpful cell to hint: { row, col, value } | null.
 * Never hints solid ice cells (iceMap[r][c] === 2).
 * In Ice Breaker mode, prioritizes cells that crack or shatter ice.
 *
 * @param {number[][]} board
 * @param {number[][]} solution
 * @param {number[][]|null} [iceMap=null]
 * @returns {{ row: number, col: number, value: number } | null}
 */
export function getHintCell(board, solution, iceMap = null) {
  if (!board || !solution) return null;
  const n = solution.length;
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  let bestCell = null;
  let bestScore = -Infinity;

  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (board[r][c] === solution[r][c]) continue;
      if (iceMap && iceMap[r][c] === 2) continue; // Solid ice cannot be entered directly

      let score = 0;

      // Prefer empty cells slightly over overwriting wrong entries, unless none empty
      if (board[r][c] === 0) score += 2;

      if (iceMap) {
        // Direct cracked ice hit
        if (iceMap[r][c] === 1) score += 25;
        // Adjacent iced neighbors (great for combos & unlocking solid ice!)
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
            if (iceMap[nr][nc] === 2) score += 30;
            else if (iceMap[nr][nc] === 1) score += 20;
          }
        }
      }

      // Tie-breaker: prefer cells in more-filled rows/cols (easier logical deduction)
      let filledPeers = 0;
      for (let k = 0; k < n; k += 1) {
        if (board[r][k] !== 0) filledPeers += 1;
        if (board[k][c] !== 0) filledPeers += 1;
      }
      score += filledPeers * 0.1;

      if (score > bestScore) {
        bestScore = score;
        bestCell = { row: r, col: c, value: solution[r][c] };
      }
    }
  }

  return bestCell;
}
