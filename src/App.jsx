import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import GameErrorBoundary from './components/GameErrorBoundary';
import HomeHub from './components/HomeHub';
import SudokuApp from './games/sudoku/SudokuApp';
import { loadActiveGame, loadStats } from './sudoku/storage';

const CardGameApp = lazy(() => import('./games/card-game/CardGameApp'));
const ChessApp = lazy(() => import('./games/chess/ChessApp'));

const HASH_TO_GAME = {
  '': 'home',
  '#': 'home',
  '#home': 'home',
  '#sudoku': 'sudoku',
  '#cards': 'card-game',
  '#card-game': 'card-game',
  '#chess': 'chess',
};

const GAME_TO_HASH = {
  home: '#home',
  sudoku: '#sudoku',
  'card-game': '#cards',
  chess: '#chess',
};

const GAME_TITLES = {
  home: 'Casual Games — Sudoku, Card Clash & Chess',
  sudoku: 'Sudoku — Casual Games',
  'card-game': 'Card Clash — Casual Games',
  chess: 'Play Chess — Casual Games',
};

const GAME_LABELS = {
  sudoku: 'Sudoku',
  'card-game': 'Card Clash',
  chess: 'Play Chess',
};

function getGameFromHash() {
  if (typeof window === 'undefined') return 'home';
  const raw = (window.location.hash || '').trim().toLowerCase();
  return HASH_TO_GAME[raw] || 'home';
}

function setHashForGame(game) {
  if (typeof window === 'undefined') return;
  const target = GAME_TO_HASH[game] || '#home';
  if (window.location.hash.toLowerCase() !== target) {
    window.location.hash = target;
  }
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

function GameLoadingFallback({ label = 'Loading game…' }) {
  return (
    <div className="hub-ambient-bg min-h-screen w-full flex flex-col items-center justify-center gap-3 text-slate-200 px-4">
      <div className="h-10 w-10 rounded-full border-2 border-sky-400/30 border-t-sky-400 animate-spin" />
      <p className="text-sm font-medium tracking-wide text-slate-300">{label}</p>
    </div>
  );
}

export function App() {
  const [activeGame, setActiveGame] = useState(() => getGameFromHash());
  const [sudokuLaunch, setSudokuLaunch] = useState(null);
  const [stats, setStats] = useState(() => loadStats());
  const [hasSavedGame, setHasSavedGame] = useState(() =>
    isValidSavedGame(loadActiveGame())
  );

  // Sync document.title with active game
  useEffect(() => {
    document.title = GAME_TITLES[activeGame] || GAME_TITLES.home;
  }, [activeGame]);

  // Listen to browser Back/Forward hash navigation
  useEffect(() => {
    const handleHashChange = () => {
      const next = getGameFromHash();
      if (next === 'home') {
        setStats(loadStats());
        setHasSavedGame(isValidSavedGame(loadActiveGame()));
      }
      setActiveGame(next);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateToGame = useCallback((game) => {
    if (game === 'home') {
      setStats(loadStats());
      setHasSavedGame(isValidSavedGame(loadActiveGame()));
    }
    setActiveGame(game);
    setHashForGame(game);
  }, []);

  const handleBackToHub = useCallback(() => {
    navigateToGame('home');
  }, [navigateToGame]);

  const handleOpenSudoku = useCallback(
    (tab = 'play') => {
      setSudokuLaunch({ type: tab, key: Date.now() });
      navigateToGame('sudoku');
    },
    [navigateToGame]
  );

  const handleQuickLaunchSudoku = useCallback(
    (opts) => {
      setSudokuLaunch({ type: 'quick', opts, key: Date.now() });
      navigateToGame('sudoku');
    },
    [navigateToGame]
  );

  const handleResumeSudoku = useCallback(() => {
    setSudokuLaunch({ type: 'resume', key: Date.now() });
    navigateToGame('sudoku');
  }, [navigateToGame]);

  const handleOpenCardGame = useCallback(() => {
    navigateToGame('card-game');
  }, [navigateToGame]);

  const handleOpenChess = useCallback(() => {
    navigateToGame('chess');
  }, [navigateToGame]);

  if (activeGame === 'sudoku') {
    return (
      <GameErrorBoundary
        resetKey={`${activeGame}-${sudokuLaunch?.key || 0}`}
        gameName={GAME_LABELS.sudoku}
        onBackToHub={handleBackToHub}
      >
        <SudokuApp
          key={sudokuLaunch?.key || 'sudoku'}
          initialLaunch={sudokuLaunch}
          onBackToHub={handleBackToHub}
          onStatsChange={setStats}
        />
      </GameErrorBoundary>
    );
  }

  if (activeGame === 'card-game') {
    return (
      <GameErrorBoundary
        resetKey={activeGame}
        gameName={GAME_LABELS['card-game']}
        onBackToHub={handleBackToHub}
      >
        <Suspense fallback={<GameLoadingFallback label="Loading Card Clash…" />}>
          <CardGameApp onBackToHub={handleBackToHub} />
        </Suspense>
      </GameErrorBoundary>
    );
  }

  if (activeGame === 'chess') {
    return (
      <GameErrorBoundary
        resetKey={activeGame}
        gameName={GAME_LABELS.chess}
        onBackToHub={handleBackToHub}
      >
        <Suspense fallback={<GameLoadingFallback label="Loading Play Chess…" />}>
          <ChessApp onBackToHub={handleBackToHub} />
        </Suspense>
      </GameErrorBoundary>
    );
  }

  return (
    <HomeHub
      onOpenSudoku={handleOpenSudoku}
      onQuickLaunchSudoku={handleQuickLaunchSudoku}
      onResumeSudoku={handleResumeSudoku}
      onOpenCardGame={handleOpenCardGame}
      onOpenChess={handleOpenChess}
      stats={stats}
      hasSavedGame={hasSavedGame}
    />
  );
}

export default App;
