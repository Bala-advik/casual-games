import { useEffect, useId, useState } from 'react';

const SUIT_COLOR_MAP = {
  '♠': 'text-slate-900',
  '♣': 'text-slate-900',
  '♥': 'text-rose-600',
  '♦': 'text-rose-600',
};

function MiniCard({ rank, suit, isJoker = false, isWild = false, label }) {
  if (isJoker) {
    return (
      <div
        aria-label={label || 'Joker Wildcard'}
        className="w-11 h-16 rounded-lg bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-200 border-2 border-amber-400 shadow-md flex flex-col items-center justify-center shrink-0 select-none relative"
      >
        <span className="text-base leading-none" aria-hidden="true">🃏</span>
        <span className="text-[11px] font-black text-amber-800 tracking-tight mt-0.5">WILD</span>
      </div>
    );
  }

  const colorClass = SUIT_COLOR_MAP[suit] || 'text-slate-900';
  return (
    <div
      aria-label={label || `${rank}${suit}${isWild ? ' Wild' : ''}`}
      className={`w-11 h-16 rounded-lg bg-white shadow-md flex flex-col items-center justify-between py-1 px-1 shrink-0 select-none relative border-2 ${
        isWild ? 'border-amber-400 ring-2 ring-amber-400/40' : 'border-slate-300'
      }`}
    >
      <span className={`text-xs font-black leading-none self-start ${colorClass}`}>
        {rank}
      </span>
      <span className={`text-base leading-none ${colorClass}`} aria-hidden="true">
        {suit}
      </span>
      {isWild ? (
        <span className="text-[11px] font-black text-amber-600 leading-none">★</span>
      ) : (
        <span className={`text-[11px] font-bold leading-none self-end opacity-75 ${colorClass}`}>
          {rank}
        </span>
      )}
    </div>
  );
}

function ExampleShowcase({ badge, badgeTone = 'emerald', caption, cards }) {
  const toneClasses = {
    emerald: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    amber: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    indigo: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  };

  return (
    <div className="bg-slate-950/65 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider border ${
            toneClasses[badgeTone] || toneClasses.emerald
          }`}
        >
          {badge}
        </span>
        <span className="text-xs text-slate-300">{caption}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {cards.map((card, idx) => (
          <MiniCard key={`${card.rank ?? 'joker'}-${card.suit ?? idx}-${idx}`} {...card} />
        ))}
      </div>
    </div>
  );
}

const PURE_RUN_CARDS = [
  { rank: '5', suit: '♠' },
  { rank: '6', suit: '♠' },
  { rank: '7', suit: '♠' },
];

const IMPURE_RUN_CARDS = [
  { rank: '9', suit: '♥' },
  { rank: '10', suit: '♥' },
  { isJoker: true, label: 'Joker acting as Jack of Hearts' },
  { rank: 'Q', suit: '♥' },
];

const VALID_SET_CARDS = [
  { rank: '9', suit: '♥' },
  { rank: '9', suit: '♦' },
  { rank: '9', suit: '♣' },
];

const ROYAL_SEQ_SAMPLE = [
  { rank: 'A', suit: '♠' },
  { rank: '2', suit: '♥' },
  { rank: '3', suit: '♣' },
  { rank: '4', suit: '♦' },
  { isJoker: true, label: 'Joker acting as 5' },
  { rank: '6', suit: '♠' },
  { rank: 'Q', suit: '♥' },
  { rank: 'K', suit: '♣' },
];

export default function RulesModal({
  ruleset = 'sequence',
  onClose,
  onOpenShortcuts,
}) {
  const titleId = useId();
  const normalizedRuleset = ruleset === 'rummy_lite' ? 'rummy_lite' : 'sequence';
  const [activeTab, setActiveTab] = useState(normalizedRuleset);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose?.();
    }
  };

  const tabs = [
    { id: 'rummy_lite', label: 'Rummy Lite', isCurrent: normalizedRuleset === 'rummy_lite' },
    { id: 'sequence', label: 'Royal Sequence', isCurrent: normalizedRuleset === 'sequence' },
    { id: 'scoring', label: 'Scoring & Penalties', isCurrent: false },
  ];

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="luxury-glass rounded-3xl max-w-2xl w-full max-h-[88vh] flex flex-col relative animate-fade-in overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-4 border-b border-white/10 shrink-0">
          <div>
            <h2
              id={titleId}
              className="font-display text-xl md:text-2xl font-bold text-gold-metallic tracking-wide"
            >
              Rules &amp; Scoring Guide
            </h2>
            <p className="text-xs md:text-sm text-slate-300 mt-0.5">
              Active mode:{' '}
              <span className="font-bold text-emerald-300">
                {normalizedRuleset === 'rummy_lite' ? 'Rummy Lite (4:3:3)' : 'Royal Sequence (A–K)'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules modal"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          className="flex gap-2 px-6 pt-3 pb-2 border-b border-slate-800/80 bg-slate-950/40 overflow-x-auto shrink-0"
          role="tablist"
          aria-label="Rulebook sections"
        >
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs md:text-sm font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-2 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  isSelected
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                }`}
              >
                <span>{tab.label}</span>
                {tab.isCurrent && (
                  <span
                    className={`text-[11px] font-black px-1.5 py-0.5 rounded-md ${
                      isSelected
                        ? 'bg-slate-950/20 text-slate-950'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    }`}
                  >
                    Active
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-xs md:text-sm text-slate-200 custom-scroll">
          {activeTab === 'rummy_lite' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-black text-amber-300 uppercase tracking-wider text-xs">
                  Objective &amp; Setup
                </h3>
                <p className="text-slate-300 leading-relaxed">
                  Dealt <strong className="text-white">10 cards</strong> each (54-card deck for 2–3 players; 108-card double deck for 4 players). Draw from the <strong className="text-white">Deck</strong> or <strong className="text-white">Discard Pile</strong> to hold 11 cards, then discard 1 card back down to 10.
                </p>
                <p className="text-slate-300 leading-relaxed">
                  To declare victory, organize all 10 cards into <strong className="text-emerald-300">one 4-card meld</strong> and <strong className="text-emerald-300">two 3-card melds</strong> (4:3:3). <strong className="text-amber-300">At least one meld MUST be a Pure Run</strong> (zero jokers or wilds).
                </p>
              </section>

              <section className="space-y-3">
                <h3 className="font-black text-amber-300 uppercase tracking-wider text-xs">
                  Visual Meld Examples
                </h3>
                <ExampleShowcase
                  badge="Pure Run ✓ Required"
                  badgeTone="emerald"
                  caption="Same suit, consecutive ranks, NO jokers or wilds"
                  cards={PURE_RUN_CARDS}
                />
                <ExampleShowcase
                  badge="Impure Run ✓"
                  badgeTone="amber"
                  caption="Same suit run using a Joker/Wild for J♥ (A-2-3 or Q-K-A valid; no wrap)"
                  cards={IMPURE_RUN_CARDS}
                />
                <ExampleShowcase
                  badge="Valid Set ✓"
                  badgeTone="indigo"
                  caption="3 or 4 cards of the same rank in distinct suits"
                  cards={VALID_SET_CARDS}
                />
              </section>

              <section className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-1.5">
                <h3 className="font-black text-amber-300 uppercase tracking-wider text-xs">
                  Wild Joker Cut Card
                </h3>
                <p className="text-slate-300 leading-relaxed">
                  When Wild Joker mode is enabled, one random card is flipped face-up at the start of each round. Every card sharing that rank acts as a <strong className="text-amber-300">Wildcard</strong> across all suits (0 deadwood points), alongside printed Jokers.
                </p>
              </section>
            </>
          )}

          {activeTab === 'sequence' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-black text-amber-300 uppercase tracking-wider text-xs">
                  Objective &amp; Setup
                </h3>
                <p className="text-slate-300 leading-relaxed">
                  Played with two standard decks plus 4 Jokers (<strong className="text-white">108 cards</strong>). Each player is dealt <strong className="text-white">13 cards</strong>. On your turn, draw 1 card (14 total) from the Deck or Discard Pile, then discard 1 redundant card back to 13.
                </p>
                <p className="text-slate-300 leading-relaxed">
                  Be the first player to hold <strong className="text-emerald-300">all 13 distinct ranks from Ace (A) to King (K)</strong> in any combination of suits!
                </p>
              </section>

              <ExampleShowcase
                badge="Royal Sequence A–K ✓"
                badgeTone="emerald"
                caption="All 13 unique ranks in any suits · Jokers fill missing gaps"
                cards={ROYAL_SEQ_SAMPLE}
              />

              <section className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-2">
                <h3 className="font-black text-amber-300 uppercase tracking-wider text-xs">
                  Pro Strategy Tips
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
                  <li>
                    <strong className="text-white">Watch the Sequence Tracker:</strong> Hover or tap duplicate ranks in the top tracker to highlight redundant cards you can safely discard.
                  </li>
                  <li>
                    <strong className="text-white">Wildcards &amp; Jokers:</strong> Printed Jokers (and Wild Cut Cards when enabled) automatically fill any missing rank in your A–K sequence.
                  </li>
                  <li>
                    <strong className="text-white">No Re-Discard Loop:</strong> You cannot pick up the top discard card and immediately discard that exact same card unless declaring a win.
                  </li>
                </ul>
              </section>
            </>
          )}

          {activeTab === 'scoring' && (
            <>
              <section className="space-y-2.5">
                <h3 className="font-black text-amber-300 uppercase tracking-wider text-xs">
                  Card Deadwood Values
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="bg-slate-950/65 border border-slate-800 rounded-xl p-3 space-y-1">
                    <div className="text-xs font-black text-rose-300 uppercase">Face &amp; Ace</div>
                    <div className="text-xl font-black font-mono text-white">10 pts</div>
                    <p className="text-[11px] text-slate-400">A, J, Q, and K each count 10 points</p>
                  </div>
                  <div className="bg-slate-950/65 border border-slate-800 rounded-xl p-3 space-y-1">
                    <div className="text-xs font-black text-sky-300 uppercase">Number Cards</div>
                    <div className="text-xl font-black font-mono text-white">2–10 pts</div>
                    <p className="text-[11px] text-slate-400">Face value (e.g. 7♠ = 7 pts)</p>
                  </div>
                  <div className="bg-slate-950/65 border border-slate-800 rounded-xl p-3 space-y-1">
                    <div className="text-xs font-black text-amber-300 uppercase">Jokers &amp; Wilds</div>
                    <div className="text-xl font-black font-mono text-emerald-400">0 pts</div>
                    <p className="text-[11px] text-slate-400">Printed Jokers &amp; Wild Cut rank</p>
                  </div>
                </div>
              </section>

              <section className="space-y-2.5">
                <h3 className="font-black text-amber-300 uppercase tracking-wider text-xs">
                  Penalties &amp; Round Resolution
                </h3>
                <div className="bg-slate-950/65 border border-slate-800 rounded-2xl divide-y divide-slate-800">
                  <div className="flex items-center justify-between gap-4 p-3.5">
                    <div>
                      <div className="font-bold text-slate-100">Round Winner</div>
                      <div className="text-xs text-slate-400">Valid declaration of all melds / A–K sequence</div>
                    </div>
                    <span className="font-mono font-black text-emerald-400 text-sm shrink-0">0 pts</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 p-3.5">
                    <div>
                      <div className="font-bold text-slate-100">First-Turn Drop</div>
                      <div className="text-xs text-slate-400">Fold before drawing your first card in the round</div>
                    </div>
                    <span className="font-mono font-black text-amber-300 text-sm shrink-0">+20 pts</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 p-3.5">
                    <div>
                      <div className="font-bold text-slate-100">Mid-Round Drop</div>
                      <div className="text-xs text-slate-400">Fold after taking at least one turn</div>
                    </div>
                    <span className="font-mono font-black text-orange-300 text-sm shrink-0">+40 pts</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 p-3.5">
                    <div>
                      <div className="font-bold text-slate-100">Wrong Show Penalty / Max Cap</div>
                      <div className="text-xs text-slate-400">Invalid declaration or maximum deadwood cap per round</div>
                    </div>
                    <span className="font-mono font-black text-rose-400 text-sm shrink-0">+80 pts</span>
                  </div>
                </div>
              </section>

              <section className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-1.5">
                <h3 className="font-black text-amber-300 uppercase tracking-wider text-xs">
                  Multi-Round Match Formats
                </h3>
                <p className="text-slate-300 leading-relaxed">
                  In <strong className="text-white">First to 100</strong>, lower scores are better—reaching 100 cumulative points eliminates you until one champion remains. In <strong className="text-white">Best of 3</strong>, play 3 rounds and the lowest total score wins the trophy!
                </p>
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/50 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          {onOpenShortcuts ? (
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onOpenShortcuts();
              }}
              className="min-h-[44px] px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 transition cursor-pointer text-xs md:text-sm flex items-center justify-center gap-2 w-full sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <span aria-hidden="true">⌨️</span>
              Keyboard Shortcuts
            </button>
          ) : (
            <span className="text-xs text-slate-400 hidden sm:inline">
              Press Esc to close anytime
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-7 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl transition cursor-pointer text-sm w-full sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            Got It!
          </button>
        </div>
      </div>
    </div>
  );
}
