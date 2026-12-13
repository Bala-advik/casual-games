import { useEffect, useId, useState } from 'react';
import ConfirmModal from './ConfirmModal';

function formatRulesetLabel(ruleset) {
  if (ruleset === 'rummy_lite') return 'Rummy Lite';
  return 'Royal Sequence';
}

function formatHistoryDate(entry) {
  const raw = entry?.date ?? entry?.timestamp;
  if (!raw) return 'Recent';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return String(raw);
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatTile({ label, value, subtext, accentClass = 'text-slate-100' }) {
  return (
    <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between gap-1">
      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <span className={`text-2xl font-black font-mono tracking-tight ${accentClass}`}>
        {value}
      </span>
      {subtext && <span className="text-[11px] text-slate-400">{subtext}</span>}
    </div>
  );
}

export default function StatsModal({
  stats = null,
  playerName = '',
  onResetStats,
  onClose,
}) {
  const titleId = useId();
  const [confirmingReset, setConfirmingReset] = useState(false);

  const gamesPlayed = Number(stats?.gamesPlayed ?? 0);
  const gamesWon = Number(stats?.gamesWon ?? 0);
  const computedWinRate =
    stats?.winRate !== undefined && stats?.winRate !== null
      ? Math.round(Number(stats.winRate))
      : gamesPlayed > 0
        ? Math.round((gamesWon / gamesPlayed) * 100)
        : 0;
  const currentStreak = Number(stats?.currentStreak ?? 0);
  const bestStreak = Number(stats?.bestStreak ?? 0);
  const lowestDeadwoodWin =
    stats?.lowestDeadwoodWin ?? stats?.bestScore ?? null;
  const recentHistory = Array.isArray(stats?.recentHistory)
    ? stats.recentHistory
    : [];

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !confirmingReset) {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmingReset, onClose]);

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && !confirmingReset) {
      onClose?.();
    }
  };

  const handleConfirmReset = () => {
    setConfirmingReset(false);
    onResetStats?.();
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="luxury-glass rounded-3xl max-w-xl w-full max-h-[88vh] flex flex-col relative animate-fade-in overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-5 border-b border-white/10 shrink-0">
          <div>
            <h2
              id={titleId}
              className="font-display text-xl md:text-2xl font-bold text-gold-metallic tracking-wide flex items-center gap-2.5"
            >
              <span aria-hidden="true">🏆</span>
              Lifetime Stats
            </h2>
            <p className="text-xs md:text-sm text-slate-300 mt-0.5">
              {playerName ? `Career record for ${playerName}` : 'Your local career performance across all matches'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lifetime stats"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scroll">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <StatTile
              label="Games Played"
              value={gamesPlayed}
              accentClass="text-slate-100"
            />
            <StatTile
              label="Victories"
              value={gamesWon}
              accentClass="text-emerald-400"
            />
            <StatTile
              label="Win Rate"
              value={`${computedWinRate}%`}
              accentClass={computedWinRate >= 50 ? 'text-amber-400' : 'text-sky-300'}
            />
            <StatTile
              label="Current Streak"
              value={currentStreak}
              subtext={currentStreak > 0 ? '🔥 Active streak' : 'Win to start'}
              accentClass={currentStreak > 0 ? 'text-amber-300' : 'text-slate-300'}
            />
            <StatTile
              label="Best Streak"
              value={bestStreak}
              accentClass="text-indigo-300"
            />
            <StatTile
              label="Best Win Score"
              value={lowestDeadwoodWin !== null ? `${lowestDeadwoodWin} pts` : '—'}
              subtext="Lowest deadwood"
              accentClass="text-teal-300"
            />
          </div>

          {/* Win Rate Bar */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300">Win / Loss Ratio</span>
              <span className="font-mono text-slate-200">
                {gamesWon}W — {Math.max(0, gamesPlayed - gamesWon)}L
              </span>
            </div>
            <div
              className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden"
              role="progressbar"
              aria-valuenow={computedWinRate}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Lifetime win rate percentage"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, computedWinRate))}%` }}
              />
            </div>
          </div>

          {/* Recent History */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                Recent Matches
              </h3>
              <span className="text-[11px] font-semibold text-slate-400">
                Last {recentHistory.length} {recentHistory.length === 1 ? 'game' : 'games'}
              </span>
            </div>

            {recentHistory.length === 0 ? (
              <div className="bg-slate-950/40 border border-dashed border-slate-800 rounded-2xl py-8 px-4 text-center space-y-1.5">
                <p className="text-sm font-bold text-slate-300">No matches recorded yet</p>
                <p className="text-xs text-slate-400">
                  Complete an offline or multiplayer match to see your history here.
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {recentHistory.map((entry, idx) => {
                  const won = Boolean(entry?.won ?? entry?.isWin ?? entry?.result === 'win');
                  const scoreVal = entry?.score ?? entry?.deadwood ?? entry?.points;
                  const modeLabel = formatRulesetLabel(entry?.ruleset);
                  const playerCount = entry?.numPlayers ?? entry?.players;
                  return (
                    <li
                      key={entry?.id ?? `${entry?.timestamp ?? idx}-${idx}`}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-xs md:text-sm ${
                        won
                          ? 'bg-emerald-950/25 border-emerald-500/30'
                          : 'bg-slate-950/50 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wider shrink-0 ${
                            won
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          {won ? 'Win' : 'Loss'}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-200 truncate">
                            {modeLabel}
                            {playerCount ? ` · ${playerCount}P` : ''}
                            {entry?.mode === 'pvp' ? ' · PvP' : ''}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {formatHistoryDate(entry)}
                          </div>
                        </div>
                      </div>

                      {scoreVal !== undefined && scoreVal !== null && (
                        <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
                          {scoreVal} pts
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/50 flex flex-col-reverse sm:flex-row items-center justify-between gap-3 shrink-0">
          {onResetStats ? (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              disabled={gamesPlayed === 0 && recentHistory.length === 0}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs md:text-sm font-bold border border-rose-500/35 text-rose-300 hover:bg-rose-500/15 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer w-full sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              Reset Stats
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl transition cursor-pointer text-sm w-full sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            Close
          </button>
        </div>
      </div>

      {confirmingReset && (
        <ConfirmModal
          title="Reset Lifetime Stats?"
          message="This will permanently clear your win count, streaks, best score, and recent match history on this device."
          confirmText="Yes, Reset Stats"
          cancelText="Keep Stats"
          variant="danger"
          icon="🗑️"
          onConfirm={handleConfirmReset}
          onCancel={() => setConfirmingReset(false)}
        />
      )}
    </div>
  );
}
