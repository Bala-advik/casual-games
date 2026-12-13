import { RANKS, SUIT_SYMBOLS } from '../utils/deck';

const DARK_SUIT_COLORS = {
  hearts: 'text-rose-400',
  diamonds: 'text-rose-400',
  clubs: 'text-slate-100',
  spades: 'text-slate-100',
};

export default function SequenceTracker({
  mapping = {},
  redundantCards = [],
  unusedJokers = [],
  wildRank = null,
  highlightedRank = null,
  onHighlightRank,
}) {
  const slots = RANKS.map((rank) => ({
    rank,
    slot: mapping[rank] || { matched: false, card: null, isWildcard: false },
  }));

  const matchedCount = slots.filter(({ slot }) => slot.matched).length;
  const activeWildCount = slots.filter(({ slot }) => slot.matched && slot.isWildcard).length;
  const totalWilds = activeWildCount + unusedJokers.length;
  const progressPct = Math.round((matchedCount / RANKS.length) * 100);
  const isComplete = matchedCount === RANKS.length;

  const handleToggleHighlight = (rank) => {
    if (!onHighlightRank) return;
    onHighlightRank(highlightedRank === rank ? null : rank);
  };

  return (
    <section
      aria-label="Royal Sequence Objective Tracker"
      className="luxury-glass p-2 sm:p-3 rounded-xl sm:rounded-2xl z-10 relative"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 px-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-regal text-[11px] sm:text-xs font-bold text-gold-metallic tracking-[0.14em] uppercase">
            Royal Sequence
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-black border ${
              isComplete
                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-200'
            }`}
          >
            {matchedCount} / 13 Ranks
          </span>
          {totalWilds > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/50 text-amber-300 text-[11px] font-bold">
              ★ Wilds: {totalWilds}
              {unusedJokers.length > 0 ? ` (${unusedJokers.length} spare)` : ''}
            </span>
          )}
          {wildRank && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[11px] font-bold">
              Cut Wild: {wildRank}
            </span>
          )}
        </div>

        <span className="text-[11px] font-mono font-bold text-emerald-300">
          {progressPct}%
        </span>
      </div>

      {/* Progress Bar */}
      <div
        role="progressbar"
        aria-label="Royal Sequence completion"
        aria-valuenow={matchedCount}
        aria-valuemin={0}
        aria-valuemax={13}
        className="w-full h-1.5 rounded-full bg-slate-800/90 overflow-hidden mb-2"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isComplete
              ? 'bg-gradient-to-r from-emerald-400 via-amber-300 to-emerald-400'
              : 'bg-gradient-to-r from-emerald-500 to-teal-400'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* 13 Rank Slots */}
      <div className="grid grid-cols-7 sm:grid-cols-13 gap-1 sm:gap-1.5">
        {slots.map(({ rank, slot }) => {
          const isHighlighted = highlightedRank === rank;
          const suitColor = slot.card?.suit ? DARK_SUIT_COLORS[slot.card.suit] : 'text-slate-100';

          return (
            <div
              key={rank}
              aria-label={
                slot.matched
                  ? slot.isWildcard
                    ? `Rank ${rank}: covered by wildcard`
                    : `Rank ${rank}: matched with ${slot.card?.name || rank}`
                  : `Rank ${rank}: missing`
              }
              className={`flex flex-col items-center justify-center py-1 px-0.5 sm:py-1.5 md:py-2 rounded-lg border text-center transition-all ${
                slot.matched
                  ? slot.isWildcard
                    ? 'bg-amber-950/45 border-amber-400/60 shadow-[0_0_8px_rgba(245,158,11,0.2)]'
                    : 'bg-emerald-950/45 border-emerald-500/60 shadow-[0_0_8px_rgba(16,185,129,0.2)]'
                  : 'bg-slate-900/60 border-slate-800 text-slate-400'
              } ${isHighlighted ? 'ring-2 ring-rose-400 scale-105' : ''}`}
            >
              <span
                className={`text-[11px] sm:text-xs font-black leading-none ${
                  slot.matched
                    ? slot.isWildcard
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                    : 'text-slate-400'
                }`}
              >
                {rank}
              </span>
              <div className="h-4 flex items-center justify-center mt-0.5">
                {slot.matched ? (
                  slot.isWildcard ? (
                    <span className="text-[10px] px-1 py-0.5 bg-amber-400 text-slate-950 font-black rounded leading-none">
                      ★
                    </span>
                  ) : (
                    <span className={`text-xs md:text-sm font-bold leading-none ${suitColor}`}>
                      {SUIT_SYMBOLS[slot.card?.suit]}
                    </span>
                  )
                ) : (
                  <span aria-hidden="true" className="text-[11px] text-slate-500 font-bold leading-none">
                    ·
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Duplicate / Redundant Cards Strip */}
      {(redundantCards.length > 0 || unusedJokers.length > 0) && (
        <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap gap-1.5 items-center text-[11px] text-slate-300">
          <span className="font-bold text-slate-300">Duplicates (safe to discard):</span>
          {redundantCards.map((c) => {
            const active = highlightedRank === c.rank;
            const suitColor = DARK_SUIT_COLORS[c.suit] || 'text-slate-100';
            return (
              <button
                type="button"
                key={c.id}
                onMouseEnter={() => onHighlightRank?.(c.rank)}
                onMouseLeave={() => onHighlightRank?.(null)}
                onClick={() => handleToggleHighlight(c.rank)}
                aria-pressed={active}
                aria-label={`Highlight duplicate ${c.name} in hand`}
                className={`px-2 py-0.5 min-h-[28px] sm:min-h-[32px] rounded-md border font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
                  active
                    ? 'bg-rose-500/25 border-rose-400 text-white shadow-[0_0_10px_rgba(251,113,133,0.45)]'
                    : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700'
                }`}
              >
                <span className={active ? 'text-white' : suitColor}>
                  {c.rank}
                  {SUIT_SYMBOLS[c.suit]}
                </span>
              </button>
            );
          })}
          {unusedJokers.map((j, i) => (
            <span
              key={`uj-${j?.id || i}`}
              className="px-2 py-0.5 rounded-md bg-amber-950/60 text-amber-300 border border-amber-500/50 font-bold"
            >
              ★ Spare Joker
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
