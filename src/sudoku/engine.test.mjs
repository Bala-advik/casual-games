import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

import { hashString, mulberry32, shuffleWithRng } from './prng.js';
import { MODES, DIFFICULTIES, MINI_SIZES, getModeStatKey } from './variants.js';
import {
  IRREGULAR_TEMPLATES,
  generatePuzzle,
  countSolutions,
  applyIceBreakerMove,
  countRemainingIce,
  getConflicts,
  getRemainingCounts,
  isBoardSolved,
  getHintCell,
} from './generator.js';
import {
  BADGE_TIERS,
  formatDateKey,
  getTodayDateKey,
  getDailyChallenges,
  getMonthCalendarDays,
} from './daily.js';
import {
  loadStats,
  saveStats,
  recordGameStart,
  recordGameWin,
  formatTime,
  getMonthlyProgress,
  getBadgeCounts,
  saveActiveGame,
  loadActiveGame,
  clearActiveGame,
} from './storage.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err.stack || err.message}`);
  }
}

function isRegionContiguous(grid, targetId) {
  const n = grid.length;
  const cells = [];
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (grid[r][c] === targetId) cells.push([r, c]);
    }
  }
  if (cells.length === 0) return false;

  const visited = new Set([`${cells[0][0]},${cells[0][1]}`]);
  const queue = [cells[0]];
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (queue.length > 0) {
    const [r, c] = queue.shift();
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      const key = `${nr},${nc}`;
      if (
        nr >= 0 &&
        nr < n &&
        nc >= 0 &&
        nc < n &&
        grid[nr][nc] === targetId &&
        !visited.has(key)
      ) {
        visited.add(key);
        queue.push([nr, nc]);
      }
    }
  }

  return visited.size === cells.length;
}

function assertValidSolution(puzzleObj) {
  const { size, regions, solution, puzzle, mode } = puzzleObj;
  assert.equal(solution.length, size);
  assert.equal(puzzle.length, size);
  assert.equal(regions.length, size);

  // Solution must have 0 conflicts and all values in 1..size
  assert.equal(getConflicts(solution, regions, size, mode).size, 0, 'Solution has conflicts');

  for (let r = 0; r < size; r += 1) {
    const rowSet = new Set();
    for (let c = 0; c < size; c += 1) {
      const sv = solution[r][c];
      const pv = puzzle[r][c];
      assert.ok(sv >= 1 && sv <= size, `Invalid solution value ${sv} at (${r},${c})`);
      rowSet.add(sv);
      if (pv !== 0) {
        assert.equal(pv, sv, `Puzzle clue mismatch at (${r},${c})`);
      }
    }
    assert.equal(rowSet.size, size, `Row ${r} does not contain all digits 1..${size}`);
  }

  for (let c = 0; c < size; c += 1) {
    const colSet = new Set();
    for (let r = 0; r < size; r += 1) {
      colSet.add(solution[r][c]);
    }
    assert.equal(colSet.size, size, `Col ${c} does not contain all digits 1..${size}`);
  }

  if (size > 3) {
    const regSets = Array.from({ length: size }, () => new Set());
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const reg = regions[r][c];
        assert.ok(reg >= 0 && reg < size, `Invalid region ID ${reg}`);
        regSets[reg].add(solution[r][c]);
      }
    }
    for (let reg = 0; reg < size; reg += 1) {
      assert.equal(regSets[reg].size, size, `Region ${reg} does not contain all digits 1..${size}`);
    }
  }

  // Must have at least some empty cells and a unique solution
  let emptyCount = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (puzzle[r][c] === 0) emptyCount += 1;
    }
  }
  assert.ok(emptyCount > 0, 'Puzzle has no empty cells');

  const { count } = countSolutions(puzzle, regions, size, size !== 3, 2, 50000);
  assert.equal(count, 1, `Expected unique solution, found ${count}`);
}

console.log('\nRunning Sudoku Engine Tests...\n');

// 1. PRNG tests
test('PRNG hashString, mulberry32, shuffleWithRng are deterministic', () => {
  assert.equal(hashString('2026-12-06'), hashString('2026-12-06'));
  assert.notEqual(hashString('2026-12-06'), hashString('2026-12-07'));

  const rng1 = mulberry32(12345);
  const rng2 = mulberry32(12345);
  for (let i = 0; i < 20; i += 1) {
    const a = rng1();
    const b = rng2();
    assert.equal(a, b);
    assert.ok(a >= 0 && a < 1);
  }

  const source = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const s1 = shuffleWithRng(source, mulberry32(99));
  const s2 = shuffleWithRng(source, mulberry32(99));
  assert.deepEqual(s1, s2);
  assert.deepEqual(source, [1, 2, 3, 4, 5, 6, 7, 8, 9], 'Original array mutated');
});

// 2. Variants metadata tests
test('Variants metadata and getModeStatKey cover all modes & sizes', () => {
  assert.ok(MODES.classic && MODES.irregular && MODES.icebreaker && MODES.mini);
  assert.ok(DIFFICULTIES.easy && DIFFICULTIES.medium && DIFFICULTIES.hard && DIFFICULTIES.expert);
  assert.deepEqual(MINI_SIZES.map((m) => m.size), [3, 4, 6]);

  assert.equal(getModeStatKey('classic', 9), 'classic');
  assert.equal(getModeStatKey('irregular', 9), 'irregular');
  assert.equal(getModeStatKey('icebreaker', 9), 'icebreaker');
  assert.equal(getModeStatKey('mini', 3), 'mini3');
  assert.equal(getModeStatKey('mini', 4), 'mini4');
  assert.equal(getModeStatKey('mini', 6), 'mini6');
});

// 3. Irregular template integrity tests
test('All Irregular 9x9 templates have 9 contiguous regions of 9 cells each', () => {
  assert.ok(IRREGULAR_TEMPLATES.length >= 4, 'Expected at least 4 irregular templates');

  IRREGULAR_TEMPLATES.forEach((tpl, idx) => {
    assert.equal(tpl.length, 9, `Template ${idx} must have 9 rows`);
    const counts = new Array(9).fill(0);
    for (let r = 0; r < 9; r += 1) {
      assert.equal(tpl[r].length, 9, `Template ${idx} row ${r} must have 9 cols`);
      for (let c = 0; c < 9; c += 1) {
        const id = tpl[r][c];
        assert.ok(id >= 0 && id < 9, `Template ${idx} invalid id ${id}`);
        counts[id] += 1;
      }
    }
    for (let id = 0; id < 9; id += 1) {
      assert.equal(counts[id], 9, `Template ${idx} region ${id} has ${counts[id]} cells`);
      assert.ok(
        isRegionContiguous(tpl, id),
        `Template ${idx} region ${id} is NOT orthogonally contiguous`
      );
    }
  });
});

// 4. Exhaustive mode x difficulty generation & timing tests
const matrix = [
  { mode: 'classic', size: 9, difficulties: ['easy', 'medium', 'hard', 'expert'] },
  { mode: 'irregular', size: 9, difficulties: ['easy', 'medium', 'hard', 'expert'] },
  { mode: 'icebreaker', size: 9, difficulties: ['easy', 'medium', 'hard', 'expert'] },
  { mode: 'mini', size: 3, difficulties: ['easy', 'medium', 'hard'] },
  { mode: 'mini', size: 4, difficulties: ['easy', 'medium', 'hard'] },
  { mode: 'mini', size: 6, difficulties: ['easy', 'medium', 'hard'] },
];

const timingSummary = [];

for (const entry of matrix) {
  for (const difficulty of entry.difficulties) {
    test(`Generate valid unique ${entry.mode} ${entry.size}x${entry.size} (${difficulty})`, () => {
      const t0 = performance.now();
      const p = generatePuzzle({
        mode: entry.mode,
        size: entry.size,
        difficulty,
        seed: `test-${entry.mode}-${entry.size}-${difficulty}`,
      });
      const elapsedMs = performance.now() - t0;
      timingSummary.push(`${entry.mode} ${entry.size}x${entry.size} ${difficulty}: ${elapsedMs.toFixed(1)}ms`);

      assert.equal(p.mode, entry.mode);
      assert.equal(p.size, entry.size);
      assert.equal(p.difficulty, difficulty);
      assertValidSolution(p);

      // Should be fast (< 150ms even on first JIT warm-up; typically < 15ms)
      assert.ok(elapsedMs < 200, `Generation too slow: ${elapsedMs.toFixed(1)}ms`);

      if (entry.mode === 'irregular') {
        for (let id = 0; id < 9; id += 1) {
          assert.ok(isRegionContiguous(p.regions, id), `Transformed irregular region ${id} not contiguous`);
        }
      }

      if (entry.mode === 'icebreaker') {
        assert.ok(p.iceMap, 'Ice Breaker puzzle missing iceMap');
        assert.ok(p.targetIce >= 6 && p.targetIce <= 12, `Unexpected targetIce: ${p.targetIce}`);
        assert.equal(countRemainingIce(p.iceMap), p.targetIce);
        assert.ok(p.movesLimit >= p.targetIce + 6, `movesLimit too small: ${p.movesLimit}`);

        // Verify every solid ice cell (2) has an adjacent empty non-solid cell
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (let r = 0; r < 9; r += 1) {
          for (let c = 0; c < 9; c += 1) {
            if (p.iceMap[r][c] > 0) {
              assert.equal(p.puzzle[r][c], 0, 'Ice placed on a given clue cell');
            }
            if (p.iceMap[r][c] === 2) {
              const hasAccess = dirs.some(([dr, dc]) => {
                const nr = r + dr;
                const nc = c + dc;
                return (
                  nr >= 0 &&
                  nr < 9 &&
                  nc >= 0 &&
                  nc < 9 &&
                  p.puzzle[nr][nc] === 0 &&
                  p.iceMap[nr][nc] !== 2
                );
              });
              assert.ok(hasAccess, `Solid ice at (${r},${c}) has no open adjacent cell to crack it`);
            }
          }
        }

        // getHintCell must never suggest a solid ice cell (2)
        const hint = getHintCell(p.puzzle, p.solution, p.iceMap);
        assert.ok(hint, 'Expected a valid hint cell');
        assert.notEqual(p.iceMap[hint.row][hint.col], 2, 'Hint targeted solid ice block');
        assert.equal(hint.value, p.solution[hint.row][hint.col]);
      } else {
        assert.equal(p.iceMap, null);
        assert.equal(p.targetIce, 0);
        assert.equal(p.movesLimit, null);
      }
    });
  }
}

// 5. Determinism & irregular stress test across 30 seeds (covering all templates)
test('Irregular 9x9 generates valid unique puzzles quickly across 30 diverse seeds', () => {
  const t0 = performance.now();
  for (let i = 0; i < 30; i += 1) {
    const diffs = ['easy', 'medium', 'hard', 'expert'];
    const p = generatePuzzle({
      mode: 'irregular',
      difficulty: diffs[i % 4],
      seed: `irregular-stress-${i}`,
    });
    assertValidSolution(p);
  }
  const avgMs = (performance.now() - t0) / 30;
  assert.ok(avgMs < 30, `Average irregular generation too slow: ${avgMs.toFixed(1)}ms`);
});

test('generatePuzzle is deterministic for same dateKey or seed', () => {
  const a = generatePuzzle({ mode: 'irregular', difficulty: 'hard', dateKey: '2026-12-06' });
  const b = generatePuzzle({ mode: 'irregular', difficulty: 'hard', dateKey: '2026-12-06' });
  assert.deepEqual(a.puzzle, b.puzzle);
  assert.deepEqual(a.solution, b.solution);
  assert.deepEqual(a.regions, b.regions);
  assert.equal(a.id, b.id);
});

// 6. Helper utilities tests (conflicts, remaining counts, solved check, hints)
test('getConflicts, getRemainingCounts, isBoardSolved, getHintCell work accurately', () => {
  const p = generatePuzzle({ mode: 'classic', difficulty: 'easy', seed: 'helpers-test' });
  assert.equal(isBoardSolved(p.puzzle, p.solution), false);
  assert.equal(isBoardSolved(p.solution, p.solution), true);

  const solvedCounts = getRemainingCounts(p.solution, 9);
  for (let d = 1; d <= 9; d += 1) {
    assert.equal(solvedCounts[d], 0);
  }

  // Introduce a deliberate row conflict on an empty cell
  const board = p.puzzle.map((r) => r.slice());
  let conflictPlaced = false;
  for (let r = 0; r < 9 && !conflictPlaced; r += 1) {
    const givenCol = board[r].findIndex((v) => v !== 0);
    const emptyCol = board[r].findIndex((v) => v === 0);
    if (givenCol !== -1 && emptyCol !== -1) {
      board[r][emptyCol] = board[r][givenCol];
      const conflicts = getConflicts(board, p.regions, 9, 'classic');
      assert.ok(conflicts.has(`${r},${givenCol}`));
      assert.ok(conflicts.has(`${r},${emptyCol}`));
      conflictPlaced = true;
    }
  }
  assert.ok(conflictPlaced);

  // 3x3 Latin square conflicts ignore single-group region=0
  const p3 = generatePuzzle({ mode: 'mini', size: 3, difficulty: 'easy', seed: 'mini3-conflicts' });
  assert.equal(getConflicts(p3.solution, p3.regions, 3, 'mini').size, 0);
});

// 7. Ice Breaker mechanics tests
test('applyIceBreakerMove cracks solid ice, shatters cracked ice, and blocks direct entry on solid ice', () => {
  const initialMap = [
    [0, 2, 0],
    [1, 0, 1],
    [0, 0, 0],
  ];
  assert.equal(countRemainingIce(initialMap), 3);

  // Incorrect move does nothing
  const wrong = applyIceBreakerMove(initialMap, 1, 1, false);
  assert.equal(wrong.remaining, 3);
  assert.equal(wrong.shatteredCells.length, 0);
  assert.equal(wrong.crackedCells.length, 0);

  // Direct move on solid ice (2) is blocked
  const blocked = applyIceBreakerMove(initialMap, 0, 1, true);
  assert.equal(blocked.iceMap[0][1], 2);
  assert.equal(blocked.remaining, 3);

  // Correct move at center (1,1) cracks (0,1) from 2->1 and shatters (1,0) & (1,2) from 1->0!
  const combo = applyIceBreakerMove(initialMap, 1, 1, true);
  assert.equal(combo.iceMap[0][1], 1);
  assert.equal(combo.iceMap[1][0], 0);
  assert.equal(combo.iceMap[1][2], 0);
  assert.deepEqual(combo.crackedCells, ['0,1']);
  assert.equal(combo.shatteredCells.length, 2);
  assert.equal(combo.clearedDelta, 2);
  assert.equal(combo.remaining, 1);

  // Direct correct entry on now-cracked (0,1) shatters it to 0!
  const finish = applyIceBreakerMove(combo.iceMap, 0, 1, true);
  assert.equal(finish.iceMap[0][1], 0);
  assert.deepEqual(finish.shatteredCells, ['0,1']);
  assert.equal(finish.remaining, 0);
});

// 8. Daily Challenges & Calendar tests
test('Daily challenges are deterministic and calendar grid metadata is accurate', () => {
  const d1 = getDailyChallenges('2026-12-06');
  const d2 = getDailyChallenges('2026-12-06');
  assert.equal(d1.length, 3);
  assert.deepEqual(d1, d2);
  assert.deepEqual(d1.map((c) => c.key), ['classic', 'irregular', 'icebreaker']);
  for (const c of d1) {
    assert.equal(c.size, 9);
    assert.equal(c.dateKey, '2026-12-06');
    assert.ok(c.xp >= 200 && c.stars >= 1);
  }

  assert.match(getTodayDateKey(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(formatDateKey(new Date(2026, 11, 6)), '2026-12-06');

  const decDays = getMonthCalendarDays(2026, 11); // December 2026
  assert.ok(decDays.length === 35 || decDays.length === 42);
  const inMonth = decDays.filter((d) => d.isCurrentMonth);
  assert.equal(inMonth.length, 31);
  assert.equal(inMonth[0].dateKey, '2026-12-01');
  assert.equal(inMonth[30].dateKey, '2026-12-31');

  assert.deepEqual(BADGE_TIERS.map((t) => t.key), ['bronze', 'silver', 'gold', 'diamond']);
});

// 9. Storage tests (both without localStorage and with mock localStorage)
test('Storage utilities work safely without localStorage and persist accurately with localStorage', () => {
  // Without localStorage in Node
  const fallback = loadStats();
  assert.equal(fallback.global.gamesPlayed, 0);
  assert.equal(loadActiveGame(), null);
  assert.equal(formatTime(null), '00:00');
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(65), '01:05');
  assert.equal(formatTime(605), '10:05');

  // Install in-memory mock localStorage
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };

  try {
    const dailyClassic = generatePuzzle({ mode: 'classic', difficulty: 'easy', dateKey: '2026-12-06' });
    const dailyIrreg = generatePuzzle({ mode: 'irregular', difficulty: 'medium', dateKey: '2026-12-06' });
    const dailyIce = generatePuzzle({ mode: 'icebreaker', difficulty: 'hard', dateKey: '2026-12-06' });
    const mini4 = generatePuzzle({ mode: 'mini', size: 4, difficulty: 'easy', seed: 'm4' });

    recordGameStart(dailyClassic);
    recordGameWin(dailyClassic, 125);
    recordGameStart(dailyIrreg);
    recordGameWin(dailyIrreg, 210);
    recordGameStart(dailyIce);
    recordGameWin(dailyIce, 180);
    recordGameStart(mini4);
    recordGameWin(mini4, 24);

    const stats = loadStats();
    assert.equal(stats.global.gamesPlayed, 4);
    assert.equal(stats.global.gamesWon, 4);
    assert.equal(stats.global.bestTime, 24);
    assert.equal(stats.modes.mini4.easy.bestTime, 24);
    assert.equal(stats.daily.played, 3);
    assert.equal(stats.daily.won, 3);
    assert.equal(stats.daily.completions['2026-12-06'].classic, true);
    assert.equal(stats.daily.completions['2026-12-06'].irregular, true);
    assert.equal(stats.daily.completions['2026-12-06'].icebreaker, true);

    const progress = getMonthlyProgress(stats, 2026, 11);
    assert.equal(progress.completedCount, 3);
    assert.equal(progress.totalPossible, 93);
    assert.equal(progress.daysCompleted, 1);
    assert.equal(progress.perfectMonth, false);
    assert.ok(progress.points > 0);
    assert.equal(progress.nextBadge.key, 'bronze');

    // Simulate enough December completions to pass Bronze threshold
    for (let day = 1; day <= 6; day += 1) {
      const dk = `2026-12-${String(day).padStart(2, '0')}`;
      stats.daily.completions[dk] = { classic: true, irregular: true, icebreaker: true };
    }
    saveStats(stats);
    const updatedProgress = getMonthlyProgress(loadStats(), 2026, 11);
    assert.ok(updatedProgress.points >= BADGE_TIERS[0].minPoints);
    assert.ok(updatedProgress.currentBadge !== null);

    const badges = getBadgeCounts(loadStats());
    assert.ok(badges.bronze >= 1);
    assert.equal(badges.daysCompleted, 6);

    // Active game save/load/clear
    saveActiveGame({ id: mini4.id, elapsedSec: 12 });
    assert.deepEqual(loadActiveGame(), { id: mini4.id, elapsedSec: 12 });
    clearActiveGame();
    assert.equal(loadActiveGame(), null);
  } finally {
    delete globalThis.localStorage;
  }
});

console.log('\nGeneration timings:');
for (const line of timingSummary) {
  console.log(`  - ${line}`);
}

console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
if (failed > 0) {
  process.exit(1);
}
