let audioCtx = null
let cachedNoiseBuffer = null

function ensureAudioContext() {
  if (typeof window === 'undefined') return null
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (AudioContextClass) {
        audioCtx = new AudioContextClass()
      }
    }
    return audioCtx
  } catch {
    return null
  }
}

/**
 * Unlocks Web Audio on the first user gesture so sound never queues up and bursts later.
 */
export function unlockAudio() {
  try {
    const ctx = ensureAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
  } catch {
    // Ignore restricted autoplay / audio context errors
  }
}

if (typeof window !== 'undefined') {
  const handleFirstGesture = () => {
    unlockAudio()
    window.removeEventListener('pointerdown', handleFirstGesture)
    window.removeEventListener('keydown', handleFirstGesture)
  }
  window.addEventListener('pointerdown', handleFirstGesture, { passive: true })
  window.addEventListener('keydown', handleFirstGesture, { passive: true })
}

function getNoiseBuffer(ctx) {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer
  }
  const length = Math.floor(ctx.sampleRate * 0.12)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1
  }
  cachedNoiseBuffer = buffer
  return buffer
}

function playWoodTap(ctx, startTime, { freqStart, freqEnd, bodyGain, noiseFreq, noiseGain, duration, vol }) {
  // Warm wooden body resonance
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freqStart, startTime)
  osc.frequency.exponentialRampToValueAtTime(freqEnd, startTime + duration)

  gain.gain.setValueAtTime(Math.max(0.0001, bodyGain * vol), startTime)
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(startTime)
  osc.stop(startTime + duration + 0.01)

  // Crisp wood-on-wood transient click
  const noise = ctx.createBufferSource()
  noise.buffer = getNoiseBuffer(ctx)

  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(noiseFreq, startTime)
  filter.Q.setValueAtTime(1.8, startTime)

  const nGain = ctx.createGain()
  nGain.gain.setValueAtTime(Math.max(0.0001, noiseGain * vol), startTime)
  nGain.gain.exponentialRampToValueAtTime(0.001, startTime + Math.min(0.032, duration * 0.6))

  noise.connect(filter)
  filter.connect(nGain)
  nGain.connect(ctx.destination)
  noise.start(startTime)
  noise.stop(startTime + 0.04)
}

function synthesizeSound(ctx, type, vol) {
  const now = ctx.currentTime

  if (type === 'move') {
    playWoodTap(ctx, now, {
      freqStart: 185,
      freqEnd: 74,
      bodyGain: 0.18,
      noiseFreq: 1150,
      noiseGain: 0.14,
      duration: 0.062,
      vol,
    })
  } else if (type === 'castle') {
    // Double wood-clack: king followed by rook
    playWoodTap(ctx, now, {
      freqStart: 175,
      freqEnd: 72,
      bodyGain: 0.17,
      noiseFreq: 1100,
      noiseGain: 0.14,
      duration: 0.058,
      vol,
    })
    playWoodTap(ctx, now + 0.078, {
      freqStart: 215,
      freqEnd: 88,
      bodyGain: 0.16,
      noiseFreq: 1350,
      noiseGain: 0.13,
      duration: 0.055,
      vol,
    })
  } else if (type === 'capture') {
    // Punchy wood smack with crisp high transient
    playWoodTap(ctx, now, {
      freqStart: 270,
      freqEnd: 56,
      bodyGain: 0.28,
      noiseFreq: 1650,
      noiseGain: 0.26,
      duration: 0.082,
      vol,
    })
  } else if (type === 'check') {
    // Crisp alert ping with harmonic overtone
    const freqs = [
      { start: 560, end: 370, gain: 0.2, type: 'sine' },
      { start: 840, end: 555, gain: 0.09, type: 'triangle' },
    ]
    freqs.forEach(({ start, end, gain: g, type: wave }) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = wave
      osc.frequency.setValueAtTime(start, now)
      osc.frequency.exponentialRampToValueAtTime(end, now + 0.18)
      gain.gain.setValueAtTime(Math.max(0.0001, g * vol), now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now)
      osc.stop(now + 0.2)
    })
  } else if (type === 'promote') {
    // Bright ascending promotion arpeggio
    const notes = [
      { f: 523.25, t: 0, d: 0.09 },
      { f: 659.25, t: 0.065, d: 0.09 },
      { f: 783.99, t: 0.13, d: 0.11 },
      { f: 1046.5, t: 0.2, d: 0.22 },
    ]
    notes.forEach(({ f, t, d }) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(f, now + t)
      gain.gain.setValueAtTime(Math.max(0.0001, 0.17 * vol), now + t)
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + d)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + t)
      osc.stop(now + t + d + 0.015)
    })
  } else if (type === 'illegal') {
    // Subtle muted double-thump feedback
    [0, 0.07].forEach((offset) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sawtooth'
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(240, now + offset)
      osc.frequency.setValueAtTime(125, now + offset)
      osc.frequency.exponentialRampToValueAtTime(82, now + offset + 0.055)
      gain.gain.setValueAtTime(Math.max(0.0001, 0.12 * vol), now + offset)
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06)
      osc.connect(filter)
      filter.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + offset)
      osc.stop(now + offset + 0.065)
    })
  } else if (type === 'tick') {
    // Crisp low-time clock tick
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(1180, now)
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.025)
    gain.gain.setValueAtTime(Math.max(0.0001, 0.11 * vol), now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.032)
  } else if (type === 'premove') {
    // Soft tactile click when queuing a premove
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(340, now)
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.035)
    gain.gain.setValueAtTime(Math.max(0.0001, 0.11 * vol), now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.042)
  } else if (type === 'gameStart') {
    // Warm two-note chime
    const notes = [
      { f: 392.0, t: 0, d: 0.11 },
      { f: 523.25, t: 0.09, d: 0.18 },
    ]
    notes.forEach(({ f, t, d }) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(f, now + t)
      gain.gain.setValueAtTime(Math.max(0.0001, 0.16 * vol), now + t)
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + d)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + t)
      osc.stop(now + t + d + 0.02)
    })
  } else if (type === 'draw') {
    // Calm neutral cadence
    const notes = [
      { f: 440, t: 0, d: 0.15 },
      { f: 349.23, t: 0.14, d: 0.24 },
    ]
    notes.forEach(({ f, t, d }) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(f, now + t)
      gain.gain.setValueAtTime(Math.max(0.0001, 0.16 * vol), now + t)
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + d)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + t)
      osc.stop(now + t + d + 0.02)
    })
  } else if (type === 'victory') {
    const notes = [
      { f: 261.63, t: 0, d: 0.12 },
      { f: 329.63, t: 0.095, d: 0.12 },
      { f: 392.0, t: 0.19, d: 0.12 },
      { f: 523.25, t: 0.29, d: 0.38 },
      { f: 659.25, t: 0.29, d: 0.34, g: 0.11 },
    ]
    notes.forEach(({ f, t, d, g = 0.22 }) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(f, now + t)
      gain.gain.setValueAtTime(Math.max(0.0001, g * vol), now + t)
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + d)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + t)
      osc.stop(now + t + d + 0.02)
    })
  } else if (type === 'gameover') {
    const freqs = [329.63, 261.63, 196.0]
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(f, now + idx * 0.115)
      gain.gain.setValueAtTime(Math.max(0.0001, 0.17 * vol), now + idx * 0.115)
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.115 + 0.23)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.115)
      osc.stop(now + idx * 0.115 + 0.25)
    })
  }
}

export function playChessSound(type = 'move', muted = false, volume = 1) {
  if (muted || volume <= 0) return
  try {
    const ctx = ensureAudioContext()
    if (!ctx) return
    const clampedVol = Math.max(0, Math.min(1, volume))

    if (ctx.state === 'running') {
      synthesizeSound(ctx, type, clampedVol)
    } else if (ctx.state === 'suspended') {
      // Only play if resume completes immediately (inside a user gesture); never queue delayed bursts
      const requestedAt = Date.now()
      ctx
        .resume()
        .then(() => {
          if (ctx.state === 'running' && Date.now() - requestedAt < 150) {
            synthesizeSound(ctx, type, clampedVol)
          }
        })
        .catch(() => {})
    }
  } catch {
    // Ignore audio context restrictions
  }
}
