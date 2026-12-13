import { hashString, mulberry32 } from './prng.js';
import { DIFFICULTIES } from './variants.js';

/**
 * Monthly Daily Challenge badge thresholds based on monthly points/completions.
 */
export const BADGE_TIERS = [
  {
    id: 'bronze',
    key: 'bronze',
    name: 'Bronze',
    label: 'Bronze Badge',
    minPoints: 1500,
    minCompletions: 5,
    color: '#cd7f32',
  },
  {
    id: 'silver',
    key: 'silver',
    name: 'Silver',
    label: 'Silver Badge',
    minPoints: 4500,
    minCompletions: 15,
    color: '#c0c8d8',
  },
  {
    id: 'gold',
    key: 'gold',
    name: 'Gold',
    label: 'Gold Badge',
    minPoints: 9000,
    minCompletions: 30,
    color: '#f5c542',
  },
  {
    id: 'diamond',
    key: 'diamond',
    name: 'Diamond',
    label: 'Diamond Badge',
    minPoints: 18000,
    minCompletions: 60,
    color: '#5eead4',
  },
];

/**
 * Formats a Date (or date-like value) into local 'YYYY-MM-DD'.
 * @param {Date|string|number} [date=new Date()]
 * @returns {string}
 */
export function formatDateKey(date = new Date()) {
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return date;
  }
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's local date key in 'YYYY-MM-DD' format.
 * @returns {string}
 */
export function getTodayDateKey() {
  return formatDateKey(new Date());
}

/**
 * Parses a 'YYYY-MM-DD' dateKey into local Date at noon (avoiding DST edge cases).
 * @param {string} dateKey
 * @returns {Date}
 */
export function parseDateKey(dateKey) {
  const parts = String(dateKey || getTodayDateKey()).split('-').map(Number);
  const year = parts[0] || new Date().getFullYear();
  const monthIndex = (parts[1] || 1) - 1;
  const day = parts[2] || 1;
  return new Date(year, monthIndex, day, 12, 0, 0);
}

/**
 * Returns 3 deterministic Daily Challenges for the given dateKey:
 * Classic, Irregular, and Ice Breaker.
 *
 * @param {string} [dateKey=getTodayDateKey()]
 * @returns {Array<{ key: 'classic'|'irregular'|'icebreaker', mode: 'classic'|'irregular'|'icebreaker', size: 9, difficulty: string, xp: number, stars: number, title: string, dateKey: string }>}
 */
export function getDailyChallenges(dateKey = getTodayDateKey()) {
  const normalizedKey = formatDateKey(dateKey);
  const rng = mulberry32(hashString(`daily-challenges:v1:${normalizedKey}`));

  const classicPool = ['easy', 'easy', 'medium', 'medium', 'hard'];
  const irregularPool = ['easy', 'medium', 'medium', 'hard', 'expert'];
  const icePool = ['easy', 'easy', 'medium', 'hard', 'expert'];

  const pick = (pool) => pool[Math.floor(rng() * pool.length)];

  const defs = [
    { key: 'classic', mode: 'classic', title: 'Classic', difficulty: pick(classicPool) },
    { key: 'irregular', mode: 'irregular', title: 'Irregular', difficulty: pick(irregularPool) },
    { key: 'icebreaker', mode: 'icebreaker', title: 'Ice Breaker', difficulty: pick(icePool) },
  ];

  return defs.map((def) => {
    const meta = DIFFICULTIES[def.difficulty] || DIFFICULTIES.easy;
    return {
      key: def.key,
      mode: def.mode,
      size: 9,
      difficulty: def.difficulty,
      xp: meta.xp,
      stars: meta.stars,
      title: def.title,
      dateKey: normalizedKey,
    };
  });
}

/**
 * Returns a 7-column calendar grid (35 or 42 cells, Sun..Sat) for the given month.
 * @param {number} year Full year (e.g. 2026)
 * @param {number} monthIndex 0-based month index (0 = Jan, 11 = Dec)
 * @returns {Array<{ dateKey: string, day: number, year: number, monthIndex: number, isCurrentMonth: boolean, isToday: boolean, isFuture: boolean, dayOfWeek: number }>}
 */
export function getMonthCalendarDays(year, monthIndex) {
  const todayKey = getTodayDateKey();
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startWeekday = firstOfMonth.getDay(); // 0 = Sun .. 6 = Sat
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalSlots = startWeekday + daysInMonth > 35 ? 42 : 35;

  const cells = [];
  for (let i = 0; i < totalSlots; i += 1) {
    const dayOffset = i - startWeekday + 1;
    const cellDate = new Date(year, monthIndex, dayOffset);
    const cellKey = formatDateKey(cellDate);
    const isCurrentMonth =
      cellDate.getFullYear() === year && cellDate.getMonth() === monthIndex;

    cells.push({
      dateKey: cellKey,
      day: cellDate.getDate(),
      year: cellDate.getFullYear(),
      monthIndex: cellDate.getMonth(),
      isCurrentMonth,
      isToday: cellKey === todayKey,
      isFuture: cellKey > todayKey,
      dayOfWeek: cellDate.getDay(),
    });
  }

  return cells;
}
