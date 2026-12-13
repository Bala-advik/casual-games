import { useState, useEffect } from 'react'

const FEN_PRESETS = [
  {
    label: 'Starting Position',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  },
  {
    label: 'Sicilian Najdorf',
    fen: 'rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 6',
  },
  {
    label: 'Queen’s Gambit',
    fen: 'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3',
  },
  {
    label: 'Lucena Rook Endgame',
    fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
  },
]

export default function ImportExportModal(props) {
  if (!props.isOpen) return null
  return <ImportExportModalContent {...props} />
}

function ImportExportModalContent({
  onClose,
  currentFen = '',
  currentPgn = '',
  onLoadFen,
  onLoadPgn,
  onCopySuccess,
  initialTab = 'export',
}) {
  const [tab, setTab] = useState(initialTab)
  const [fenInput, setFenInput] = useState('')
  const [pgnInput, setPgnInput] = useState('')
  const [error, setError] = useState('')
  const [copiedField, setCopiedField] = useState(null)

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const copyText = async (text, fieldKey, label) => {
    if (!text) return
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      } else {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
      setCopiedField(fieldKey)
      onCopySuccess?.(`${label} copied to clipboard`)
      setTimeout(() => setCopiedField((prev) => (prev === fieldKey ? null : prev)), 1800)
    } catch {
      setError(`Could not copy ${label}. Please select and copy manually.`)
    }
  }

  const handleDownloadPgn = () => {
    if (!currentPgn) return
    const blob = new Blob([currentPgn], { type: 'application/x-chess-pgn;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `play-chess-${new Date().toISOString().slice(0, 10)}.pgn`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    onCopySuccess?.('PGN file downloaded')
  }

  const handleSubmitFen = (e) => {
    e.preventDefault()
    setError('')
    const trimmed = fenInput.trim()
    if (!trimmed) {
      setError('Please enter a FEN string.')
      return
    }
    const res = onLoadFen?.(trimmed)
    if (res && res.ok === false) {
      setError(res.error || 'Invalid FEN string. Check piece placement and turn fields.')
      return
    }
    if (res === false) {
      setError('Invalid FEN string.')
      return
    }
    setFenInput('')
    onClose?.()
  }

  const handleSubmitPgn = (e) => {
    e.preventDefault()
    setError('')
    const trimmed = pgnInput.trim()
    if (!trimmed) {
      setError('Please paste a PGN game.')
      return
    }
    const res = onLoadPgn?.(trimmed)
    if (res && res.ok === false) {
      setError(res.error || 'Could not parse PGN. Ensure moves are valid SAN.')
      return
    }
    if (res === false) {
      setError('Could not parse PGN.')
      return
    }
    setPgnInput('')
    onClose?.()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-export-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="chess-panel w-full max-w-lg max-h-[90dvh] rounded-2xl flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-[#0e131e]/95 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2
              id="import-export-title"
              className="chess-font-display chess-gold-text text-lg font-bold tracking-wide"
            >
              PGN &amp; FEN Studio
            </h2>
            <p className="text-xs text-slate-400">
              Share your game or load any position for analysis
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center text-sm cursor-pointer transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 border-b border-white/[0.08] bg-[#0c101a] text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setTab('export')
              setError('')
            }}
            className={`py-2.5 transition-colors cursor-pointer ${
              tab === 'export'
                ? 'bg-[#192030] text-amber-200 border-b-2 border-amber-300'
                : 'text-slate-400 hover:text-stone-100'
            }`}
          >
            📤 Export Current Game
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('import')
              setError('')
            }}
            className={`py-2.5 transition-colors cursor-pointer ${
              tab === 'import'
                ? 'bg-[#192030] text-amber-200 border-b-2 border-amber-300'
                : 'text-slate-400 hover:text-stone-100'
            }`}
          >
            📥 Load FEN / PGN
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-500/40 text-red-200 font-semibold">
              {error}
            </div>
          )}

          {tab === 'export' ? (
            <>
              {/* Current FEN */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-extrabold uppercase tracking-wider text-stone-300 text-[11px]">
                    Current Position (FEN)
                  </label>
                  <button
                    type="button"
                    onClick={() => copyText(currentFen, 'fen', 'FEN')}
                    className="px-2.5 py-1 rounded-md bg-[#769656]/25 hover:bg-[#769656]/40 text-[#baca44] font-bold border border-[#769656]/40 transition-colors cursor-pointer"
                  >
                    {copiedField === 'fen' ? '✓ Copied!' : 'Copy FEN'}
                  </button>
                </div>
                <input
                  type="text"
                  readOnly
                  value={currentFen}
                  onFocus={(e) => e.target.select()}
                  className="w-full px-3 py-2 rounded-lg bg-[#141311] border border-white/10 text-stone-200 font-mono text-[11px] focus:outline-none focus:border-[#769656]"
                />
              </div>

              {/* Full PGN */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-extrabold uppercase tracking-wider text-stone-300 text-[11px]">
                    Game Notation (PGN)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyText(currentPgn, 'pgn', 'PGN')}
                      className="px-2.5 py-1 rounded-md bg-[#769656]/25 hover:bg-[#769656]/40 text-[#baca44] font-bold border border-[#769656]/40 transition-colors cursor-pointer"
                    >
                      {copiedField === 'pgn' ? '✓ Copied!' : 'Copy PGN'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadPgn}
                      className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/15 text-stone-200 font-bold border border-white/10 transition-colors cursor-pointer"
                    >
                      ⬇ .pgn
                    </button>
                  </div>
                </div>
                <textarea
                  readOnly
                  rows={7}
                  value={currentPgn}
                  onFocus={(e) => e.target.select()}
                  className="w-full px-3 py-2 rounded-lg bg-[#141311] border border-white/10 text-stone-200 font-mono text-[11px] leading-relaxed resize-none focus:outline-none focus:border-[#769656]"
                />
              </div>
            </>
          ) : (
            <>
              {/* Import FEN */}
              <form onSubmit={handleSubmitFen} className="space-y-2">
                <label className="font-extrabold uppercase tracking-wider text-stone-300 text-[11px] block">
                  Play / Analyze From FEN
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={fenInput}
                    onChange={(e) => setFenInput(e.target.value)}
                    placeholder="Paste FEN (e.g. rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1)"
                    className="flex-1 px-3 py-2 rounded-lg bg-[#141311] border border-white/10 text-stone-100 font-mono text-[11px] placeholder:text-stone-500 focus:outline-none focus:border-[#769656]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-lg bg-[#769656] hover:bg-[#86a864] text-white font-black transition-colors cursor-pointer shrink-0"
                  >
                    Load FEN
                  </button>
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {FEN_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setFenInput(preset.fen)
                        setError('')
                      }}
                      className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-stone-300 hover:text-white text-[11px] font-semibold border border-white/5 transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </form>

              <div className="border-t border-white/10" />

              {/* Import PGN */}
              <form onSubmit={handleSubmitPgn} className="space-y-2">
                <label className="font-extrabold uppercase tracking-wider text-stone-300 text-[11px] block">
                  Import Full PGN for Replay &amp; Review
                </label>
                <textarea
                  rows={5}
                  value={pgnInput}
                  onChange={(e) => setPgnInput(e.target.value)}
                  placeholder={'Paste PGN moves here...\ne.g. 1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6'}
                  className="w-full px-3 py-2 rounded-lg bg-[#141311] border border-white/10 text-stone-100 font-mono text-[11px] placeholder:text-stone-500 resize-none focus:outline-none focus:border-[#769656]"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black transition-colors cursor-pointer"
                >
                  Import PGN &amp; Open Board
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
