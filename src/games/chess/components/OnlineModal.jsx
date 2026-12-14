import { useState, useEffect } from 'react'
import { TIME_CONTROLS } from '../chess/timeControls'
import { isValidRoomCode, normalizeRoomCode } from '../chess/multiplayer'

const COLOR_OPTIONS = [
  { id: 'w', label: 'White', icon: '♔' },
  { id: 'random', label: 'Random', icon: '🎲' },
  { id: 'b', label: 'Black', icon: '♚' },
]

export default function OnlineModal({
  isOpen,
  onClose,
  status = 'idle', // 'idle' | 'hosting' | 'joining' | 'connected' | 'error'
  roomCode = '',
  inviteUrl = '',
  error = null,
  initialInviteCode = '',
  defaultTimeControlId = 'rapid_10_0',
  onHostRoom,
  onJoinRoom,
  onCancelRoom,
  onClearError,
  onCopySuccess,
}) {
  const [tab, setTab] = useState(initialInviteCode ? 'join' : 'create')
  const [nickname, setNickname] = useState(() => (initialInviteCode ? 'Guest' : 'Player 1'))
  const [colorChoice, setColorChoice] = useState('random')
  const [timeControlId, setTimeControlId] = useState(defaultTimeControlId)
  const [joinCodeInput, setJoinCodeInput] = useState(initialInviteCode || '')
  const [copiedField, setCopiedField] = useState(null) // 'code' | 'link' | null

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        if (status === 'hosting' || status === 'joining') {
          onCancelRoom?.()
        }
        onClose?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, status, onCancelRoom, onClose])

  if (!isOpen) return null

  const normalizedJoinCode = normalizeRoomCode(joinCodeInput)
  const joinCodeValid = isValidRoomCode(normalizedJoinCode)

  const handleCopy = async (text, field, label) => {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopiedField(field)
      onCopySuccess?.(`${label} copied!`)
      setTimeout(() => setCopiedField(null), 2000)
    } catch {
      onCopySuccess?.('Could not access clipboard — please copy manually.')
    }
  }

  const handleCreateSubmit = (e) => {
    e.preventDefault()
    onClearError?.()
    onHostRoom?.({
      playerName: nickname.trim() || 'Host',
      colorChoice,
      timeControlId,
    })
  }

  const handleJoinSubmit = (e) => {
    e.preventDefault()
    onClearError?.()
    onJoinRoom?.({
      roomCode: joinCodeInput,
      playerName: nickname.trim() || 'Guest',
    })
  }

  const handleCloseClick = () => {
    if (status === 'hosting' || status === 'joining') {
      onCancelRoom?.()
    }
    onClose?.()
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in"
      onClick={handleCloseClick}
      role="dialog"
      aria-modal="true"
      aria-label="1v1 Online Chess Lobby"
    >
      <div
        className="chess-panel w-full max-w-md rounded-2xl overflow-hidden shadow-2xl border border-amber-300/30 animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.08] bg-gradient-to-r from-[#192030] to-[#121724] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-base shrink-0">
              🌐
            </span>
            <div className="min-w-0">
              <h2 className="chess-font-display chess-gold-text text-base sm:text-lg font-bold leading-tight">
                1v1 Online Match
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Direct peer-to-peer chess via room code or invite link
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseClick}
            aria-label="Close Online Modal"
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-slate-300 hover:text-white flex items-center justify-center text-sm font-bold cursor-pointer transition-colors shrink-0"
          >
            ✕
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Tabs (hidden while actively hosting so user focuses on sharing code) */}
          {status !== 'hosting' && (
            <div className="grid grid-cols-2 gap-1.5 chess-well p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setTab('create')
                  onClearError?.()
                }}
                className={`py-2 px-3 rounded-lg transition-all cursor-pointer ${
                  tab === 'create'
                    ? 'bg-gradient-to-b from-amber-300/22 to-amber-500/12 text-amber-200 border border-amber-300/40 shadow-xs'
                    : 'text-slate-400 hover:text-stone-100 border border-transparent'
                }`}
              >
                ✨ Create Room
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('join')
                  onClearError?.()
                }}
                className={`py-2 px-3 rounded-lg transition-all cursor-pointer ${
                  tab === 'join'
                    ? 'bg-gradient-to-b from-emerald-400/22 to-emerald-600/12 text-emerald-200 border border-emerald-400/40 shadow-xs'
                    : 'text-slate-400 hover:text-stone-100 border border-transparent'
                }`}
              >
                🔗 Join Room
              </button>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="font-black text-rose-100">Connection Issue</div>
                <p className="opacity-90 leading-snug">{error.message}</p>
              </div>
              <button
                type="button"
                onClick={onClearError}
                className="text-rose-300 hover:text-white text-xs font-bold cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>
          )}

          {/* Active Hosting Lobby View */}
          {status === 'hosting' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#0e131e] border border-amber-300/30 text-center space-y-2.5">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-amber-300/90">
                  Room Code
                </span>
                <div className="font-mono text-3xl sm:text-4xl font-black tracking-[0.22em] text-stone-50 select-all">
                  {roomCode || '······'}
                </div>
                <p className="text-[11px] text-slate-400">
                  Share this code or invite link with a friend to start immediately.
                </p>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!roomCode}
                    onClick={() => handleCopy(roomCode, 'code', 'Room code')}
                    className="py-2 px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] disabled:opacity-40 text-stone-100 border border-white/15 text-xs font-bold cursor-pointer transition-colors"
                  >
                    {copiedField === 'code' ? '✓ Copied Code' : '📋 Copy Code'}
                  </button>
                  <button
                    type="button"
                    disabled={!inviteUrl}
                    onClick={() => handleCopy(inviteUrl, 'link', 'Invite link')}
                    className="py-2 px-3 rounded-xl chess-cta-primary disabled:opacity-40 text-white text-xs font-bold cursor-pointer transition-all"
                  >
                    {copiedField === 'link' ? '✓ Copied Link' : '🔗 Copy Invite Link'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2.5 py-2 px-3 rounded-xl bg-emerald-950/35 border border-emerald-500/25 text-emerald-200 text-xs font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                <span>Waiting for opponent to join...</span>
              </div>

              <button
                type="button"
                onClick={onCancelRoom}
                className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-rose-950/50 text-stone-200 hover:text-rose-200 border border-white/10 hover:border-rose-400/35 text-xs font-bold cursor-pointer transition-colors"
              >
                Cancel Room
              </button>
            </div>
          ) : tab === 'create' ? (
            <form onSubmit={handleCreateSubmit} className="space-y-3.5">
              {/* Nickname */}
              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Your Nickname
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Player 1"
                  className="w-full px-3 py-2 rounded-xl bg-[#0b0f19] border border-white/15 focus:border-amber-300/60 focus:outline-none text-sm text-stone-100 font-medium"
                />
              </div>

              {/* Color Choice */}
              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Your Side
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {COLOR_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setColorChoice(opt.id)}
                      className={`py-2 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                        colorChoice === opt.id
                          ? 'bg-amber-400/20 border-amber-300/55 text-amber-200 shadow-xs'
                          : 'bg-[#0e131e] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span>{opt.icon}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Time Control */}
              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Time Control
                </label>
                <select
                  value={timeControlId}
                  onChange={(e) => setTimeControlId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0b0f19] border border-white/15 focus:border-amber-300/60 focus:outline-none text-sm text-stone-100 font-semibold cursor-pointer"
                >
                  {TIME_CONTROLS.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      {tc.name} ({tc.label})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl chess-cta-primary text-white font-bold text-sm cursor-pointer transition-all"
              >
                🌐 Create 1v1 Room
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoinSubmit} className="space-y-3.5">
              {/* Nickname */}
              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Your Nickname
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Guest"
                  className="w-full px-3 py-2 rounded-xl bg-[#0b0f19] border border-white/15 focus:border-amber-300/60 focus:outline-none text-sm text-stone-100 font-medium"
                />
              </div>

              {/* Room Code / Invite URL */}
              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Room Code or Invite Link
                </label>
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value)}
                  placeholder="Paste 6-char code or ?room=...#chess URL"
                  autoComplete="off"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0b0f19] border border-white/15 focus:border-emerald-400/60 focus:outline-none text-sm font-mono font-bold text-stone-100 tracking-wider"
                />
                {joinCodeInput.trim().length > 0 && (
                  <div className="text-[11px] font-mono flex items-center justify-between pt-0.5">
                    <span className={joinCodeValid ? 'text-emerald-300' : 'text-amber-300'}>
                      {joinCodeValid
                        ? `✓ Ready to join room ${normalizedJoinCode}`
                        : 'Enter a 6-character code (no 0/O/1/I)'}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={status === 'joining' || !joinCodeValid}
                className="w-full py-2.5 px-4 rounded-xl chess-cta-primary disabled:opacity-45 text-white font-bold text-sm cursor-pointer disabled:cursor-default transition-all flex items-center justify-center gap-2"
              >
                {status === 'joining' ? (
                  <>
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                    <span>Connecting to room...</span>
                  </>
                ) : (
                  <span>⚡ Join 1v1 Match</span>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
