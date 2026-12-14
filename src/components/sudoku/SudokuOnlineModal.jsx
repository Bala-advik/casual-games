import { useEffect, useState } from 'react';
import { formatTime } from '../../sudoku/storage';
import { DIFFICULTIES } from '../../sudoku/variants';
import { ModeBadgeIcon } from './SudokuControls';

const DUEL_MODES = [
  { id: 'classic', mode: 'classic', size: 9, label: 'Classic 9×9' },
  { id: 'irregular', mode: 'irregular', size: 9, label: 'Irregular 9×9' },
  { id: 'icebreaker', mode: 'icebreaker', size: 9, label: 'Ice Breaker' },
  { id: 'mini4', mode: 'mini', size: 4, label: 'Mini 4×4' },
  { id: 'mini6', mode: 'mini', size: 6, label: 'Mini 6×6' },
];

const DUEL_DIFFICULTIES = ['easy', 'medium', 'hard', 'expert'];

function getDuelModeKey(settings) {
  if (!settings) return 'classic';
  if (settings.mode === 'mini') {
    return settings.size === 6 ? 'mini6' : 'mini4';
  }
  return settings.mode || 'classic';
}

function getDuelModeLabel(settings) {
  const key = getDuelModeKey(settings);
  return DUEL_MODES.find((m) => m.id === key)?.label || 'Classic 9×9';
}

async function copyText(value) {
  if (!value) return false;
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = value;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    return true;
  } catch {
    return false;
  }
}

export function SudokuOnlineModal({
  isOpen,
  onClose,
  mp,
  prefillCode = '',
}) {
  if (!isOpen) return null;

  return (
    <SudokuOnlineDialog
      key={prefillCode || 'default'}
      onClose={onClose}
      mp={mp}
      prefillCode={prefillCode}
    />
  );
}

function SudokuOnlineDialog({ onClose, mp, prefillCode }) {
  const {
    role,
    status,
    roomCode,
    inviteUrl,
    opponentName,
    opponentConnected,
    pingMs,
    settings,
    error,
    hostRoom,
    joinRoom,
    updateSettings,
    startMatch,
    leaveRoom,
    clearError,
  } = mp;

  const [tab, setTab] = useState(() => (prefillCode ? 'join' : 'create'));
  const [nickname, setNickname] = useState(() => {
    try {
      return localStorage.getItem('sudoku_duel_name') || (prefillCode ? 'Player 2' : 'Player 1');
    } catch {
      return prefillCode ? 'Player 2' : 'Player 1';
    }
  });
  const [joinInput, setJoinInput] = useState(prefillCode || '');
  const [localSettings, setLocalSettings] = useState(() => ({
    mode: settings?.mode || 'classic',
    size: settings?.size || 9,
    difficulty: settings?.difficulty || 'easy',
  }));
  const [copiedField, setCopiedField] = useState(null); // 'code' | 'link' | null

  const isInRoom = status === 'hosting' || status === 'joining' || status === 'lobby';
  const activeSettings = isInRoom ? settings : localSettings;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const persistNickname = (val) => {
    setNickname(val);
    try {
      localStorage.setItem('sudoku_duel_name', val);
    } catch {
      // ignore storage errors
    }
  };

  const handleCopy = async (field, text) => {
    const ok = await copyText(text);
    if (ok) {
      setCopiedField(field);
      setTimeout(() => {
        setCopiedField((cur) => (cur === field ? null : cur));
      }, 1800);
    }
  };

  const handleSelectMode = (preset) => {
    if (isInRoom) {
      if (role === 'host') {
        updateSettings({ mode: preset.mode, size: preset.size });
      }
      return;
    }
    setLocalSettings((prev) => ({ ...prev, mode: preset.mode, size: preset.size }));
  };

  const handleSelectDifficulty = (diff) => {
    if (isInRoom) {
      if (role === 'host') {
        updateSettings({ difficulty: diff });
      }
      return;
    }
    setLocalSettings((prev) => ({ ...prev, difficulty: diff }));
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    clearError();
    hostRoom({ playerName: nickname, settings: localSettings });
  };

  const handleJoinSubmit = (e) => {
    e.preventDefault();
    clearError();
    joinRoom({ roomCode: joinInput, playerName: nickname });
  };

  const currentModeKey = getDuelModeKey(activeSettings);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sudoku-duel-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/78 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-[500px] max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#0c1425] border border-cyan-400/40 shadow-[0_24px_70px_rgba(0,0,0,0.78)] text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3.5 border-b border-slate-700/55">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500/25 to-sky-600/30 border border-cyan-400/50 flex items-center justify-center text-cyan-300">
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <div>
              <h2 id="sudoku-duel-title" className="text-lg font-bold text-white leading-tight">
                1v1 Live Sudoku Duel
              </h2>
              <p className="text-[11px] text-slate-400">
                Race a friend head-to-head on the exact same puzzle
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close 1v1 Duel modal"
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-800/80 border border-slate-600/50 text-slate-300 hover:text-white hover:bg-slate-700/80 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4">
          {error && (
            <div className="flex items-start justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/50 text-rose-200 text-xs">
              <span>{error.message}</span>
              <button
                type="button"
                onClick={clearError}
                className="text-rose-300 hover:text-white font-semibold shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Active Room: Joining */}
          {status === 'joining' && (
            <div className="py-6 flex flex-col items-center text-center gap-3">
              <div className="w-10 h-10 rounded-full border-2 border-cyan-400/30 border-t-cyan-300 animate-spin" />
              <div>
                <div className="text-sm font-semibold text-white">
                  Connecting to room <span className="font-mono text-cyan-300">{roomCode}</span>…
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Establishing peer-to-peer connection with host
                </p>
              </div>
              <button
                type="button"
                onClick={leaveRoom}
                className="mt-1 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600/60 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Active Room: Hosting or Lobby */}
          {(status === 'hosting' || status === 'lobby') && (
            <div className="space-y-4">
              {/* Room Code & Share Link Card */}
              <div className="p-3.5 rounded-xl bg-[#091020] border border-cyan-400/35 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                      Room Code
                    </div>
                    <div className="text-2xl font-mono font-extrabold tracking-[0.22em] text-cyan-300 mt-0.5">
                      {roomCode || '······'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!roomCode}
                      onClick={() => handleCopy('code', roomCode)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#162749] hover:bg-[#1e3562] border border-sky-400/45 text-xs font-semibold text-sky-100 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {copiedField === 'code' ? 'Copied!' : 'Copy Code'}
                    </button>
                    <button
                      type="button"
                      disabled={!inviteUrl}
                      onClick={() => handleCopy('link', inviteUrl)}
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/55 text-xs font-semibold text-cyan-100 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {copiedField === 'link' ? 'Link Copied!' : 'Copy Invite Link'}
                    </button>
                  </div>
                </div>

                {/* Opponent Connection Status */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-700/50 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        opponentConnected
                          ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
                          : 'bg-amber-400 animate-pulse'
                      }`}
                    />
                    <span className="text-slate-200 truncate">
                      {opponentConnected ? (
                        <>
                          Connected with <strong className="text-white">{opponentName}</strong>
                        </>
                      ) : (
                        'Waiting for opponent to join…'
                      )}
                    </span>
                  </div>
                  {opponentConnected && typeof pingMs === 'number' && (
                    <span className="text-[11px] font-mono text-emerald-300/90 shrink-0">
                      {pingMs}ms
                    </span>
                  )}
                </div>
              </div>

              {/* Match Settings (editable by Host, read-only for Guest) */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Puzzle Mode {role === 'guest' && <span className="text-slate-500 normal-case">(set by host)</span>}
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {DUEL_MODES.map((preset) => {
                      const active = currentModeKey === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          disabled={role !== 'host'}
                          onClick={() => handleSelectMode(preset)}
                          className={`px-2 py-2 rounded-lg border text-[11px] font-semibold transition-all ${
                            active
                              ? 'bg-sky-500/25 border-sky-400/85 text-white'
                              : 'bg-[#111c33]/80 border-slate-700/60 text-slate-300'
                          } ${role === 'host' ? 'hover:bg-[#192a4c] cursor-pointer' : 'opacity-80 cursor-default'}`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Difficulty
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {DUEL_DIFFICULTIES.map((diff) => {
                      const active = activeSettings?.difficulty === diff;
                      const label = DIFFICULTIES?.[diff]?.label || diff;
                      return (
                        <button
                          key={diff}
                          type="button"
                          disabled={role !== 'host'}
                          onClick={() => handleSelectDifficulty(diff)}
                          className={`py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                            active
                              ? 'bg-[#1a3466] border-sky-400/90 text-white'
                              : 'bg-[#111c33]/80 border-slate-700/60 text-slate-300'
                          } ${role === 'host' ? 'hover:bg-[#182847] cursor-pointer' : 'opacity-80 cursor-default'}`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2.5 pt-1">
                {role === 'host' ? (
                  <button
                    type="button"
                    disabled={!opponentConnected}
                    onClick={startMatch}
                    className={`flex-1 py-3 px-4 rounded-xl font-bold text-sm transition-all ${
                      opponentConnected
                        ? 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-lg cursor-pointer active:scale-[0.99]'
                        : 'bg-slate-800/80 border border-slate-700 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {opponentConnected ? 'Start 1v1 Duel' : 'Waiting for Opponent…'}
                  </button>
                ) : (
                  <div className="flex-1 py-3 px-4 rounded-xl bg-sky-500/12 border border-sky-400/35 text-center text-xs font-semibold text-sky-200">
                    Waiting for host to start the duel…
                  </div>
                )}

                <button
                  type="button"
                  onClick={leaveRoom}
                  className="py-3 px-4 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/45 text-rose-200 font-semibold text-sm transition-colors cursor-pointer"
                >
                  Leave
                </button>
              </div>
            </div>
          )}

          {/* Idle / Error: Create or Join Tabs */}
          {!isInRoom && (
            <>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#080f1e] border border-slate-700/60">
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setTab('create');
                  }}
                  className={`py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    tab === 'create'
                      ? 'bg-sky-500/25 border border-sky-400/60 text-white'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  Create Room
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setTab('join');
                  }}
                  className={`py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    tab === 'join'
                      ? 'bg-cyan-500/25 border border-cyan-400/60 text-white'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  Join Room
                </button>
              </div>

              {tab === 'create' ? (
                <form onSubmit={handleCreateSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="sudoku-duel-host-name"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
                    >
                      Your Nickname
                    </label>
                    <input
                      id="sudoku-duel-host-name"
                      type="text"
                      maxLength={20}
                      value={nickname}
                      onChange={(e) => persistNickname(e.target.value)}
                      placeholder="Player 1"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#091020] border border-slate-600/60 focus:border-cyan-400/80 focus:outline-none text-sm text-white placeholder:text-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Puzzle Mode
                    </label>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                      {DUEL_MODES.map((preset) => {
                        const active = currentModeKey === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectMode(preset)}
                            className={`px-2 py-2 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer ${
                              active
                                ? 'bg-sky-500/25 border-sky-400/85 text-white'
                                : 'bg-[#111c33]/80 border-slate-700/60 text-slate-300 hover:bg-[#192a4c]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Difficulty
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {DUEL_DIFFICULTIES.map((diff) => {
                        const active = localSettings.difficulty === diff;
                        const label = DIFFICULTIES?.[diff]?.label || diff;
                        return (
                          <button
                            key={diff}
                            type="button"
                            onClick={() => handleSelectDifficulty(diff)}
                            className={`py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                              active
                                ? 'bg-[#1a3466] border-sky-400/90 text-white'
                                : 'bg-[#111c33]/80 border-slate-700/60 text-slate-300 hover:bg-[#182847]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-sm shadow-lg active:scale-[0.99] transition-all cursor-pointer"
                  >
                    Create 1v1 Room
                  </button>
                </form>
              ) : (
                <form onSubmit={handleJoinSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="sudoku-duel-guest-name"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
                    >
                      Your Nickname
                    </label>
                    <input
                      id="sudoku-duel-guest-name"
                      type="text"
                      maxLength={20}
                      value={nickname}
                      onChange={(e) => persistNickname(e.target.value)}
                      placeholder="Player 2"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#091020] border border-slate-600/60 focus:border-cyan-400/80 focus:outline-none text-sm text-white placeholder:text-slate-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="sudoku-duel-room-code"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
                    >
                      Room Code or Invite Link
                    </label>
                    <input
                      id="sudoku-duel-room-code"
                      type="text"
                      value={joinInput}
                      onChange={(e) => setJoinInput(e.target.value)}
                      placeholder="e.g. K7M9P2 or paste invite URL"
                      autoComplete="off"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#091020] border border-slate-600/60 focus:border-cyan-400/80 focus:outline-none text-sm font-mono text-white placeholder:text-slate-500 placeholder:font-sans"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-600 hover:from-emerald-400 hover:to-cyan-500 text-white font-bold text-sm shadow-lg active:scale-[0.99] transition-all cursor-pointer"
                  >
                    Join 1v1 Duel
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Super-compact live Opponent Progress Strip shown during a 1v1 Duel.
 * Designed to fit cleanly within mobile 100dvh without causing vertical scroll.
 */
export function OpponentProgressStrip({
  opponentName,
  opponentConnected,
  opponentProgress,
  pingMs,
  onLeave,
}) {
  const percent = Math.max(0, Math.min(100, opponentProgress?.percent ?? 0));
  const oppMistakes = opponentProgress?.mistakes ?? 0;

  return (
    <div className="w-full max-w-[500px] lg:max-w-[780px] shrink-0 h-[30px] sm:h-[34px] px-2.5 sm:px-3.5 rounded-lg bg-[#0d172c]/95 border border-cyan-400/40 shadow-md flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs select-none">
      {/* Live connection dot + opponent name */}
      <div className="flex items-center gap-1.5 min-w-0 shrink-0 max-w-[34%]">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            opponentConnected
              ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]'
              : 'bg-rose-400'
          }`}
          title={opponentConnected ? `Connected${typeof pingMs === 'number' ? ` (${pingMs}ms)` : ''}` : 'Disconnected'}
        />
        <span className="font-semibold text-cyan-100 truncate">
          {opponentName || 'Opponent'}
        </span>
      </div>

      {/* Live Progress Bar + Percentage */}
      <div className="flex-1 flex items-center gap-1.5 min-w-0">
        <div className="flex-1 h-1.5 sm:h-2 rounded-full bg-slate-800/95 overflow-hidden border border-slate-700/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="font-bold text-white tabular-nums shrink-0 w-[30px] text-right">
          {percent}%
        </span>
      </div>

      {/* Opponent Mistakes */}
      <div className="hidden xs:flex sm:flex items-center gap-1 text-slate-300 shrink-0">
        <span className="text-slate-400 text-[10px]">Err:</span>
        <span className={`font-bold tabular-nums ${oppMistakes > 0 ? 'text-rose-300' : 'text-slate-200'}`}>
          {oppMistakes}
        </span>
      </div>

      {/* Leave / Forfeit button */}
      <button
        type="button"
        onClick={onLeave}
        className="px-2 py-0.5 rounded bg-rose-500/18 hover:bg-rose-500/30 border border-rose-400/45 text-rose-200 text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
      >
        Leave
      </button>
    </div>
  );
}

/**
 * 1v1 Duel Result Overlay shown when either player wins, forfeits, or disconnects.
 */
export function DuelResultModal({
  duelResult,
  playerName,
  opponentName,
  opponentConnected,
  settings,
  myRematchReady,
  opponentRematchReady,
  onRematch,
  onLeave,
}) {
  if (!duelResult) return null;

  const isWinner = duelResult.winner === 'me';
  const reasonText = {
    solved: 'You solved the puzzle first!',
    'opponent-solved': `${opponentName || 'Opponent'} finished the puzzle first.`,
    'opponent-disconnected': `${opponentName || 'Opponent'} disconnected from the duel.`,
    'opponent-forfeit': `${opponentName || 'Opponent'} left the duel.`,
    forfeit: 'You left the duel.',
    'out-of-moves': 'You ran out of Ice Breaker moves.',
    'opponent-out-of-moves': `${opponentName || 'Opponent'} ran out of Ice Breaker moves!`,
  }[duelResult.reason] || '';

  const myStats = duelResult.myStats || {};
  const oppStats = duelResult.opponentStats || {};
  const diffLabel = DIFFICULTIES?.[settings?.difficulty]?.label || settings?.difficulty || 'Easy';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="duel-result-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
    >
      <div
        className={`relative w-full max-w-[460px] max-h-[90dvh] overflow-y-auto rounded-2xl border shadow-[0_24px_70px_rgba(0,0,0,0.8)] text-slate-100 ${
          isWinner
            ? 'bg-gradient-to-b from-[#132645] via-[#0d162b] to-[#0a1020] border-emerald-400/50'
            : 'bg-gradient-to-b from-[#231836] via-[#0f1629] to-[#0a1020] border-rose-400/45'
        }`}
      >
        <div
          className={`h-1.5 w-full ${
            isWinner
              ? 'bg-gradient-to-r from-emerald-400 via-amber-300 to-cyan-400'
              : 'bg-gradient-to-r from-rose-400 via-amber-400 to-sky-400'
          }`}
        />

        <div className="px-6 py-6 text-center">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
              isWinner
                ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                : 'bg-rose-500/20 border border-rose-400/50 text-rose-200'
            }`}
          >
            {isWinner ? 'Victory' : 'Defeat'}
          </div>

          <h2 id="duel-result-title" className="mt-2.5 text-2xl font-extrabold text-white tracking-tight">
            {isWinner ? 'You Won the Duel!' : `${opponentName || 'Opponent'} Wins!`}
          </h2>
          {reasonText && <p className="mt-1 text-xs sm:text-sm text-slate-300">{reasonText}</p>}

          <div className="mt-2.5 flex justify-center">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800/85 border border-slate-600/55 text-xs font-medium text-slate-200">
              <ModeBadgeIcon mode={settings?.mode || 'classic'} className="w-4 h-4" />
              <span>
                {getDuelModeLabel(settings)} • {diffLabel}
              </span>
            </span>
          </div>

          {/* Side-by-side comparison */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 text-left">
            <div
              className={`rounded-xl p-3 border ${
                isWinner
                  ? 'bg-emerald-500/10 border-emerald-400/45'
                  : 'bg-[#0a1122]/90 border-slate-700/60'
              }`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300 truncate">
                {playerName || 'You'} (You)
              </div>
              <div className="mt-2 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Progress</span>
                  <span className="font-bold text-white tabular-nums">{myStats.percent ?? 0}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Time</span>
                  <span className="font-bold text-white tabular-nums">
                    {formatTime(myStats.elapsedSec ?? 0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Mistakes</span>
                  <span className="font-bold text-white tabular-nums">{myStats.mistakes ?? 0}</span>
                </div>
              </div>
            </div>

            <div
              className={`rounded-xl p-3 border ${
                !isWinner
                  ? 'bg-amber-500/10 border-amber-400/45'
                  : 'bg-[#0a1122]/90 border-slate-700/60'
              }`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 truncate">
                {opponentName || 'Opponent'}
              </div>
              <div className="mt-2 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Progress</span>
                  <span className="font-bold text-white tabular-nums">{oppStats.percent ?? 0}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Time</span>
                  <span className="font-bold text-white tabular-nums">
                    {formatTime(oppStats.elapsedSec ?? 0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Mistakes</span>
                  <span className="font-bold text-white tabular-nums">{oppStats.mistakes ?? 0}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Rematch & Leave Controls */}
          <div className="mt-5 flex flex-col gap-2.5">
            {opponentConnected ? (
              <button
                type="button"
                disabled={myRematchReady}
                onClick={onRematch}
                className={`w-full py-3 px-5 rounded-xl font-bold text-sm shadow-lg transition-all ${
                  myRematchReady
                    ? 'bg-sky-500/20 border border-sky-400/50 text-sky-200 cursor-default'
                    : opponentRematchReady
                      ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-white cursor-pointer animate-pulse'
                      : 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white cursor-pointer active:scale-[0.99]'
                }`}
              >
                {myRematchReady
                  ? 'Waiting for opponent to accept…'
                  : opponentRematchReady
                    ? 'Accept Rematch (Opponent Ready!)'
                    : 'Rematch'}
              </button>
            ) : (
              <div className="py-2.5 px-4 rounded-xl bg-slate-800/70 border border-slate-700/60 text-xs text-slate-400">
                Opponent disconnected — rematch unavailable
              </div>
            )}

            <button
              type="button"
              onClick={onLeave}
              className="w-full py-2.5 px-4 rounded-xl bg-[#131e36] hover:bg-[#1c2c4d] border border-slate-600/55 text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
            >
              Leave Duel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SudokuOnlineModal;
