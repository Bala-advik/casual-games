import { useEffect } from 'react'

const SHORTCUT_GROUPS = [
  {
    title: 'Move History & Replay',
    items: [
      { keys: ['←'], desc: 'Previous move' },
      { keys: ['→'], desc: 'Next move' },
      { keys: ['Home', '↑'], desc: 'Jump to starting position' },
      { keys: ['End', '↓'], desc: 'Jump to live / latest move' },
      { keys: ['Space'], desc: 'Play / pause auto-replay' },
    ],
  },
  {
    title: 'Gameplay & Actions',
    items: [
      { keys: ['H'], desc: 'Request Stockfish tactical hint' },
      { keys: ['Z'], desc: 'Undo / takeback move' },
      { keys: ['F'], desc: 'Flip board orientation' },
      { keys: ['M'], desc: 'Toggle sound effects' },
      { keys: ['N'], desc: 'Start a new game' },
    ],
  },
  {
    title: 'Annotations & Interface',
    items: [
      { keys: ['Right-Click'], desc: 'Highlight square (Shift/Alt/Ctrl for colors)' },
      { keys: ['Right-Drag'], desc: 'Draw tactical arrow on board' },
      { keys: ['?'], desc: 'Toggle this shortcuts guide' },
      { keys: ['Esc'], desc: 'Cancel selection or close modal' },
    ],
  },
]

export default function ShortcutsModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="chess-panel w-full max-w-md max-h-[88dvh] rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-[#0e131e]/95 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2
              id="shortcuts-modal-title"
              className="chess-font-display chess-gold-text text-lg font-bold tracking-wide"
            >
              Keyboard Shortcuts
            </h2>
            <p className="text-xs text-slate-400">
              Navigate moves and control the board effortlessly
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts modal"
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center text-sm cursor-pointer transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                {group.title}
              </div>
              <div className="rounded-xl bg-[#0e131e]/90 border border-white/[0.08] divide-y divide-white/[0.06]">
                {group.items.map((item) => (
                  <div
                    key={item.desc}
                    className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="text-stone-300 font-medium">{item.desc}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k, idx) => (
                        <span key={k} className="inline-flex items-center gap-1">
                          {idx > 0 && (
                            <span className="text-slate-500 text-[10px]">/</span>
                          )}
                          <kbd className="px-2 py-0.5 rounded-md bg-[#192030] border border-amber-300/20 border-b-2 text-amber-100 font-mono font-bold text-[11px] shadow-xs">
                            {k}
                          </kbd>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
