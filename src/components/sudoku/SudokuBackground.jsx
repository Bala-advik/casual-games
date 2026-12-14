import { useState, useEffect, useCallback } from 'react';

const WATERMARK_CELLS = [
  { r: 0, c: 1, d: '8' },
  { r: 0, c: 5, d: '3' },
  { r: 1, c: 3, d: '9' },
  { r: 1, c: 7, d: '4' },
  { r: 2, c: 0, d: '5' },
  { r: 2, c: 6, d: '1' },
  { r: 3, c: 2, d: '7' },
  { r: 3, c: 8, d: '2' },
  { r: 4, c: 4, d: '6' },
  { r: 5, c: 1, d: '2' },
  { r: 5, c: 7, d: '9' },
  { r: 6, c: 3, d: '4' },
  { r: 6, c: 8, d: '5' },
  { r: 7, c: 0, d: '3' },
  { r: 7, c: 5, d: '8' },
  { r: 8, c: 2, d: '1' },
  { r: 8, c: 6, d: '7' },
];

const SHADED_TILES = new Set([
  '0,2', '0,7', '1,1', '1,5', '2,4', '2,8', '3,0', '3,6',
  '4,2', '4,7', '5,3', '5,8', '6,1', '6,5', '7,2', '7,6', '8,0', '8,4',
]);

export function SudokuBackground() {
  const rows = 9;
  const cols = 12;
  const cellSize = 118;
  const width = cols * cellSize;
  const height = rows * cellSize;

  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(ellipse 85% 75% at 50% 42%, #131c33 0%, #0d1324 58%, #080d1a 100%)',
      }}
      aria-hidden="true"
    >
      {/* Tilted Giant Sudoku Grid Wallpaper */}
      <div
        className="absolute inset-[-25%] flex items-center justify-center"
        style={{ transform: 'rotate(-8.5deg) scale(1.12)' }}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-full w-full min-h-[120vh] min-w-[120vw]"
          preserveAspectRatio="xMidYMid slice"
        >
          {/* Subtle alternating shaded dark squares like the reference wallpaper */}
          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => {
              const key = `${r % 9},${c % 9}`;
              const isShaded = SHADED_TILES.has(key);
              const isLight = (r + c) % 7 === 0 && !isShaded;
              if (!isShaded && !isLight) return null;
              return (
                <rect
                  key={`tile-${r}-${c}`}
                  x={c * cellSize}
                  y={r * cellSize}
                  width={cellSize}
                  height={cellSize}
                  fill={isShaded ? 'rgba(4, 7, 15, 0.34)' : 'rgba(148, 163, 184, 0.025)'}
                />
              );
            })
          )}

          {/* Grid vertical lines */}
          {Array.from({ length: cols + 1 }).map((_, c) => {
            const isMajor = c % 3 === 0;
            return (
              <line
                key={`v-${c}`}
                x1={c * cellSize}
                y1={0}
                x2={c * cellSize}
                y2={height}
                stroke={isMajor ? 'rgba(148, 163, 184, 0.09)' : 'rgba(148, 163, 184, 0.045)'}
                strokeWidth={isMajor ? 2.5 : 1.2}
              />
            );
          })}

          {/* Grid horizontal lines */}
          {Array.from({ length: rows + 1 }).map((_, r) => {
            const isMajor = r % 3 === 0;
            return (
              <line
                key={`h-${r}`}
                x1={0}
                y1={r * cellSize}
                x2={width}
                y2={r * cellSize}
                stroke={isMajor ? 'rgba(148, 163, 184, 0.09)' : 'rgba(148, 163, 184, 0.045)'}
                strokeWidth={isMajor ? 2.5 : 1.2}
              />
            );
          })}

          {/* Subtle watermark numbers */}
          {WATERMARK_CELLS.map(({ r, c, d }) => (
            <text
              key={`wm-${r}-${c}`}
              x={(c + 1) * cellSize + cellSize / 2}
              y={r * cellSize + cellSize / 2 + 18}
              textAnchor="middle"
              fill="rgba(148, 163, 184, 0.032)"
              fontSize="56"
              fontWeight="600"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              {d}
            </text>
          ))}
        </svg>
      </div>

      {/* Soft edge vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, transparent 45%, rgba(5, 9, 18, 0.55) 100%)',
        }}
      />
    </div>
  );
}

const NAV_VIEWS = [
  { id: 'play', label: 'Play' },
  { id: 'daily', label: 'Daily' },
  { id: 'stats', label: 'Stats' },
];

export function SudokuShell({
  onMenu,
  onBack,
  onNew,
  onDuel,
  isDuelActive = false,
  showNew = false,
  activeView,
  onNavigate,
  children,
}) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen API rejections (e.g. iframe restrictions)
    }
  }, []);

  const isPlayView = activeView === 'play';

  const topTileClass =
    'group flex flex-col items-center justify-center w-[40px] h-[38px] sm:w-[60px] sm:h-[56px] rounded-[4px] bg-[#10182b]/85 border border-slate-400/50 text-slate-100 hover:bg-[#1a2744]/95 hover:border-slate-300/80 active:scale-[0.97] transition-all duration-150 shadow-md cursor-pointer backdrop-blur-sm';

  return (
    <div
      className={`relative w-full flex flex-col text-slate-100 ${
        isPlayView
          ? 'h-[100dvh] overflow-hidden lg:h-auto lg:min-h-screen lg:overflow-x-hidden lg:overflow-y-visible'
          : 'min-h-screen overflow-x-hidden'
      }`}
    >
      <SudokuBackground />

      {/* Top Navigation Bar */}
      <header
        className={`relative z-20 shrink-0 flex items-center justify-between gap-2 sm:gap-3 px-2.5 sm:px-5 ${
          isPlayView ? 'pt-1.5 sm:pt-3.5 pb-1 sm:pb-1.5' : 'pt-2 sm:pt-3.5 pb-1.5'
        }`}
      >
        {/* Left Action Tiles (Menu, Back, optional +New) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {onMenu && (
            <button
              type="button"
              onClick={onMenu}
              className={topTileClass}
              aria-label="Open Sudoku Menu"
            >
              <svg
                className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5 text-slate-100 group-hover:text-white"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
              >
                <line x1="4" y1="6.5" x2="20" y2="6.5" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17.5" x2="20" y2="17.5" />
              </svg>
              <span className="text-[10px] sm:text-[11px] font-medium leading-none tracking-tight text-slate-200">
                Menu
              </span>
            </button>
          )}

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className={topTileClass}
              aria-label="Back to Casual Games Hub"
            >
              <svg
                className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5 text-slate-100 group-hover:text-white"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M19 12H5" />
                <path d="M11 6l-6 6 6 6" />
              </svg>
              <span className="text-[10px] sm:text-[11px] font-medium leading-none tracking-tight text-slate-200">
                Back
              </span>
            </button>
          )}

          {showNew && onNew && (
            <button
              type="button"
              onClick={onNew}
              className={topTileClass}
              aria-label="New Game"
            >
              <svg
                className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5 text-slate-100 group-hover:text-white"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span className="text-[10px] sm:text-[11px] font-medium leading-none tracking-tight text-slate-200">
                New
              </span>
            </button>
          )}
        </div>

        {/* Right Controls: 1v1 Duel + Quick View Switcher + Fullscreen */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          {onDuel && (
            <button
              type="button"
              onClick={onDuel}
              aria-label="1v1 Live Sudoku Duel"
              className={`flex items-center gap-1 px-2 sm:px-3 h-[34px] sm:h-[40px] rounded-md border text-[11px] sm:text-xs font-bold transition-all duration-150 cursor-pointer shrink-0 backdrop-blur-sm shadow-md ${
                isDuelActive
                  ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.28)]'
                  : 'bg-cyan-500/18 hover:bg-cyan-500/28 border-cyan-400/55 text-cyan-100'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isDuelActive ? 'bg-emerald-400 animate-pulse' : 'bg-cyan-300'
                }`}
              />
              <span>1v1</span>
              <span className="hidden sm:inline">Duel</span>
            </button>
          )}

          {onNavigate && (
            <nav
              aria-label="Sudoku Views"
              className="flex items-center bg-[#0f172a]/85 border border-slate-500/45 rounded-md p-0.5 sm:p-1 backdrop-blur-sm shadow-md"
            >
              {NAV_VIEWS.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className={`px-2 sm:px-3.5 py-1.5 rounded text-[11px] sm:text-[13px] font-medium transition-all duration-150 cursor-pointer ${
                      isActive
                        ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50 shadow-[0_0_12px_rgba(56,189,248,0.2)]'
                        : 'text-slate-300 hover:text-white hover:bg-slate-700/40 border border-transparent'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="hidden sm:flex items-center justify-center w-[40px] h-[40px] sm:w-[44px] sm:h-[44px] rounded-[3px] bg-[#10182b]/85 border border-slate-400/50 text-slate-200 hover:bg-[#1a2744]/95 hover:border-slate-300/80 hover:text-white active:scale-[0.97] transition-all duration-150 shadow-md cursor-pointer backdrop-blur-sm"
          >
            {isFullscreen ? (
              <svg
                className="w-4.5 h-4.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
              </svg>
            ) : (
              <svg
                className="w-4.5 h-4.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* Main Page Content */}
      <main
        className={`relative z-10 flex-1 flex flex-col items-center justify-center w-full ${
          isPlayView
            ? 'min-h-0 px-2.5 sm:px-6 pb-2 pt-0.5 lg:pb-6 lg:pt-1 overflow-hidden lg:overflow-visible'
            : 'px-3 sm:px-6 pb-6 pt-1'
        }`}
      >
        {children}
      </main>
    </div>
  );
}

export default SudokuShell;
