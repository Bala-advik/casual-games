import { useEffect, useId } from 'react';

const VARIANT_STYLES = {
  danger: {
    glow: 'bg-rose-500/15',
    confirmBtn:
      'bg-rose-600 hover:bg-rose-500 text-white shadow-[0_0_18px_rgba(225,29,72,0.35)] focus-visible:ring-rose-400',
    iconBg: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  },
  primary: {
    glow: 'bg-emerald-500/15',
    confirmBtn:
      'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.35)] focus-visible:ring-emerald-300',
    iconBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
  amber: {
    glow: 'bg-amber-500/15',
    confirmBtn:
      'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-[0_0_18px_rgba(245,158,11,0.35)] focus-visible:ring-amber-300',
    iconBg: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  },
};

const CANCEL_VARIANTS = {
  secondary:
    'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 focus-visible:ring-slate-400',
  ghost:
    'bg-transparent hover:bg-slate-800/80 text-slate-300 border border-slate-700/70 focus-visible:ring-slate-400',
};

export default function ConfirmModal({
  title,
  message,
  onConfirm,
  onCancel,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  hideCancel = false,
  variant = 'danger',
  cancelVariant = 'secondary',
  icon = null,
}) {
  const titleId = useId();
  const descId = useId();
  const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.danger;
  const cancelStyle = CANCEL_VARIANTS[cancelVariant] || CANCEL_VARIANTS.secondary;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (hideCancel) {
          onConfirm?.();
        } else {
          onCancel?.();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hideCancel, onCancel, onConfirm]);

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      if (hideCancel) {
        onConfirm?.();
      } else {
        onCancel?.();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
    >
      <div className="bg-slate-900 border border-slate-700/90 rounded-2xl shadow-2xl max-w-sm w-full p-6 text-center animate-fade-in relative overflow-hidden">
        <div
          className={`absolute top-0 left-1/2 -translate-x-1/2 w-full h-1/2 ${styles.glow} rounded-full blur-[50px] pointer-events-none`}
          aria-hidden="true"
        />

        {icon && (
          <div
            className={`w-12 h-12 mx-auto mb-3 rounded-full border flex items-center justify-center text-2xl relative z-10 ${styles.iconBg}`}
            aria-hidden="true"
          >
            {icon}
          </div>
        )}

        <h2
          id={titleId}
          className="text-xl md:text-2xl font-black text-slate-100 mb-2 relative z-10"
        >
          {title}
        </h2>

        <p
          id={descId}
          className="text-sm text-slate-300 mb-6 leading-relaxed relative z-10"
        >
          {message}
        </p>

        <div className="flex flex-col-reverse sm:flex-row gap-3 justify-center relative z-10">
          {!hideCancel && (
            <button
              type="button"
              onClick={onCancel}
              autoFocus={variant === 'danger'}
              className={`min-h-[44px] px-5 py-2.5 font-bold rounded-xl transition cursor-pointer text-sm w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ${cancelStyle}`}
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            autoFocus={hideCancel || variant !== 'danger'}
            className={`min-h-[44px] px-5 py-2.5 font-bold rounded-xl transition cursor-pointer text-sm w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ${styles.confirmBtn}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
