/**
 * Zero-dependency Procedural Web Audio API Sound Engine for CardClash.
 * Gracefully no-ops when Web Audio API is unavailable and unlocks cleanly on first user gesture.
 */

const SOUND_STORAGE_KEY = 'cardclash_sound_settings_v1';
const DEFAULT_SETTINGS = Object.freeze({ muted: false, volume: 0.7 });

let audioCtx = null;
let masterGain = null;
let compressor = null;
let noiseBuffer = null;
let unlockListenersAttached = false;

function clampVolume(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_SETTINGS.volume;
  return Math.min(1, Math.max(0, Math.round(num * 100) / 100));
}

function readStoredSettings() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_SETTINGS };
    }
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      muted: Boolean(parsed?.muted),
      volume: clampVolume(parsed?.volume ?? DEFAULT_SETTINGS.volume),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

let settings = readStoredSettings();

function persistSettings() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

function syncMasterGain() {
  if (!audioCtx || !masterGain) return;
  try {
    const now = audioCtx.currentTime;
    const target = settings.muted ? 0 : settings.volume;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(target, now, 0.015);
  } catch {
    // Ignore Web Audio scheduling errors
  }
}

function getAudioContextConstructor() {
  if (typeof window === 'undefined') return null;
  return window.AudioContext || window.webkitAudioContext || null;
}

function ensureAudioContext() {
  if (audioCtx) return audioCtx;
  const AudioCtor = getAudioContextConstructor();
  if (!AudioCtor) return null;

  try {
    audioCtx = new AudioCtor();
    compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, audioCtx.currentTime);
    compressor.knee.setValueAtTime(18, audioCtx.currentTime);
    compressor.ratio.setValueAtTime(6, audioCtx.currentTime);
    compressor.attack.setValueAtTime(0.004, audioCtx.currentTime);
    compressor.release.setValueAtTime(0.14, audioCtx.currentTime);

    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(settings.muted ? 0 : settings.volume, audioCtx.currentTime);

    masterGain.connect(compressor);
    compressor.connect(audioCtx.destination);
    return audioCtx;
  } catch {
    audioCtx = null;
    masterGain = null;
    compressor = null;
    return null;
  }
}

function getNoiseBuffer(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

export function unlockAudio() {
  const ctx = ensureAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      const p = ctx.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

function attachUnlockListeners() {
  if (unlockListenersAttached || typeof window === 'undefined') return;
  unlockListenersAttached = true;

  const events = ['pointerdown', 'keydown', 'touchstart', 'click'];
  const handleUnlock = () => {
    unlockAudio();
    if (audioCtx && audioCtx.state === 'running') {
      events.forEach((evt) => window.removeEventListener(evt, handleUnlock, true));
    }
  };

  events.forEach((evt) => window.addEventListener(evt, handleUnlock, { capture: true, passive: true }));
}

attachUnlockListeners();

function preparePlay() {
  if (settings.muted || settings.volume <= 0) return null;
  const ctx = ensureAudioContext();
  if (!ctx || !masterGain) return null;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function scheduleTone(ctx, {
  type = 'sine',
  freq = 440,
  endFreq = null,
  startTime = ctx.currentTime,
  duration = 0.12,
  attack = 0.008,
  gain = 0.16,
  filterFreq = null,
}) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (endFreq !== null && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
  }

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(gain, startTime + Math.min(attack, duration * 0.45));
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  if (filterFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    osc.connect(filter);
    filter.connect(env);
  } else {
    osc.connect(env);
  }

  env.connect(masterGain);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

function scheduleNoiseBurst(ctx, {
  startTime = ctx.currentTime,
  duration = 0.08,
  filterType = 'bandpass',
  freq = 1600,
  endFreq = null,
  q = 1.4,
  gain = 0.14,
  attack = 0.006,
}) {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, startTime);
  if (endFreq !== null && endFreq !== freq) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), startTime + duration);
  }
  filter.Q.setValueAtTime(q, startTime);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(gain, startTime + Math.min(attack, duration * 0.4));
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  src.connect(filter);
  filter.connect(env);
  env.connect(masterGain);

  const maxOffset = Math.max(0, src.buffer.duration - duration - 0.01);
  const offset = Math.random() * maxOffset;
  src.start(startTime, offset, duration + 0.015);
}

/* ==========================================================================
   Public Settings API
   ========================================================================== */
export function getSoundSettings() {
  return { ...settings };
}

export function setSoundMuted(muted) {
  settings = { ...settings, muted: Boolean(muted) };
  persistSettings();
  syncMasterGain();
  return { ...settings };
}

export function setSoundVolume(volume) {
  settings = { ...settings, volume: clampVolume(volume) };
  persistSettings();
  syncMasterGain();
  return { ...settings };
}

/* ==========================================================================
   Procedural Casino & Card Sound Effects
   ========================================================================== */

/** Warm card riffle shuffle cascade */
export function playShuffle() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;
  const steps = 10;

  for (let i = 0; i < steps; i += 1) {
    const t = now + i * 0.028 + (i > 4 ? 0.012 : 0);
    const sweep = 1100 + i * 165;
    scheduleNoiseBurst(ctx, {
      startTime: t,
      duration: 0.036,
      filterType: 'bandpass',
      freq: sweep,
      endFreq: sweep * 0.72,
      q: 1.8,
      gain: 0.11,
      attack: 0.004,
    });
  }
}

/** Soft crisp paper swoosh when dealing a card */
export function playDeal() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;

  scheduleNoiseBurst(ctx, {
    startTime: now,
    duration: 0.075,
    filterType: 'bandpass',
    freq: 1400,
    endFreq: 2600,
    q: 1.2,
    gain: 0.14,
    attack: 0.005,
  });
  scheduleTone(ctx, {
    type: 'triangle',
    freq: 320,
    endFreq: 210,
    startTime: now,
    duration: 0.045,
    attack: 0.004,
    gain: 0.05,
  });
}

/** Delicate tactile tick when selecting/deselecting a card */
export function playCardSelect() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;

  scheduleTone(ctx, {
    type: 'sine',
    freq: 620,
    endFreq: 480,
    startTime: now,
    duration: 0.042,
    attack: 0.003,
    gain: 0.1,
  });
  scheduleNoiseBurst(ctx, {
    startTime: now,
    duration: 0.024,
    filterType: 'highpass',
    freq: 2200,
    q: 0.9,
    gain: 0.05,
    attack: 0.003,
  });
}

/** Snappy upward card slide flick when drawing from deck or discard */
export function playDraw() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;

  scheduleNoiseBurst(ctx, {
    startTime: now,
    duration: 0.095,
    filterType: 'bandpass',
    freq: 1200,
    endFreq: 2900,
    q: 1.4,
    gain: 0.16,
    attack: 0.008,
  });
  scheduleTone(ctx, {
    type: 'sine',
    freq: 360,
    endFreq: 540,
    startTime: now + 0.015,
    duration: 0.065,
    attack: 0.006,
    gain: 0.075,
  });
}

/** Soft casino felt thud + paper slap when discarding */
export function playDiscard() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;

  scheduleTone(ctx, {
    type: 'sine',
    freq: 145,
    endFreq: 68,
    startTime: now,
    duration: 0.11,
    attack: 0.004,
    gain: 0.22,
  });
  scheduleNoiseBurst(ctx, {
    startTime: now,
    duration: 0.065,
    filterType: 'lowpass',
    freq: 1550,
    endFreq: 480,
    q: 0.8,
    gain: 0.15,
    attack: 0.004,
  });
}

/** Warm harmonic triad chime for completing a valid meld */
export function playMeld() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99]; // C5, E5, G5

  notes.forEach((freq, idx) => {
    scheduleTone(ctx, {
      type: 'triangle',
      freq,
      startTime: now + idx * 0.055,
      duration: 0.28,
      attack: 0.01,
      gain: 0.13,
      filterFreq: 2800,
    });
  });
}

/** Sparkling royal ascending arpeggio for completing a Pure Sequence */
export function playPureMeld() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 987.77, 1046.5]; // C5, E5, G5, B5, C6

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.052;
    scheduleTone(ctx, {
      type: 'sine',
      freq,
      startTime: start,
      duration: 0.36,
      attack: 0.008,
      gain: 0.13,
    });
    scheduleTone(ctx, {
      type: 'triangle',
      freq: freq * 2,
      startTime: start,
      duration: 0.18,
      attack: 0.006,
      gain: 0.035,
      filterFreq: 4200,
    });
  });
}

/** Gentle inviting two-note bell ping when your turn begins */
export function playTurnStart() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;

  scheduleTone(ctx, {
    type: 'sine',
    freq: 587.33, // D5
    startTime: now,
    duration: 0.18,
    attack: 0.01,
    gain: 0.11,
  });
  scheduleTone(ctx, {
    type: 'sine',
    freq: 880, // A5
    startTime: now + 0.085,
    duration: 0.28,
    attack: 0.01,
    gain: 0.12,
  });
}

/** Soft non-harsh double wooden thump for invalid action / warning */
export function playError() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;

  scheduleTone(ctx, {
    type: 'triangle',
    freq: 195,
    endFreq: 148,
    startTime: now,
    duration: 0.09,
    attack: 0.006,
    gain: 0.16,
    filterFreq: 680,
  });
  scheduleTone(ctx, {
    type: 'triangle',
    freq: 150,
    endFreq: 112,
    startTime: now + 0.095,
    duration: 0.12,
    attack: 0.006,
    gain: 0.15,
    filterFreq: 560,
  });
}

/** Celebratory warm fanfare chord progression on victory */
export function playVictory() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;
  const melody = [
    { freq: 523.25, time: 0.0, dur: 0.22 }, // C5
    { freq: 659.25, time: 0.1, dur: 0.22 }, // E5
    { freq: 783.99, time: 0.2, dur: 0.24 }, // G5
    { freq: 1046.5, time: 0.32, dur: 0.65 }, // C6
  ];

  melody.forEach((n) => {
    scheduleTone(ctx, {
      type: 'triangle',
      freq: n.freq,
      startTime: now + n.time,
      duration: n.dur,
      attack: 0.012,
      gain: 0.15,
      filterFreq: 3200,
    });
  });

  // Warm supporting chord beneath final C6
  [523.25, 659.25, 783.99].forEach((freq) => {
    scheduleTone(ctx, {
      type: 'sine',
      freq,
      startTime: now + 0.32,
      duration: 0.62,
      attack: 0.02,
      gain: 0.08,
    });
  });
}

/** Gentle resolved descending cadence on defeat */
export function playDefeat() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [440.0, 392.0, 349.23, 293.66]; // A4, G4, F4, D4

  notes.forEach((freq, idx) => {
    scheduleTone(ctx, {
      type: 'sine',
      freq,
      startTime: now + idx * 0.14,
      duration: idx === notes.length - 1 ? 0.5 : 0.22,
      attack: 0.015,
      gain: 0.11,
    });
  });
}

/** Light friendly marimba/bubble bloop for chat & reactions */
export function playChat() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;

  scheduleTone(ctx, {
    type: 'sine',
    freq: 480,
    endFreq: 760,
    startTime: now,
    duration: 0.09,
    attack: 0.008,
    gain: 0.11,
  });
}

/** Subtle crisp woodblock tick for turn countdown final seconds */
export function playTimerTick() {
  const ctx = preparePlay();
  if (!ctx) return;
  const now = ctx.currentTime;

  scheduleTone(ctx, {
    type: 'sine',
    freq: 980,
    endFreq: 720,
    startTime: now,
    duration: 0.032,
    attack: 0.002,
    gain: 0.08,
  });
}
