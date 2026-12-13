export default function EvalBar({
  evalScore = 0,
  isMate = false,
  mateIn = null,
  flipped = false,
  depth = null,
  winner = null,
}) {
  const safeScore = Number.isFinite(evalScore) ? evalScore : 0

  // Determine side with advantage & White's bar share (0..100)
  let whitePercent
  let isWhiteAdvantage
  let displayLabel
  let tooltipValue

  if (isMate && mateIn !== null) {
    if (mateIn > 0) {
      isWhiteAdvantage = true
      whitePercent = 100
      displayLabel = `M${mateIn}`
      tooltipValue = `Mate in ${mateIn} for White`
    } else if (mateIn < 0) {
      isWhiteAdvantage = false
      whitePercent = 0
      displayLabel = `M${Math.abs(mateIn)}`
      tooltipValue = `Mate in ${Math.abs(mateIn)} for Black`
    } else {
      // mateIn === 0 (checkmate delivered on board)
      isWhiteAdvantage =
        winner === 'w' ? true : winner === 'b' ? false : safeScore >= 0
      whitePercent = isWhiteAdvantage ? 100 : 0
      displayLabel = '#'
      tooltipValue = isWhiteAdvantage
        ? 'Checkmate — White wins'
        : 'Checkmate — Black wins'
    }
  } else {
    // Sigmoid curve so small advantages are visible and large advantages saturate gracefully
    const clampedCp = Math.max(-12, Math.min(12, safeScore))
    const raw = 50 + 50 * (2 / (1 + Math.exp(-0.28 * clampedCp)) - 1)
    whitePercent = Math.max(4, Math.min(96, raw))

    const isEqual = Math.abs(safeScore) < 0.05
    isWhiteAdvantage = isEqual ? true : safeScore > 0

    if (isEqual) {
      displayLabel = '0.0'
      tooltipValue = '0.00 (Equal)'
    } else if (Math.abs(safeScore) >= 10) {
      const rounded = Math.round(safeScore)
      displayLabel = rounded > 0 ? `+${rounded}` : `${rounded}`
      tooltipValue = `${safeScore > 0 ? '+' : ''}${safeScore.toFixed(2)}`
    } else {
      displayLabel = `${safeScore > 0 ? '+' : ''}${safeScore.toFixed(1)}`
      tooltipValue = `${safeScore > 0 ? '+' : ''}${safeScore.toFixed(2)}`
    }
  }

  // Match visual orientation to board:
  // Not flipped: White at bottom, Black at top
  // Flipped: Black at bottom, White at top
  const bottomColor = flipped ? 'b' : 'w'
  const bottomPercent = bottomColor === 'w' ? whitePercent : 100 - whitePercent
  const showLabelOnBottom =
    (bottomColor === 'w' && isWhiteAdvantage) ||
    (bottomColor === 'b' && !isWhiteAdvantage)

  const topBgClass = bottomColor === 'w' ? 'bg-[#121722]' : 'bg-[#f0ebd8]'
  const bottomBgClass = bottomColor === 'w' ? 'bg-[#f0ebd8]' : 'bg-[#121722]'
  const topTextClass = bottomColor === 'w' ? 'text-stone-200' : 'text-slate-900'
  const bottomTextClass =
    bottomColor === 'w' ? 'text-slate-900' : 'text-stone-200'

  const tooltip = `Evaluation: ${tooltipValue}${
    depth ? ` (depth ${depth})` : ''
  }`

  const meterValue = isMate && mateIn !== null
    ? (isWhiteAdvantage ? 10 : -10)
    : Math.max(-10, Math.min(10, Number(safeScore.toFixed(2))))

  return (
    <div
      role="meter"
      aria-label="Position evaluation"
      aria-valuemin={-10}
      aria-valuemax={10}
      aria-valuenow={meterValue}
      aria-valuetext={tooltipValue}
      title={tooltip}
      className="chess-eval-frame flex flex-col relative w-5 sm:w-6 lg:w-7 self-stretch bg-[#121722] rounded-lg overflow-hidden select-none shrink-0"
    >
      {/* Top half fill */}
      <div
        className={`w-full flex-1 ${topBgClass} relative flex items-start justify-center pt-1.5 transition-colors duration-300`}
      >
        {!showLabelOnBottom && (
          <span
            className={`text-[8px] sm:text-[10px] font-mono font-extrabold tabular-nums ${topTextClass} z-20 select-none leading-none tracking-tighter px-0.5`}
          >
            {displayLabel}
          </span>
        )}
      </div>

      {/* Bottom half fill (animated height) */}
      <div
        className={`absolute bottom-0 left-0 right-0 ${bottomBgClass} flex items-end justify-center pb-1.5 transition-[height,background-color] duration-350 ease-out`}
        style={{ height: `${bottomPercent}%` }}
      >
        {showLabelOnBottom && (
          <span
            className={`text-[8px] sm:text-[10px] font-mono font-extrabold tabular-nums ${bottomTextClass} z-20 select-none leading-none tracking-tighter px-0.5`}
          >
            {displayLabel}
          </span>
        )}
      </div>

      {/* Center 50% equality tick */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-0 right-0 -translate-y-1/2 h-[1.5px] bg-amber-300/65 z-10"
      />
    </div>
  )
}
