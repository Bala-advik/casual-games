const CARD_BACK_CLASS_MAP = {
  'royal-gold': 'card-back-royal-gold',
  'crimson-ornate': 'card-back-crimson-ornate',
  'midnight-geo': 'card-back-midnight-geo',
};

export default function Card({
  card,
  index = 0,
  totalCards = 1,
  isSelected = false,
  selectionOrder = null,
  isNewlyDrawn = false,
  isWild = false,
  isRedundant = false,
  isDragging = false,
  dragInsertSide = null,
  faceDown = false,
  cardBackTheme = 'royal-gold',
  turnState = 'opponent_turn',
  isSpacer = false,
  showDiscardOverlay = false,
  showMoveControls = false,
  canMoveLeft,
  canMoveRight,
  dealDelayMs = 0,
  onSelect,
  onDiscard,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDragEnd,
  onDrop,
  onMoveLeft,
  onMoveRight,
  onFocusCard,
}) {
  const centerIndex = (totalCards - 1) / 2;
  const offset = index - centerIndex;

  // Gentle balanced fan curve calibrated for 10-14 cards
  const rotationStep = totalCards > 12 ? 1.9 : totalCards > 9 ? 2.3 : 2.6;
  const rotation = offset * rotationStep;
  const translateValY = Math.pow(Math.abs(offset), 2) * (totalCards > 12 ? 0.85 : 1.05);
  const translateValX = offset * -1.5;

  const isCardWild = Boolean(isWild || card?.isJoker);
  const resolvedCanMoveLeft = canMoveLeft ?? index > 0;
  const resolvedCanMoveRight = canMoveRight ?? index < totalCards - 1;
  const backClass = CARD_BACK_CLASS_MAP[cardBackTheme] || 'card-back-royal-gold card-back-pattern';

  const wrapperStyle = {
    transform: `rotate(${rotation}deg) translateY(${translateValY}px) translateX(${translateValX}px)`,
    zIndex: isSelected ? 90 + index : index + 1,
    '--card-index': index,
    '--deal-delay': `${dealDelayMs}ms`,
  };

  const canInteract = !faceDown && (showDiscardOverlay ? turnState === 'player_discard' : true);

  const handleCardClick = (e) => {
    if (faceDown) return;
    if (showDiscardOverlay) {
      if (turnState === 'player_discard') {
        onSelect?.(card.id, e);
      }
      return;
    }
    onSelect?.(card.id, e);
  };

  const handleCardDoubleClick = () => {
    if (faceDown) return;
    if (turnState === 'player_discard') {
      onDiscard?.(card.id);
    }
  };

  const handleKeyDown = (e) => {
    if (faceDown) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      handleCardClick(e);
    } else if (e.key === 'ArrowLeft' && (e.altKey || e.shiftKey) && resolvedCanMoveLeft) {
      e.preventDefault();
      onMoveLeft?.(card.id);
    } else if (e.key === 'ArrowRight' && (e.altKey || e.shiftKey) && resolvedCanMoveRight) {
      e.preventDefault();
      onMoveRight?.(card.id);
    }
  };

  const handleDragStart = (e) => {
    if (faceDown) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', card.id);
    e.dataTransfer.setData('cardId', card.id);
    onDragStart?.(e, card.id);
  };

  const handleDragOver = (e) => {
    if (faceDown) return;
    e.preventDefault();
    onDragOver?.(e, card.id);
  };

  const handleDragLeave = (e) => {
    if (faceDown) return;
    onDragLeave?.(e, card.id);
  };

  const handleDragEnd = (e) => {
    if (faceDown) return;
    onDragEnd?.(e, card.id);
  };

  const handleDrop = (e) => {
    if (faceDown) return;
    e.preventDefault();
    onDrop?.(e, card.id);
  };

  const buildAriaLabel = () => {
    if (faceDown) return 'Face-down playing card';
    const parts = [card?.name || 'Playing card'];
    if (card?.isJoker) {
      parts.push('Joker wildcard');
    } else if (isWild) {
      parts.push('Wild card');
    }
    if (isNewlyDrawn) parts.push('newly drawn');
    if (isRedundant) parts.push('duplicate rank');
    if (isSelected) {
      parts.push(selectionOrder != null ? `selected #${selectionOrder}` : 'selected');
    }
    return parts.join(', ');
  };

  const insertClass =
    dragInsertSide === 'left'
      ? 'drag-insert-left'
      : dragInsertSide === 'right'
        ? 'drag-insert-right'
        : '';

  return (
    <div
      data-card-id={card?.id}
      role={faceDown ? undefined : 'button'}
      tabIndex={faceDown ? -1 : 0}
      aria-label={buildAriaLabel()}
      aria-pressed={faceDown ? undefined : isSelected}
      aria-disabled={faceDown || !canInteract ? true : undefined}
      draggable={!faceDown}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDragEnd={handleDragEnd}
      onDrop={handleDrop}
      onClick={handleCardClick}
      onDoubleClick={handleCardDoubleClick}
      onKeyDown={handleKeyDown}
      onFocus={() => !faceDown && onFocusCard?.(card.id)}
      className={`playing-card-wrapper aspect-[2/3] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 rounded-xl ${
        isSelected ? 'selected' : ''
      } ${isSpacer ? 'rummy-spacer' : ''} ${isDragging ? 'opacity-45 scale-95' : ''} ${insertClass} ${
        dealDelayMs > 0 ? 'animate-deal-in' : ''
      }`}
      style={wrapperStyle}
    >
      {/* Visual Drag Insertion Line Indicator */}
      {dragInsertSide === 'left' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-1.5 top-1 bottom-1 w-1 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.95)] z-50"
        />
      )}
      {dragInsertSide === 'right' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-1.5 top-1 bottom-1 w-1 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.95)] z-50"
        />
      )}

      <div
        className={`card-inner w-full h-full rounded-[10px] md:rounded-xl overflow-hidden relative select-none ${
          faceDown
            ? `${backClass} border-2 border-white/90 shadow-[0_6px_16px_rgba(0,0,0,0.45)]`
            : 'bg-white border border-slate-300/90 shadow-[0_8px_20px_rgba(0,0,0,0.48)]'
        } ${isSelected ? 'selected-card-jump' : ''} ${
          isNewlyDrawn && !faceDown
            ? 'ring-[3px] ring-sky-400 ring-offset-2 ring-offset-slate-950 shadow-[0_0_22px_rgba(56,189,248,0.65)] animate-card-pop'
            : ''
        } ${isCardWild && !faceDown ? 'card-wild-glow ring-2 ring-amber-400/90' : ''} ${
          isRedundant && !faceDown && !isSelected
            ? 'ring-[3px] ring-rose-400 shadow-[0_0_20px_rgba(251,113,133,0.75)] -translate-y-2'
            : ''
        }`}
      >
        {!faceDown && (
          <>
            <img
              src={card.svg}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="w-full h-full object-fill block select-none pointer-events-none"
            />

            {/* Subtle paper sheen highlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[10px] md:rounded-xl bg-gradient-to-br from-white/25 via-transparent to-slate-900/10"
            />

            {/* Printed Joker or Cut-Card Wild Badge */}
            {isCardWild && (
              <span
                className="pointer-events-none absolute top-1 left-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 text-[9.5px] sm:text-[10px] lg:text-[11px] font-black uppercase tracking-wider shadow-md border border-amber-200/80 z-20 leading-none"
              >
                {card.isJoker ? '★ JK' : '★ WILD'}
              </span>
            )}

            {/* Newly Drawn Badge */}
            {isNewlyDrawn && (
              <span className="pointer-events-none absolute top-1 right-1 bg-sky-500 text-slate-950 text-[9.5px] sm:text-[10px] lg:text-[11px] font-black px-1.5 sm:px-2 py-0.5 rounded-md shadow-md border border-sky-200 uppercase tracking-wider z-20 leading-none">
                New
              </span>
            )}

            {/* Multi-select Order Badge */}
            {isSelected && selectionOrder != null && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1.5 right-1.5 min-w-[20px] h-5 sm:min-w-[22px] sm:h-[22px] lg:min-w-[24px] lg:h-6 px-1 rounded-full bg-amber-400 text-slate-950 text-[11px] sm:text-xs font-black flex items-center justify-center shadow-md border border-amber-100 z-30"
              >
                {selectionOrder}
              </span>
            )}

            {/* Redundant Rank Highlight Badge (Sequence Mode) */}
            {isRedundant && !isSelected && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] sm:text-[10px] lg:text-[11px] font-black uppercase tracking-wider shadow-md border border-rose-300 z-20 whitespace-nowrap leading-none"
              >
                Duplicate
              </span>
            )}

            {/* Touch-friendly Left/Right Reorder Nudge Controls (above DISCARD overlay) */}
            {showMoveControls && isSelected && (onMoveLeft || onMoveRight) && (
              <div
                className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1 sm:gap-1.5 z-50"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  disabled={!resolvedCanMoveLeft}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveLeft?.(card.id);
                  }}
                  aria-label={`Move ${card.name} left`}
                  className="w-7 h-7 sm:w-8 sm:h-8 lg:w-9 lg:h-9 rounded-lg bg-slate-950/90 hover:bg-slate-800 text-amber-300 border border-amber-400/50 flex items-center justify-center text-xs sm:text-sm font-black shadow-md disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  ◀
                </button>
                <button
                  type="button"
                  disabled={!resolvedCanMoveRight}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveRight?.(card.id);
                  }}
                  aria-label={`Move ${card.name} right`}
                  className="w-7 h-7 sm:w-8 sm:h-8 lg:w-9 lg:h-9 rounded-lg bg-slate-950/90 hover:bg-slate-800 text-amber-300 border border-amber-400/50 flex items-center justify-center text-xs sm:text-sm font-black shadow-md disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  ▶
                </button>
              </div>
            )}

            {/* Discard Overlay Action Button on Card (Sequence Mode tap-to-confirm) */}
            {showDiscardOverlay && turnState === 'player_discard' && isSelected && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  onDiscard?.(card.id);
                }}
                className="absolute inset-0 bg-slate-950/70 backdrop-blur-[1px] flex items-center justify-center z-40 cursor-pointer animate-fade-in"
              >
                <span className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-lg px-2 py-1 sm:px-2.5 sm:py-1.5 lg:px-3 lg:py-1.5 text-[10px] sm:text-xs lg:text-[13px] tracking-wider shadow-lg border border-amber-200">
                  DISCARD
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
