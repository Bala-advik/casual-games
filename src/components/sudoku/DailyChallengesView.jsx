import { useId, useMemo, useState } from 'react';
import {
  BADGE_TIERS,
  formatDateKey,
  getDailyChallenges,
  getMonthCalendarDays,
  getTodayDateKey,
} from '../../sudoku/daily';
import { getMonthlyProgress } from '../../sudoku/storage';
import { BadgeIcon } from './StatsView';

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAYS_SUN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_MON = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const MINI_CHALLENGES = [
  {
    size: 3,
    label: '3×3 Sprint',
    sub: 'Quick Latin',
    accent: 'from-[#284b8c] to-[#19305e] border-[#4b7bd1]/70 hover:border-[#78a8ff] text-sky-100',
    dot: 'bg-sky-400',
  },
  {
    size: 4,
    label: '4×4 Mini',
    sub: '2×2 Boxes',
    accent: 'from-[#1b6454] to-[#0f3d33] border-[#2ea086]/70 hover:border-[#5de0c1] text-emerald-100',
    dot: 'bg-emerald-400',
  },
  {
    size: 6,
    label: '6×6 Mid',
    sub: '2×3 Boxes',
    accent: 'from-[#5d3d9c] to-[#372266] border-[#8b63d9]/70 hover:border-[#b895ff] text-violet-100',
    dot: 'bg-violet-400',
  },
];

const MINI_DIFFICULTIES = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

function parseDateKey(dateKey) {
  const parts = String(dateKey || '').split('-').map(Number);
  if (parts.length === 3 && !parts.some(Number.isNaN)) {
    return { year: parts[0], monthIndex: parts[1] - 1, day: parts[2] };
  }
  const now = new Date();
  return { year: now.getFullYear(), monthIndex: now.getMonth(), day: now.getDate() };
}

function formatTabDate(dateKey) {
  const { monthIndex, day } = parseDateKey(dateKey);
  return `${MONTH_SHORT[monthIndex] || 'Jan'} ${day}`;
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

function resolveBadgeTier(badge) {
  if (!badge) return null;
  if (typeof badge === 'string') return badge.toLowerCase();
  const raw = badge.id || badge.key || badge.tier || badge.name || '';
  return raw ? String(raw).toLowerCase() : null;
}

/* ---------- Icons & Custom SVG Emblems ---------- */

function ActiveDayTabIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="18" height="17" rx="2.5" fill="#e2e8f0" />
      <path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5V9H3V6.5z" fill="#3882f6" />
      <circle cx="12" cy="15" r="3.8" fill="#ffffff" stroke="#3882f6" strokeWidth="1.4" />
      <path d="M12 13v2.2l1.5 1" stroke="#1d4ed8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CalendarTabIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" fill="#f1f5f9" />
      <path d="M3 7a2.5 2.5 0 0 1 2.5-2.5h13A2.5 2.5 0 0 1 21 7v2.5H3V7z" fill="#dc2626" />
      <rect x="6.5" y="2.5" width="2" height="4" rx="1" fill="#cbd5e1" />
      <rect x="15.5" y="2.5" width="2" height="4" rx="1" fill="#cbd5e1" />
      <g fill="#94a3b8">
        <rect x="6" y="11.5" width="2.5" height="2.2" rx="0.4" />
        <rect x="10.75" y="11.5" width="2.5" height="2.2" rx="0.4" />
        <rect x="15.5" y="11.5" width="2.5" height="2.2" rx="0.4" />
        <rect x="6" y="15.5" width="2.5" height="2.2" rx="0.4" />
        <rect x="10.75" y="15.5" width="2.5" height="2.2" rx="0.4" />
        <rect x="15.5" y="15.5" width="2.5" height="2.2" rx="0.4" />
      </g>
    </svg>
  );
}

function SunburstStarIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.2l1.6 3.5 3.6-1.4-.5 3.8 3.8.5-2.4 3 2.4 3-3.8.5.5 3.8-3.6-1.4L12 21.8l-1.6-3.5-3.6 1.4.5-3.8-3.8-.5 2.4-3-2.4-3 3.8-.5-.5-3.8 3.6 1.4L12 2.2z"
        fill="#ffffff"
      />
    </svg>
  );
}

function XpCoinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="9.5" fill="#1e40af" stroke="#f5b841" strokeWidth="1.8" />
      <circle cx="11" cy="11" r="7.2" fill="#2563eb" />
      <g fill="#e0f2fe">
        <rect x="7" y="7" width="2.2" height="2.2" rx="0.4" />
        <rect x="9.9" y="7" width="2.2" height="2.2" rx="0.4" />
        <rect x="12.8" y="7" width="2.2" height="2.2" rx="0.4" />
        <rect x="7" y="9.9" width="2.2" height="2.2" rx="0.4" />
        <rect x="9.9" y="9.9" width="2.2" height="2.2" rx="0.4" />
        <rect x="12.8" y="9.9" width="2.2" height="2.2" rx="0.4" />
        <rect x="7" y="12.8" width="2.2" height="2.2" rx="0.4" />
        <rect x="9.9" y="12.8" width="2.2" height="2.2" rx="0.4" />
        <rect x="12.8" y="12.8" width="2.2" height="2.2" rx="0.4" />
      </g>
    </svg>
  );
}

function BlueRibbonCheckIcon() {
  const rawId = useId();
  const gradId = `ribbon-blue-${rawId.replace(/:/g, '')}`;
  return (
    <svg width="24" height="26" viewBox="0 0 28 30" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="14" y1="2" x2="14" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93d5ff" />
          <stop offset="50%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>
      {/* Ribbon tails */}
      <path d="M9.5 18.5L7 28.5l4.2-2.2 2.2 2.7 1.2-9.5" fill="#1d4ed8" />
      <path d="M18.5 18.5L21 28.5l-4.2-2.2-2.2 2.7-1.2-9.5" fill="#2563eb" />
      {/* Scalloped medallion */}
      <circle cx="14" cy="11.5" r="9.2" fill={`url(#${gradId})`} stroke="#dbeafe" strokeWidth="1.6" />
      <circle cx="14" cy="11.5" r="6.8" fill="#2563eb" stroke="#93c5fd" strokeWidth="0.9" />
      <path
        d="M10.8 11.6l2.2 2.2 4.3-4.6"
        stroke="#ffffff"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GoldStarSmall() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <polygon
        points="10,1.6 12.6,6.9 18.4,7.7 14.2,11.8 15.2,17.6 10,14.8 4.8,17.6 5.8,11.8 1.6,7.7 7.4,6.9"
        fill="#facc15"
        stroke="#fef08a"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ClassicEmblem() {
  const gradId = `classic-grid-${useId().replace(/:/g, '')}`;
  return (
    <svg
      viewBox="0 0 140 140"
      className="w-28 h-28 sm:w-32 sm:h-32 drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:scale-105"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="25" y1="20" x2="115" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2f74ff" />
          <stop offset="100%" stopColor="#1b54d6" />
        </linearGradient>
      </defs>
      <g transform="rotate(14 70 70)">
        <rect
          x="23"
          y="23"
          width="94"
          height="94"
          rx="2.5"
          fill={`url(#${gradId})`}
          stroke="#ffffff"
          strokeWidth="4.2"
        />
        {/* Subtle top sheen */}
        <path d="M25 25h90v28L25 68V25z" fill="#ffffff" fillOpacity="0.08" />
        {/* Crisp 3x3 internal grid lines */}
        <line x1="54.33" y1="23" x2="54.33" y2="117" stroke="#ffffff" strokeWidth="2.8" />
        <line x1="85.66" y1="23" x2="85.66" y2="117" stroke="#ffffff" strokeWidth="2.8" />
        <line x1="23" y1="54.33" x2="117" y2="54.33" stroke="#ffffff" strokeWidth="2.8" />
        <line x1="23" y1="85.66" x2="117" y2="85.66" stroke="#ffffff" strokeWidth="2.8" />
      </g>
    </svg>
  );
}

function IrregularEmblem() {
  const gradId = `irregular-cell-${useId().replace(/:/g, '')}`;
  // 9-cell irregular polyomino matching the reference silhouette:
  // row 0: [1]
  // row 1: [0, 1, 2, 3]
  // row 2: [0, 1, 2]
  // row 3: [1]
  const cells = [
    [1, 0],
    [0, 1], [1, 1], [2, 1], [3, 1],
    [0, 2], [1, 2], [2, 2],
    [1, 3],
  ];
  const cellSize = 25;
  const offsetX = 20;
  const offsetY = 20;

  return (
    <svg
      viewBox="0 0 140 140"
      className="w-28 h-28 sm:w-32 sm:h-32 drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:scale-105"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="20" y1="20" x2="120" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f58216" />
          <stop offset="100%" stopColor="#d45b04" />
        </linearGradient>
      </defs>
      <g transform="rotate(14 70 70)">
        {cells.map(([cx, cy]) => (
          <rect
            key={`${cx}-${cy}`}
            x={offsetX + cx * cellSize}
            y={offsetY + cy * cellSize}
            width={cellSize}
            height={cellSize}
            fill={`url(#${gradId})`}
            stroke="#fff7ed"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
        ))}
        {/* Subtle gloss highlight on top cells */}
        <rect
          x={offsetX + cellSize + 1.5}
          y={offsetY + 1.5}
          width={cellSize - 3}
          height={9}
          fill="#ffffff"
          fillOpacity="0.14"
        />
      </g>
    </svg>
  );
}

function IceBreakerEmblem() {
  const uid = useId().replace(/:/g, '');
  const outerId = `ice-outer-${uid}`;
  const innerId = `ice-inner-${uid}`;
  const sheenId = `ice-sheen-${uid}`;

  return (
    <svg
      viewBox="0 0 140 140"
      className="w-28 h-28 sm:w-32 sm:h-32 drop-shadow-[0_10px_22px_rgba(56,189,248,0.45)] transition-transform duration-200 group-hover:scale-105"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={outerId} x1="22" y1="22" x2="118" y2="118" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e6fbff" />
          <stop offset="30%" stopColor="#6be1ff" />
          <stop offset="70%" stopColor="#1ca7ec" />
          <stop offset="100%" stopColor="#0b5fb8" />
        </linearGradient>
        <linearGradient id={innerId} x1="30" y1="28" x2="110" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#b8f4ff" stopOpacity="0.92" />
          <stop offset="45%" stopColor="#38bdf8" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#0369a1" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id={sheenId} x1="28" y1="28" x2="88" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      <g transform="rotate(14 70 70)">
        {/* Outer luminous frosty cube */}
        <rect
          x="23"
          y="23"
          width="94"
          height="94"
          rx="18"
          fill={`url(#${outerId})`}
          stroke="#e0faff"
          strokeWidth="3.2"
        />
        {/* Inner translucent bevel */}
        <rect
          x="30"
          y="30"
          width="80"
          height="80"
          rx="13"
          fill={`url(#${innerId})`}
          stroke="#ffffff"
          strokeOpacity="0.65"
          strokeWidth="1.5"
        />
        {/* Specular frost highlights */}
        <path
          d="M36 42c0-5 4-9 9-9h34L36 74V42z"
          fill={`url(#${sheenId})`}
        />
        <ellipse cx="44" cy="40" rx="9" ry="3.5" transform="rotate(-20 44 40)" fill="#ffffff" fillOpacity="0.7" />
        <ellipse cx="97" cy="98" rx="7" ry="2.6" transform="rotate(-25 97 98)" fill="#bae6fd" fillOpacity="0.55" />

        {/* Glowing secondary frost highlights beside cracks */}
        <path
          d="M42 29l9 19 20 8-12 22-24 6M71 56l24-11 14 7M59 78l16 14 23 3M75 92l-6 18"
          stroke="#e0faff"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.65"
        />
        {/* Crisp dark-navy fissure cracks */}
        <path
          d="M41 28l9 19 20 8-12 22-24 6M70 55l24-11 14 7M58 77l16 14 23 3M74 91l-6 18M50 47l-14 6M82 50l5 13"
          stroke="#062847"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

function ChallengeEmblem({ mode }) {
  if (mode === 'irregular') return <IrregularEmblem />;
  if (mode === 'icebreaker') return <IceBreakerEmblem />;
  return <ClassicEmblem />;
}

const CARD_THEMES = {
  classic: {
    headerBg: 'bg-[#3c6da8]',
    bodyBg: 'bg-gradient-to-b from-[#18335e] via-[#142b52] to-[#102344]',
    border: 'border-[#4a80c2]',
    hoverGlow: 'hover:shadow-[0_14px_30px_rgba(60,109,168,0.45)] hover:border-[#74abf0]',
  },
  irregular: {
    headerBg: 'bg-[#d95f02]',
    bodyBg: 'bg-gradient-to-b from-[#6e340e] via-[#5e2c0c] to-[#4b2107]',
    border: 'border-[#e87015]',
    hoverGlow: 'hover:shadow-[0_14px_30px_rgba(217,95,2,0.45)] hover:border-[#ff9642]',
  },
  icebreaker: {
    headerBg: 'bg-[#146672]',
    bodyBg: 'bg-gradient-to-b from-[#0e444e] via-[#0b353d] to-[#08282f]',
    border: 'border-[#1d808f]',
    hoverGlow: 'hover:shadow-[0_14px_30px_rgba(20,102,114,0.5)] hover:border-[#39b7c9]',
  },
};

function MonthlyProgressBar({ progress, year, monthIndex }) {
  const completedCount = Number(progress?.completedCount) || 0;
  const totalPossible = Number(progress?.totalPossible) || 90;
  const points = Number(progress?.points) || 0;
  const rawPct =
    typeof progress?.progressPct === 'number'
      ? progress.progressPct
      : totalPossible > 0
        ? (completedCount / totalPossible) * 100
        : 0;

  const clampedPct = Math.max(0, Math.min(100, rawPct));
  const visualPct = completedCount > 0 ? Math.max(clampedPct, 3.5) : 0;

  const targetTier =
    resolveBadgeTier(progress?.nextBadge) ||
    resolveBadgeTier(progress?.currentBadge) ||
    resolveBadgeTier(Array.isArray(BADGE_TIERS) ? BADGE_TIERS[0] : null) ||
    'bronze';

  const currentTier = resolveBadgeTier(progress?.currentBadge);
  const nextMinPts = progress?.nextBadge?.minPoints;
  const badgeTooltip = progress?.nextBadge
    ? `Next Badge: ${capitalize(targetTier)}${nextMinPts ? ` (${nextMinPts} Points)` : ''}`
    : currentTier
      ? `Highest Badge Earned: ${capitalize(currentTier)}`
      : `${capitalize(targetTier)} Badge`;

  return (
    <div className="mt-4 rounded-xl bg-[#0d182b] border border-[#1f304c] px-4 py-3.5 shadow-inner">
      {/* Progress bar leading into badge icon */}
      <div className="flex items-center">
        <div
          className="flex-1 h-3.5 rounded-l-full rounded-r-sm bg-[#070f1d] border border-[#243756] overflow-hidden p-[2px]"
          role="progressbar"
          aria-valuenow={Math.round(clampedPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${MONTH_FULL[monthIndex]} ${year} progress`}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#5ea8ff] via-[#84cbff] to-[#b6e4ff] shadow-[0_0_10px_rgba(118,196,255,0.65)] transition-all duration-500"
            style={{ width: `${visualPct}%` }}
          />
        </div>

        <div className="-ml-2 relative z-10 shrink-0" title={badgeTooltip}>
          <BadgeIcon tier={targetTier} size={34} earned={Boolean(currentTier)} />
        </div>
      </div>

      {/* Labels row */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        <span className="text-white/95 font-medium tracking-tight">
          {MONTH_FULL[monthIndex]} {year} Progress
        </span>

        <div className="flex items-center gap-2 text-white/95 font-medium tabular-nums">
          <span>{points} Points</span>
          <BlueRibbonCheckIcon />
          <span>
            {completedCount}/{totalPossible} Completed
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Normalizes whatever array shape getMonthCalendarDays(year, monthIndex) returns into
 * a uniform list of 7-column calendar cells and detects Sunday vs Monday week start.
 */
function normalizeCalendarGrid(year, monthIndex, todayKey) {
  const raw = getMonthCalendarDays(year, monthIndex);
  const rawList = Array.isArray(raw) ? raw : Array.isArray(raw?.days) ? raw.days : [];

  if (rawList.length === 0) {
    // Fallback builder (Mon-Sun) if helper ever returned empty
    const first = new Date(year, monthIndex, 1);
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const startOffset = (first.getDay() + 6) % 7; // Mon = 0
    const cells = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ empty: true, key: `pad-start-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dk = formatDateKey(new Date(year, monthIndex, d));
      cells.push({
        empty: false,
        key: dk,
        dateKey: dk,
        day: d,
        isCurrentMonth: true,
        isToday: dk === todayKey,
        isFuture: dk > todayKey,
      });
    }
    return { weekdays: WEEKDAYS_MON, cells };
  }

  // Detect whether grid starts on Monday or Sunday by checking the first in-month cell's index
  let weekdays = WEEKDAYS_SUN;
  const firstInMonthIdx = rawList.findIndex((item) => {
    if (!item) return false;
    const inMonth =
      item.isCurrentMonth ?? item.inCurrentMonth ?? item.inMonth ?? !item.isPadding;
    return Boolean(inMonth) && (item.day === 1 || item.dayNumber === 1 || String(item.dateKey || '').endsWith('-01'));
  });

  if (firstInMonthIdx >= 0) {
    const firstWeekdaySun0 = new Date(year, monthIndex, 1).getDay(); // 0=Sun..6=Sat
    const firstWeekdayMon0 = (firstWeekdaySun0 + 6) % 7; // 0=Mon..6=Sun
    const colIdx = firstInMonthIdx % 7;
    if (colIdx === firstWeekdayMon0 && firstWeekdayMon0 !== firstWeekdaySun0) {
      weekdays = WEEKDAYS_MON;
    } else if (colIdx === firstWeekdaySun0) {
      weekdays = WEEKDAYS_SUN;
    }
  }

  const cells = rawList.map((item, idx) => {
    if (!item) {
      return { empty: true, key: `empty-${idx}` };
    }
    const isCurrentMonth = Boolean(
      item.isCurrentMonth ?? item.inCurrentMonth ?? item.inMonth ?? !item.isPadding
    );
    const dk =
      item.dateKey ||
      (item.date instanceof Date ? formatDateKey(item.date) : null);

    if (!dk || !isCurrentMonth) {
      return {
        empty: !isCurrentMonth,
        key: dk || `pad-${idx}`,
        day: item.day ?? item.dayNumber ?? null,
        isCurrentMonth: false,
      };
    }

    const dayNum = item.day ?? item.dayNumber ?? parseDateKey(dk).day;
    const isFuture = typeof item.isFuture === 'boolean' ? item.isFuture : dk > todayKey;
    const isToday = typeof item.isToday === 'boolean' ? item.isToday : dk === todayKey;

    return {
      empty: false,
      key: dk,
      dateKey: dk,
      day: dayNum,
      isCurrentMonth: true,
      isToday,
      isFuture,
    };
  });

  return { weekdays, cells };
}

export function DailyChallengesView({ stats, onStartChallenge, onStartMini }) {
  const todayKey = useMemo(() => getTodayDateKey(), []);
  const todayParts = useMemo(() => parseDateKey(todayKey), [todayKey]);

  const [activeTab, setActiveTab] = useState('day');
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [calendarMonth, setCalendarMonth] = useState({
    year: todayParts.year,
    monthIndex: todayParts.monthIndex,
  });
  const [miniDifficulty, setMiniDifficulty] = useState('easy');

  const completions = stats?.daily?.completions || {};
  const dayCompletions = completions[selectedDateKey] || {};

  const challenges = useMemo(
    () => getDailyChallenges(selectedDateKey) || [],
    [selectedDateKey]
  );

  const selectedParts = useMemo(() => parseDateKey(selectedDateKey), [selectedDateKey]);

  const progressYear = activeTab === 'calendar' ? calendarMonth.year : selectedParts.year;
  const progressMonthIndex =
    activeTab === 'calendar' ? calendarMonth.monthIndex : selectedParts.monthIndex;

  const monthlyProgress = useMemo(
    () => getMonthlyProgress(stats || {}, progressYear, progressMonthIndex),
    [stats, progressYear, progressMonthIndex]
  );

  const calendarGrid = useMemo(
    () => normalizeCalendarGrid(calendarMonth.year, calendarMonth.monthIndex, todayKey),
    [calendarMonth.year, calendarMonth.monthIndex, todayKey]
  );

  const isAtOrPastCurrentMonth =
    calendarMonth.year > todayParts.year ||
    (calendarMonth.year === todayParts.year && calendarMonth.monthIndex >= todayParts.monthIndex);

  function handlePrevMonth() {
    setCalendarMonth((prev) => {
      if (prev.monthIndex === 0) {
        return { year: prev.year - 1, monthIndex: 11 };
      }
      return { year: prev.year, monthIndex: prev.monthIndex - 1 };
    });
  }

  function handleNextMonth() {
    if (isAtOrPastCurrentMonth) return;
    setCalendarMonth((prev) => {
      if (prev.monthIndex === 11) {
        return { year: prev.year + 1, monthIndex: 0 };
      }
      return { year: prev.year, monthIndex: prev.monthIndex + 1 };
    });
  }

  function handleJumpToday() {
    setCalendarMonth({ year: todayParts.year, monthIndex: todayParts.monthIndex });
    setSelectedDateKey(todayKey);
  }

  function handleSelectCalendarDay(dateKey) {
    setSelectedDateKey(dateKey);
    setActiveTab('day');
  }

  return (
    <section
      aria-label="Daily Sudoku Challenges"
      className="w-full max-w-[920px] mx-auto px-2 sm:px-0"
    >
      {/* Top Folder-Style Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-2 pl-2 sm:pl-6 pr-1 sm:pr-2 relative z-10">
        <div className="flex items-end gap-1.5" role="tablist" aria-label="Daily challenge views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'day'}
            onClick={() => setActiveTab('day')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 rounded-t-xl border font-semibold text-xs sm:text-base transition-colors cursor-pointer ${
              activeTab === 'day'
                ? 'bg-[#0b1424] text-white border-[#1e2c45] border-b-[#0b1424] -mb-px pt-2 pb-2 sm:pt-2.5 sm:pb-2.5'
                : 'bg-[#142238]/90 text-slate-300 hover:text-white hover:bg-[#1a2c47] border-[#253754] border-b-transparent pt-1.5 pb-1.5 sm:pt-2 sm:pb-2'
            }`}
          >
            <ActiveDayTabIcon />
            <span>{formatTabDate(selectedDateKey)}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'calendar'}
            onClick={() => {
              setCalendarMonth({ year: selectedParts.year, monthIndex: selectedParts.monthIndex });
              setActiveTab('calendar');
            }}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 rounded-t-xl border font-semibold text-xs sm:text-base transition-colors cursor-pointer ${
              activeTab === 'calendar'
                ? 'bg-[#0b1424] text-white border-[#1e2c45] border-b-[#0b1424] -mb-px pt-2 pb-2 sm:pt-2.5 sm:pb-2.5'
                : 'bg-[#142238]/90 text-slate-300 hover:text-white hover:bg-[#1a2c47] border-[#253754] border-b-transparent pt-1.5 pb-1.5 sm:pt-2 sm:pb-2'
            }`}
          >
            <CalendarTabIcon />
            <span>Calendar</span>
          </button>
        </div>

        {selectedDateKey !== todayKey && activeTab === 'day' && (
          <button
            type="button"
            onClick={handleJumpToday}
            className="mb-1.5 px-3 py-1 rounded-lg bg-[#162640] hover:bg-[#1f3457] border border-[#2d456b] text-xs font-semibold text-sky-200 transition-colors cursor-pointer"
          >
            Back to Today
          </button>
        )}
      </div>

      {/* Main Dark Slate-Navy Card */}
      <div className="bg-[#0b1424]/95 border border-[#1e2c45] rounded-2xl p-4 sm:p-5 shadow-[0_24px_60px_rgba(0,0,0,0.62)] backdrop-blur-sm">
        {activeTab === 'day' ? (
          <div>
            {/* 3 Vibrant Daily Challenge Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
              {challenges.map((challenge) => {
                const modeKey = challenge.key || challenge.mode || 'classic';
                const theme = CARD_THEMES[modeKey] || CARD_THEMES.classic;
                const isCompleted = Boolean(dayCompletions[modeKey]);
                const starCount = Math.max(1, Math.min(4, Number(challenge.stars) || 1));

                return (
                  <button
                    key={`${challenge.dateKey || selectedDateKey}-${modeKey}`}
                    type="button"
                    onClick={() => onStartChallenge?.(challenge)}
                    className={`group relative flex flex-col rounded-xl overflow-hidden border-2 ${theme.border} ${theme.hoverGlow} text-left transition-all duration-200 hover:-translate-y-1 active:translate-y-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-400`}
                  >
                    {/* Header bar */}
                    <div
                      className={`${theme.headerBg} px-3.5 py-2 flex items-center justify-between border-b border-white/15`}
                    >
                      <span className="text-white font-bold text-[15px] tracking-tight">
                        {capitalize(challenge.difficulty)}
                      </span>
                      <div
                        className="flex items-center gap-1"
                        aria-label={`Difficulty ${starCount} of 4`}
                      >
                        {Array.from({ length: starCount }).map((_, idx) => (
                          <SunburstStarIcon key={idx} size={15} />
                        ))}
                      </div>
                    </div>

                    {/* Card Body */}
                    <div
                      className={`${theme.bodyBg} relative flex-1 flex flex-col items-center justify-between px-4 pt-3 pb-4 min-h-[225px] sm:min-h-[248px]`}
                    >
                      {/* XP Pill + Optional Completed Badge */}
                      <div className="w-full flex flex-col items-center gap-1.5">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/95 tracking-wide">
                          <XpCoinIcon />
                          <span>{challenge.xp} XP</span>
                        </div>

                        {isCompleted && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 border border-emerald-400/70 text-emerald-200 shadow-[0_0_12px_rgba(52,211,153,0.35)]">
                            <span>Completed ✓</span>
                          </span>
                        )}
                      </div>

                      {/* Center Custom SVG Emblem */}
                      <div className="my-2 flex items-center justify-center">
                        <ChallengeEmblem mode={modeKey} />
                      </div>

                      {/* Bottom Title */}
                      <div className="flex flex-col items-center">
                        <span className="text-white font-bold text-[18px] tracking-tight drop-shadow-sm">
                          {challenge.title || capitalize(modeKey)}
                        </span>
                        {isCompleted && (
                          <span className="text-[11px] text-white/65 opacity-0 group-hover:opacity-100 transition-opacity">
                            Click to replay
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Bottom Monthly Progress Bar */}
            <MonthlyProgressBar
              progress={monthlyProgress}
              year={progressYear}
              monthIndex={progressMonthIndex}
            />
          </div>
        ) : (
          /* Calendar Tab */
          <div>
            {/* Month / Year Navigation Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Previous month"
                  className="w-9 h-9 rounded-lg bg-[#13223b] hover:bg-[#1c3154] border border-[#283f66] text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M10 3.5L5.5 8 10 12.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>

                <h2 className="min-w-[165px] text-center text-base sm:text-lg font-bold text-white tracking-tight">
                  {MONTH_FULL[calendarMonth.monthIndex]} {calendarMonth.year}
                </h2>

                <button
                  type="button"
                  onClick={handleNextMonth}
                  disabled={isAtOrPastCurrentMonth}
                  aria-label="Next month"
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                    isAtOrPastCurrentMonth
                      ? 'bg-[#0e192b] border-[#1b2b45] text-slate-600 cursor-not-allowed'
                      : 'bg-[#13223b] hover:bg-[#1c3154] border-[#283f66] text-white cursor-pointer'
                  }`}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M6 3.5L10.5 8 6 12.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>

              <div className="flex items-center gap-3">
                {/* Color Legend */}
                <div className="hidden sm:flex items-center gap-3 text-xs text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#4b8cf5]" />
                    Classic
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#f27b13]" />
                    Irregular
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#22c5d8]" />
                    Ice Breaker
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleJumpToday}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1d3b6b] hover:bg-[#274d8a] border border-[#3a63a3] text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  Today
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-1.5">
              {calendarGrid.weekdays.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-slate-400 py-1"
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* 7-Column Calendar Cells */}
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {calendarGrid.cells.map((cell) => {
                if (cell.empty || !cell.isCurrentMonth) {
                  return (
                    <div
                      key={cell.key}
                      className="h-12 sm:h-16 rounded-lg bg-[#080f1c]/50 border border-[#142035]/50"
                      aria-hidden="true"
                    />
                  );
                }

                const dayComp = completions[cell.dateKey] || {};
                const doneClassic = Boolean(dayComp.classic);
                const doneIrregular = Boolean(dayComp.irregular);
                const doneIce = Boolean(dayComp.icebreaker);
                const allDone = doneClassic && doneIrregular && doneIce;
                const isSelected = cell.dateKey === selectedDateKey;

                return (
                  <button
                    key={cell.key}
                    type="button"
                    disabled={cell.isFuture}
                    onClick={() => handleSelectCalendarDay(cell.dateKey)}
                    aria-label={`${MONTH_SHORT[calendarMonth.monthIndex]} ${cell.day}${
                      allDone ? ', all challenges completed' : ''
                    }${cell.isFuture ? ', locked future date' : ''}`}
                    className={`h-12 sm:h-16 rounded-lg border flex flex-col items-center justify-between py-1 sm:py-1.5 px-0.5 sm:px-1 transition-all ${
                      cell.isFuture
                        ? 'bg-[#09111f]/70 border-[#162238] text-slate-600 opacity-45 cursor-not-allowed'
                        : isSelected
                          ? 'bg-[#1a3359] border-sky-400 text-white shadow-[0_0_14px_rgba(56,189,248,0.3)] cursor-pointer'
                          : cell.isToday
                            ? 'bg-[#132542] border-sky-400/75 text-white hover:bg-[#1a3257] cursor-pointer'
                            : 'bg-[#0f1c32] border-[#1f314f] text-slate-200 hover:bg-[#162845] hover:border-[#365280] cursor-pointer'
                    }`}
                  >
                    <span
                      className={`text-xs sm:text-sm font-bold tabular-nums leading-none ${
                        cell.isToday ? 'text-sky-300' : ''
                      }`}
                    >
                      {cell.day}
                    </span>

                    {!cell.isFuture ? (
                      allDone ? (
                        <div className="flex items-center justify-center" title="All 3 completed!">
                          <GoldStarSmall />
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span
                            className={`w-2 h-2 rounded-full transition-colors ${
                              doneClassic
                                ? 'bg-[#4b8cf5] shadow-[0_0_6px_rgba(75,140,245,0.9)]'
                                : 'bg-[#223452]'
                            }`}
                          />
                          <span
                            className={`w-2 h-2 rounded-full transition-colors ${
                              doneIrregular
                                ? 'bg-[#f27b13] shadow-[0_0_6px_rgba(242,123,19,0.9)]'
                                : 'bg-[#223452]'
                            }`}
                          />
                          <span
                            className={`w-2 h-2 rounded-full transition-colors ${
                              doneIce
                                ? 'bg-[#22c5d8] shadow-[0_0_6px_rgba(34,197,216,0.9)]'
                                : 'bg-[#223452]'
                            }`}
                          />
                        </div>
                      )
                    ) : (
                      <span className="h-2" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Monthly Progress for Viewed Month */}
            <MonthlyProgressBar
              progress={monthlyProgress}
              year={progressYear}
              monthIndex={progressMonthIndex}
            />
          </div>
        )}
      </div>

      {/* Sleek Compact Strip: Quick Mini Challenges */}
      <div className="mt-3.5 bg-[#0b1424]/95 border border-[#1e2c45] rounded-xl px-4 py-3 shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#162947] border border-[#2a4570] text-sky-300">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect x="2" y="2" width="5" height="5" rx="1" fill="currentColor" />
                <rect x="9" y="2" width="5" height="5" rx="1" fill="currentColor" fillOpacity="0.65" />
                <rect x="2" y="9" width="5" height="5" rx="1" fill="currentColor" fillOpacity="0.65" />
                <rect x="9" y="9" width="5" height="5" rx="1" fill="currentColor" />
              </svg>
            </span>
            <div>
              <div className="text-sm font-bold text-white leading-tight">Quick Mini Challenges</div>
              <div className="text-[11px] text-slate-400">Fast bite-sized Sudoku grids</div>
            </div>
          </div>

          {/* Difficulty Pills */}
          <div
            className="inline-flex items-center rounded-lg bg-[#08101e] border border-[#1d2e4a] p-0.5"
            role="group"
            aria-label="Mini challenge difficulty"
          >
            {MINI_DIFFICULTIES.map((d) => (
              <button
                key={d.value}
                type="button"
                onClick={() => setMiniDifficulty(d.value)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  miniDifficulty === d.value
                    ? 'bg-[#223d69] text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3 Quick-Launch Mini Buttons */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 sm:flex sm:items-center">
          {MINI_CHALLENGES.map((mini) => (
            <button
              key={mini.size}
              type="button"
              onClick={() =>
                onStartMini?.({
                  mode: 'mini',
                  size: mini.size,
                  difficulty: miniDifficulty,
                })
              }
              className={`px-2 sm:px-3 py-2 rounded-lg bg-gradient-to-b border ${mini.accent} flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer shadow-sm`}
            >
              <span className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0 ${mini.dot}`} />
              <div className="text-left leading-tight">
                <div className="text-[11px] sm:text-[13px] font-bold whitespace-nowrap">{mini.label}</div>
                <div className="hidden sm:block text-[10px] opacity-75">{mini.sub}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default DailyChallengesView;
