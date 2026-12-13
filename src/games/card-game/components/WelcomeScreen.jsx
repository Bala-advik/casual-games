import { useEffect, useId, useRef, useState } from 'react';

const DEFAULT_THEMES = [
  { id: 'emerald', name: 'Emerald', swatch: '#0d5c3d', accent: '#f59e0b' },
  { id: 'royal-navy', name: 'Royal Navy', swatch: '#13315c', accent: '#38bdf8' },
  { id: 'crimson-velvet', name: 'Crimson', swatch: '#6e1423', accent: '#fbbf24' },
  { id: 'obsidian-gold', name: 'Obsidian', swatch: '#1c1f26', accent: '#eab308' },
];

const DEFAULT_CARD_BACKS = [
  { id: 'royal-gold', name: 'Royal Gold', swatch: 'linear-gradient(135deg, #1e3a8a, #f59e0b)' },
  { id: 'crimson-ornate', name: 'Crimson Ornate', swatch: 'linear-gradient(135deg, #7f1d1d, #fbbf24)' },
  { id: 'midnight-geo', name: 'Midnight Geo', swatch: 'linear-gradient(135deg, #0f172a, #38bdf8)' },
];

const GAME_MODES = [
  {
    id: 'sequence',
    title: 'Royal Sequence',
    badge: '13 Cards · A–K',
    tagline: 'Collect every rank from Ace through King in any suits.',
    highlight: 'Fast-paced · 108-card double deck with Jokers',
    cards: [
      { rank: 'A', suit: '♠', color: 'text-slate-900', rot: '-rotate-12 -translate-y-0.5' },
      { rank: '★', suit: 'JK', color: 'text-amber-600', rot: 'rotate-0 -translate-y-1.5' },
      { rank: 'K', suit: '♥', color: 'text-rose-600', rot: 'rotate-12 -translate-y-0.5' },
    ],
    activeRing:
      'border-amber-300/80 bg-gradient-to-br from-emerald-950/95 via-[#07261c]/95 to-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_0_32px_rgba(16,185,129,0.28),0_12px_28px_rgba(0,0,0,0.55)]',
    glowStyle: 'radial-gradient(circle at 82% 24%, rgba(52, 211, 153, 0.24), transparent 62%)',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45',
    checkClass: 'bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950',
  },
  {
    id: 'rummy_lite',
    title: 'Rummy Lite',
    badge: '10 Cards · 4:3:3',
    tagline: 'Build 4:3:3 melds with at least one Pure Run to declare.',
    highlight: 'Tactical · Runs, Sets & Deadwood scoring',
    cards: [
      { rank: '7', suit: '♦', color: 'text-rose-600', rot: '-rotate-10 -translate-y-0.5' },
      { rank: '8', suit: '♦', color: 'text-rose-600', rot: 'rotate-0 -translate-y-1.5' },
      { rank: '9', suit: '♦', color: 'text-rose-600', rot: 'rotate-10 -translate-y-0.5' },
    ],
    activeRing:
      'border-amber-300/80 bg-gradient-to-br from-indigo-950/95 via-[#111538]/95 to-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_0_32px_rgba(99,102,241,0.32),0_12px_28px_rgba(0,0,0,0.55)]',
    glowStyle: 'radial-gradient(circle at 82% 24%, rgba(129, 140, 248, 0.26), transparent 62%)',
    badgeClass: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/45',
    checkClass: 'bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950',
  },
];

const DIFFICULTY_OPTIONS = [
  { id: 'easy', label: 'Easy' },
  { id: 'normal', label: 'Normal' },
  { id: 'hard', label: 'Hard' },
];

const MATCH_FORMAT_OPTIONS = [
  { id: 'single', label: 'Single Round', maxRounds: 1, targetScore: null },
  { id: 'first_to_100', label: 'First to 100', maxRounds: null, targetScore: 100 },
  { id: 'best_of_3', label: 'Best of 3', maxRounds: 3, targetScore: null },
];

const TURN_TIMER_OPTIONS = [
  { value: 0, label: 'Off' },
  { value: 30, label: '30s' },
  { value: 45, label: '45s' },
  { value: 60, label: '60s' },
];

function sanitizeRoomInput(raw) {
  return String(raw || '')
    .trim()
    .replace(/^cardclash-/i, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6);
}

function normalizeRulesetId(val) {
  return val === 'rummy_lite' ? 'rummy_lite' : 'sequence';
}

function getInitialUrlRoom() {
  try {
    const params = new URLSearchParams(window.location.search);
    return sanitizeRoomInput(params.get('room') || '');
  } catch {
    return '';
  }
}

export default function WelcomeScreen({
  onBackToHub,
  onStartPc,
  onCreatePvp,
  onJoinPvp,
  onStartPvpGame,
  onLeaveLobby,
  onFillWithBots,
  onOpenStats,
  onOpenRules,
  onOpenShortcuts,
  connectionState = 'disconnected',
  connectionStatus,
  roomCode = '',
  myRole = 'none',
  lobbyPlayers = [],
  lobbySettings = null,
  connectedGuests = 0,
  expectedGuests = 1,
  lobbyError = null,
  onClearError,
  initialPlayerName = '',
  initialSettings = {},
  stats = null,
  themeId = 'emerald',
  cardBackId = 'royal-gold',
  onChangeTheme,
  onChangeCardBack,
  themes = DEFAULT_THEMES,
  cardBacks = DEFAULT_CARD_BACKS,
}) {
  const nameInputId = useId();
  const roomInputId = useId();
  const wildToggleId = useId();

  const initialUrlRoom = getInitialUrlRoom();
  const effectiveConnState = connectionStatus || connectionState || 'disconnected';

  const [playerName, setPlayerName] = useState(initialPlayerName || '');
  const [selectedRuleset, setSelectedRuleset] = useState(() =>
    normalizeRulesetId(initialSettings?.ruleset)
  );
  const [numPlayers, setNumPlayers] = useState(() =>
    [2, 3, 4].includes(initialSettings?.numPlayers) ? initialSettings.numPlayers : 2
  );
  const [difficulty, setDifficulty] = useState(() =>
    ['easy', 'normal', 'hard'].includes(initialSettings?.difficulty)
      ? initialSettings.difficulty
      : 'normal'
  );
  const [matchFormat, setMatchFormat] = useState(() =>
    MATCH_FORMAT_OPTIONS.some((m) => m.id === initialSettings?.matchFormat)
      ? initialSettings.matchFormat
      : 'single'
  );
  const [wildJokerEnabled, setWildJokerEnabled] = useState(() =>
    Boolean(initialSettings?.wildJokerEnabled)
  );
  const [turnTimerSec, setTurnTimerSec] = useState(() =>
    TURN_TIMER_OPTIONS.some((t) => t.value === initialSettings?.turnTimerSec)
      ? initialSettings.turnTimerSec
      : 0
  );

  // Clean 2-tab top-level play mode: 'solo' vs 'online'
  const [playTab, setPlayTab] = useState(() => (initialUrlRoom ? 'online' : 'solo'));
  const [mpSubTab, setMpSubTab] = useState(() => (initialUrlRoom ? 'join' : 'host'));
  const [joinCode, setJoinCode] = useState(() => initialUrlRoom);
  const [showCustomize, setShowCustomize] = useState(false);

  const [copiedType, setCopiedType] = useState(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('room')) {
        window.history.replaceState(
          {},
          document.title,
          `${window.location.pathname}${window.location.hash || ''}`
        );
      }
    } catch {
      // ignore history errors in restricted environments
    }
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const currentMode = GAME_MODES.find((m) => m.id === selectedRuleset) || GAME_MODES[0];
  const lobbyRuleset = lobbySettings?.ruleset
    ? normalizeRulesetId(lobbySettings.ruleset)
    : selectedRuleset;
  const lobbyMode = GAME_MODES.find((m) => m.id === lobbyRuleset) || currentMode;
  const currentFormat =
    MATCH_FORMAT_OPTIONS.find((m) => m.id === matchFormat) || MATCH_FORMAT_OPTIONS[0];
  const winsCount = Number(stats?.gamesWon ?? 0);

  const themeList = Array.isArray(themes) && themes.length > 0 ? themes : DEFAULT_THEMES;
  const cardBackList = Array.isArray(cardBacks) && cardBacks.length > 0 ? cardBacks : DEFAULT_CARD_BACKS;
  const activeTheme = themeList.find((t) => t.id === themeId) || themeList[0];
  const activeCardBack = cardBackList.find((b) => b.id === cardBackId) || cardBackList[0];

  const buildMatchConfig = () => ({
    numPlayers,
    ruleset: selectedRuleset,
    playerName: playerName.trim(),
    difficulty,
    matchFormat: currentFormat.id,
    maxRounds: currentFormat.maxRounds,
    targetScore: currentFormat.targetScore,
    wildJokerEnabled,
    turnTimerSec,
  });

  const handleCopy = (text, kind) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedType(kind);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedType(null), 2000);
  };

  const handleJoinSubmit = (e) => {
    e.preventDefault();
    const cleaned = sanitizeRoomInput(joinCode);
    if (cleaned.length >= 4) {
      onJoinPvp?.({ roomCode: cleaned, playerName: playerName.trim() });
    }
  };

  const errorMessage =
    typeof lobbyError === 'string' ? lobbyError : lobbyError?.message || null;

  const configuredLobbySeats = Number(lobbySettings?.numPlayers);
  const expectedSeats =
    Number.isInteger(configuredLobbySeats) && configuredLobbySeats >= 2
      ? configuredLobbySeats
      : Number(expectedGuests) >= 1
        ? Number(expectedGuests) + 1
        : numPlayers;
  const totalSlots = Math.max(2, expectedSeats, lobbyPlayers.length);

  const rosterSlots = Array.from({ length: totalSlots }, (_, idx) => {
    if (lobbyPlayers.length > 0) {
      return lobbyPlayers[idx] || null;
    }
    if (idx === 0) {
      return {
        id: 'p1',
        name: playerName.trim() || 'Host',
        isHost: true,
        isBot: false,
        connected: true,
      };
    }
    if (idx <= connectedGuests) {
      return {
        id: `p${idx + 1}`,
        name: `Player ${idx + 1}`,
        isHost: false,
        isBot: false,
        connected: true,
      };
    }
    return null;
  });

  const filledSeats = rosterSlots.filter(Boolean).length;
  const emptySeats = Math.max(0, totalSlots - filledSeats);
  const isHostInLobby = myRole === 'host' || (myRole === 'none' && Boolean(onStartPvpGame));
  const isInLobby = effectiveConnState === 'waiting' || effectiveConnState === 'connected';
  const isConnecting = effectiveConnState === 'connecting';

  const summaryParts = [
    currentFormat.label,
    wildJokerEnabled ? '★ Wild Cut' : null,
    turnTimerSec > 0 ? `${turnTimerSec}s Timer` : 'No Timer',
    activeTheme?.shortName || activeTheme?.name,
  ].filter(Boolean);

  return (
    <div className="flex-1 flex flex-col relative z-10 overflow-y-auto custom-scroll">
      {/* Ambient Luxury Felt-Tinted Backdrop */}
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background:
            'radial-gradient(ellipse 72% 48% at 50% -4%, var(--table-spotlight, rgba(52, 211, 153, 0.24)), transparent 64%), radial-gradient(ellipse 46% 36% at 88% 12%, rgba(245, 197, 99, 0.1), transparent 60%), radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--felt-mid, #0a3b29) 48%, #020617), #030712 80%)',
        }}
        aria-hidden="true"
      />

      {/* Clean Top Navigation Bar */}
      <header className="relative z-10 w-full max-w-4xl mx-auto px-3.5 sm:px-6 pt-3.5 sm:pt-5 pb-2 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {onBackToHub && (
            <button
              type="button"
              onClick={onBackToHub}
              className="min-h-[38px] px-3 py-1.5 rounded-xl luxury-glass hover:border-amber-300/45 text-slate-100 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
            >
              <svg className="w-4 h-4 shrink-0 text-amber-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M15 19l-7-7 7-7" />
              </svg>
              <span>Hub</span>
            </button>
          )}

          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 text-slate-950 text-lg font-black shadow-[0_4px_16px_rgba(245,197,99,0.4)] ring-1 ring-amber-200/70 shrink-0"
              aria-hidden="true"
            >
              ♠
            </span>
            <div className="min-w-0">
              <h1 className="font-regal text-lg sm:text-2xl font-extrabold tracking-[0.12em] text-gold-metallic leading-none truncate">
                CARD CLASH
              </h1>
              <p className="text-[11px] text-amber-200/70 tracking-wider uppercase font-semibold leading-tight hidden sm:block mt-0.5">
                Royal Salon &amp; Rummy Lounge
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {onOpenStats && (
            <button
              type="button"
              onClick={onOpenStats}
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl luxury-glass hover:border-amber-300/45 text-slate-100 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
            >
              <span aria-hidden="true">🏆</span>
              <span className="hidden xs:inline sm:inline">Stats</span>
              <span
                className="px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/45 font-mono text-[10px] font-bold"
                aria-label={`${winsCount} lifetime wins`}
              >
                {winsCount}W
              </span>
            </button>
          )}
          {onOpenRules && (
            <button
              type="button"
              onClick={() => onOpenRules(selectedRuleset)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl luxury-glass hover:border-amber-300/45 text-slate-100 font-bold text-xs transition cursor-pointer"
            >
              Rules
            </button>
          )}
          {onOpenShortcuts && (
            <button
              type="button"
              onClick={onOpenShortcuts}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              className="hidden sm:inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl luxury-glass hover:border-amber-300/45 text-amber-200/90 font-mono font-bold text-xs transition cursor-pointer"
            >
              ?
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 w-full max-w-4xl mx-auto px-3.5 sm:px-6 py-3 sm:py-5 flex flex-col justify-center gap-4 sm:gap-5">
        {/* Structured Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-rose-950/75 border border-rose-500/50 text-rose-100 text-xs sm:text-sm backdrop-blur-md shadow-lg"
          >
            <div className="flex items-start gap-2.5">
              <span className="text-base shrink-0" aria-hidden="true">⚠️</span>
              <span>{errorMessage}</span>
            </div>
            {onClearError && (
              <button
                type="button"
                onClick={onClearError}
                aria-label="Dismiss error"
                className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg hover:bg-rose-900/60 text-rose-200 cursor-pointer shrink-0"
              >
                ✕
              </button>
            )}
          </div>
        )}

        {/* Connecting State */}
        {isConnecting && (
          <section className="max-w-lg mx-auto w-full py-10 px-6 space-y-5 bg-slate-900/90 backdrop-blur-xl rounded-3xl border border-white/10 shadow-2xl text-center">
            <svg
              className="animate-spin h-10 w-10 text-sky-400 mx-auto"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <div className="space-y-1">
              <h2 className="text-base font-black text-sky-300 tracking-wide">
                Connecting to Multiplayer Room...
              </h2>
              <p className="text-xs text-slate-400">
                Establishing peer-to-peer table link
              </p>
            </div>
            {onLeaveLobby && (
              <button
                type="button"
                onClick={onLeaveLobby}
                className="min-h-[44px] px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 transition cursor-pointer text-sm"
              >
                Cancel
              </button>
            )}
          </section>
        )}

        {/* Active Online Waiting Lobby */}
        {isInLobby && (
          <section className="max-w-2xl mx-auto w-full p-5 sm:p-6 space-y-5 bg-slate-900/92 backdrop-blur-xl rounded-3xl border border-white/10 shadow-2xl text-left">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <span className="flex h-3 w-3 relative shrink-0" aria-hidden="true">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-emerald-300 tracking-wide uppercase">
                    {isHostInLobby ? 'Hosting Private Table' : 'Joined Online Table'}
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {lobbyMode.title} · {filledSeats}/{totalSlots} seats ready
                    {lobbySettings?.wildJokerEnabled || lobbySettings?.wildJoker ? ' · ★ Wild' : ''}
                    {Number(lobbySettings?.turnTimerSec) > 0 ? ` · ${lobbySettings.turnTimerSec}s Timer` : ''}
                  </p>
                </div>
              </div>

              {roomCode && (
                <div className="flex items-center gap-2 bg-slate-950/90 px-3.5 py-2 rounded-xl border border-amber-400/35">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Room</span>
                  <span className="font-mono font-black text-base text-amber-300 tracking-[0.2em] select-all">
                    {roomCode}
                  </span>
                </div>
              )}
            </div>

            {roomCode && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleCopy(roomCode, 'code')}
                  className={`min-h-[44px] px-4 py-2 rounded-xl font-bold text-xs sm:text-sm border transition cursor-pointer ${
                    copiedType === 'code'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-slate-800/90 hover:bg-slate-700 border-slate-700 text-slate-100'
                  }`}
                >
                  {copiedType === 'code' ? '✓ Room Code Copied' : `Copy Code (${roomCode})`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const link = `${window.location.origin}${window.location.pathname}?room=${roomCode}${window.location.hash || '#cards'}`;
                    handleCopy(link, 'link');
                  }}
                  className={`min-h-[44px] px-4 py-2 rounded-xl font-bold text-xs sm:text-sm border transition cursor-pointer ${
                    copiedType === 'link'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/40 text-emerald-200'
                  }`}
                >
                  {copiedType === 'link' ? '✓ Invite Link Copied' : 'Copy Invite Link'}
                </button>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Table Seats
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {rosterSlots.map((slot, idx) =>
                  slot ? (
                    <div
                      key={slot.id || `seat-${idx}`}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-800"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span aria-hidden="true">{slot.isBot ? '🤖' : '🧑'}</span>
                        <span className="text-xs sm:text-sm font-bold text-slate-100 truncate">
                          {slot.name}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                          slot.isHost
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                            : slot.isBot
                              ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
                              : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        }`}
                      >
                        {slot.isHost ? 'Host' : slot.isBot ? 'AI Bot' : 'Ready'}
                      </span>
                    </div>
                  ) : (
                    <div
                      key={`empty-${idx}`}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-950/40 border border-dashed border-slate-700/80 text-slate-400"
                    >
                      <span className="text-xs">Seat {idx + 1} — Open</span>
                      <span className="text-[11px] font-mono text-slate-500">Waiting...</span>
                    </div>
                  )
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              {isHostInLobby && emptySeats > 0 && onFillWithBots && (
                <button
                  type="button"
                  onClick={onFillWithBots}
                  className="min-h-[44px] flex-1 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-indigo-200 font-bold rounded-xl border border-indigo-500/40 transition cursor-pointer text-xs sm:text-sm"
                >
                  🤖 Fill with AI ({emptySeats})
                </button>
              )}

              {isHostInLobby && onStartPvpGame && (
                <button
                  type="button"
                  onClick={onStartPvpGame}
                  disabled={emptySeats > 0}
                  className="min-h-[44px] flex-1 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:border disabled:border-slate-700 text-slate-950 font-black rounded-xl transition cursor-pointer disabled:cursor-not-allowed text-sm"
                >
                  {emptySeats > 0 ? `Waiting for ${emptySeats} more...` : 'Deal Cards & Start'}
                </button>
              )}

              {onLeaveLobby && (
                <button
                  type="button"
                  onClick={onLeaveLobby}
                  className="min-h-[44px] px-5 py-2.5 bg-rose-950/50 hover:bg-rose-900/60 text-rose-200 font-bold rounded-xl border border-rose-500/40 transition cursor-pointer text-xs sm:text-sm"
                >
                  Leave Lobby
                </button>
              )}
            </div>
          </section>
        )}

        {/* Main Game Picker & Clean Lobby Setup */}
        {!isConnecting && !isInLobby && (
          <>
            {/* Step 1: Game Picker Hero Cards */}
            <section aria-label="Choose Card Game" className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="font-regal text-xs font-bold uppercase tracking-[0.2em] text-amber-200/85">
                  I · Choose Your Table
                </h2>
                <button
                  type="button"
                  onClick={() => onOpenRules?.(selectedRuleset)}
                  className="text-xs font-semibold text-amber-300 hover:text-amber-200 transition cursor-pointer"
                >
                  How to play {currentMode.title} →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4" role="radiogroup" aria-label="Card game mode">
                {GAME_MODES.map((mode) => {
                  const isSelected = selectedRuleset === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelectedRuleset(mode.id)}
                      className={`group relative rounded-3xl border p-4 sm:p-5 text-left transition-all duration-200 cursor-pointer flex items-center justify-between gap-4 overflow-hidden ${
                        isSelected
                          ? mode.activeRing
                          : 'border-white/10 bg-slate-950/75 hover:bg-slate-900/90 hover:border-amber-300/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      }`}
                    >
                      {/* Jewel-Toned Inner Radial Glow */}
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
                          isSelected ? 'opacity-100' : 'opacity-35 group-hover:opacity-65'
                        }`}
                        style={{ background: mode.glowStyle }}
                      />

                      <div className="space-y-2 min-w-0 flex-1 z-10">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-display font-bold text-xl sm:text-2xl tracking-tight ${
                              isSelected ? 'text-gold-metallic' : 'text-slate-100'
                            }`}
                          >
                            {mode.title}
                          </span>
                          <span className={`font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${mode.badgeClass}`}>
                            {mode.badge}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-200/95 leading-snug">
                          {mode.tagline}
                        </p>
                        <p className="text-[11px] text-amber-200/65 font-medium tracking-wide">
                          {mode.highlight}
                        </p>
                      </div>

                      {/* Mini Playing Card Fan Motif */}
                      <div className="relative flex items-center justify-center w-16 h-16 shrink-0 z-10" aria-hidden="true">
                        <div className="flex items-center -space-x-3">
                          {mode.cards.map((c, idx) => (
                            <div
                              key={`${mode.id}-${idx}`}
                              className={`w-8 h-11 rounded-lg bg-gradient-to-b from-white to-slate-100 border border-slate-200/90 shadow-[0_6px_14px_rgba(0,0,0,0.55)] flex flex-col items-center justify-center leading-none transition-transform duration-300 group-hover:scale-105 ${c.rot}`}
                            >
                              <span className={`text-[10px] font-black ${c.color}`}>{c.rank}</span>
                              <span className={`text-[10px] font-bold ${c.color}`}>{c.suit}</span>
                            </div>
                          ))}
                        </div>
                        {isSelected && (
                          <span
                            className={`absolute -top-1 -right-1 w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center shadow-md ring-2 ring-slate-950 ${mode.checkClass}`}
                          >
                            ✓
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 2: Unified Clean Lobby Card (Solo vs AI | Online Multiplayer) */}
            <section
              aria-label="Match Setup"
              className="luxury-glass rounded-3xl p-4 sm:p-6 space-y-4 sm:space-y-5"
            >
              {/* Play Mode Segmented Switcher */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/10">
                <div
                  className="inline-flex p-1 rounded-2xl bg-slate-950/90 border border-white/10 w-full sm:w-auto"
                  role="tablist"
                  aria-label="Play Mode"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={playTab === 'solo'}
                    onClick={() => setPlayTab('solo')}
                    className={`flex-1 sm:flex-initial min-h-[40px] px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer ${
                      playTab === 'solo'
                        ? 'bg-emerald-500 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Solo vs AI
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={playTab === 'online'}
                    onClick={() => setPlayTab('online')}
                    className={`flex-1 sm:flex-initial min-h-[40px] px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer ${
                      playTab === 'online'
                        ? 'bg-sky-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Online Multiplayer
                  </button>
                </div>

                {/* Live Theme & Rules Summary Toggle */}
                <button
                  type="button"
                  onClick={() => setShowCustomize((open) => !open)}
                  aria-expanded={showCustomize}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-between sm:justify-center gap-2 transition cursor-pointer ${
                    showCustomize
                      ? 'bg-amber-500/15 border-amber-400/70 text-amber-200'
                      : 'bg-slate-950/70 border-white/10 text-slate-300 hover:bg-slate-800/80'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <span
                      className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                      style={{ background: activeTheme?.swatch || '#0d5c3d' }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{summaryParts.join(' · ')}</span>
                  </span>
                  <span className="text-[10px] text-amber-300 shrink-0">
                    {showCustomize ? 'Hide ▲' : 'Options ▼'}
                  </span>
                </button>
              </div>

              {/* Solo vs AI Setup */}
              {playTab === 'solo' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Name */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor={nameInputId}
                        className="block text-[11px] font-bold uppercase tracking-wider text-slate-400"
                      >
                        Your Name
                      </label>
                      <input
                        id={nameInputId}
                        type="text"
                        placeholder="Player 1"
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        maxLength={16}
                        className="w-full min-h-[42px] bg-slate-950/85 border border-slate-700/90 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-400 transition"
                      />
                    </div>

                    {/* Players */}
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Table Size
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[2, 3, 4].map((num) => (
                          <button
                            key={num}
                            type="button"
                            aria-pressed={numPlayers === num}
                            onClick={() => setNumPlayers(num)}
                            className={`min-h-[42px] rounded-xl font-black text-xs sm:text-sm transition cursor-pointer border ${
                              numPlayers === num
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm'
                                : 'bg-slate-950/85 text-slate-300 border-slate-700/90 hover:bg-slate-800'
                            }`}
                          >
                            {num}P
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* AI Difficulty */}
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        AI Difficulty
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {DIFFICULTY_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={difficulty === opt.id}
                            onClick={() => setDifficulty(opt.id)}
                            className={`min-h-[42px] rounded-xl font-bold text-xs transition cursor-pointer border ${
                              difficulty === opt.id
                                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
                                : 'bg-slate-950/85 text-slate-300 border-slate-700/90 hover:bg-slate-800'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Collapsible Rules & Table Style Drawer */}
                  {showCustomize && (
                    <div className="p-4 rounded-2xl bg-slate-950/75 border border-white/10 space-y-4 animate-fade-in">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Match Format
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {MATCH_FORMAT_OPTIONS.map((fmt) => (
                              <button
                                key={fmt.id}
                                type="button"
                                aria-pressed={matchFormat === fmt.id}
                                onClick={() => setMatchFormat(fmt.id)}
                                className={`min-h-[38px] px-1.5 rounded-xl font-bold text-[11px] transition cursor-pointer border ${
                                  matchFormat === fmt.id
                                    ? 'bg-indigo-500 text-white border-indigo-400'
                                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                                }`}
                              >
                                {fmt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Turn Timer
                          </span>
                          <div className="grid grid-cols-4 gap-1.5">
                            {TURN_TIMER_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                aria-pressed={turnTimerSec === opt.value}
                                onClick={() => setTurnTimerSec(opt.value)}
                                className={`min-h-[38px] rounded-xl font-bold text-xs transition cursor-pointer border ${
                                  turnTimerSec === opt.value
                                    ? 'bg-sky-400 text-slate-950 border-sky-300'
                                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
                        <div>
                          <label
                            htmlFor={wildToggleId}
                            className="block text-xs font-bold text-slate-100 cursor-pointer"
                          >
                            ★ Wild Joker Cut Card
                          </label>
                          <p className="text-[11px] text-slate-400">
                            A random cut rank acts as a wildcard for the round
                          </p>
                        </div>
                        <button
                          id={wildToggleId}
                          type="button"
                          role="switch"
                          aria-checked={wildJokerEnabled}
                          onClick={() => setWildJokerEnabled((prev) => !prev)}
                          className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition cursor-pointer ${
                            wildJokerEnabled
                              ? 'bg-amber-400 border-amber-300'
                              : 'bg-slate-800 border-slate-600'
                          }`}
                        >
                          <span
                            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                              wildJokerEnabled ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Table Felt & Card Back Pickers */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-3 border-t border-white/10">
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Table Felt
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {themeList.map((theme) => {
                              const active = themeId === theme.id;
                              return (
                                <button
                                  key={theme.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => onChangeTheme?.(theme.id)}
                                  className={`min-h-[34px] px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                                    active
                                      ? 'bg-slate-800 text-amber-300 border-amber-400'
                                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                                  }`}
                                >
                                  <span
                                    className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                                    style={{ background: theme.previewGradient || theme.swatch || '#0d5c3d' }}
                                    aria-hidden="true"
                                  />
                                  <span>{theme.shortName || theme.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Card Back ({activeCardBack?.shortName || activeCardBack?.name})
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {cardBackList.map((back) => {
                              const active = cardBackId === back.id;
                              return (
                                <button
                                  key={back.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => onChangeCardBack?.(back.id)}
                                  className={`min-h-[34px] px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                                    active
                                      ? 'bg-slate-800 text-amber-300 border-amber-400'
                                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                                  }`}
                                >
                                  <span
                                    className="w-3 h-4 rounded-xs border border-white/50 shrink-0"
                                    style={{ background: back.previewGradient || back.swatch || '#1e3a8a' }}
                                    aria-hidden="true"
                                  />
                                  <span>{back.shortName || back.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Primary Deal CTA */}
                  <button
                    type="button"
                    onClick={() => onStartPc?.(buildMatchConfig())}
                    className="luxury-cta w-full min-h-[54px] py-3.5 px-6 bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 text-slate-950 font-black rounded-2xl active:scale-[0.99] cursor-pointer text-sm sm:text-base tracking-wide flex items-center justify-center gap-2.5"
                  >
                    <span className="font-regal tracking-[0.08em] uppercase">Deal {currentMode.title}</span>
                    <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-slate-950/15">
                      vs {numPlayers - 1} {numPlayers - 1 === 1 ? 'Bot' : 'Bots'}
                    </span>
                  </button>
                </div>
              )}

              {/* Online Multiplayer Setup */}
              {playTab === 'online' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-300">
                      Peer-to-peer private rooms — no account needed.
                    </p>
                    <div
                      className="inline-flex rounded-xl bg-slate-950 p-1 border border-slate-800"
                      role="tablist"
                      aria-label="Host or Join room"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mpSubTab === 'host'}
                        onClick={() => setMpSubTab('host')}
                        className={`min-h-[34px] px-3.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          mpSubTab === 'host'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Host Room
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mpSubTab === 'join'}
                        onClick={() => setMpSubTab('join')}
                        className={`min-h-[34px] px-3.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          mpSubTab === 'join'
                            ? 'bg-sky-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Join Room
                      </button>
                    </div>
                  </div>

                  {mpSubTab === 'host' ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label
                            htmlFor={nameInputId}
                            className="block text-[11px] font-bold uppercase tracking-wider text-slate-400"
                          >
                            Your Name
                          </label>
                          <input
                            id={nameInputId}
                            type="text"
                            placeholder="Host"
                            value={playerName}
                            onChange={(e) => setPlayerName(e.target.value)}
                            maxLength={16}
                            className="w-full min-h-[42px] bg-slate-950/85 border border-slate-700/90 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-400 transition"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Seats ({numPlayers} Players)
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {[2, 3, 4].map((num) => (
                              <button
                                key={num}
                                type="button"
                                aria-pressed={numPlayers === num}
                                onClick={() => setNumPlayers(num)}
                                className={`min-h-[42px] rounded-xl font-black text-xs sm:text-sm transition cursor-pointer border ${
                                  numPlayers === num
                                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                                    : 'bg-slate-950/85 text-slate-300 border-slate-700/90 hover:bg-slate-800'
                                }`}
                              >
                                {num}P
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {showCustomize && (
                        <div className="p-4 rounded-2xl bg-slate-950/75 border border-white/10 space-y-3.5 animate-fade-in">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Match Format
                              </span>
                              <div className="grid grid-cols-3 gap-1.5">
                                {MATCH_FORMAT_OPTIONS.map((fmt) => (
                                  <button
                                    key={fmt.id}
                                    type="button"
                                    aria-pressed={matchFormat === fmt.id}
                                    onClick={() => setMatchFormat(fmt.id)}
                                    className={`min-h-[38px] px-1.5 rounded-xl font-bold text-[11px] transition cursor-pointer border ${
                                      matchFormat === fmt.id
                                        ? 'bg-indigo-500 text-white border-indigo-400'
                                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                                    }`}
                                  >
                                    {fmt.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Turn Timer
                              </span>
                              <div className="grid grid-cols-4 gap-1.5">
                                {TURN_TIMER_OPTIONS.map((opt) => (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    aria-pressed={turnTimerSec === opt.value}
                                    onClick={() => setTurnTimerSec(opt.value)}
                                    className={`min-h-[38px] rounded-xl font-bold text-xs transition cursor-pointer border ${
                                      turnTimerSec === opt.value
                                        ? 'bg-sky-400 text-slate-950 border-sky-300'
                                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-white/10">
                            <span className="text-xs font-bold text-slate-200">
                              ★ Wild Joker Cut Card
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={wildJokerEnabled}
                              onClick={() => setWildJokerEnabled((prev) => !prev)}
                              className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition cursor-pointer ${
                                wildJokerEnabled
                                  ? 'bg-amber-400 border-amber-300'
                                  : 'bg-slate-800 border-slate-600'
                              }`}
                            >
                              <span
                                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                                  wildJokerEnabled ? 'translate-x-6' : 'translate-x-1'
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => onCreatePvp?.(buildMatchConfig())}
                        className="w-full min-h-[50px] py-3 px-6 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black rounded-2xl shadow-lg transition cursor-pointer text-sm sm:text-base tracking-wide"
                      >
                        Create {currentMode.title} Lobby ({numPlayers}P)
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleJoinSubmit} className="space-y-3.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label
                            htmlFor={nameInputId}
                            className="block text-[11px] font-bold uppercase tracking-wider text-slate-400"
                          >
                            Your Name
                          </label>
                          <input
                            id={nameInputId}
                            type="text"
                            placeholder="Guest"
                            value={playerName}
                            onChange={(e) => setPlayerName(e.target.value)}
                            maxLength={16}
                            className="w-full min-h-[44px] bg-slate-950/85 border border-slate-700/90 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-sky-400 transition"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor={roomInputId}
                            className="block text-[11px] font-bold uppercase tracking-wider text-slate-400"
                          >
                            Room Code
                          </label>
                          <input
                            id={roomInputId}
                            type="text"
                            placeholder="E.G. K7M9PQ"
                            value={joinCode}
                            onChange={(e) => setJoinCode(sanitizeRoomInput(e.target.value))}
                            maxLength={16}
                            autoComplete="off"
                            spellCheck={false}
                            className="w-full min-h-[44px] bg-slate-950/85 border border-slate-700/90 text-amber-300 placeholder:text-slate-500 px-4 py-2 rounded-xl outline-none focus:border-sky-400 text-sm font-mono font-black text-center tracking-[0.25em] uppercase"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={sanitizeRoomInput(joinCode).length < 4}
                        className="w-full min-h-[50px] px-6 bg-sky-400 hover:bg-sky-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black rounded-2xl text-sm sm:text-base transition cursor-pointer disabled:cursor-not-allowed"
                      >
                        Join Online Room
                      </button>
                    </form>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
