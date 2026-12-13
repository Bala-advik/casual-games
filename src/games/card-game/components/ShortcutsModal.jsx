import { useEffect, useId } from 'react';

const SHORTCUT_GROUPS = [
  {
    title: 'Turn Actions',
    accent: 'text-emerald-400',
    items: [
      { keys: ['D'], label: 'Draw card from Deck' },
      { keys: ['P'], label: 'Pick top card from Discard Pile' },
      { keys: ['X', 'Del'], label: 'Discard selected card' },
      { keys: ['W'], label: 'Declare / Show winning hand' },
    ],
  },
  {
    title: 'Hand & Sorting',
    accent: 'text-amber-400',
    items: [
      { keys: ['←', '→'], label: 'Navigate cards in hand' },
      { keys: ['Space', 'Enter'], label: 'Select or deselect focused card' },
      { keys: ['1'], label: 'Sort hand by Rank' },
      { keys: ['2'], label: 'Sort hand by Suit' },
      { keys: ['3'], label: 'Sort hand by Melds' },
    ],
  },
  {
    title: 'Rummy Lite Melds',
    accent: 'text-indigo-400',
    modeTag: 'rummy_lite',
    items: [
      { keys: ['M'], label: 'Meld selected cards into slot' },
      { keys: ['A'], label: 'Auto-arrange optimal 4:3:3 melds' },
      { keys: ['U'], label: 'Undo last meld placement' },
    ],
  },
  {
    title: 'Panels & Overlays',
    accent: 'text-sky-400',
    items: [
      { keys: ['R'], label: 'Open / close Rules Guide' },
      { keys: ['L'], label: 'Toggle Game Logs drawer' },
      { keys: ['?'], label: 'Show Keyboard Shortcuts' },
      { keys: ['Esc'], label: 'Close modal or clear selection' },
    ],
  },
];

function KeyCap({ label }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[30px] h-7 px-2 rounded-lg bg-slate-800 border border-slate-600 border-b-2 border-b-slate-950 text-xs font-mono font-bold text-amber-300 shadow-sm">
      {label}
    </kbd>
  );
}

export default function ShortcutsModal({ ruleset = 'sequence', onClose }) {
  const titleId = useId();
  const isRummy = ruleset === 'rummy_lite';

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

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="bg-slate-900 rounded-3xl border border-slate-700/90 max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl relative animate-fade-in overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-slate-800 shrink-0">
          <div>
            <h2
              id={titleId}
              className="text-xl md:text-2xl font-black text-amber-400 tracking-wide flex items-center gap-2.5"
            >
              <span aria-hidden="true">⌨️</span>
              Keyboard Shortcuts
            </h2>
            <p className="text-xs md:text-sm text-slate-300 mt-0.5">
              Play faster without touching the mouse. Shortcuts pause while typing in inputs.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 custom-scroll">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SHORTCUT_GROUPS.map((group) => {
              const isModeGroup = Boolean(group.modeTag);
              const isActiveMode = !isModeGroup || (group.modeTag === 'rummy_lite' && isRummy);
              return (
                <section
                  key={group.title}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    isModeGroup && !isActiveMode
                      ? 'bg-slate-950/35 border-slate-800/70 opacity-75'
                      : 'bg-slate-950/60 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className={`text-xs font-black uppercase tracking-wider ${group.accent}`}>
                      {group.title}
                    </h3>
                    {isModeGroup && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                        {isRummy ? 'Active' : 'Rummy Lite'}
                      </span>
                    )}
                  </div>

                  <ul className="space-y-2.5">
                    {group.items.map((item) => (
                      <li
                        key={item.label}
                        className="flex items-center justify-between gap-3 text-xs md:text-sm"
                      >
                        <span className="text-slate-200">{item.label}</span>
                        <span className="flex items-center gap-1 shrink-0">
                          {item.keys.map((key, idx) => (
                            <span key={key} className="inline-flex items-center gap-1">
                              {idx > 0 && (
                                <span className="text-[11px] text-slate-400 font-semibold">/</span>
                              )}
                              <KeyCap label={key} />
                            </span>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/50 flex items-center justify-between gap-4 shrink-0">
          <span className="text-xs text-slate-300 hidden sm:inline">
            Tip: Press <KeyCap label="?" /> anytime at the table to open this guide.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl transition cursor-pointer text-sm w-full sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
