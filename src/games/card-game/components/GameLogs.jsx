import { useEffect, useId, useMemo, useState } from 'react';

const CATEGORY_META = {
  draw: {
    label: 'Draw',
    icon: '🃏',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/35',
    rowClass: 'bg-sky-950/20 border-sky-900/50 text-slate-200',
  },
  discard: {
    label: 'Discard',
    icon: '📤',
    badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/35',
    rowClass: 'bg-indigo-950/20 border-indigo-900/40 text-slate-200',
  },
  meld: {
    label: 'Meld',
    icon: '✨',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
    rowClass: 'bg-emerald-950/20 border-emerald-900/50 text-emerald-100',
  },
  declare: {
    label: 'Declare',
    icon: '🏆',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    rowClass: 'bg-amber-950/25 border-amber-500/35 text-amber-200 font-semibold',
  },
  drop: {
    label: 'Drop',
    icon: '🏳️',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    rowClass: 'bg-rose-950/25 border-rose-500/30 text-rose-200',
  },
  chat: {
    label: 'Chat',
    icon: '💬',
    badgeClass: 'bg-violet-500/20 text-violet-300 border-violet-500/35',
    rowClass: 'bg-violet-950/20 border-violet-800/40 text-violet-100',
  },
  system: {
    label: 'System',
    icon: '⚙️',
    badgeClass: 'bg-slate-700/60 text-slate-300 border-slate-600/60',
    rowClass: 'bg-slate-950/50 border-slate-800/80 text-slate-300',
  },
};

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'moves', label: 'Moves' },
  { id: 'melds', label: 'Melds & Wins' },
  { id: 'chat', label: 'Chat' },
];

function inferCategory(text) {
  const lower = String(text || '').toLowerCase();
  if (lower.includes('🏆') || lower.includes('declare') || lower.includes('wins') || lower.includes('victory') || lower.includes('won')) {
    return 'declare';
  }
  if (lower.includes('dropped') || lower.includes('drop penalty') || lower.includes('wrong show') || lower.includes('timed out') || lower.includes('timeout')) {
    return 'drop';
  }
  if (lower.includes('💬') || lower.includes('said:') || lower.includes('chat')) {
    return 'chat';
  }
  if (lower.includes('meld') || lower.includes('auto-arranged') || lower.includes('pure run')) {
    return 'meld';
  }
  if (lower.includes('discarded') || lower.includes('discard')) {
    return 'discard';
  }
  if (lower.includes('drew') || lower.includes('picked up') || lower.includes('draw')) {
    return 'draw';
  }
  return 'system';
}

function normalizeLogEntry(entry, index) {
  if (typeof entry === 'string') {
    return {
      id: `log-${index}`,
      text: entry,
      category: inferCategory(entry),
      turn: null,
      timestamp: null,
    };
  }
  const text = entry?.text ?? entry?.message ?? '';
  const rawCategory = String(entry?.category ?? entry?.type ?? '').toLowerCase();
  const category = CATEGORY_META[rawCategory] ? rawCategory : inferCategory(text);
  return {
    id: entry?.id ?? `log-${index}`,
    text,
    category,
    turn: entry?.turn ?? entry?.turnNumber ?? null,
    timestamp: entry?.timestamp ?? null,
  };
}

function formatLogTime(ts) {
  if (!ts) return null;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function GameLogs({ logs = [], onClose }) {
  const titleId = useId();
  const [activeFilter, setActiveFilter] = useState('all');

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

  const normalizedLogs = useMemo(
    () => (Array.isArray(logs) ? logs.map(normalizeLogEntry) : []),
    [logs]
  );

  const filteredLogs = useMemo(() => {
    if (activeFilter === 'all') return normalizedLogs;
    if (activeFilter === 'moves') {
      return normalizedLogs.filter((l) => l.category === 'draw' || l.category === 'discard');
    }
    if (activeFilter === 'melds') {
      return normalizedLogs.filter(
        (l) => l.category === 'meld' || l.category === 'declare' || l.category === 'drop'
      );
    }
    if (activeFilter === 'chat') {
      return normalizedLogs.filter((l) => l.category === 'chat');
    }
    return normalizedLogs;
  }, [activeFilter, normalizedLogs]);

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose?.();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/65 backdrop-blur-[2px] z-50 flex justify-end"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <aside className="h-full w-full max-w-sm md:w-96 bg-slate-900 border-l border-slate-700/90 shadow-2xl flex flex-col justify-between p-4 animate-fade-in-right">
        {/* Header */}
        <div className="space-y-3 pb-3 border-b border-slate-800 shrink-0">
          <div className="flex justify-between items-center gap-2">
            <h2
              id={titleId}
              className="font-black text-amber-400 text-base tracking-wider flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                />
              </svg>
              GAME LOGS
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                {normalizedLogs.length}
              </span>
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close game logs"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-slate-800 rounded-xl text-slate-300 hover:text-white border border-transparent hover:border-slate-700 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Filter Pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Filter game logs">
            {FILTER_TABS.map((tab) => {
              const selected = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveFilter(tab.id)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    selected
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                      : 'bg-slate-950/50 text-slate-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Log Feed */}
        <div className="flex-1 overflow-y-auto my-3 pr-1 space-y-2.5 custom-scroll" aria-live="polite">
          {filteredLogs.length === 0 ? (
            <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center px-6 space-y-2">
              <span className="text-3xl opacity-75" aria-hidden="true">📜</span>
              <p className="text-sm font-bold text-slate-300">
                {normalizedLogs.length === 0 ? 'No events logged yet' : 'No matching log entries'}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                {normalizedLogs.length === 0
                  ? 'Card draws, discards, melds, declarations, and quick chat messages will appear here in real time.'
                  : 'Try switching the filter back to All to view every table event.'}
              </p>
            </div>
          ) : (
            filteredLogs.map((log) => {
              const meta = CATEGORY_META[log.category] || CATEGORY_META.system;
              const formattedTime = formatLogTime(log.timestamp);
              return (
                <div
                  key={log.id}
                  className={`p-3 rounded-xl border text-xs md:text-sm space-y-1.5 ${meta.rowClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-bold uppercase tracking-wider ${meta.badgeClass}`}
                    >
                      <span aria-hidden="true">{meta.icon}</span>
                      {meta.label}
                    </span>

                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                      {log.turn !== null && log.turn !== undefined && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-300 border border-slate-700/80">
                          T{log.turn}
                        </span>
                      )}
                      {formattedTime && <span>{formattedTime}</span>}
                    </div>
                  </div>
                  <p className="leading-snug break-words">{log.text}</p>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="text-[11px] text-slate-400 flex items-center justify-between border-t border-slate-800 pt-3 shrink-0">
          <span>CardClash Table Feed</span>
          <span className="font-mono text-slate-500">Esc to close</span>
        </div>
      </aside>
    </div>
  );
}
