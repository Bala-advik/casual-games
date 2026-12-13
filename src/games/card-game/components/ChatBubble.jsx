import { useEffect } from 'react';

const POSITION_CLASSES = {
  top: 'bottom-full mb-2.5 left-1/2 -translate-x-1/2',
  bottom: 'top-full mt-2.5 left-1/2 -translate-x-1/2',
  left: 'right-full mr-2.5 top-1/2 -translate-y-1/2',
  right: 'left-full ml-2.5 top-1/2 -translate-y-1/2',
};

const POINTER_CLASSES = {
  top: '-bottom-1.5 left-1/2 -translate-x-1/2 border-r border-b',
  bottom: '-top-1.5 left-1/2 -translate-x-1/2 border-l border-t',
  left: '-right-1.5 top-1/2 -translate-y-1/2 border-r border-t',
  right: '-left-1.5 top-1/2 -translate-y-1/2 border-l border-b',
};

export default function ChatBubble({
  message,
  position = 'top',
  senderName,
  durationMs = 4500,
  onClear,
}) {
  const normalized =
    typeof message === 'string'
      ? { text: message, emoji: null, senderName: senderName || null }
      : message && typeof message === 'object'
        ? {
            text: message.text || '',
            emoji: message.emoji || null,
            senderName: message.senderName || senderName || null,
          }
        : null;

  const hasContent = Boolean(normalized && (normalized.text || normalized.emoji));
  const messageKey = hasContent
    ? `${normalized.senderName || ''}|${normalized.emoji || ''}|${normalized.text || ''}`
    : '';

  useEffect(() => {
    if (!hasContent || !onClear) return undefined;
    const timer = setTimeout(() => {
      onClear();
    }, durationMs);
    return () => clearTimeout(timer);
  }, [hasContent, messageKey, durationMs, onClear]);

  if (!hasContent) return null;

  const posClass = POSITION_CLASSES[position] || POSITION_CLASSES.top;
  const pointerClass = POINTER_CLASSES[position] || POINTER_CLASSES.top;
  const isEmojiOnly = Boolean(normalized.emoji && !normalized.text);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`absolute ${posClass} z-50 pointer-events-none chat-bubble-popup animate-fade-in`}
    >
      <div className="bg-slate-900/95 text-amber-300 font-bold text-xs sm:text-sm px-3.5 py-2 rounded-2xl border border-amber-400/40 shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-md relative max-w-[220px] sm:max-w-[260px] flex items-center gap-1.5">
        {normalized.senderName && (
          <span className="text-[11px] font-black text-slate-300 shrink-0">
            {normalized.senderName}:
          </span>
        )}
        {normalized.emoji && (
          <span className={isEmojiOnly ? 'text-xl leading-none' : 'text-sm leading-none'} aria-hidden="true">
            {normalized.emoji}
          </span>
        )}
        {normalized.text && (
          <span className="truncate leading-snug text-amber-200">{normalized.text}</span>
        )}
        <div
          aria-hidden="true"
          className={`absolute w-3 h-3 bg-slate-900 border-amber-400/40 rotate-45 ${pointerClass}`}
        />
      </div>
    </div>
  );
}
