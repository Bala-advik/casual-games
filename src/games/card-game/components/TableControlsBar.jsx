import { useState, useEffect, useRef } from 'react';
import { SUIT_SYMBOLS } from '../utils/deck';

const DEFAULT_THEMES = [
  { id: 'emerald', name: 'Emerald Casino', swatch: '#0f5132', accent: '#f59e0b' },
  { id: 'royal-navy', name: 'Royal Navy', swatch: '#172554', accent: '#38bdf8' },
  { id: 'crimson-velvet', name: 'Crimson Velvet', swatch: '#5f1323', accent: '#fbbf24' },
  { id: 'obsidian-gold', name: 'Obsidian Gold', swatch: '#18181b', accent: '#eab308' },
];

const DEFAULT_CARD_BACKS = [
  { id: 'royal-gold', name: 'Royal Gold', className: 'card-back-royal-gold', swatch: '#1e3a8a' },
  { id: 'crimson-ornate', name: 'Crimson Ornate', className: 'card-back-crimson-ornate', swatch: '#7f1d1d' },
  { id: 'midnight-geo', name: 'Midnight Geo', className: 'card-back-midnight-geo', swatch: '#0f172a' },
];

const LIGHT_SUIT_COLORS = {
  hearts: 'text-rose-600',
  diamonds: 'text-rose-600',
  clubs: 'text-slate-900',
  spades: 'text-slate-900',
};

function formatTimer(seconds) {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function TableControlsBar({
  ruleset = 'sequence',
  roundNumber = 1,
  maxRounds = null,
  targetScore = null,
  wildCard = null,
  turnNumber = 1,
  turnTimeLeft = null,
  turnTimerSec = 0,
  isMyTurn = false,
  soundMuted = false,
  onToggleMute,
  themeId = 'emerald',
  cardBackId = 'royal-gold',
  onChangeTheme,
  onChangeCardBack,
  themes = DEFAULT_THEMES,
  cardBacks = DEFAULT_CARD_BACKS,
  onOpenRules,
  onOpenLogs,
  unreadLogsCount = 0,
  onOpenShortcuts,
  onOpenStats,
  onRequestLeave,
  onBackToHub,
  connectionStatus = null,
  roomCode = null,
  pingMs = null,
}) {
  const [themePopoverOpen, setThemePopoverOpen] = useState(false);
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!themePopoverOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setThemePopoverOpen(false);
      }
    };

    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setThemePopoverOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [themePopoverOpen]);

  const themeList = Array.isArray(themes) && themes.length > 0 ? themes : DEFAULT_THEMES;
  const cardBackList = Array.isArray(cardBacks) && cardBacks.length > 0 ? cardBacks : DEFAULT_CARD_BACKS;

  const isRummy = ruleset === 'rummy_lite';
  const rulesetLabel = isRummy ? 'Rummy Lite' : 'Royal Sequence';
  const hasTimer = turnTimerSec > 0 && typeof turnTimeLeft === 'number';
  const timerPct = hasTimer
    ? Math.max(0, Math.min(100, (turnTimeLeft / turnTimerSec) * 100))
    : 0;
  const isTimerUrgent = hasTimer && turnTimeLeft <= 5;
  const isTimerWarn = hasTimer && turnTimeLeft > 5 && turnTimeLeft <= 10;

  const showConnection = Boolean(roomCode || (connectionStatus && connectionStatus !== 'disconnected'));
  const connDotClass =
    connectionStatus === 'connected'
      ? 'bg-emerald-400'
      : connectionStatus === 'reconnecting' || connectionStatus === 'connecting' || connectionStatus === 'waiting'
        ? 'bg-amber-400 animate-pulse'
        : 'bg-rose-500';

  const roundBadge = maxRounds && maxRounds > 1
    ? `Rd ${roundNumber}/${maxRounds}`
    : targetScore
      ? `Rd ${roundNumber} · ${targetScore}pt`
      : roundNumber > 1
        ? `Rd ${roundNumber}`
        : null;

  return (
    <header className="relative z-30 luxury-glass rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 px-2 py-1.5 sm:px-3.5 sm:py-2.5">
        {/* Left: Back to Hub, Brand, Ruleset, Round/Turn, Wild Card, Connection */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
          {onBackToHub && (
            <button
              type="button"
              onClick={onBackToHub}
              aria-label="Back to Casual Games Hub"
              title="Back to Casual Games Hub"
              className="min-h-[34px] sm:min-h-[36px] px-2 sm:px-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-slate-100 text-[11px] sm:text-xs font-bold flex items-center gap-1 transition cursor-pointer shrink-0"
            >
              <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M15 19l-7-7 7-7" />
              </svg>
              <span>Hub</span>
            </button>
          )}
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              aria-hidden="true"
              className="w-6 h-6 rounded-lg bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 text-slate-950 font-black text-xs flex items-center justify-center shadow ring-1 ring-amber-200/60"
            >
              ♠
            </span>
            <h1 className="hidden md:block font-regal font-extrabold text-xs md:text-sm tracking-[0.14em] text-gold-metallic whitespace-nowrap">
              CARD CLASH
            </h1>
          </div>

          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${
              isRummy
                ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
            }`}
          >
            {rulesetLabel}
          </span>

          {roundBadge && (
            <span className="px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-slate-200 text-[11px] font-semibold whitespace-nowrap">
              {roundBadge}
            </span>
          )}

          <span className="hidden md:inline-flex px-2 py-0.5 rounded-full bg-slate-900/90 border border-slate-800 text-slate-300 text-[11px] font-mono font-semibold whitespace-nowrap">
            Turn {turnNumber}
          </span>

          {/* Active Cut-Card Wild Mini Badge */}
          {wildCard && (
            <div
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/50"
              title={`Wild Joker Cut Card: all ${wildCard.rank}s act as wildcards`}
            >
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                ★ Wild
              </span>
              <span
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-amber-300 text-[11px] font-black leading-none shadow-sm ${
                  wildCard.isJoker
                    ? 'text-amber-800'
                    : LIGHT_SUIT_COLORS[wildCard.suit] || 'text-slate-900'
                }`}
              >
                {wildCard.isJoker ? 'JK' : `${wildCard.rank}${SUIT_SYMBOLS[wildCard.suit] || ''}`}
              </span>
            </div>
          )}

          {/* PvP Connection & Room Code Pill */}
          {showConnection && (
            <div
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[11px] text-slate-200"
              title={`Connection: ${connectionStatus || 'online'}${pingMs != null ? ` (${pingMs}ms)` : ''}`}
            >
              <span className={`w-2 h-2 rounded-full ${connDotClass}`} aria-hidden="true" />
              {roomCode && <span className="font-mono font-bold text-amber-300">{roomCode}</span>}
              {pingMs != null && (
                <span className="hidden lg:inline text-[10px] text-slate-400 font-mono">
                  {pingMs}ms
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right: Timer, Audio, Theme Switcher, Stats, Shortcuts, Rules, Logs, Leave */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          {/* Turn Countdown Pill */}
          {hasTimer && (
            <div
              aria-label={`Turn timer: ${Math.ceil(turnTimeLeft)} seconds left`}
              className={`px-2 py-1 min-h-[34px] rounded-lg border font-mono text-xs font-black flex items-center gap-1.5 ${
                isTimerUrgent
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200 animate-pulse'
                  : isTimerWarn
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                    : isMyTurn
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{formatTimer(turnTimeLeft)}</span>
            </div>
          )}

          {/* Mute Toggle */}
          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={soundMuted}
              aria-label={soundMuted ? 'Unmute sound effects' : 'Mute sound effects'}
              title={soundMuted ? 'Unmute Sound' : 'Mute Sound'}
              className={`min-w-[34px] min-h-[34px] sm:min-w-[36px] sm:min-h-[36px] px-2 rounded-lg border flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                soundMuted
                  ? 'bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800'
                  : 'bg-slate-800/90 border-slate-600 text-emerald-300 hover:bg-slate-700'
              }`}
            >
              {soundMuted ? (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                </svg>
              )}
            </button>
          )}

          {/* Theme & Card Back Popover */}
          {(onChangeTheme || onChangeCardBack) && (
            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setThemePopoverOpen((open) => !open)}
                aria-expanded={themePopoverOpen}
                aria-haspopup="dialog"
                aria-controls="table-theme-popover"
                aria-label="Customize table theme and card back"
                title="Table Theme & Card Back"
                className={`min-w-[34px] min-h-[34px] sm:min-w-[36px] sm:min-h-[36px] px-2 rounded-lg border flex items-center gap-1.5 text-xs font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  themePopoverOpen
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-slate-800/90 hover:bg-slate-700 border-slate-600 text-slate-200'
                }`}
              >
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                </svg>
                <span className="hidden lg:inline">Theme</span>
              </button>

              {themePopoverOpen && (
                <div
                  id="table-theme-popover"
                  role="dialog"
                  aria-label="Table Theme and Card Back Selector"
                  className="absolute right-0 top-full mt-2 w-64 sm:w-72 max-w-[calc(100vw-1.5rem)] bg-slate-900/98 backdrop-blur-xl border border-slate-700 rounded-2xl shadow-2xl p-3.5 z-50 space-y-3.5 animate-fade-in"
                >
                  {onChangeTheme && (
                    <div>
                      <p className="text-[11px] font-black uppercase tracking-wider text-slate-300 mb-2">
                        Table Felt
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {themeList.map((t) => {
                          const active = themeId === t.id;
                          const swatchColor = t.swatch || t.feltCenter || t.previewColor || '#0f5132';
                          return (
                            <button
                              type="button"
                              key={t.id}
                              onClick={() => onChangeTheme(t.id)}
                              aria-pressed={active}
                              className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left text-xs font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                active
                                  ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                                  : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className="w-4 h-4 rounded-full border border-white/30 shrink-0 shadow-inner"
                                style={{ backgroundColor: swatchColor }}
                              />
                              <span className="truncate">{t.name || t.label || t.id}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {onChangeCardBack && (
                    <div>
                      <p className="text-[11px] font-black uppercase tracking-wider text-slate-300 mb-2">
                        Card Back
                      </p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {cardBackList.map((b) => {
                          const active = cardBackId === b.id;
                          return (
                            <button
                              type="button"
                              key={b.id}
                              onClick={() => onChangeCardBack(b.id)}
                              aria-pressed={active}
                              className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border text-[11px] font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                active
                                  ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                                  : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`w-7 h-10 rounded-md border border-white/80 shadow ${b.className || `card-back-${b.id}`}`}
                                style={!b.className && b.swatch ? { backgroundColor: b.swatch } : undefined}
                              />
                              <span className="truncate w-full text-center">
                                {(b.name || b.label || b.id).split(' ')[0]}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Stats */}
          {onOpenStats && (
            <button
              type="button"
              onClick={onOpenStats}
              aria-label="Open player statistics"
              title="Statistics"
              className="min-w-[34px] min-h-[34px] sm:min-w-[36px] sm:min-h-[36px] px-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              <span className="hidden xl:inline">Stats</span>
            </button>
          )}

          {/* Keyboard Shortcuts */}
          {onOpenShortcuts && (
            <button
              type="button"
              onClick={onOpenShortcuts}
              aria-label="Open keyboard shortcuts"
              title="Keyboard Shortcuts (?)"
              className="hidden sm:inline-flex min-w-[34px] min-h-[34px] sm:min-w-[36px] sm:min-h-[36px] px-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-mono font-bold items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              ?
            </button>
          )}

          {/* Rules */}
          {onOpenRules && (
            <button
              type="button"
              onClick={onOpenRules}
              className="min-h-[34px] sm:min-h-[36px] px-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[11px] sm:text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              Rules
            </button>
          )}

          {/* Logs */}
          {onOpenLogs && (
            <button
              type="button"
              onClick={onOpenLogs}
              aria-label={unreadLogsCount > 0 ? `Open game logs (${unreadLogsCount} unread)` : 'Open game logs'}
              className="relative min-h-[34px] sm:min-h-[36px] px-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[11px] sm:text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              Logs
              {unreadLogsCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center shadow">
                  {unreadLogsCount > 9 ? '9+' : unreadLogsCount}
                </span>
              )}
            </button>
          )}

          {/* Leave / Quit */}
          {onRequestLeave && (
            <button
              type="button"
              onClick={onRequestLeave}
              className="min-h-[34px] sm:min-h-[36px] px-2.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 text-[11px] sm:text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              Quit
            </button>
          )}
        </div>
      </div>

      {/* Live Turn Countdown Progress Bar */}
      {hasTimer && (
        <div
          aria-hidden="true"
          className="h-1 w-full bg-slate-900/90 overflow-hidden rounded-b-xl"
        >
          <div
            className={`h-full transition-all duration-300 ${
              isTimerUrgent
                ? 'bg-rose-500'
                : isTimerWarn
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
            }`}
            style={{ width: `${timerPct}%` }}
          />
        </div>
      )}
    </header>
  );
}
