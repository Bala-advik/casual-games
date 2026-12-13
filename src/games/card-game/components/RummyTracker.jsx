import { useState } from 'react';
import { SUIT_SYMBOLS } from '../utils/deck';

const CAPACITIES = [4, 3, 3];

const LIGHT_SUIT_COLORS = {
  hearts: 'text-rose-600',
  diamonds: 'text-rose-600',
  clubs: 'text-slate-900',
  spades: 'text-slate-900',
};

function isCardWildLocal(card, wildRank) {
  if (!card) return false;
  return Boolean(card.isJoker || (wildRank && card.rank === wildRank));
}

function getCardPointsLocal(card, wildRank) {
  if (!card || isCardWildLocal(card, wildRank)) return 0;
  if (card.rank === 'A' || card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') return 10;
  const num = parseInt(card.rank, 10);
  return Number.isNaN(num) ? 0 : num;
}

function checkRunLocal(cards, requirePure, wildRank) {
  if (cards.length !== 3 && cards.length !== 4) return false;
  const wilds = cards.filter((c) => isCardWildLocal(c, wildRank));
  const naturals = cards.filter((c) => !isCardWildLocal(c, wildRank));

  // Pure run: zero printed jokers and zero cut-card wilds used as wilds
  // (a natural card matching wildRank in its own suit/sequence still counts as pure if zero printed jokers)
  const checkCards = requirePure ? cards : naturals;
  if (requirePure && cards.some((c) => c.isJoker)) return false;
  if (!requirePure && naturals.length === 0) return false;

  const suit = checkCards[0].suit;
  if (!checkCards.every((c) => c.suit === suit)) return false;

  const sorted = [...checkCards].sort((a, b) => a.value - b.value);
  const countGaps = (arr) => {
    let gaps = 0;
    for (let i = 0; i < arr.length - 1; i++) {
      const diff = arr[i + 1].value - arr[i].value;
      if (diff <= 0) return Infinity;
      gaps += diff - 1;
    }
    return gaps;
  };

  let minGaps = countGaps(sorted);
  if (sorted[0].value === 1) {
    const aceHigh = [...sorted.slice(1), { ...sorted[0], value: 14 }];
    minGaps = Math.min(minGaps, countGaps(aceHigh));
  }

  return requirePure ? minGaps === 0 : minGaps <= wilds.length;
}

function checkSetLocal(cards, wildRank) {
  if (cards.length !== 3 && cards.length !== 4) return false;
  const naturals = cards.filter((c) => !isCardWildLocal(c, wildRank));
  if (naturals.length === 0) return false;
  const rank = naturals[0].rank;
  if (!naturals.every((c) => c.rank === rank)) return false;
  const suits = new Set(naturals.map((c) => c.suit));
  return suits.size === naturals.length;
}

function buildFallbackAnalysis(hand, melds, wildRank) {
  let hasPureSequence = false;
  let deadwood = (hand || []).reduce((sum, c) => sum + getCardPointsLocal(c, wildRank), 0);

  const slotStates = CAPACITIES.map((capacity, idx) => {
    const slot = melds[idx] || [];
    const needed = Math.max(0, capacity - slot.length);
    if (slot.length < capacity) {
      deadwood += slot.reduce((sum, c) => sum + getCardPointsLocal(c, wildRank), 0);
      return {
        type: 'incomplete',
        isValid: false,
        isPure: false,
        isFull: false,
        needed,
        label: `Need ${needed}`,
      };
    }

    const pureRun = checkRunLocal(slot, true, wildRank);
    if (pureRun) {
      hasPureSequence = true;
      return {
        type: 'pure_run',
        isValid: true,
        isPure: true,
        isFull: true,
        needed: 0,
        label: 'Pure Run ✓',
      };
    }

    const impureRun = checkRunLocal(slot, false, wildRank);
    if (impureRun) {
      return {
        type: 'impure_run',
        isValid: true,
        isPure: false,
        isFull: true,
        needed: 0,
        label: 'Impure Run ✓',
      };
    }

    const validSet = checkSetLocal(slot, wildRank);
    if (validSet) {
      return {
        type: 'set',
        isValid: true,
        isPure: false,
        isFull: true,
        needed: 0,
        label: 'Set ✓',
      };
    }

    deadwood += slot.reduce((sum, c) => sum + getCardPointsLocal(c, wildRank), 0);
    return {
      type: 'invalid',
      isValid: false,
      isPure: false,
      isFull: true,
      needed: 0,
      label: 'Invalid ✗',
    };
  });

  const allFull = slotStates.every((s) => s.isFull);
  const allValid = slotStates.every((s) => s.isValid);
  return {
    slotStates,
    hasPureSequence,
    isReadyToDeclare: allFull && allValid && hasPureSequence,
    deadwood,
  };
}

function normalizeSlotState(rawState, slotCards, capacity) {
  const count = slotCards.length;
  const needed = Math.max(0, capacity - count);
  const isFull = rawState?.isFull ?? count >= capacity;
  const isValid = Boolean(rawState?.isValid ?? rawState?.valid);
  const isPure = Boolean(rawState?.isPure ?? rawState?.pure ?? rawState?.type === 'pure_run');
  const rawType = rawState?.type;

  let badgeLabel = rawState?.label;
  let kind;

  if (!isFull) {
    kind = 'incomplete';
    badgeLabel = badgeLabel || `Need ${needed}`;
  } else if (isValid) {
    if (isPure || rawType === 'pure_run') {
      kind = 'pure_run';
      badgeLabel = 'Pure Run ✓';
    } else if (rawType === 'set') {
      kind = 'set';
      badgeLabel = 'Set ✓';
    } else {
      kind = 'impure_run';
      badgeLabel = 'Impure Run ✓';
    }
  } else {
    kind = 'invalid';
    badgeLabel = 'Invalid ✗';
  }

  return { kind, isFull, isValid, isPure, needed, badgeLabel };
}

export default function RummyTracker({
  hand = [],
  melds = [[], [], []],
  analysis = null,
  wildRank = null,
  selectedCount = 0,
  canUndo = false,
  onDropToMeld,
  onRestoreFromMeld,
  onMeldClick,
  onDropSelectedToSlot,
  onSortMelds,
  onAutoArrange,
  onUndoMelds,
}) {
  const [dragOverSlot, setDragOverSlot] = useState(null);

  const safeMelds = [melds?.[0] || [], melds?.[1] || [], melds?.[2] || []];
  const resolved = analysis || buildFallbackAnalysis(hand, safeMelds, wildRank);

  const slotViews = CAPACITIES.map((cap, idx) =>
    normalizeSlotState(resolved.slotStates?.[idx], safeMelds[idx], cap)
  );

  const hasPureSequence = Boolean(
    resolved.hasPureSequence ?? slotViews.some((s) => s.isPure && s.isValid)
  );
  const allFull = slotViews.every((s) => s.isFull);
  const allValid = slotViews.every((s) => s.isValid);
  const isReadyToDeclare = Boolean(
    resolved.isReadyToDeclare ?? (allFull && allValid && hasPureSequence)
  );
  const deadwood = typeof resolved.deadwood === 'number' ? resolved.deadwood : 0;

  const handleSlotClick = (meldIndex) => {
    if (onDropSelectedToSlot) {
      onDropSelectedToSlot(meldIndex);
    } else if (onMeldClick) {
      onMeldClick(meldIndex);
    }
  };

  const handleDragOver = (e, meldIndex) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverSlot !== meldIndex) {
      setDragOverSlot(meldIndex);
    }
  };

  const handleDragLeave = (e, meldIndex) => {
    if (!e.currentTarget.contains(e.relatedTarget) && dragOverSlot === meldIndex) {
      setDragOverSlot(null);
    }
  };

  const handleDrop = (e, meldIndex) => {
    e.preventDefault();
    setDragOverSlot(null);
    const cardId = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('cardId');
    if (!cardId) return;
    if (safeMelds[meldIndex].length < CAPACITIES[meldIndex]) {
      onDropToMeld?.(cardId, meldIndex);
    }
  };

  const statusMeta = isReadyToDeclare
    ? {
        text: 'READY TO DECLARE',
        className:
          'bg-emerald-500/20 border-emerald-400/70 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.3)]',
      }
    : allFull && allValid && !hasPureSequence
      ? {
          text: 'PURE RUN REQUIRED',
          className: 'bg-amber-500/20 border-amber-400/70 text-amber-300',
        }
      : allFull && !allValid
        ? {
            text: 'INVALID MELD',
            className: 'bg-rose-500/20 border-rose-400/70 text-rose-300',
          }
        : {
            text: 'IN PROGRESS',
            className: 'bg-sky-500/15 border-sky-400/40 text-sky-300',
          };

  const deadwoodColor =
    deadwood === 0
      ? 'text-emerald-300 border-emerald-500/40 bg-emerald-950/50'
      : deadwood <= 25
        ? 'text-amber-300 border-amber-500/40 bg-amber-950/50'
        : 'text-rose-300 border-rose-500/40 bg-rose-950/50';

  const hasPlacedCards = safeMelds.some((m) => m.length > 0);

  return (
    <section
      aria-label="Rummy Lite Meld Tracker"
      className="luxury-glass p-2 sm:p-3 rounded-xl sm:rounded-2xl z-10 relative"
    >
      {/* Top Status & Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-0.5">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <h3 className="font-regal font-bold text-[11px] sm:text-xs text-gold-metallic uppercase tracking-[0.14em]">
            Rummy Melds
          </h3>

          <span
            aria-live="polite"
            className={`px-2 py-0.5 rounded-full border text-[11px] font-black tracking-wide ${statusMeta.className}`}
          >
            {statusMeta.text}
          </span>

          <span
            className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${
              hasPureSequence
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                : 'bg-slate-900 border-amber-500/40 text-amber-300'
            }`}
            title="At least one sequence without Jokers or Wilds is required to win"
          >
            {hasPureSequence ? 'Pure Run ✓' : 'Pure Run Needed'}
          </span>

          <span
            className={`px-2 py-0.5 rounded-full border text-[11px] font-mono font-bold ${deadwoodColor}`}
            title="Current unmatched card points (lower is better)"
          >
            Deadwood: {deadwood} pts
          </span>

          {wildRank && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[11px] font-black">
              ★ Wild: {wildRank}
            </span>
          )}
        </div>

        {/* Meld Action Buttons */}
        <div className="flex items-center gap-1.5">
          {onAutoArrange && (
            <button
              type="button"
              onClick={onAutoArrange}
              className="px-2.5 sm:px-3 py-1 min-h-[34px] sm:min-h-[36px] rounded-lg bg-indigo-600/85 hover:bg-indigo-500 text-white text-[11px] sm:text-xs font-bold border border-indigo-400/50 shadow transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              title="Automatically arrange best melds into slots"
            >
              Auto-Arrange
            </button>
          )}
          {onUndoMelds && (
            <button
              type="button"
              onClick={onUndoMelds}
              disabled={!canUndo}
              className="px-2.5 sm:px-3 py-1 min-h-[34px] sm:min-h-[36px] rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] sm:text-xs font-bold border border-slate-600 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              title="Return melded cards to hand"
            >
              Undo
            </button>
          )}
          {!onAutoArrange && onSortMelds && hasPlacedCards && (
            <button
              type="button"
              onClick={onSortMelds}
              className="px-2.5 sm:px-3 py-1 min-h-[34px] sm:min-h-[36px] rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] sm:text-xs font-bold border border-slate-600 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              Sort Melds
            </button>
          )}
        </div>
      </div>

      {/* 3 Meld Slots (4 : 3 : 3) */}
      <div className="grid grid-cols-[1.28fr_1fr_1fr] gap-1 sm:gap-2.5 md:gap-3">
        {CAPACITIES.map((capacity, i) => {
          const slotCards = safeMelds[i];
          const view = slotViews[i];
          const isOver = dragOverSlot === i;
          const canAcceptSelection =
            selectedCount > 0 && slotCards.length + selectedCount <= capacity;

          let slotClass = 'bg-slate-900/70 border-slate-700/80 border-dashed hover:border-slate-500';
          let badgeClass = 'bg-slate-800 text-slate-300 border-slate-700';

          if (isOver) {
            slotClass =
              'bg-amber-500/15 border-amber-400 border-solid shadow-[0_0_16px_rgba(251,191,36,0.35)] scale-[1.01]';
          } else if (view.kind === 'pure_run') {
            slotClass =
              'bg-emerald-950/45 border-emerald-400/70 border-solid shadow-[0_0_12px_rgba(16,185,129,0.22)]';
            badgeClass = 'bg-emerald-500/20 text-emerald-300 border-emerald-400/60';
          } else if (view.kind === 'impure_run' || view.kind === 'set') {
            slotClass =
              'bg-teal-950/40 border-teal-400/60 border-solid shadow-[0_0_10px_rgba(45,212,191,0.18)]';
            badgeClass = 'bg-teal-500/20 text-teal-200 border-teal-400/50';
          } else if (view.kind === 'invalid') {
            slotClass =
              'bg-rose-950/45 border-rose-500/70 border-solid shadow-[0_0_10px_rgba(244,63,94,0.25)]';
            badgeClass = 'bg-rose-500/20 text-rose-300 border-rose-400/60';
          } else if (canAcceptSelection) {
            slotClass =
              'bg-amber-950/25 border-amber-400/70 border-dashed hover:bg-amber-950/40';
            badgeClass = 'bg-amber-500/20 text-amber-300 border-amber-400/50';
          }

          return (
            <div
              key={i}
              role="button"
              tabIndex={0}
              data-meld-index={i}
              aria-label={`Meld slot ${i + 1}, ${capacity}-card slot, ${slotCards.length} of ${capacity} placed, ${view.badgeLabel}${
                canAcceptSelection ? `. Press to move ${selectedCount} selected card${selectedCount > 1 ? 's' : ''} here` : ''
              }`}
              onDragOver={(e) => handleDragOver(e, i)}
              onDragLeave={(e) => handleDragLeave(e, i)}
              onDrop={(e) => handleDrop(e, i)}
              onClick={() => handleSlotClick(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSlotClick(i);
                }
              }}
              className={`rounded-xl border p-1 sm:p-2 text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 min-w-0 ${slotClass}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-0.5 sm:gap-1 mb-1 sm:mb-1.5 px-0.5">
                <span className="text-[10px] sm:text-[11px] font-black text-slate-300 uppercase tracking-wide">
                  {capacity}-Card
                </span>
                <span
                  className={`px-1 sm:px-1.5 py-0.5 rounded border text-[9px] sm:text-[11px] font-bold leading-none truncate max-w-full ${badgeClass}`}
                >
                  {canAcceptSelection && !view.isFull
                    ? `+ Drop ${selectedCount}`
                    : view.badgeLabel}
                </span>
              </div>

              <div className="flex justify-center items-center gap-0.5 sm:gap-1.5 min-h-[34px] sm:min-h-[44px] md:min-h-[48px] lg:min-h-[52px] flex-wrap">
                {/* Placed Mini-Cards */}
                {slotCards.map((card) => {
                  const isCutWild = Boolean(wildRank && !card.isJoker && card.rank === wildRank);
                  const suitColor = LIGHT_SUIT_COLORS[card.suit] || 'text-slate-900';

                  return (
                    <button
                      type="button"
                      key={card.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRestoreFromMeld?.(card.id, i);
                      }}
                      onKeyDown={(e) => e.stopPropagation()}
                      aria-label={`Return ${card.name} to hand`}
                      title={`Click to return ${card.name} to hand`}
                      className={`relative rounded-md px-0.5 sm:px-1 py-0.5 min-w-[24px] h-[34px] sm:min-w-[34px] sm:h-[44px] md:min-w-[38px] md:h-[48px] lg:min-w-[42px] lg:h-[52px] shadow-md cursor-pointer hover:-translate-y-1 transition-transform flex flex-col items-center justify-center border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        card.isJoker
                          ? 'bg-amber-100 border-amber-500 text-amber-950'
                          : isCutWild
                            ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-400/70'
                            : 'bg-white border-slate-300'
                      }`}
                    >
                      {card.isJoker ? (
                        <div className="flex flex-col items-center leading-none">
                          <span className="text-[9px] sm:text-[10px] font-black text-amber-700">★</span>
                          <span className="text-[11px] sm:text-xs md:text-[13px] font-black text-amber-950">JK</span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center leading-none">
                          <span className={`text-[11px] sm:text-xs md:text-[13px] font-black ${suitColor}`}>
                            {card.rank}
                          </span>
                          <span className={`text-[11px] sm:text-xs md:text-sm leading-none ${suitColor}`}>
                            {SUIT_SYMBOLS[card.suit]}
                          </span>
                        </div>
                      )}
                      {isCutWild && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 text-slate-950 text-[8px] font-black flex items-center justify-center shadow"
                        >
                          W
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* Empty Slot Placeholders */}
                {Array.from({ length: Math.max(0, capacity - slotCards.length) }).map((_, idx) => (
                  <div
                    key={`empty-${idx}`}
                    aria-hidden="true"
                    className="w-[24px] h-[34px] sm:w-[34px] sm:h-[44px] md:w-[38px] md:h-[48px] lg:w-[42px] lg:h-[52px] bg-slate-800/60 rounded-md border border-dashed border-slate-600/80"
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Helpful compact hint */}
      <p className="hidden sm:block mt-1.5 text-[11px] text-slate-300/90 text-center leading-snug">
        Drag cards into a slot, or select cards and click a slot. Click any placed mini-card to return it.
      </p>
    </section>
  );
}
