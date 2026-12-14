import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SudokuShell from '../../components/sudoku/SudokuBackground';
import SudokuBoard from '../../components/sudoku/SudokuBoard';
import SudokuControls from '../../components/sudoku/SudokuControls';
import DailyChallengesView from '../../components/sudoku/DailyChallengesView';
import StatsView from '../../components/sudoku/StatsView';
import SudokuMenuModal from '../../components/sudoku/SudokuMenuModal';
import WinLossModal from '../../components/sudoku/WinLossModal';
import SudokuOnlineModal, {
  DuelResultModal,
  OpponentProgressStrip,
} from '../../components/sudoku/SudokuOnlineModal';
import { useSudokuMultiplayer } from './hooks/useSudokuMultiplayer';
import {
  computeProgressMetrics,
  extractRoomCodeFromSearch,
} from '../../sudoku/multiplayer';
import {
  applyIceBreakerMove,
  generatePuzzle,
  getConflicts,
  getHintCell,
  getRemainingCounts,
  isBoardSolved,
} from '../../sudoku/generator';
import {
  clearActiveGame,
  loadActiveGame,
  loadStats,
  recordGameStart,
  recordGameWin,
  saveActiveGame,
} from '../../sudoku/storage';

const MAX_UNDO_HISTORY = 200;

function cloneGrid(grid) {
  return Array.isArray(grid) ? grid.map((row) => row.slice()) : null;
}

function cloneNotes(notes) {
  const copy = {};
  if (!notes || typeof notes !== 'object') return copy;
  for (const [key, val] of Object.entries(notes)) {
    const arr = Array.isArray(val)
      ? val.slice()
      : val instanceof Set
        ? Array.from(val)
        : [];
    if (arr.length > 0) {
      copy[key] = arr;
    }
  }
  return copy;
}

function isValidSavedGame(saved) {
  return Boolean(
    saved &&
      saved.puzzleData &&
      Array.isArray(saved.puzzleData.puzzle) &&
      Array.isArray(saved.puzzleData.solution) &&
      Array.isArray(saved.board) &&
      saved.board.length === saved.puzzleData.solution.length
  );
}

function findFirstEditableCell(puzzle, iceMap) {
  if (!Array.isArray(puzzle) || puzzle.length === 0) return null;
  const n = puzzle.length;
  let fallback = null;

  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (puzzle[r]?.[c] === 0) {
        if ((iceMap?.[r]?.[c] ?? 0) !== 2) {
          return { row: r, col: c };
        }
        if (!fallback) {
          fallback = { row: r, col: c };
        }
      }
    }
  }

  return fallback || { row: 0, col: 0 };
}

function removePeerNotes(notes, row, col, digit, regions, size) {
  const targetRegion = size !== 3 && regions ? regions[row]?.[col] : null;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (r === row && c === col) continue;
      const inSameRegion =
        targetRegion !== null &&
        targetRegion !== undefined &&
        regions?.[r]?.[c] === targetRegion;
      if (r !== row && c !== col && !inSameRegion) continue;

      const key = `${r},${c}`;
      const existing = notes[key];
      if (!existing || existing.length === 0) continue;
      const filtered = existing.filter((d) => d !== digit);
      if (filtered.length === 0) {
        delete notes[key];
      } else {
        notes[key] = filtered;
      }
    }
  }
}

function getNewlyCompletedUnitCells(prevBoard, nextBoard, puzzleData, originRow, originCol) {
  if (!prevBoard || !nextBoard || !puzzleData?.solution) return null;
  const { solution, regions, size } = puzzleData;
  if (!size) return null;

  const isUnitComplete = (grid, cells) => {
    if (cells.length !== size) return false;
    for (let i = 0; i < cells.length; i += 1) {
      const [r, c] = cells[i];
      const val = grid[r]?.[c] ?? 0;
      if (val < 1 || val > size || val !== solution[r]?.[c]) {
        return false;
      }
    }
    return true;
  };

  const candidateUnits = [];
  const rowCells = [];
  const colCells = [];
  for (let i = 0; i < size; i += 1) {
    rowCells.push([originRow, i]);
    colCells.push([i, originCol]);
  }
  candidateUnits.push(rowCells, colCells);

  if (size !== 3 && Array.isArray(regions)) {
    const targetRegion = regions[originRow]?.[originCol];
    if (targetRegion !== null && targetRegion !== undefined) {
      const regionCells = [];
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
          if (regions[r]?.[c] === targetRegion) {
            regionCells.push([r, c]);
          }
        }
      }
      if (regionCells.length === size) {
        candidateUnits.push(regionCells);
      }
    }
  }

  const stepMs = size <= 4 ? 55 : 42;
  const cells = {};
  let maxDelay = 0;
  let hasAny = false;

  for (let u = 0; u < candidateUnits.length; u += 1) {
    const unit = candidateUnits[u];
    if (!isUnitComplete(prevBoard, unit) && isUnitComplete(nextBoard, unit)) {
      hasAny = true;
      for (let i = 0; i < unit.length; i += 1) {
        const [r, c] = unit[i];
        const key = `${r},${c}`;
        const delayMs = (Math.abs(r - originRow) + Math.abs(c - originCol)) * stepMs;
        if (cells[key] === undefined || delayMs < cells[key]) {
          cells[key] = delayMs;
        }
        if (delayMs > maxDelay) {
          maxDelay = delayMs;
        }
      }
    }
  }

  return hasAny ? { cells, maxDelay } : null;
}

function buildInitialSession(initialLaunch) {
  const type = initialLaunch?.type || 'play';

  const makeNew = (opts) => {
    const nextPuzzle = generatePuzzle(opts);
    const updatedStats = recordGameStart(nextPuzzle);
    const initialIce = cloneGrid(nextPuzzle.iceMap);
    return {
      stats: updatedStats,
      puzzleData: nextPuzzle,
      board: cloneGrid(nextPuzzle.puzzle),
      notes: {},
      iceMap: initialIce,
      elapsedSec: 0,
      mistakes: 0,
      hintsLeft: 3,
      movesLeft: nextPuzzle.movesLimit ?? null,
      iceCleared: 0,
      selectedCell: findFirstEditableCell(nextPuzzle.puzzle, initialIce),
    };
  };

  const tryRestore = () => {
    const saved = loadActiveGame();
    if (!isValidSavedGame(saved)) {
      clearActiveGame();
      return null;
    }
    const restoredIce = cloneGrid(saved.iceMap ?? saved.puzzleData.iceMap);
    const restoredSelection =
      saved.selectedCell &&
      typeof saved.selectedCell.row === 'number' &&
      typeof saved.selectedCell.col === 'number'
        ? saved.selectedCell
        : findFirstEditableCell(saved.puzzleData.puzzle, restoredIce);
    return {
      stats: loadStats(),
      puzzleData: saved.puzzleData,
      board: cloneGrid(saved.board),
      notes: cloneNotes(saved.notes),
      iceMap: restoredIce,
      elapsedSec: Number(saved.elapsedSec) || 0,
      mistakes: Number(saved.mistakes) || 0,
      hintsLeft: typeof saved.hintsLeft === 'number' ? saved.hintsLeft : 3,
      movesLeft:
        typeof saved.movesLeft === 'number'
          ? saved.movesLeft
          : saved.puzzleData.movesLimit ?? null,
      iceCleared: Number(saved.iceCleared) || 0,
      selectedCell: restoredSelection,
    };
  };

  if (type === 'quick' && initialLaunch?.opts) {
    return makeNew(initialLaunch.opts);
  }
  if (type === 'resume') {
    return tryRestore() || makeNew({ mode: 'classic', difficulty: 'easy', size: 9 });
  }
  if (type === 'menu' || type === 'daily' || type === 'stats') {
    return (
      tryRestore() || {
        stats: loadStats(),
        puzzleData: null,
        board: null,
        notes: {},
        iceMap: null,
        elapsedSec: 0,
        mistakes: 0,
        hintsLeft: 3,
        movesLeft: null,
        iceCleared: 0,
        selectedCell: null,
      }
    );
  }
  return tryRestore() || makeNew({ mode: 'classic', difficulty: 'easy', size: 9 });
}

export default function SudokuApp({
  onBackToHub,
  initialLaunch = null,
  onStatsChange,
}) {
  const [initialSession] = useState(() => buildInitialSession(initialLaunch));

  const [view, setView] = useState(() => {
    if (initialLaunch?.type === 'daily') return 'daily';
    if (initialLaunch?.type === 'stats') return 'stats';
    return 'play';
  });
  const [returnView, setReturnView] = useState('home');
  const [menuOpen, setMenuOpen] = useState(initialLaunch?.type === 'menu');

  const [stats, setStats] = useState(initialSession.stats);

  // Active Sudoku gameplay state
  const [puzzleData, setPuzzleData] = useState(initialSession.puzzleData);
  const [board, setBoard] = useState(initialSession.board);
  const [notes, setNotes] = useState(initialSession.notes);
  const [iceMap, setIceMap] = useState(initialSession.iceMap);
  const [history, setHistory] = useState([]);
  const [elapsedSec, setElapsedSec] = useState(initialSession.elapsedSec);
  const [mistakes, setMistakes] = useState(initialSession.mistakes);
  const [hintsLeft, setHintsLeft] = useState(initialSession.hintsLeft);
  const [movesLeft, setMovesLeft] = useState(initialSession.movesLeft);
  const [iceCleared, setIceCleared] = useState(initialSession.iceCleared);
  const [selectedCell, setSelectedCell] = useState(initialSession.selectedCell);
  const [notesMode, setNotesMode] = useState(false);
  const [gameStatus, setGameStatus] = useState(null); // null | 'won' | 'lost'
  const [isPaused, setIsPaused] = useState(false);
  const [lastShatteredCells, setLastShatteredCells] = useState([]);
  const [shakeCell, setShakeCell] = useState(null);
  const [completedWave, setCompletedWave] = useState(null);
  const [inviteCodePrefill, setInviteCodePrefill] = useState(() => extractRoomCodeFromSearch());
  const [onlineModalOpen, setOnlineModalOpen] = useState(() => Boolean(extractRoomCodeFromSearch()));

  const shakeTimerRef = useRef(null);
  const shatterTimerRef = useRef(null);
  const completionTimerRef = useRef(null);
  const completionWaveIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      if (shatterTimerRef.current) clearTimeout(shatterTimerRef.current);
      if (completionTimerRef.current) clearTimeout(completionTimerRef.current);
    };
  }, []);

  const triggerShake = useCallback((row, col) => {
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    setShakeCell({ row, col });
    shakeTimerRef.current = setTimeout(() => {
      setShakeCell(null);
      shakeTimerRef.current = null;
    }, 380);
  }, []);

  const triggerShatter = useCallback((cells) => {
    if (!cells || cells.length === 0) return;
    if (shatterTimerRef.current) clearTimeout(shatterTimerRef.current);
    setLastShatteredCells(cells);
    shatterTimerRef.current = setTimeout(() => {
      setLastShatteredCells([]);
      shatterTimerRef.current = null;
    }, 620);
  }, []);

  const triggerUnitCompletion = useCallback((prevBoard, nextBoard, activePuzzle, row, col) => {
    const wave = getNewlyCompletedUnitCells(prevBoard, nextBoard, activePuzzle, row, col);
    if (!wave) return;
    if (completionTimerRef.current) clearTimeout(completionTimerRef.current);
    completionWaveIdRef.current += 1;
    setCompletedWave({
      id: completionWaveIdRef.current,
      cells: wave.cells,
    });
    completionTimerRef.current = setTimeout(() => {
      setCompletedWave(null);
      completionTimerRef.current = null;
    }, wave.maxDelay + 740);
  }, []);

  const clearTransientEffects = useCallback(() => {
    if (shakeTimerRef.current) {
      clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
    if (shatterTimerRef.current) {
      clearTimeout(shatterTimerRef.current);
      shatterTimerRef.current = null;
    }
    if (completionTimerRef.current) {
      clearTimeout(completionTimerRef.current);
      completionTimerRef.current = null;
    }
    setShakeCell(null);
    setLastShatteredCells([]);
    setCompletedWave(null);
  }, []);

  const handleDuelMatchStart = useCallback(
    (sharedPuzzle) => {
      if (!sharedPuzzle) return;
      clearTransientEffects();
      const initialBoard = cloneGrid(sharedPuzzle.puzzle);
      const initialIce = cloneGrid(sharedPuzzle.iceMap);
      const initialSelection = findFirstEditableCell(sharedPuzzle.puzzle, initialIce);

      setPuzzleData(sharedPuzzle);
      setBoard(initialBoard);
      setNotes({});
      setIceMap(initialIce);
      setHistory([]);
      setElapsedSec(0);
      setMistakes(0);
      setHintsLeft(3);
      setMovesLeft(sharedPuzzle.movesLimit ?? null);
      setIceCleared(0);
      setSelectedCell(initialSelection);
      setNotesMode(false);
      setGameStatus(null);
      setIsPaused(false);
      setMenuOpen(false);
      setOnlineModalOpen(false);
      setView('play');
    },
    [clearTransientEffects]
  );

  const mp = useSudokuMultiplayer({
    onMatchStart: handleDuelMatchStart,
  });

  const handleCloseOnlineModal = useCallback(() => {
    setOnlineModalOpen(false);
    if (mp.status === 'idle' || mp.status === 'error') {
      mp.cleanRoomQueryParam();
      setInviteCodePrefill('');
    }
  }, [mp]);

  const handleLeaveDuel = useCallback(() => {
    mp.leaveRoom();
    setInviteCodePrefill('');
    setOnlineModalOpen(false);
  }, [mp]);

  const startNewGame = useCallback(
    ({ mode = 'classic', difficulty = 'easy', size = 9, dateKey = null } = {}) => {
      clearTransientEffects();
      const nextPuzzle = generatePuzzle({ mode, difficulty, size, dateKey });
      const updatedStats = recordGameStart(nextPuzzle);

      const initialBoard = cloneGrid(nextPuzzle.puzzle);
      const initialIce = cloneGrid(nextPuzzle.iceMap);
      const initialSelection = findFirstEditableCell(nextPuzzle.puzzle, initialIce);

      setStats(updatedStats);
      onStatsChange?.(updatedStats);
      setPuzzleData(nextPuzzle);
      setBoard(initialBoard);
      setNotes({});
      setIceMap(initialIce);
      setHistory([]);
      setElapsedSec(0);
      setMistakes(0);
      setHintsLeft(3);
      setMovesLeft(nextPuzzle.movesLimit ?? null);
      setIceCleared(0);
      setSelectedCell(initialSelection);
      setNotesMode(false);
      setGameStatus(null);
      setIsPaused(false);
      setMenuOpen(false);
      setView('play');
    },
    [clearTransientEffects, onStatsChange]
  );

  const restoreSavedState = useCallback(() => {
    const saved = loadActiveGame();
    if (!isValidSavedGame(saved)) {
      clearActiveGame();
      return false;
    }

    clearTransientEffects();
    const restoredIce = cloneGrid(saved.iceMap ?? saved.puzzleData.iceMap);
    const restoredSelection =
      saved.selectedCell &&
      typeof saved.selectedCell.row === 'number' &&
      typeof saved.selectedCell.col === 'number'
        ? saved.selectedCell
        : findFirstEditableCell(saved.puzzleData.puzzle, restoredIce);

    setPuzzleData(saved.puzzleData);
    setBoard(cloneGrid(saved.board));
    setNotes(cloneNotes(saved.notes));
    setIceMap(restoredIce);
    setHistory([]);
    setElapsedSec(Number(saved.elapsedSec) || 0);
    setMistakes(Number(saved.mistakes) || 0);
    setHintsLeft(typeof saved.hintsLeft === 'number' ? saved.hintsLeft : 3);
    setMovesLeft(
      typeof saved.movesLeft === 'number'
        ? saved.movesLeft
        : saved.puzzleData.movesLimit ?? null
    );
    setIceCleared(Number(saved.iceCleared) || 0);
    setSelectedCell(restoredSelection);
    setNotesMode(false);
    setGameStatus(null);
    setIsPaused(false);
    return true;
  }, [clearTransientEffects]);

  // Sync initial stats with parent hub if a quick launch recorded a new game start
  useEffect(() => {
    onStatsChange?.(initialSession.stats);
  }, [initialSession.stats, onStatsChange]);

  // Auto-save in-progress solo game to localStorage (skip during live 1v1 duels)
  useEffect(() => {
    if (!puzzleData || !board || gameStatus || mp.isDuelActive) return;
    saveActiveGame({
      puzzleData,
      board,
      notes,
      iceMap,
      elapsedSec,
      mistakes,
      hintsLeft,
      movesLeft,
      iceCleared,
      selectedCell,
    });
  }, [
    puzzleData,
    board,
    notes,
    iceMap,
    elapsedSec,
    mistakes,
    hintsLeft,
    movesLeft,
    iceCleared,
    selectedCell,
    gameStatus,
    mp.isDuelActive,
  ]);

  // Live 1-second gameplay timer
  useEffect(() => {
    if (
      view !== 'play' ||
      !puzzleData ||
      isPaused ||
      menuOpen ||
      onlineModalOpen ||
      gameStatus ||
      mp.status === 'finished'
    ) {
      return undefined;
    }
    const id = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [view, puzzleData, isPaused, menuOpen, onlineModalOpen, gameStatus, mp.status]);

  const pushHistorySnapshot = useCallback(() => {
    if (!board) return;
    const snapshot = {
      board: cloneGrid(board),
      notes: cloneNotes(notes),
      iceMap: cloneGrid(iceMap),
      iceCleared,
      movesLeft,
    };
    setHistory((prev) => {
      const next = [...prev, snapshot];
      return next.length > MAX_UNDO_HISTORY
        ? next.slice(next.length - MAX_UNDO_HISTORY)
        : next;
    });
  }, [board, notes, iceMap, iceCleared, movesLeft]);

  const finalizeWin = useCallback(
    (puzzle, seconds) => {
      setGameStatus('won');
      const updated = recordGameWin(puzzle, seconds);
      setStats(updated);
      onStatsChange?.(updated);
      clearActiveGame();
    },
    [onStatsChange]
  );

  const finalizeLoss = useCallback(() => {
    setGameStatus('lost');
    clearActiveGame();
  }, []);

  const handleSelectCell = useCallback((row, col) => {
    setSelectedCell({ row, col });
  }, []);

  const handleDigitInput = useCallback(
    (digit) => {
      if (
        !puzzleData ||
        !board ||
        isPaused ||
        gameStatus ||
        mp.status === 'finished' ||
        !selectedCell
      ) {
        return;
      }
      if (digit < 1 || digit > puzzleData.size) return;

      const { row: r, col: c } = selectedCell;
      if ((puzzleData.puzzle[r]?.[c] ?? 0) !== 0) return;

      if ((iceMap?.[r]?.[c] ?? 0) === 2) {
        triggerShake(r, c);
        return;
      }

      const cellKey = `${r},${c}`;

      if (notesMode) {
        pushHistorySnapshot();
        const nextNotes = cloneNotes(notes);
        const currentCellNotes = nextNotes[cellKey] ? nextNotes[cellKey].slice() : [];
        const idx = currentCellNotes.indexOf(digit);
        if (idx >= 0) {
          currentCellNotes.splice(idx, 1);
        } else {
          currentCellNotes.push(digit);
          currentCellNotes.sort((a, b) => a - b);
        }

        if (currentCellNotes.length === 0) {
          delete nextNotes[cellKey];
        } else {
          nextNotes[cellKey] = currentCellNotes;
        }

        if (board[r][c] !== 0) {
          const nextBoard = cloneGrid(board);
          nextBoard[r][c] = 0;
          setBoard(nextBoard);
        }
        setNotes(nextNotes);
        return;
      }

      if (board[r][c] === digit) return;

      pushHistorySnapshot();

      const nextBoard = cloneGrid(board);
      nextBoard[r][c] = digit;

      const nextNotes = cloneNotes(notes);
      delete nextNotes[cellKey];

      const isCorrect = digit === puzzleData.solution[r][c];
      const nextMistakes = isCorrect ? mistakes : mistakes + 1;
      if (isCorrect) {
        removePeerNotes(
          nextNotes,
          r,
          c,
          digit,
          puzzleData.regions,
          puzzleData.size
        );
      } else {
        setMistakes(nextMistakes);
        triggerShake(r, c);
      }

      setBoard(nextBoard);
      setNotes(nextNotes);
      if (isCorrect) {
        triggerUnitCompletion(board, nextBoard, puzzleData, r, c);
      }

      const duelPlaying = mp.status === 'playing';
      const progressStats = duelPlaying
        ? {
            ...computeProgressMetrics(puzzleData.puzzle, nextBoard, puzzleData.solution),
            mistakes: nextMistakes,
            elapsedSec,
          }
        : null;

      if (duelPlaying && progressStats) {
        mp.sendProgress(progressStats);
      }

      if (puzzleData.mode === 'icebreaker') {
        const nextMovesLeft = Math.max(0, (movesLeft ?? 0) - 1);
        const iceRes = applyIceBreakerMove(iceMap, r, c, isCorrect);
        const nextIceCleared = iceCleared + iceRes.clearedDelta;

        setMovesLeft(nextMovesLeft);
        setIceMap(iceRes.iceMap);
        setIceCleared(nextIceCleared);

        if (iceRes.shatteredCells.length > 0) {
          triggerShatter(iceRes.shatteredCells);
        }

        if (
          iceRes.remaining === 0 ||
          isBoardSolved(nextBoard, puzzleData.solution)
        ) {
          if (duelPlaying) {
            mp.reportFinish('won', progressStats);
          } else {
            finalizeWin(puzzleData, elapsedSec);
          }
        } else if (nextMovesLeft <= 0) {
          if (duelPlaying) {
            mp.reportFinish('lost', progressStats);
          } else {
            finalizeLoss();
          }
        }
      } else if (isBoardSolved(nextBoard, puzzleData.solution)) {
        if (duelPlaying) {
          mp.reportFinish('won', progressStats);
        } else {
          finalizeWin(puzzleData, elapsedSec);
        }
      }
    },
    [
      puzzleData,
      board,
      isPaused,
      gameStatus,
      selectedCell,
      iceMap,
      notesMode,
      notes,
      mistakes,
      movesLeft,
      iceCleared,
      elapsedSec,
      mp,
      pushHistorySnapshot,
      triggerShake,
      triggerShatter,
      triggerUnitCompletion,
      finalizeWin,
      finalizeLoss,
    ]
  );

  const handleErase = useCallback(() => {
    if (
      !puzzleData ||
      !board ||
      isPaused ||
      gameStatus ||
      mp.status === 'finished' ||
      !selectedCell
    ) {
      return;
    }
    const { row: r, col: c } = selectedCell;
    if ((puzzleData.puzzle[r]?.[c] ?? 0) !== 0) return;
    if ((iceMap?.[r]?.[c] ?? 0) === 2) {
      triggerShake(r, c);
      return;
    }

    const cellKey = `${r},${c}`;
    const hasDigit = board[r][c] !== 0;
    const hasNotes = Boolean(notes[cellKey] && notes[cellKey].length > 0);
    if (!hasDigit && !hasNotes) return;

    pushHistorySnapshot();
    if (hasDigit) {
      const nextBoard = cloneGrid(board);
      nextBoard[r][c] = 0;
      setBoard(nextBoard);
      if (mp.status === 'playing') {
        const metrics = computeProgressMetrics(puzzleData.puzzle, nextBoard, puzzleData.solution);
        mp.sendProgress({ ...metrics, mistakes, elapsedSec });
      }
    }
    if (hasNotes) {
      const nextNotes = cloneNotes(notes);
      delete nextNotes[cellKey];
      setNotes(nextNotes);
    }
  }, [
    puzzleData,
    board,
    isPaused,
    gameStatus,
    selectedCell,
    iceMap,
    notes,
    mistakes,
    elapsedSec,
    mp,
    pushHistorySnapshot,
    triggerShake,
  ]);

  const handleUndo = useCallback(() => {
    if (!puzzleData || isPaused || gameStatus || mp.status === 'finished' || history.length === 0) {
      return;
    }
    if (completionTimerRef.current) {
      clearTimeout(completionTimerRef.current);
      completionTimerRef.current = null;
    }
    setCompletedWave(null);
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setBoard(previous.board);
    setNotes(previous.notes);
    setIceMap(previous.iceMap);
    setIceCleared(previous.iceCleared);
    setMovesLeft(previous.movesLeft);
    if (mp.status === 'playing' && previous.board) {
      const metrics = computeProgressMetrics(
        puzzleData.puzzle,
        previous.board,
        puzzleData.solution
      );
      mp.sendProgress({ ...metrics, mistakes, elapsedSec });
    }
  }, [puzzleData, isPaused, gameStatus, history, mp, mistakes, elapsedSec]);

  const handleHint = useCallback(() => {
    if (!puzzleData || !board || isPaused || gameStatus || mp.status === 'finished' || hintsLeft <= 0) {
      return;
    }

    const hint = getHintCell(board, puzzleData.solution, iceMap);
    if (!hint) return;

    pushHistorySnapshot();
    const { row: r, col: c, value: digit } = hint;
    setSelectedCell({ row: r, col: c });

    const nextBoard = cloneGrid(board);
    nextBoard[r][c] = digit;

    const nextNotes = cloneNotes(notes);
    delete nextNotes[`${r},${c}`];
    removePeerNotes(
      nextNotes,
      r,
      c,
      digit,
      puzzleData.regions,
      puzzleData.size
    );

    setBoard(nextBoard);
    setNotes(nextNotes);
    setHintsLeft((prev) => Math.max(0, prev - 1));
    triggerUnitCompletion(board, nextBoard, puzzleData, r, c);

    const duelPlaying = mp.status === 'playing';
    const progressStats = duelPlaying
      ? {
          ...computeProgressMetrics(puzzleData.puzzle, nextBoard, puzzleData.solution),
          mistakes,
          elapsedSec,
        }
      : null;

    if (duelPlaying && progressStats) {
      mp.sendProgress(progressStats);
    }

    if (puzzleData.mode === 'icebreaker') {
      const iceRes = applyIceBreakerMove(iceMap, r, c, true);
      setIceMap(iceRes.iceMap);
      setIceCleared((prev) => prev + iceRes.clearedDelta);
      if (iceRes.shatteredCells.length > 0) {
        triggerShatter(iceRes.shatteredCells);
      }
      if (
        iceRes.remaining === 0 ||
        isBoardSolved(nextBoard, puzzleData.solution)
      ) {
        if (duelPlaying) {
          mp.reportFinish('won', progressStats);
        } else {
          finalizeWin(puzzleData, elapsedSec);
        }
      }
    } else if (isBoardSolved(nextBoard, puzzleData.solution)) {
      if (duelPlaying) {
        mp.reportFinish('won', progressStats);
      } else {
        finalizeWin(puzzleData, elapsedSec);
      }
    }
  }, [
    puzzleData,
    board,
    isPaused,
    gameStatus,
    hintsLeft,
    iceMap,
    notes,
    mistakes,
    elapsedSec,
    mp,
    pushHistorySnapshot,
    triggerShatter,
    triggerUnitCompletion,
    finalizeWin,
  ]);

  const handleRetry = useCallback(() => {
    if (!puzzleData) return;
    clearTransientEffects();
    const freshIce = cloneGrid(puzzleData.iceMap);
    setBoard(cloneGrid(puzzleData.puzzle));
    setNotes({});
    setIceMap(freshIce);
    setHistory([]);
    setElapsedSec(0);
    setMistakes(0);
    setHintsLeft(3);
    setMovesLeft(puzzleData.movesLimit ?? null);
    setIceCleared(0);
    setSelectedCell(findFirstEditableCell(puzzleData.puzzle, freshIce));
    setNotesMode(false);
    setGameStatus(null);
    setIsPaused(false);
  }, [puzzleData, clearTransientEffects]);

  // Full keyboard support during Sudoku gameplay
  useEffect(() => {
    if (
      view !== 'play' ||
      !puzzleData ||
      menuOpen ||
      onlineModalOpen ||
      gameStatus ||
      mp.status === 'finished'
    ) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (event.key === 'Escape') {
        event.preventDefault();
        if (!mp.isDuelActive) {
          setIsPaused((prev) => !prev);
        }
        return;
      }

      if (isPaused) return;

      const size = puzzleData.size;

      if (
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight'
      ) {
        event.preventDefault();
        setSelectedCell((prev) => {
          const cur = prev || { row: 0, col: 0 };
          let nr = cur.row;
          let nc = cur.col;
          if (event.key === 'ArrowUp') nr = Math.max(0, cur.row - 1);
          else if (event.key === 'ArrowDown') nr = Math.min(size - 1, cur.row + 1);
          else if (event.key === 'ArrowLeft') nc = Math.max(0, cur.col - 1);
          else if (event.key === 'ArrowRight') nc = Math.min(size - 1, cur.col + 1);
          return { row: nr, col: nc };
        });
        return;
      }

      if ((event.key === 'z' || event.key === 'Z') && !event.altKey) {
        event.preventDefault();
        handleUndo();
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key >= '1' && event.key <= '9') {
        const num = Number(event.key);
        if (num <= size) {
          event.preventDefault();
          handleDigitInput(num);
        }
        return;
      }

      if (
        event.key === 'Backspace' ||
        event.key === 'Delete' ||
        event.key === '0'
      ) {
        event.preventDefault();
        handleErase();
        return;
      }

      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        setNotesMode((prev) => !prev);
        return;
      }

      if (event.key === 'h' || event.key === 'H') {
        event.preventDefault();
        handleHint();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    view,
    puzzleData,
    menuOpen,
    onlineModalOpen,
    gameStatus,
    mp.status,
    mp.isDuelActive,
    isPaused,
    handleDigitInput,
    handleErase,
    handleUndo,
    handleHint,
  ]);

  const openPlayView = useCallback(() => {
    if (puzzleData && board && !gameStatus) {
      setView('play');
      return;
    }
    if (restoreSavedState()) {
      setView('play');
      return;
    }
    startNewGame({ mode: 'classic', difficulty: 'easy', size: 9 });
  }, [puzzleData, board, gameStatus, restoreSavedState, startNewGame]);

  const handleNavigate = useCallback(
    (target) => {
      setMenuOpen(false);
      if (target === 'home') {
        onBackToHub?.();
      } else if (target === 'daily' || target === 'stats') {
        if (view === 'play') {
          setReturnView('play');
        }
        setView(target);
      } else if (target === 'play') {
        openPlayView();
      }
    },
    [view, openPlayView, onBackToHub]
  );

  const handleBack = useCallback(() => {
    setMenuOpen(false);
    if (view === 'daily' || view === 'stats') {
      if (returnView === 'play' && puzzleData && board) {
        setView('play');
        setReturnView('home');
        return;
      }
    }
    onBackToHub?.();
  }, [view, returnView, puzzleData, board, onBackToHub]);

  const handleCloseMenu = useCallback(() => {
    setMenuOpen(false);
    if (view === 'play' && !puzzleData) {
      onBackToHub?.();
    }
  }, [view, puzzleData, onBackToHub]);

  const clearFinishedSession = useCallback(() => {
    clearTransientEffects();
    setPuzzleData(null);
    setBoard(null);
    setNotes({});
    setIceMap(null);
    setHistory([]);
    setSelectedCell(null);
    setGameStatus(null);
    setIsPaused(false);
  }, [clearTransientEffects]);

  const conflicts = useMemo(() => {
    if (!puzzleData || !board) return new Set();
    const set = getConflicts(
      board,
      puzzleData.regions,
      puzzleData.size,
      puzzleData.mode
    );
    const n = puzzleData.size;
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        const val = board[r]?.[c] ?? 0;
        if (val !== 0 && val !== puzzleData.solution[r]?.[c]) {
          set.add(`${r},${c}`);
        }
      }
    }
    return set;
  }, [puzzleData, board]);

  const remainingCounts = useMemo(() => {
    if (!puzzleData || !board) return null;
    return getRemainingCounts(board, puzzleData.size);
  }, [puzzleData, board]);

  return (
    <>
      <SudokuShell
        onMenu={() => setMenuOpen((open) => !open)}
        onBack={handleBack}
        onNew={() => setMenuOpen(true)}
        onDuel={() => setOnlineModalOpen(true)}
        isDuelActive={mp.isDuelActive}
        showNew={view === 'play'}
        activeView={view}
        onNavigate={handleNavigate}
      >
        {view === 'play' && (
          <div className="w-full max-w-[920px] flex flex-col items-center justify-center gap-1.5 sm:gap-2.5">
            {mp.status === 'playing' && (
              <OpponentProgressStrip
                opponentName={mp.opponentName}
                opponentConnected={mp.opponentConnected}
                opponentProgress={mp.opponentProgress}
                pingMs={mp.pingMs}
                onLeave={handleLeaveDuel}
              />
            )}

            <div className="w-full flex flex-col lg:flex-row items-center lg:items-start justify-center gap-1.5 sm:gap-3 lg:gap-8 py-0 lg:py-2">
              <div className="relative w-full flex justify-center lg:w-auto">
                <SudokuBoard
                  puzzleData={puzzleData}
                  board={board}
                  notes={notes}
                  iceMap={iceMap}
                  selectedCell={selectedCell}
                  onSelectCell={handleSelectCell}
                  conflicts={conflicts}
                  iceCleared={iceCleared}
                  movesLeft={movesLeft}
                  lastShatteredCells={lastShatteredCells}
                  shakeCell={shakeCell}
                  completedWave={completedWave}
                  isDuelActive={mp.status === 'playing'}
                />

                {isPaused && puzzleData && !gameStatus && !menuOpen && !mp.isDuelActive && (
                  <div className="absolute inset-0 z-30 flex flex-col items-center justify-center rounded-xl bg-[#070d1b]/90 backdrop-blur-md border border-slate-500/40 p-6 text-center">
                    <div className="w-12 h-12 rounded-full bg-sky-500/20 border border-sky-400/50 flex items-center justify-center text-sky-300 mb-3">
                      <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
                        <rect x="6" y="4" width="4" height="16" rx="1" />
                        <rect x="14" y="4" width="4" height="16" rx="1" />
                      </svg>
                    </div>
                    <h3 className="text-xl font-bold text-white tracking-tight">
                      Game Paused
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1 mb-5">
                      Press Escape or click Resume to continue playing.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsPaused(false)}
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-bold text-sm shadow-lg cursor-pointer transition-all"
                    >
                      Resume Game
                    </button>
                  </div>
                )}
              </div>

              {puzzleData && (
                <SudokuControls
                  puzzleData={puzzleData}
                  elapsedSec={elapsedSec}
                  mistakes={mistakes}
                  notesMode={notesMode}
                  onToggleNotes={() => setNotesMode((prev) => !prev)}
                  onErase={handleErase}
                  onUndo={handleUndo}
                  canUndo={history.length > 0 && !isPaused && !gameStatus && mp.status !== 'finished'}
                  onHint={handleHint}
                  hintsLeft={hintsLeft}
                  onDigitInput={handleDigitInput}
                  remainingCounts={remainingCounts}
                  board={board}
                  isPaused={isPaused}
                  onTogglePause={mp.isDuelActive ? undefined : () => setIsPaused((prev) => !prev)}
                />
              )}
            </div>
          </div>
        )}

        {view === 'daily' && (
          <DailyChallengesView
            stats={stats}
            onStartChallenge={(ch) =>
              startNewGame({
                mode: ch.mode,
                size: ch.size,
                difficulty: ch.difficulty,
                dateKey: ch.dateKey,
              })
            }
            onStartMini={({ mode, size, difficulty }) =>
              startNewGame({
                mode: mode || 'mini',
                size,
                difficulty,
              })
            }
          />
        )}

        {view === 'stats' && <StatsView stats={stats} />}
      </SudokuShell>

      <SudokuMenuModal
        isOpen={menuOpen}
        onClose={handleCloseMenu}
        onStartGame={({ mode, difficulty, size }) => {
          if (mp.isDuelActive) {
            mp.leaveRoom();
          }
          startNewGame({ mode, difficulty, size });
        }}
        onNavigate={handleNavigate}
        onOpenDuel={() => setOnlineModalOpen(true)}
        currentMode={puzzleData?.mode || 'classic'}
        currentDifficulty={puzzleData?.difficulty || 'easy'}
        currentSize={puzzleData?.size || 9}
      />

      <SudokuOnlineModal
        isOpen={onlineModalOpen}
        onClose={handleCloseOnlineModal}
        mp={mp}
        prefillCode={inviteCodePrefill}
      />

      {mp.status === 'finished' && (
        <DuelResultModal
          duelResult={mp.duelResult}
          playerName={mp.playerName}
          opponentName={mp.opponentName}
          opponentConnected={mp.opponentConnected}
          settings={mp.settings}
          myRematchReady={mp.myRematchReady}
          opponentRematchReady={mp.opponentRematchReady}
          onRematch={mp.requestRematch}
          onLeave={handleLeaveDuel}
        />
      )}

      <WinLossModal
        status={mp.isDuelActive ? null : gameStatus}
        puzzleData={puzzleData}
        elapsedSec={elapsedSec}
        mistakes={mistakes}
        onNewGame={() =>
          startNewGame({
            mode: puzzleData?.mode || 'classic',
            difficulty: puzzleData?.difficulty || 'easy',
            size: puzzleData?.size || 9,
          })
        }
        onOpenDaily={() => {
          clearFinishedSession();
          setReturnView('home');
          setView('daily');
        }}
        onOpenStats={() => {
          clearFinishedSession();
          setReturnView('home');
          setView('stats');
        }}
        onHome={() => {
          clearFinishedSession();
          onBackToHub?.();
        }}
        onRetry={handleRetry}
      />
    </>
  );
}
