const TONE_STYLES = {
  info: 'bg-[#141a28]/95 border-amber-300/25 text-stone-100',
  success: 'bg-emerald-950/95 border-emerald-400/45 text-emerald-100',
  warning: 'bg-amber-950/95 border-amber-400/45 text-amber-100',
  error: 'bg-red-950/95 border-red-400/45 text-red-100',
}

const DEFAULT_ICONS = {
  info: 'ℹ️',
  success: '✓',
  warning: '⚠️',
  error: '✕',
}

export default function Toast({ toasts = [], onDismiss }) {
  if (!Array.isArray(toasts) || toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-5 z-[60] flex flex-col gap-2 w-[calc(100%-2rem)] sm:w-auto max-w-sm pointer-events-none"
    >
      {toasts.map((toast) => {
        const tone = TONE_STYLES[toast.tone] ? toast.tone : 'info'
        const icon = toast.icon || DEFAULT_ICONS[tone]
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto px-3.5 py-2.5 rounded-xl border shadow-2xl backdrop-blur-sm flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold ${TONE_STYLES[tone]}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm shrink-0 leading-none">{icon}</span>
              <span className="truncate">{toast.message}</span>
            </div>
            {onDismiss && (
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="text-stone-400 hover:text-white text-xs px-1 cursor-pointer shrink-0"
              >
                ✕
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
