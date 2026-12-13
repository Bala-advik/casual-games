import { useMemo, useState, useRef, useCallback } from 'react'

const NOTABLE_STYLES = {
  brilliant: { color: '#22d3ee', radius: 3.4, label: 'Brilliant' },
  blunder: { color: '#f87171', radius: 3.4, label: 'Blunder' },
  mistake: { color: '#fb923c', radius: 2.9, label: 'Mistake' },
  missed_win: { color: '#fbbf24', radius: 3.1, label: 'Missed Win' },
}

function clampEvalNormalized(cp, mate) {
  if (mate !== null && mate !== undefined) {
    if (mate === 0) {
      return typeof cp === 'number' && !Number.isNaN(cp) ? (cp >= 0 ? 1 : -1) : 0
    }
    return mate > 0 ? 1 : -1
  }
  if (typeof cp !== 'number' || Number.isNaN(cp)) return 0
  return Math.max(-1, Math.min(1, Math.tanh(cp / 4.2)))
}

function formatEvalText(cp, mate) {
  if (mate !== null && mate !== undefined) {
    if (mate === 0) return '#'
    return `${mate > 0 ? '+' : '-'}M${Math.abs(mate)}`
  }
  if (typeof cp !== 'number' || Number.isNaN(cp)) return '0.0'
  if (Math.abs(cp) < 0.05) return '0.0'
  return `${cp > 0 ? '+' : ''}${cp.toFixed(1)}`
}

export default function EvalChart({
  moveAnalyses = [],
  evalTimeline = null,
  viewIndex = 0,
  onSelectHistoryIndex,
  compact = false,
  height = 96,
}) {
  const svgRef = useRef(null)
  const [hoverIdx, setHoverIdx] = useState(null)

  // Build unified series from evalTimeline or moveAnalyses
  const points = useMemo(() => {
    if (Array.isArray(evalTimeline) && evalTimeline.length > 0) {
      const normalized = evalTimeline.map((pt, i) => ({
        plyIndex:
          typeof pt.plyIndex === 'number'
            ? pt.plyIndex
            : typeof pt.ply === 'number'
            ? pt.ply
            : i,
        evalCp: typeof pt.evalCp === 'number' ? pt.evalCp : typeof pt.evalAfter === 'number' ? pt.evalAfter : 0,
        mate: pt.mate ?? pt.mateAfter ?? null,
        classification: pt.classification || null,
        san: pt.san || null,
        color: pt.color || (i % 2 === 1 ? 'w' : 'b'),
      }))
      if (normalized[0]?.plyIndex !== 0) {
        normalized.unshift({
          plyIndex: 0,
          evalCp: 0.2,
          mate: null,
          classification: null,
          san: 'Start',
          color: null,
        })
      }
      return normalized
    }

    if (!Array.isArray(moveAnalyses) || moveAnalyses.length === 0) {
      return []
    }

    const sorted = [...moveAnalyses].sort((a, b) => a.plyIndex - b.plyIndex)
    const series = [
      {
        plyIndex: 0,
        evalCp: typeof sorted[0]?.evalBefore === 'number' ? sorted[0].evalBefore : 0.2,
        mate: null,
        classification: null,
        san: 'Start',
        color: null,
      },
    ]

    for (const m of sorted) {
      series.push({
        plyIndex: m.plyIndex,
        evalCp: typeof m.evalAfter === 'number' ? m.evalAfter : 0,
        mate: m.mateAfter ?? null,
        classification: m.classification || null,
        san: m.san || null,
        color: m.color || null,
      })
    }
    return series
  }, [evalTimeline, moveAnalyses])

  const W = 320
  const H = compact ? 64 : height
  const padY = 6
  const innerH = H - padY * 2
  const midY = H / 2

  const plotted = useMemo(() => {
    if (points.length < 2) return []
    const denom = Math.max(1, points.length - 1)
    return points.map((pt, i) => {
      const norm = clampEvalNormalized(pt.evalCp, pt.mate)
      const x = (i / denom) * W
      const y = midY - norm * (innerH / 2)
      return { ...pt, idx: i, x, y }
    })
  }, [points, innerH, midY])

  const { linePath, areaPath } = useMemo(() => {
    if (plotted.length < 2) return { linePath: '', areaPath: '' }
    const line = plotted
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ')
    const area = `${line} L${plotted[plotted.length - 1].x.toFixed(1)},${midY.toFixed(
      1
    )} L${plotted[0].x.toFixed(1)},${midY.toFixed(1)} Z`
    return { linePath: line, areaPath: area }
  }, [plotted, midY])

  const findNearestPoint = useCallback(
    (clientX) => {
      if (!svgRef.current || plotted.length === 0) return null
      const rect = svgRef.current.getBoundingClientRect()
      if (rect.width <= 0) return null
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
      const idx = Math.round(ratio * (plotted.length - 1))
      return plotted[idx] || null
    },
    [plotted]
  )

  const handlePointerMove = (e) => {
    const pt = findNearestPoint(e.clientX)
    setHoverIdx(pt ? pt.idx : null)
  }

  const handleClick = (e) => {
    const pt = findNearestPoint(e.clientX)
    if (pt && onSelectHistoryIndex) {
      onSelectHistoryIndex(pt.plyIndex)
    }
  }

  if (plotted.length < 2) {
    if (compact) return null
    return (
      <div className="p-3 rounded-xl bg-[#101522]/90 border border-white/10 text-center">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Advantage Graph
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Run Full Game Review to plot the move-by-move evaluation swing.
        </p>
      </div>
    )
  }

  const activePoint =
    plotted.find((p) => p.plyIndex === viewIndex) ||
    plotted[Math.min(viewIndex, plotted.length - 1)] ||
    plotted[0]

  const inspectedPoint =
    hoverIdx !== null && plotted[hoverIdx] ? plotted[hoverIdx] : activePoint

  const inspectedMoveLabel =
    inspectedPoint.plyIndex === 0
      ? 'Start'
      : `${Math.ceil(inspectedPoint.plyIndex / 2)}.${
          inspectedPoint.plyIndex % 2 === 0 ? '..' : ''
        } ${inspectedPoint.san || ''}`.trim()

  const inspectedEvalStr = formatEvalText(inspectedPoint.evalCp, inspectedPoint.mate)
  const inspectedPositive =
    inspectedPoint.mate !== null && inspectedPoint.mate !== undefined
      ? inspectedPoint.mate === 0
        ? (inspectedPoint.evalCp ?? 0) >= 0
        : inspectedPoint.mate > 0
      : (inspectedPoint.evalCp ?? 0) >= 0

  return (
    <div className="rounded-xl bg-[#101522]/90 border border-amber-300/15 overflow-hidden select-none">
      {/* Header bar */}
      <div className="px-3 py-1.5 border-b border-white/[0.06] flex items-center justify-between text-[11px]">
        <span className="font-bold uppercase tracking-wider text-slate-400">
          Advantage Graph
        </span>
        <div className="flex items-center gap-2 font-mono">
          <span className="text-stone-300 font-bold">{inspectedMoveLabel}</span>
          <span
            className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
              inspectedPositive
                ? 'bg-[#f0ebd8] text-[#111622]'
                : 'bg-[#1a2233] text-stone-200 border border-white/15'
            }`}
          >
            {inspectedEvalStr}
          </span>
        </div>
      </div>

      {/* Interactive SVG Area Sparkline */}
      <div className="relative px-1.5 py-1">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          onClick={handleClick}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIdx(null)}
          role="img"
          aria-label="Game evaluation advantage chart. Click to jump to a move."
          className="w-full cursor-pointer block rounded-lg overflow-hidden bg-[#1e1c19]"
          style={{ height: `${H}px` }}
        >
          <defs>
            <clipPath id="eval-clip-white">
              <rect x="0" y="0" width={W} height={midY} />
            </clipPath>
            <clipPath id="eval-clip-black">
              <rect x="0" y={midY} width={W} height={H - midY} />
            </clipPath>
            <linearGradient id="eval-white-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#eeeed2" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#eeeed2" stopOpacity="0.35" />
            </linearGradient>
            <linearGradient id="eval-black-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f0e0c" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#050504" stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {/* Subtle background bands */}
          <rect x="0" y="0" width={W} height={midY} fill="#252320" />
          <rect x="0" y={midY} width={W} height={H - midY} fill="#141311" />

          {/* White advantage fill (above midline) */}
          <path
            d={areaPath}
            fill="url(#eval-white-grad)"
            clipPath="url(#eval-clip-white)"
          />

          {/* Black advantage fill (below midline) */}
          <path
            d={areaPath}
            fill="url(#eval-black-grad)"
            clipPath="url(#eval-clip-black)"
          />

          {/* Equality midline */}
          <line
            x1="0"
            y1={midY}
            x2={W}
            y2={midY}
            stroke="rgba(255,255,255,0.2)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          {/* Evaluation curve stroke */}
          <path
            d={linePath}
            fill="none"
            stroke="#f5c563"
            strokeWidth="1.9"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Turning-point markers (brilliant, blunder, mistake, missed_win) */}
          {plotted.map((p) => {
            const style = p.classification ? NOTABLE_STYLES[p.classification] : null
            if (!style) return null
            return (
              <circle
                key={`marker-${p.plyIndex}`}
                cx={p.x}
                cy={p.y}
                r={style.radius}
                fill={style.color}
                stroke="#161512"
                strokeWidth="1.1"
              />
            )
          })}

          {/* Hover guide line */}
          {hoverIdx !== null && plotted[hoverIdx] && (
            <line
              x1={plotted[hoverIdx].x}
              y1="0"
              x2={plotted[hoverIdx].x}
              y2={H}
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="1"
            />
          )}

          {/* Active viewIndex vertical cursor & dot */}
          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                y1="0"
                x2={activePoint.x}
                y2={H}
                stroke="#769656"
                strokeWidth="1.6"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="4"
                fill="#baca44"
                stroke="#161512"
                strokeWidth="1.5"
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  )
}
