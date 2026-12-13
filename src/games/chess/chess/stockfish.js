/**
 * Stockfish Web Worker wrapper using UCI protocol.
 *
 * Key guarantees:
 * - Serialized command queue with `stop -> isready -> readyok` drain barrier
 *   (zero cross-talk or stale bestmove leakage between live eval, AI, hints, and review).
 * - ALL scores (`scoreCp`, `mate`, `evalScore`) are normalized to White's perspective
 *   (`+` = White better / White mates, `-` = Black better / Black mates).
 * - Proper timeout cleanup, AbortSignal cancellation, `bestmove (none)` handling,
 *   and automatic `worker.onerror` recovery.
 */

import { Chess } from 'chess.js'

let workerInstance = null
let isInitialized = false
let initPromise = null
let engineDirty = false
let workerGeneration = 0
let wasmFailed = false
let workerUnavailableUntil = 0

function getBaseUrl() {
  try {
    const base = import.meta.env?.BASE_URL
    if (typeof base === 'string' && base.length > 0) {
      return base.endsWith('/') ? base : `${base}/`
    }
  } catch {
    // ignore outside Vite runtime
  }
  return '/'
}

// Serialized task queue
const taskQueue = []
let activeTask = null
let analysisAbortController = new AbortController()

export function hasWebAssembly() {
  return (
    typeof WebAssembly === 'object' &&
    typeof WebAssembly.validate === 'function' &&
    WebAssembly.validate(
      Uint8Array.of(0x0, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00)
    )
  )
}

/**
 * Returns +1 if White is to move in `fen`, -1 if Black is to move.
 */
function getTurnSignFromFen(fen) {
  if (typeof fen !== 'string') return 1
  const parts = fen.trim().split(/\s+/)
  return parts[1] === 'b' ? -1 : 1
}

function normalizeBestMove(token) {
  if (!token || token === '(none)' || token === '0000' || token.length < 4) {
    return null
  }
  return token
}

function resetWorkerState() {
  workerGeneration += 1
  if (workerInstance) {
    try {
      workerInstance.terminate()
    } catch {
      // ignore termination error
    }
  }
  workerInstance = null
  isInitialized = false
  initPromise = null
  engineDirty = false
}

/**
 * Terminates the Stockfish worker and clears queued tasks.
 */
export function terminateStockfish() {
  cancelAnalysis()
  while (taskQueue.length > 0) {
    const queued = taskQueue.shift()
    queued.resolve(null)
  }
  if (activeTask) {
    activeTask.cancel?.()
    activeTask = null
  }
  resetWorkerState()
  workerUnavailableUntil = 0
}

/**
 * Cancels all in-flight and queued analysis tasks (live eval, hints, multi-PV)
 * without interrupting active bot play moves.
 */
export function cancelAnalysis() {
  try {
    analysisAbortController.abort()
  } catch {
    // ignore
  }
  analysisAbortController = new AbortController()

  // Purge queued analysis tasks immediately
  for (let i = taskQueue.length - 1; i >= 0; i--) {
    if (taskQueue[i].kind === 'analysis' && !taskQueue[i].preserveOnGlobalCancel) {
      const [removed] = taskQueue.splice(i, 1)
      removed.resolve(null)
    }
  }

  if (activeTask && activeTask.kind === 'analysis' && !activeTask.preserveOnGlobalCancel) {
    activeTask.cancel?.()
  }
}

/**
 * Creates or returns the Stockfish Web Worker instance.
 */
export function getStockfishWorker() {
  if (workerInstance) return workerInstance
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null
  if (Date.now() < workerUnavailableUntil) return null

  try {
    const base = getBaseUrl()
    const useWasm = !wasmFailed && hasWebAssembly()
    const scriptPath = useWasm
      ? `${base}stockfish/stockfish.wasm.js`
      : `${base}stockfish/stockfish.js`

    const worker = new Worker(scriptPath)
    worker.onerror = (err) => {
      console.warn('Stockfish worker error, resetting instance:', err)
      if (useWasm) {
        wasmFailed = true
      } else {
        workerUnavailableUntil = Date.now() + 30000
      }
      const current = activeTask
      activeTask = null
      resetWorkerState()
      current?.onWorkerError?.()
      drainQueue()
    }

    workerInstance = worker
    return workerInstance
  } catch (err) {
    console.warn('Could not initialize Stockfish worker:', err)
    workerUnavailableUntil = Date.now() + 30000
    return null
  }
}

/**
 * Ensures Stockfish is loaded and completes the full `uci -> uciok -> isready -> readyok` handshake.
 */
export function initStockfish() {
  if (isInitialized && workerInstance) return Promise.resolve(workerInstance)
  if (initPromise) return initPromise
  if (Date.now() < workerUnavailableUntil) return Promise.resolve(null)

  const gen = workerGeneration
  const triedWasm = !wasmFailed && hasWebAssembly()

  initPromise = new Promise((resolve) => {
    const worker = getStockfishWorker()
    if (!worker) {
      initPromise = null
      resolve(null)
      return
    }

    let settled = false
    let sentReady = false
    let timeoutId = null

    const finish = (ok) => {
      if (settled) return
      settled = true
      if (timeoutId) clearTimeout(timeoutId)
      worker.removeEventListener('message', onMessage)
      worker.removeEventListener('error', onError)
      if (gen !== workerGeneration) {
        resolve(null)
        return
      }
      if (ok) {
        isInitialized = true
        resolve(worker)
      } else {
        if (triedWasm) {
          wasmFailed = true
        } else {
          workerUnavailableUntil = Date.now() + 30000
        }
        resetWorkerState()
        resolve(null)
      }
    }

    const onMessage = (e) => {
      const line = typeof e.data === 'string' ? e.data.trim() : ''
      if (line === 'uciok' && !sentReady) {
        sentReady = true
        worker.postMessage('isready')
      } else if (line === 'readyok') {
        finish(true)
      }
    }

    const onError = () => finish(false)

    worker.addEventListener('message', onMessage)
    worker.addEventListener('error', onError)
    try {
      worker.postMessage('uci')
    } catch {
      finish(false)
      return
    }

    timeoutId = setTimeout(() => {
      finish(false)
    }, 4500)
  })

  return initPromise
}

/**
 * Waits for `readyok` after stopping any prior interrupted search so stale output is fully drained.
 */
function syncWorkerReady(worker) {
  return new Promise((resolve) => {
    if (!engineDirty) {
      resolve(true)
      return
    }

    let done = false
    let timer = null

    const finish = (ok) => {
      if (done) return
      done = true
      if (timer) clearTimeout(timer)
      worker.removeEventListener('message', onMsg)
      if (ok) engineDirty = false
      resolve(ok)
    }

    const onMsg = (e) => {
      const line = typeof e.data === 'string' ? e.data.trim() : ''
      if (line === 'readyok') {
        finish(true)
      }
    }

    worker.addEventListener('message', onMsg)
    try {
      worker.postMessage('stop')
      worker.postMessage('isready')
    } catch {
      finish(false)
      return
    }

    timer = setTimeout(() => finish(false), 1200)
  })
}

function enqueueSearch({ kind = 'analysis', signal = null, preserveOnGlobalCancel = false, execute }) {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(null)
      return
    }

    // If a new live-eval analysis arrives, supersede older queued non-review analysis tasks
    if (kind === 'analysis' && !preserveOnGlobalCancel) {
      for (let i = taskQueue.length - 1; i >= 0; i--) {
        if (taskQueue[i].kind === 'analysis' && !taskQueue[i].preserveOnGlobalCancel) {
          const [stale] = taskQueue.splice(i, 1)
          stale.resolve(null)
        }
      }
    }

    const task = {
      kind,
      signal,
      preserveOnGlobalCancel,
      execute,
      resolve,
      cancel: null,
      onWorkerError: null,
    }

    // Prioritize bot play moves ahead of queued background evals
    if (kind === 'play') {
      taskQueue.unshift(task)
      // Preempt a running live-eval (not full game review) so bot responds immediately
      if (activeTask && activeTask.kind === 'analysis' && !activeTask.preserveOnGlobalCancel) {
        activeTask.cancel?.()
      }
    } else {
      taskQueue.push(task)
    }

    drainQueue()
  })
}

async function drainQueue() {
  if (activeTask || taskQueue.length === 0) return

  const task = taskQueue.shift()
  if (task.signal?.aborted) {
    task.resolve(null)
    drainQueue()
    return
  }

  activeTask = task
  try {
    const worker = await initStockfish()
    if (!worker || task.signal?.aborted) {
      task.resolve(null)
    } else {
      const synced = await syncWorkerReady(worker)
      if (!synced || task.signal?.aborted) {
        task.resolve(null)
      } else {
        const result = await task.execute(worker, task)
        task.resolve(result)
      }
    }
  } catch (err) {
    console.warn('Stockfish task error:', err)
    task.resolve(null)
  } finally {
    if (activeTask === task) {
      activeTask = null
    }
    drainQueue()
  }
}

/**
 * Configure Stockfish Skill Level (0 - 20).
 */
export function configureEngineSkill(skillLevel = 20) {
  const worker = getStockfishWorker()
  if (!worker) return
  const clamped = Math.max(0, Math.min(20, Math.round(skillLevel)))
  worker.postMessage(`setoption name Skill Level value ${clamped}`)
}

/**
 * Converts a list of UCI moves into SAN moves starting from `fen`.
 */
function pvToSan(fen, pvUci = [], maxMoves = 8) {
  if (!fen || !Array.isArray(pvUci) || pvUci.length === 0) return []
  try {
    const chess = new Chess(fen)
    const sans = []
    const limit = Math.min(pvUci.length, maxMoves)
    for (let i = 0; i < limit; i++) {
      const uci = pvUci[i]
      if (!uci || uci.length < 4) break
      const m = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] || undefined,
      })
      if (!m) break
      sans.push(m.san)
    }
    return sans
  } catch {
    return []
  }
}

/**
 * Request best move from Stockfish for a given FEN.
 * Combines `depth` and `movetime` when both are provided so low-depth bots stay calibrated.
 * Returns White-normalized `evalScore`.
 */
export function getStockfishBestMove(fen, options = {}) {
  const { depth = null, movetime = null, skillLevel = 20, signal = null } = options
  const sign = getTurnSignFromFen(fen)
  const clampedSkill = Math.max(0, Math.min(20, Math.round(skillLevel)))

  return enqueueSearch({
    kind: 'play',
    signal,
    preserveOnGlobalCancel: true,
    execute: (worker, task) =>
      new Promise((resolve) => {
        let settled = false
        let lastEval = null
        let lastDepth = 0
        let timer = null

        const cleanup = () => {
          if (timer) clearTimeout(timer)
          worker.removeEventListener('message', handleMessage)
          signal?.removeEventListener('abort', onAbort)
        }

        const finish = (val, markDirty = false) => {
          if (settled) return
          settled = true
          cleanup()
          if (markDirty) engineDirty = true
          resolve(val)
        }

        const onAbort = () => {
          try {
            worker.postMessage('stop')
          } catch {
            // ignore
          }
          finish(null, true)
        }

        task.cancel = onAbort
        task.onWorkerError = () => finish(null, false)
        signal?.addEventListener('abort', onAbort, { once: true })

        const handleMessage = (e) => {
          const line = typeof e.data === 'string' ? e.data.trim() : ''
          if (!line) return

          if (line.startsWith('info') && line.includes('score')) {
            const isBound = line.includes('lowerbound') || line.includes('upperbound')
            const depthMatch = line.match(/\bdepth (\d+)/)
            const d = depthMatch ? parseInt(depthMatch[1], 10) : 0
            if (isBound && lastEval !== null && d <= lastDepth) return
            if (d > 0) lastDepth = d

            const cpMatch = line.match(/\bscore cp (-?\d+)/)
            const mateMatch = line.match(/\bscore mate (-?\d+)/)
            if (cpMatch) {
              lastEval = (parseInt(cpMatch[1], 10) / 100) * sign
            } else if (mateMatch) {
              const rawMate = parseInt(mateMatch[1], 10)
              const normMate = rawMate * sign
              lastEval = normMate > 0 ? 1000 - normMate : -1000 - normMate
            }
          }

          if (line.startsWith('bestmove')) {
            const parts = line.split(/\s+/)
            const bestMove = normalizeBestMove(parts[1])
            const ponder = parts[2] === 'ponder' ? normalizeBestMove(parts[3]) : null
            finish({ bestMove, ponder, evalScore: lastEval }, false)
          }
        }

        worker.addEventListener('message', handleMessage)
        worker.postMessage('setoption name MultiPV value 1')
        worker.postMessage(`setoption name Skill Level value ${clampedSkill}`)
        worker.postMessage(`position fen ${fen}`)

        // Combine depth + movetime when both are set so low-Elo bots respect their depth ceiling
        if (depth && movetime) {
          worker.postMessage(`go depth ${depth} movetime ${movetime}`)
        } else if (movetime) {
          worker.postMessage(`go movetime ${movetime}`)
        } else {
          worker.postMessage(`go depth ${depth || 10}`)
        }

        const timeoutMs = movetime
          ? movetime + 2500
          : Math.max(3500, (depth || 10) * 500)
        timer = setTimeout(() => {
          try {
            worker.postMessage('stop')
          } catch {
            // ignore
          }
          finish(null, true)
        }, timeoutMs)
      }),
  })
}

/**
 * Evaluate a single position for live eval bar or game analysis.
 * Accepts `(fen, depthNumber)` OR `(fen, { depth, movetime, signal, isReview })`.
 * Always returns White-normalized `{ scoreCp, mate, bestMove, pv, depth }` or `null` if cancelled/unavailable.
 */
export function analyzePosition(fen, depthOrOptions = 12) {
  const opts =
    typeof depthOrOptions === 'object' && depthOrOptions !== null
      ? depthOrOptions
      : { depth: depthOrOptions }

  const {
    depth = 12,
    movetime = null,
    signal = null,
    isReview = false,
  } = opts

  const sign = getTurnSignFromFen(fen)
  const effectiveSignal = signal || (isReview ? null : analysisAbortController.signal)

  return enqueueSearch({
    kind: 'analysis',
    signal: effectiveSignal,
    preserveOnGlobalCancel: isReview,
    execute: (worker, task) =>
      new Promise((resolve) => {
        let settled = false
        let timer = null
        let hasExactScore = false

        const result = {
          scoreCp: 0,
          mate: null,
          bestMove: null,
          pv: [],
          depth: 0,
        }

        const cleanup = () => {
          if (timer) clearTimeout(timer)
          worker.removeEventListener('message', handleMessage)
          effectiveSignal?.removeEventListener('abort', onAbort)
        }

        const finish = (val, markDirty = false) => {
          if (settled) return
          settled = true
          cleanup()
          if (markDirty) engineDirty = true
          resolve(val)
        }

        const onAbort = () => {
          try {
            worker.postMessage('stop')
          } catch {
            // ignore
          }
          finish(null, true)
        }

        task.cancel = onAbort
        task.onWorkerError = () => finish(null, false)
        effectiveSignal?.addEventListener('abort', onAbort, { once: true })

        const handleMessage = (e) => {
          const line = typeof e.data === 'string' ? e.data.trim() : ''
          if (!line) return

          if (line.startsWith('info') && line.includes('score')) {
            const isBound = line.includes('lowerbound') || line.includes('upperbound')
            const depthMatch = line.match(/\bdepth (\d+)/)
            const d = depthMatch ? parseInt(depthMatch[1], 10) : 0

            if (isBound && hasExactScore && d <= result.depth) return
            if (!isBound) hasExactScore = true
            if (d > 0) result.depth = d

            const cpMatch = line.match(/\bscore cp (-?\d+)/)
            const mateMatch = line.match(/\bscore mate (-?\d+)/)
            const pvMatch = line.match(/\bpv (.+)/)

            if (cpMatch) {
              result.scoreCp = Math.round((parseInt(cpMatch[1], 10) / 100) * sign * 100) / 100
              result.mate = null
            } else if (mateMatch) {
              const rawMate = parseInt(mateMatch[1], 10)
              if (rawMate === 0) {
                result.mate = 0
                result.scoreCp = sign === 1 ? -100 : 100
              } else {
                result.mate = rawMate * sign
                result.scoreCp = result.mate > 0 ? 100 : -100
              }
            }

            if (pvMatch) {
              const pvTokens = pvMatch[1].trim().split(/\s+/).filter(Boolean)
              if (pvTokens.length > 0) {
                result.pv = pvTokens
                result.bestMove = normalizeBestMove(pvTokens[0])
              }
            }
          }

          if (line.startsWith('bestmove')) {
            const parts = line.split(/\s+/)
            const bm = normalizeBestMove(parts[1])
            if (bm) result.bestMove = bm
            finish(result, false)
          }
        }

        worker.addEventListener('message', handleMessage)
        worker.postMessage('setoption name MultiPV value 1')
        worker.postMessage('setoption name Skill Level value 20')
        worker.postMessage(`position fen ${fen}`)

        if (movetime) {
          worker.postMessage(`go depth ${depth} movetime ${movetime}`)
        } else {
          worker.postMessage(`go depth ${depth}`)
        }

        const timeoutMs = movetime ? movetime + 2500 : Math.max(4500, depth * 550)
        timer = setTimeout(() => {
          try {
            worker.postMessage('stop')
          } catch {
            // ignore
          }
          finish(result, true)
        }, timeoutMs)
      }),
  })
}

/**
 * Runs Multi-PV Stockfish analysis returning top `multiPv` lines with White-normalized scores and SAN PVs.
 */
export function analyzeMultiPV(fen, { depth = 11, multiPv = 3, movetime = null, signal = null } = {}) {
  const clampedMultiPv = Math.max(1, Math.min(5, Math.round(multiPv)))
  const sign = getTurnSignFromFen(fen)
  const effectiveSignal = signal || analysisAbortController.signal

  return enqueueSearch({
    kind: 'analysis',
    signal: effectiveSignal,
    preserveOnGlobalCancel: Boolean(signal),
    execute: (worker, task) =>
      new Promise((resolve) => {
        let settled = false
        let timer = null
        const linesByRank = new Map()
        let maxDepth = 0

        const cleanup = () => {
          if (timer) clearTimeout(timer)
          worker.removeEventListener('message', handleMessage)
          effectiveSignal?.removeEventListener('abort', onAbort)
          try {
            worker.postMessage('setoption name MultiPV value 1')
          } catch {
            // ignore
          }
        }

        const buildOutput = () => {
          const lines = Array.from(linesByRank.values())
            .sort((a, b) => a.rank - b.rank)
            .map((line) => {
              const pvSan = pvToSan(fen, line.pv, 8)
              return {
                ...line,
                bestSan: pvSan[0] || line.bestMove,
                pvSan,
              }
            })
          const top = lines[0] || null
          return {
            lines,
            depth: maxDepth,
            bestMove: top?.bestMove || null,
            scoreCp: top?.scoreCp ?? 0,
            mate: top?.mate ?? null,
          }
        }

        const finish = (val, markDirty = false) => {
          if (settled) return
          settled = true
          cleanup()
          if (markDirty) engineDirty = true
          resolve(val)
        }

        const onAbort = () => {
          try {
            worker.postMessage('stop')
          } catch {
            // ignore
          }
          finish(null, true)
        }

        task.cancel = onAbort
        task.onWorkerError = () => finish(null, false)
        effectiveSignal?.addEventListener('abort', onAbort, { once: true })

        const handleMessage = (e) => {
          const line = typeof e.data === 'string' ? e.data.trim() : ''
          if (!line) return

          if (line.startsWith('info') && line.includes('score') && line.includes('pv ')) {
            const rankMatch = line.match(/\bmultipv (\d+)/)
            const rank = rankMatch ? parseInt(rankMatch[1], 10) : 1
            const depthMatch = line.match(/\bdepth (\d+)/)
            const d = depthMatch ? parseInt(depthMatch[1], 10) : 0
            if (d > maxDepth) maxDepth = d

            const cpMatch = line.match(/\bscore cp (-?\d+)/)
            const mateMatch = line.match(/\bscore mate (-?\d+)/)
            const pvMatch = line.match(/\bpv (.+)/)

            let scoreCp = 0
            let mate = null
            if (cpMatch) {
              scoreCp = Math.round((parseInt(cpMatch[1], 10) / 100) * sign * 100) / 100
            } else if (mateMatch) {
              const rawMate = parseInt(mateMatch[1], 10)
              if (rawMate === 0) {
                mate = 0
                scoreCp = sign === 1 ? -100 : 100
              } else {
                mate = rawMate * sign
                scoreCp = mate > 0 ? 100 : -100
              }
            }

            const pv = pvMatch ? pvMatch[1].trim().split(/\s+/).filter(Boolean) : []
            linesByRank.set(rank, {
              rank,
              depth: d,
              scoreCp,
              mate,
              bestMove: normalizeBestMove(pv[0]),
              pv,
            })
          }

          if (line.startsWith('bestmove')) {
            finish(buildOutput(), false)
          }
        }

        worker.addEventListener('message', handleMessage)
        worker.postMessage(`setoption name MultiPV value ${clampedMultiPv}`)
        worker.postMessage('setoption name Skill Level value 20')
        worker.postMessage(`position fen ${fen}`)

        if (movetime) {
          worker.postMessage(`go depth ${depth} movetime ${movetime}`)
        } else {
          worker.postMessage(`go depth ${depth}`)
        }

        const timeoutMs = movetime ? movetime + 3000 : Math.max(5500, depth * 700)
        timer = setTimeout(() => {
          try {
            worker.postMessage('stop')
          } catch {
            // ignore
          }
          finish(buildOutput(), true)
        }, timeoutMs)
      }),
  })
}

/**
 * Generates an on-demand tactical coach hint for the current position.
 */
export async function getHint(fen, { depth = 11, movetime = 900, signal = null } = {}) {
  const analysis = await analyzePosition(fen, {
    depth,
    movetime,
    signal,
    isReview: Boolean(signal),
  })
  if (!analysis?.bestMove) return null

  const bestMove = analysis.bestMove
  const fromSquare = bestMove.slice(0, 2)
  const toSquare = bestMove.slice(2, 4)
  const promotion = bestMove[4] || undefined
  const pvSan = pvToSan(fen, analysis.pv.length > 0 ? analysis.pv : [bestMove], 6)
  const san = pvSan[0] || bestMove

  let explanation = `Consider playing ${san} to strengthen your position.`
  try {
    const c = new Chess(fen)
    const mover = c.turn()
    const moveObj = c.move({ from: fromSquare, to: toSquare, promotion })
    const mateForMover =
      analysis.mate !== null &&
      ((mover === 'w' && analysis.mate > 0) || (mover === 'b' && analysis.mate < 0))

    if (moveObj) {
      if (san.endsWith('#')) {
        explanation = `Play ${san} for an immediate checkmate!`
      } else if (mateForMover) {
        explanation = `Play ${san} to force checkmate in ${Math.abs(analysis.mate)}!`
      } else if (moveObj.flags.includes('k') || moveObj.flags.includes('q')) {
        explanation = `Play ${san} to castle and bring your king to safety.`
      } else if (moveObj.promotion) {
        explanation = `Promote your pawn with ${san} for decisive material.`
      } else if (moveObj.captured && san.includes('+')) {
        explanation = `Capture with check (${san}) to seize the initiative.`
      } else if (moveObj.captured) {
        explanation = `Play ${san} to win material on ${toSquare}.`
      } else if (san.includes('+')) {
        explanation = `Deliver check with ${san} to disrupt the opponent's coordination.`
      } else {
        explanation = `Play ${san} (${fromSquare} → ${toSquare}) for the strongest continuation.`
      }
    }
  } catch {
    // keep default explanation
  }

  return {
    bestMove,
    fromSquare,
    toSquare,
    promotion,
    san,
    scoreCp: analysis.scoreCp,
    mate: analysis.mate,
    depth: analysis.depth,
    pv: analysis.pv,
    pvSan,
    explanation,
  }
}
