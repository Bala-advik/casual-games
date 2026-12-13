import { useEffect, useMemo, useState } from 'react';
import {
  BubbleArt,
  CardGameArt,
  ChessArt,
  GemDropArt,
  GravityBlocksArt,
  JewelArt,
  JigsawArt,
  MahjongArt,
  SolitaireArt,
  SudokuArt,
} from './GameArtwork';

const GAMES = [
  {
    id: 'sudoku',
    title: 'Sudoku',
    category: 'Puzzles',
    playable: true,
    featured: true,
    Art: SudokuArt,
    accent: 'from-sky-500/40 to-blue-600/30',
    description:
      'Master Classic 9×9, Irregular polyominoes, Ice Breaker, Mini Sprints (3×3, 4×4, 6×6), and Daily Challenges.',
  },
  {
    id: 'card-game',
    title: 'Indie Card Game',
    category: 'Cards',
    playable: true,
    featured: true,
    Art: CardGameArt,
    accent: 'from-rose-500/40 to-amber-600/30',
    description:
      'Play Rummy and Sequence solo against smart AI bots or in real-time P2P multiplayer rooms with friends.',
  },
  {
    id: 'chess',
    title: 'Chess',
    category: 'Strategy',
    playable: true,
    featured: true,
    Art: ChessArt,
    accent: 'from-amber-500/35 to-slate-600/30',
    description:
      'Battle Stockfish AI & themed chess bots, sharpen tactics with puzzles, and analyze every move with live eval.',
  },
  {
    id: 'mahjong',
    title: 'Mahjong',
    category: 'Puzzles',
    playable: false,
    Art: MahjongArt,
    accent: 'from-teal-500/30 to-emerald-600/20',
    description:
      'Match classic carved ivory tiles across layered layouts in this timeless tile-clearing puzzle.',
  },
  {
    id: 'bubble',
    title: 'Bubble',
    category: 'Arcade',
    playable: false,
    Art: BubbleArt,
    accent: 'from-fuchsia-500/30 to-purple-600/20',
    description:
      'Aim, bank, and burst shimmering cosmic orbs through enchanted temple arches for chain combos.',
  },
  {
    id: 'jewel',
    title: 'Jewel',
    category: 'Puzzles',
    playable: false,
    Art: JewelArt,
    accent: 'from-violet-500/30 to-indigo-600/20',
    description:
      'Swap radiant faceted gems on a starlit board to trigger prism bursts and high-score cascades.',
  },
  {
    id: 'gravity-blocks',
    title: 'Gravity Blocks',
    category: 'Puzzles',
    playable: false,
    Art: GravityBlocksArt,
    accent: 'from-emerald-500/30 to-lime-600/20',
    description:
      'Fit carved jungle tetrominoes into glowing grids and charge crystal prisms to clear full rows.',
  },
  {
    id: 'jigsaw',
    title: 'Jigsaw',
    category: 'Puzzles',
    playable: false,
    isNew: true,
    Art: JigsawArt,
    accent: 'from-cyan-500/30 to-blue-600/20',
    description:
      'Assemble vibrant panoramic puzzles piece by piece with crisp snapping and custom piece counts.',
  },
  {
    id: 'gem-drop',
    title: 'Gem Drop',
    category: 'Arcade',
    playable: false,
    Art: GemDropArt,
    accent: 'from-amber-500/30 to-rose-600/20',
    description:
      'Catch and align falling twilight crystals over alpine valleys before the stack reaches the summit.',
  },
  {
    id: 'solitaire',
    title: 'Solitaire',
    category: 'Cards',
    playable: false,
    Art: SolitaireArt,
    accent: 'from-emerald-600/30 to-green-700/20',
    description:
      'Relax with Klondike, Spider, and FreeCell card classics dealt on rich emerald casino felt.',
  },
];

const FILTERS = ['All Games', 'Playable', 'Puzzles', 'Cards', 'Strategy'];
const LIVE_COUNT = GAMES.filter((g) => g.playable).length;

const QUICK_DIFFICULTIES = [
  { key: 'easy', label: 'Easy' },
  { key: 'medium', label: 'Medium' },
  { key: 'hard', label: 'Hard' },
];

const SUDOKU_QUICK_MODES = [
  {
    id: 'classic',
    title: 'Classic 9×9',
    subtitle: 'Traditional 3×3 boxes',
    mode: 'classic',
    size: 9,
    badge: '9×9',
    gradient: 'from-[#285a9e]/80 to-[#122b54]/90',
    border: 'border-sky-400/30 hover:border-sky-300/70',
    badgeBg: 'bg-sky-400/20 text-sky-200',
  },
  {
    id: 'irregular',
    title: 'Irregular 9×9',
    subtitle: 'Polyomino jigsaw regions',
    mode: 'irregular',
    size: 9,
    badge: '9×9',
    gradient: 'from-[#b54e06]/80 to-[#4e2108]/90',
    border: 'border-orange-400/30 hover:border-orange-300/70',
    badgeBg: 'bg-orange-400/20 text-orange-200',
  },
  {
    id: 'icebreaker',
    title: 'Ice Breaker',
    subtitle: 'Shatter frozen tiles',
    mode: 'icebreaker',
    size: 9,
    badge: '9×9',
    gradient: 'from-[#116470]/80 to-[#0a3038]/90',
    border: 'border-cyan-400/30 hover:border-cyan-300/70',
    badgeBg: 'bg-cyan-400/20 text-cyan-200',
  },
  {
    id: 'mini-3',
    title: 'Mini 3×3',
    subtitle: 'Rapid warmup sprint',
    mode: 'mini',
    size: 3,
    badge: '3×3',
    gradient: 'from-[#1d5e8a]/80 to-[#0d2b45]/90',
    border: 'border-sky-300/25 hover:border-sky-300/65',
    badgeBg: 'bg-sky-300/20 text-sky-100',
  },
  {
    id: 'mini-4',
    title: 'Mini 4×4',
    subtitle: 'Fast 2×2 box logic',
    mode: 'mini',
    size: 4,
    badge: '4×4',
    gradient: 'from-[#4c3896]/80 to-[#23194d]/90',
    border: 'border-violet-400/30 hover:border-violet-300/70',
    badgeBg: 'bg-violet-400/20 text-violet-200',
  },
  {
    id: 'mini-6',
    title: 'Mini 6×6',
    subtitle: 'Mid-size 2×3 grids',
    mode: 'mini',
    size: 6,
    badge: '6×6',
    gradient: 'from-[#166953]/80 to-[#0a362b]/90',
    border: 'border-emerald-400/30 hover:border-emerald-300/70',
    badgeBg: 'bg-emerald-400/20 text-emerald-200',
  },
];

export default function HomeHub({
  onOpenSudoku,
  onQuickLaunchSudoku,
  onOpenCardGame,
  onOpenChess,
  stats,
  hasSavedGame = false,
  onResumeSudoku,
}) {
  const [activeFilter, setActiveFilter] = useState('All Games');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickDifficulty, setQuickDifficulty] = useState('easy');
  const [previewGame, setPreviewGame] = useState(null);

  const playerXp = stats?.daily?.xp ?? 0;
  const gamesWon = stats?.global?.gamesWon ?? 0;
  const dailyWon = stats?.daily?.won ?? 0;

  useEffect(() => {
    if (!previewGame) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setPreviewGame(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewGame]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GAMES.filter((game) => {
      if (activeFilter === 'Playable' && !game.playable) return false;
      if (
        activeFilter !== 'All Games' &&
        activeFilter !== 'Playable' &&
        game.category !== activeFilter
      ) {
        return false;
      }
      if (q && !game.title.toLowerCase().includes(q) && !game.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [activeFilter, searchQuery]);

  const handleCardClick = (game) => {
    if (game.id === 'sudoku') {
      onOpenSudoku?.('play');
    } else if (game.id === 'card-game') {
      onOpenCardGame?.();
    } else if (game.id === 'chess') {
      onOpenChess?.();
    } else {
      setPreviewGame(game);
    }
  };

  return (
    <div className="hub-ambient-bg min-h-screen w-full overflow-x-hidden text-slate-100 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#061329]/85 shadow-[0_6px_24px_rgba(2,6,18,0.45)] backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1380px] flex-wrap items-center justify-between gap-2.5 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3 lg:px-8">
          {/* Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 shadow-lg shadow-blue-950/60 ring-1 ring-amber-200/35">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.1">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <path d="M14 17.5h7M17.5 14v7" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg sm:text-xl font-bold tracking-tight bg-gradient-to-r from-white via-sky-100 to-amber-100 bg-clip-text text-transparent">
                  Casual Games
                </span>
                <span className="hidden rounded-full border border-amber-300/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-200 sm:inline-block">
                  Suite
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400">Sudoku, Card Clash &amp; Chess</p>
            </div>
          </div>

          {/* Player Telemetry & Quick Actions */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
            {hasSavedGame && (
              <button
                type="button"
                onClick={() => onResumeSudoku?.()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/40 transition hover:bg-emerald-500/30 hover:text-white"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Resume Sudoku
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenSudoku?.('daily')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-amber-200 ring-1 ring-white/12 transition hover:bg-white/12 hover:ring-amber-300/45"
              title="View Daily Challenges & XP"
            >
              <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 text-amber-400" fill="currentColor">
                <path d="M10 1.5l2.47 5.01 5.53.8-4 3.9.94 5.51L10 14.12l-4.94 2.6.94-5.51-4-3.9 5.53-.8L10 1.5z" />
              </svg>
              <span className="font-mono-num">{playerXp.toLocaleString()} XP</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenSudoku?.('stats')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-sky-200 ring-1 ring-white/12 transition hover:bg-white/12 hover:ring-sky-400/45"
              title="Open Sudoku Statistics"
            >
              <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 text-sky-400" fill="currentColor">
                <path d="M5 3a1 1 0 00-1 1v2a4 4 0 003 3.87V12H5.5a1 1 0 000 2h9a1 1 0 100-2H13V9.87A4 4 0 0016 6V4a1 1 0 00-1-1H5zm-1 2.5H2.5a.5.5 0 00-.5.5v.5A2.5 2.5 0 004.5 9H5V5.5H4zm12 0h1.5a.5.5 0 01.5.5v.5A2.5 2.5 0 0115.5 9H15V5.5h1zM7 15.5a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1z" />
              </svg>
              <span className="font-mono-num">{gamesWon} Won</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-[1380px] flex-1 flex-col gap-6 sm:gap-8 px-3 py-5 sm:px-6 sm:py-7 lg:px-8">
        {/* Casual Games Shelf Section (Reference-inspired) */}
        <section aria-labelledby="casual-games-heading">
          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-baseline gap-2.5 sm:gap-3">
              <h1
                id="casual-games-heading"
                className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-white"
              >
                Casual Games
              </h1>
              <span className="font-mono-num rounded-full border border-sky-400/25 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200">
                {LIVE_COUNT} Live · {GAMES.length - LIVE_COUNT} Coming Soon
              </span>
            </div>

            {/* Filter Pills & Compact Search */}
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="flex max-w-full overflow-x-auto rounded-xl bg-[#07152c]/80 p-1 ring-1 ring-white/10">
                {FILTERS.map((filter) => {
                  const active = activeFilter === filter;
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setActiveFilter(filter)}
                      className={`shrink-0 cursor-pointer rounded-lg px-2.5 sm:px-3 py-1 text-xs font-semibold transition ${
                        active
                          ? 'bg-sky-500 text-slate-950 shadow-sm'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {filter}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-auto">
                <svg
                  viewBox="0 0 20 20"
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="9" cy="9" r="6" />
                  <path d="M13.5 13.5L17 17" strokeLinecap="round" />
                </svg>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter games..."
                  aria-label="Filter casual games"
                  className="w-full sm:w-36 rounded-xl bg-[#07152c]/80 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-400 ring-1 ring-white/10 transition sm:focus:w-44 focus:outline-none focus:ring-sky-400/60"
                />
              </div>
            </div>
          </div>

          {/* Square Rounded Game Tiles Shelf */}
          {filteredGames.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#091c3a]/70 py-12 text-center">
              <p className="text-sm font-medium text-slate-300">No games match &ldquo;{searchQuery}&rdquo;.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveFilter('All Games');
                }}
                className="mt-3 cursor-pointer rounded-lg bg-sky-500/20 px-3.5 py-1.5 text-xs font-semibold text-sky-200 ring-1 ring-sky-400/35 hover:bg-sky-500/30"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
              {filteredGames.map((game) => {
                const ArtComponent = game.Art;
                return (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => handleCardClick(game)}
                    className={`group relative aspect-square w-full cursor-pointer overflow-hidden rounded-2xl text-left transition-all duration-300 ease-out hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#081b36] ${
                      game.playable ? 'game-card-featured' : 'game-card-surface'
                    }`}
                  >
                    {/* Full-bleed Custom SVG Artwork */}
                    <div className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-[1.06]">
                      <ArtComponent className="h-full w-full object-cover" />
                    </div>

                    {/* Subtle top readability vignette for centered title */}
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/45 via-black/15 to-transparent" />

                    {/* Centered Title at Top (matching reference image) */}
                    <div className="pointer-events-none absolute inset-x-1.5 top-2.5 z-10 text-center">
                      <span className="block truncate text-[15px] font-semibold tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)] sm:text-base xl:text-[15px]">
                        {game.title}
                      </span>
                    </div>

                    {/* Iconic Red 'NEW' Ribbon on Jigsaw */}
                    {game.isNew && (
                      <div className="pointer-events-none absolute right-0 top-[30%] z-20 flex items-center">
                        <div className="relative bg-gradient-to-r from-[#b9151b] via-[#dc1e26] to-[#c4141b] py-0.5 pl-3.5 pr-2.5 text-[11px] font-extrabold tracking-wider text-white shadow-[0_3px_10px_rgba(0,0,0,0.55)]">
                          <span
                            className="absolute -left-2.5 top-0 h-full w-3 bg-[#b9151b]"
                            style={{ clipPath: 'polygon(100% 0, 0 0, 65% 50%, 0 100%, 100% 100%)' }}
                          />
                          NEW
                        </div>
                      </div>
                    )}

                    {/* Bottom Action / Status Overlay */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-center bg-gradient-to-t from-black/65 via-black/15 to-transparent pb-2.5 pt-8">
                      {game.playable ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-300 via-sky-400 to-blue-500 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-950 shadow-[0_4px_16px_rgba(56,189,248,0.65)] transition-transform duration-200 group-hover:scale-105">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-700 animate-pulse" />
                          <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="currentColor">
                            <path d="M4 2.8v10.4L13 8 4 2.8z" />
                          </svg>
                          Play
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-950/60 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-200/90 backdrop-blur-sm ring-1 ring-white/15 transition group-hover:bg-slate-950/80 group-hover:text-white">
                          Coming Soon
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Featured Sudoku Quick-Start Strip */}
        <section
          aria-labelledby="sudoku-quick-start-heading"
          className="relative overflow-hidden rounded-3xl border border-sky-400/20 bg-gradient-to-br from-[#0c234a]/90 via-[#0a1d3d]/92 to-[#07152e]/95 p-5 shadow-2xl shadow-slate-950/60 backdrop-blur-md sm:p-6"
        >
          {/* Ambient corner glow */}
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-sky-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-blue-600/15 blur-3xl" />

          {/* Header Row */}
          <div className="relative z-10 flex flex-col gap-4 border-b border-white/10 pb-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl shadow-lg shadow-blue-950/70 ring-1 ring-sky-300/40">
                <SudokuArt className="h-full w-full" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="sudoku-quick-start-heading"
                    className="font-display text-lg font-bold tracking-tight text-white sm:text-xl"
                  >
                    Sudoku Quick-Start
                  </h2>
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/35">
                    Playable Now
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-300 sm:text-sm">
                  Jump straight into any puzzle variant, Daily Challenge, or rapid Mini Sprint.
                </p>
              </div>
            </div>

            {/* Primary Hub Shortcuts */}
            <div className="flex flex-wrap items-center gap-2">
              {hasSavedGame && (
                <button
                  type="button"
                  onClick={() => onResumeSudoku?.()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-950/50 transition hover:brightness-110 active:scale-[0.98]"
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
                    <path d="M4 2.5v11L13 8 4 2.5z" />
                  </svg>
                  Resume Game
                </button>
              )}

              <button
                type="button"
                onClick={() => onOpenSudoku?.('daily')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-indigo-950/50 ring-1 ring-white/20 transition hover:brightness-110 active:scale-[0.98]"
              >
                <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 text-amber-300" fill="currentColor">
                  <path d="M6 2a1 1 0 011 1v1h6V3a1 1 0 112 0v1h1a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2h1V3a1 1 0 011-1zm10 6H4v8h12V8z" />
                </svg>
                Daily Challenges
                {dailyWon > 0 && (
                  <span className="rounded-md bg-black/25 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-amber-200">
                    {dailyWon}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenSudoku?.('stats')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/8 px-3.5 py-2 text-xs font-semibold text-slate-100 ring-1 ring-white/15 transition hover:bg-white/14 active:scale-[0.98]"
              >
                <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 text-sky-300" fill="currentColor">
                  <path d="M3 16a1 1 0 011-1h2a1 1 0 011 1v1H3v-1zm5-5a1 1 0 011-1h2a1 1 0 011 1v6H8v-6zm5-6a1 1 0 011-1h2a1 1 0 011 1v12h-4V5z" />
                </svg>
                Statistics
              </button>

              <button
                type="button"
                onClick={() => onOpenSudoku?.('menu')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/8 px-3.5 py-2 text-xs font-semibold text-slate-100 ring-1 ring-white/15 transition hover:bg-white/14 active:scale-[0.98]"
              >
                <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 text-slate-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 6h14M3 10h14M3 14h14" strokeLinecap="round" />
                </svg>
                All Modes
              </button>
            </div>
          </div>

          {/* Difficulty Selector + Quick-Launch Mode Cards */}
          <div className="relative z-10 mt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                One-Click Puzzle Launch
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-400">Difficulty:</span>
                <div className="inline-flex rounded-lg bg-[#07152c]/90 p-0.5 ring-1 ring-white/10">
                  {QUICK_DIFFICULTIES.map((diff) => {
                    const selected = quickDifficulty === diff.key;
                    return (
                      <button
                        key={diff.key}
                        type="button"
                        onClick={() => setQuickDifficulty(diff.key)}
                        className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                          selected
                            ? 'bg-sky-500 text-slate-950 shadow-sm'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {diff.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {SUDOKU_QUICK_MODES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onQuickLaunchSudoku?.({
                      mode: item.mode,
                      size: item.size,
                      difficulty: quickDifficulty,
                    })
                  }
                  className={`group flex cursor-pointer flex-col justify-between rounded-2xl border bg-gradient-to-br p-3.5 text-left transition-all duration-200 hover:-translate-y-1 hover:shadow-xl active:scale-[0.98] ${item.gradient} ${item.border}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide ${item.badgeBg}`}>
                      {item.badge}
                    </span>
                    <svg
                      viewBox="0 0 16 16"
                      className="h-3.5 w-3.5 text-white/60 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M6 3l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>

                  <div className="mt-3">
                    <div className="text-sm font-bold text-white">{item.title}</div>
                    <div className="mt-0.5 text-[11px] text-slate-200/80">{item.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Subtle Footer */}
      <footer className="mx-auto w-full max-w-[1380px] px-4 pb-6 pt-2 text-center text-xs text-slate-500 sm:px-6 lg:px-8">
        Casual Games Collection · Sudoku, Indie Card Game &amp; Chess live now
      </footer>

      {/* Coming Soon Preview Modal */}
      {previewGame && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-modal-title"
          onClick={() => setPreviewGame(null)}
        >
          <div
            className="animate-modal-in relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border border-white/15 bg-gradient-to-b from-[#0f2954] to-[#081730] p-5 sm:p-6 shadow-2xl shadow-black/70"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setPreviewGame(null)}
              aria-label="Close modal"
              className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/8 text-slate-300 transition hover:bg-white/15 hover:text-white"
            >
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
              </svg>
            </button>

            <div className="flex flex-col items-center text-center">
              {/* Artwork Preview */}
              <div className="relative h-36 w-36 overflow-hidden rounded-2xl shadow-xl shadow-black/50 ring-1 ring-white/20">
                <previewGame.Art className="h-full w-full" />
              </div>

              {/* Badges */}
              <div className="mt-4 flex items-center gap-2">
                <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-400/35">
                  Coming Soon
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                  {previewGame.category}
                </span>
                {previewGame.isNew && (
                  <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white">
                    NEW
                  </span>
                )}
              </div>

              <h3 id="preview-modal-title" className="mt-3 text-2xl font-bold text-white">
                {previewGame.title}
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                {previewGame.description}
              </p>

              <p className="mt-3 rounded-xl bg-white/5 px-3.5 py-2 text-xs text-sky-200/90 ring-1 ring-white/10">
                {previewGame.title} is coming soon to the Casual Games hub. Jump into{' '}
                <span className="font-semibold text-white">Sudoku</span>,{' '}
                <span className="font-semibold text-white">Indie Card Game</span>, or{' '}
                <span className="font-semibold text-white">Chess</span> while we finish polishing this title!
              </p>

              {/* Modal Actions */}
              <div className="mt-5 grid w-full grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewGame(null);
                    onOpenSudoku?.('play');
                  }}
                  className="cursor-pointer rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 px-3 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-blue-950/60 transition hover:brightness-110"
                >
                  Play Sudoku
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewGame(null);
                    onOpenCardGame?.();
                  }}
                  className="cursor-pointer rounded-xl bg-white/10 px-3 py-2.5 text-xs font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15"
                >
                  Card Game
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewGame(null);
                    onOpenChess?.();
                  }}
                  className="cursor-pointer rounded-xl bg-white/10 px-3 py-2.5 text-xs font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15"
                >
                  Play Chess
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
