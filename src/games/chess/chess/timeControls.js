/**
 * Standard chess time controls with Fischer increment support.
 */

export const TIME_CONTROLS = [
  {
    id: 'bullet_1_0',
    label: '1+0',
    name: 'Bullet 1 min',
    category: 'Bullet',
    baseSeconds: 60,
    incrementSeconds: 0,
  },
  {
    id: 'bullet_2_1',
    label: '2+1',
    name: 'Bullet 2 | 1',
    category: 'Bullet',
    baseSeconds: 120,
    incrementSeconds: 1,
  },
  {
    id: 'blitz_3_0',
    label: '3+0',
    name: 'Blitz 3 min',
    category: 'Blitz',
    baseSeconds: 180,
    incrementSeconds: 0,
  },
  {
    id: 'blitz_3_2',
    label: '3+2',
    name: 'Blitz 3 | 2',
    category: 'Blitz',
    baseSeconds: 180,
    incrementSeconds: 2,
  },
  {
    id: 'blitz_5_0',
    label: '5+0',
    name: 'Blitz 5 min',
    category: 'Blitz',
    baseSeconds: 300,
    incrementSeconds: 0,
  },
  {
    id: 'blitz_5_3',
    label: '5+3',
    name: 'Blitz 5 | 3',
    category: 'Blitz',
    baseSeconds: 300,
    incrementSeconds: 3,
  },
  {
    id: 'rapid_10_0',
    label: '10+0',
    name: 'Rapid 10 min',
    category: 'Rapid',
    baseSeconds: 600,
    incrementSeconds: 0,
  },
  {
    id: 'rapid_10_5',
    label: '10+5',
    name: 'Rapid 10 | 5',
    category: 'Rapid',
    baseSeconds: 600,
    incrementSeconds: 5,
  },
  {
    id: 'rapid_15_10',
    label: '15+10',
    name: 'Rapid 15 | 10',
    category: 'Rapid',
    baseSeconds: 900,
    incrementSeconds: 10,
  },
  {
    id: 'classical_30_0',
    label: '30+0',
    name: 'Classical 30 min',
    category: 'Classical',
    baseSeconds: 1800,
    incrementSeconds: 0,
  },
  {
    id: 'unlimited',
    label: '∞',
    name: 'Unlimited',
    category: 'Casual',
    baseSeconds: 0,
    incrementSeconds: 0,
  },
]

export function getTimeControlById(id) {
  return TIME_CONTROLS.find((tc) => tc.id === id) || TIME_CONTROLS.find((tc) => tc.id === 'rapid_10_0')
}

export function findTimeControl(baseSeconds, incrementSeconds = 0) {
  const b = Number(baseSeconds) || 0
  const inc = Number(incrementSeconds) || 0
  return (
    TIME_CONTROLS.find((tc) => tc.baseSeconds === b && tc.incrementSeconds === inc) || {
      id: b === 0 ? 'unlimited' : `custom_${b}_${inc}`,
      label: b === 0 ? '∞' : `${Math.round(b / 60)}+${inc}`,
      name: b === 0 ? 'Unlimited' : `Custom ${Math.round(b / 60)} | ${inc}`,
      category: b === 0 ? 'Casual' : b < 180 ? 'Bullet' : b < 600 ? 'Blitz' : b < 1800 ? 'Rapid' : 'Classical',
      baseSeconds: b,
      incrementSeconds: inc,
    }
  )
}

/**
 * Returns a new clocks object with Fischer increment applied to `color` after they complete a move.
 */
export function applyIncrement(clocks, color, incrementSeconds = 0) {
  if (!clocks || !color || !incrementSeconds || incrementSeconds <= 0) {
    return clocks
  }
  const current = typeof clocks[color] === 'number' ? clocks[color] : 0
  if (current <= 0) return clocks
  return {
    ...clocks,
    [color]: current + incrementSeconds * 1000,
  }
}

/**
 * Formats remaining clock time in milliseconds into MM:SS or M:SS.t under the threshold.
 */
export function formatClock(ms, { showTenthsBelowSec = 20 } = {}) {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) {
    return '0:00.0'
  }
  const totalSeconds = ms / 1000
  if (totalSeconds < showTenthsBelowSec) {
    const secs = Math.floor(totalSeconds)
    const tenths = Math.floor((ms % 1000) / 100)
    return `0:${String(secs).padStart(2, '0')}.${tenths}`
  }
  const roundedUpSec = Math.ceil(totalSeconds)
  const mins = Math.floor(roundedUpSec / 60)
  const secs = roundedUpSec % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}
