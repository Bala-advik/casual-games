import { useId, useState } from 'react';
import { formatTime, getBadgeCounts } from '../../sudoku/storage';

const DIFFICULTY_OPTIONS = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
  { value: 'expert', label: 'Expert' },
];

const MINI_SIZE_OPTIONS = [
  { value: 'mini3', label: '3×3' },
  { value: 'mini4', label: '4×4' },
  { value: 'mini6', label: '6×6' },
];

const MINI_DIFFICULTY_OPTIONS = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

const EMPTY_MODE_STAT = {
  bestTime: null,
  totalTime: 0,
  gamesWon: 0,
  gamesPlayed: 0,
};

function computeAverageTime(stat) {
  if (!stat) return null;
  const wins = Number(stat.gamesWon) || 0;
  const total = Number(stat.totalTime) || 0;
  if (wins <= 0 || total <= 0) return null;
  return Math.round(total / wins);
}

/**
 * Illustrated hexagonal/shield medal badges matching the Statistics & Daily Progress references.
 * tier: 'bronze' | 'silver' | 'gold' | 'diamond'
 */
export function BadgeIcon({ tier = 'bronze', size = 32, earned = false, className = '' }) {
  const key = String(tier || 'bronze').toLowerCase();
  const rawId = useId();
  const uid = `badge-${key}-${rawId.replace(/:/g, '')}`;

  const palettes = {
    bronze: {
      outerLight: '#f3b27a',
      outerMid: '#c46a2c',
      outerDark: '#703510',
      innerLight: '#e08d4f',
      innerDark: '#8b4316',
      rim: '#ffd3a8',
      starLight: '#fff4df',
      starDark: '#f5b870',
      glow: 'drop-shadow(0 0 8px rgba(224,141,79,0.6))',
    },
    silver: {
      outerLight: '#f8fafc',
      outerMid: '#9aa8bc',
      outerDark: '#475569',
      innerLight: '#dbe3ee',
      innerDark: '#64748b',
      rim: '#ffffff',
      starLight: '#ffffff',
      starDark: '#cbd5e1',
      glow: 'drop-shadow(0 0 8px rgba(203,213,225,0.65))',
    },
    gold: {
      outerLight: '#fef08a',
      outerMid: '#f59e0b',
      outerDark: '#92400e',
      innerLight: '#fde047',
      innerDark: '#b45309',
      rim: '#fffbeb',
      starLight: '#ffffff',
      starDark: '#fde047',
      glow: 'drop-shadow(0 0 10px rgba(250,204,21,0.75))',
    },
    diamond: {
      outerLight: '#e0f7ff',
      outerMid: '#38bdf8',
      outerDark: '#1e40af',
      innerLight: '#7dd3fc',
      innerDark: '#1d4ed8',
      rim: '#f0f9ff',
      starLight: '#ffffff',
      starDark: '#bae6fd',
      glow: 'drop-shadow(0 0 11px rgba(56,189,248,0.85))',
    },
  };

  const p = palettes[key] || palettes.bronze;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={earned ? { filter: p.glow } : { filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.45))' }}
      aria-label={`${key} badge`}
    >
      <defs>
        <linearGradient id={`${uid}-outer`} x1="6" y1="3" x2="34" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.outerLight} />
          <stop offset="52%" stopColor={p.outerMid} />
          <stop offset="100%" stopColor={p.outerDark} />
        </linearGradient>
        <linearGradient id={`${uid}-inner`} x1="10" y1="7" x2="30" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.innerLight} />
          <stop offset="100%" stopColor={p.innerDark} />
        </linearGradient>
        <linearGradient id={`${uid}-star`} x1="20" y1="10" x2="20" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.starLight} />
          <stop offset="100%" stopColor={p.starDark} />
        </linearGradient>
      </defs>

      {/* Outer beveled hexagon */}
      <polygon
        points="20,2.5 34.5,11 34.5,29 20,37.5 5.5,29 5.5,11"
        fill={`url(#${uid}-outer)`}
        stroke={p.rim}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Top specular facet */}
      <polygon
        points="20,3.8 33.2,11.6 20,16.5 6.8,11.6"
        fill="white"
        fillOpacity="0.22"
      />
      {/* Inner recessed hexagon */}
      <polygon
        points="20,6.5 31,13 31,27 20,33.5 9,27 9,13"
        fill={`url(#${uid}-inner)`}
        stroke="rgba(0,0,0,0.22)"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {key === 'diamond' ? (
        /* Faceted diamond gem */
        <g>
          <polygon
            points="14.5,14 25.5,14 29,18.5 20,28.5 11,18.5"
            fill={`url(#${uid}-star)`}
            stroke="#e0f2fe"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <polygon points="14.5,14 25.5,14 23,18.5 17,18.5" fill="#ffffff" fillOpacity="0.85" />
          <polygon points="17,18.5 23,18.5 20,28.5" fill="#38bdf8" fillOpacity="0.45" />
          <polygon points="11,18.5 17,18.5 20,28.5" fill="#0284c7" fillOpacity="0.35" />
          <polygon points="23,18.5 29,18.5 20,28.5" fill="#bae6fd" fillOpacity="0.55" />
        </g>
      ) : (
        /* Crisp 5-point star */
        <polygon
          points="20,11 22.7,16.4 28.7,17.3 24.3,21.5 25.4,27.5 20,24.6 14.6,27.5 15.7,21.5 11.3,17.3 17.3,16.4"
          fill={`url(#${uid}-star)`}
          stroke="rgba(0,0,0,0.2)"
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function RosetteIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M8.5 15.5L7 22l4.5-2.1L16 22l-1.5-6.5" fill="#e9ddff" fillOpacity="0.85" />
      <circle cx="12" cy="10" r="6.5" fill="#ffffff" />
      <circle cx="12" cy="10" r="4.5" fill="#6e4cc2" />
      <path
        d="M9.8 10.1l1.5 1.5 3-3.1"
        stroke="#ffffff"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GlobalStatsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="13" width="4" height="8" rx="1" fill="#1e2d44" />
      <rect x="9.5" y="9" width="4" height="12" rx="1" fill="#1e2d44" />
      <rect x="16" y="11" width="4" height="10" rx="1" fill="#1e2d44" />
      <path
        d="M11.5 2.5l.9 1.9 2.1.3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.4 2.1-.3.9-1.9z"
        fill="#cbd5e1"
      />
    </svg>
  );
}

function ClassicMiniIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="16" height="16" rx="2" fill="#18335c" stroke="#7fb2f0" strokeWidth="1.1" />
      <line x1="7.33" y1="2" x2="7.33" y2="18" stroke="#7fb2f0" strokeWidth="1" />
      <line x1="12.66" y1="2" x2="12.66" y2="18" stroke="#7fb2f0" strokeWidth="1" />
      <line x1="2" y1="7.33" x2="18" y2="7.33" stroke="#7fb2f0" strokeWidth="1" />
      <line x1="2" y1="12.66" x2="18" y2="12.66" stroke="#7fb2f0" strokeWidth="1" />
    </svg>
  );
}

function IrregularMiniIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      {/* Mini irregular polyomino silhouette matching reference */}
      <g fill="#5c2805" stroke="#ffb375" strokeWidth="0.9">
        <rect x="6.5" y="2" width="4" height="4" rx="0.5" />
        <rect x="2.5" y="6" width="4" height="4" rx="0.5" />
        <rect x="6.5" y="6" width="4" height="4" rx="0.5" />
        <rect x="10.5" y="6" width="4" height="4" rx="0.5" />
        <rect x="14.5" y="6" width="4" height="4" rx="0.5" />
        <rect x="2.5" y="10" width="4" height="4" rx="0.5" />
        <rect x="6.5" y="10" width="4" height="4" rx="0.5" />
        <rect x="10.5" y="10" width="4" height="4" rx="0.5" />
        <rect x="6.5" y="14" width="4" height="4" rx="0.5" />
      </g>
    </svg>
  );
}

function IceBreakerMiniIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="2.5" y="2.5" width="15" height="15" rx="3.2" fill="#0d4a57" stroke="#7ee8fa" strokeWidth="1.3" />
      <path d="M5 7l4.2 2.4L11 5.5M9.2 9.4L14.8 12M9.2 9.4L7.2 14.8" stroke="#b5f5ff" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MiniGridIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.4" fill="#0d3d33" stroke="#6ee7b7" strokeWidth="1.1" />
      <rect x="11" y="2.5" width="6.5" height="6.5" rx="1.4" fill="#0d3d33" stroke="#6ee7b7" strokeWidth="1.1" />
      <rect x="2.5" y="11" width="6.5" height="6.5" rx="1.4" fill="#0d3d33" stroke="#6ee7b7" strokeWidth="1.1" />
      <rect x="11" y="11" width="6.5" height="6.5" rx="1.4" fill="#0d3d33" stroke="#6ee7b7" strokeWidth="1.1" />
    </svg>
  );
}

function SelectChevron() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-white/80"
    >
      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ModeStatRows({ stat }) {
  const safe = stat || EMPTY_MODE_STAT;
  const bestStr = formatTime(safe.bestTime);
  const avgStr = formatTime(computeAverageTime(safe));
  const played = Number(safe.gamesPlayed) || 0;

  return (
    <div className="mt-3.5 space-y-2.5 text-[14px] sm:text-[15px]">
      <div className="flex items-center justify-between">
        <span className="text-white/90">Best Time</span>
        <span className="font-bold text-white tabular-nums">{bestStr}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-white/90">Average Time</span>
        <span className="font-bold text-white tabular-nums">{avgStr}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-white/90">Games Played</span>
        <span className="font-bold text-white tabular-nums">{played}</span>
      </div>
    </div>
  );
}

export function StatsView({ stats }) {
  const [classicDiff, setClassicDiff] = useState('easy');
  const [irregularDiff, setIrregularDiff] = useState('easy');
  const [iceDiff, setIceDiff] = useState('easy');
  const [miniSize, setMiniSize] = useState('mini3');
  const [miniDiff, setMiniDiff] = useState('easy');

  const safeStats = stats || {};
  const globalStat = safeStats.global || EMPTY_MODE_STAT;
  const dailyStat = safeStats.daily || { won: 0, played: 0, completions: {}, xp: 0 };
  const modes = safeStats.modes || {};

  const badgeCounts = getBadgeCounts(safeStats) || {
    bronze: 0,
    silver: 0,
    gold: 0,
    diamond: 0,
    daysCompleted: 0,
    perfectMonths: 0,
  };

  const globalBest = formatTime(globalStat.bestTime);
  const globalAvg = formatTime(computeAverageTime(globalStat));
  const globalPlayed = Number(globalStat.gamesPlayed) || 0;

  const classicStat = modes.classic?.[classicDiff] || EMPTY_MODE_STAT;
  const irregularStat = modes.irregular?.[irregularDiff] || EMPTY_MODE_STAT;
  const iceStat = modes.icebreaker?.[iceDiff] || EMPTY_MODE_STAT;
  const miniStat = modes[miniSize]?.[miniDiff] || EMPTY_MODE_STAT;

  const badgeList = [
    { key: 'bronze', label: 'Bronze Badges', count: Number(badgeCounts.bronze) || 0 },
    { key: 'silver', label: 'Silver Badges', count: Number(badgeCounts.silver) || 0 },
    { key: 'gold', label: 'Gold Badges', count: Number(badgeCounts.gold) || 0 },
    { key: 'diamond', label: 'Diamond Badges', count: Number(badgeCounts.diamond) || 0 },
  ];

  return (
    <section
      aria-label="Sudoku Statistics"
      className="w-full max-w-[920px] mx-auto px-2 sm:px-0"
    >
      <div className="bg-[#0b1424]/95 border border-[#1f2e47] rounded-2xl p-4 sm:p-5 shadow-[0_24px_60px_rgba(0,0,0,0.62)] backdrop-blur-sm">
        <div className="grid grid-cols-1 md:grid-cols-[270px_1fr] gap-4 items-stretch">
          {/* Left Column: Daily Challenges Purple Panel */}
          <div className="rounded-xl overflow-hidden border border-[#7e5bef]/65 bg-[#432c85] flex flex-col shadow-[0_10px_28px_rgba(28,14,72,0.5)]">
            <div className="bg-[#6e4cc2] px-4 py-2.5 flex items-center gap-2 border-b border-[#8d6ee6]/40">
              <RosetteIcon />
              <h2 className="text-white font-bold text-[17px] tracking-tight">Daily Challenges</h2>
            </div>

            <div className="p-4 flex-1 flex flex-col gap-4">
              <div className="space-y-2.5 text-[15px]">
                <div className="flex items-center justify-between">
                  <span className="text-white/90">Won</span>
                  <span className="font-bold text-white tabular-nums text-[16px]">
                    {Number(dailyStat.won) || 0}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-white/90">Played</span>
                  <span className="font-bold text-white tabular-nums text-[16px]">
                    {Number(dailyStat.played) || 0}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-white/90">Days Completed</span>
                  <span className="font-bold text-white tabular-nums text-[16px]">
                    {Number(badgeCounts.daysCompleted) || 0}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-white/90">PERFECT Months</span>
                  <span className="font-bold text-white tabular-nums text-[16px]">
                    {Number(badgeCounts.perfectMonths) || 0}
                  </span>
                </div>
              </div>

              {/* Inner Badges Box */}
              <div className="mt-auto rounded-lg bg-[#52389c]/75 border border-[#8e73e3]/50 p-3.5 shadow-inner">
                <h3 className="text-center text-white font-bold text-[16px] tracking-tight mb-3">
                  Badges
                </h3>

                <div className="flex items-center justify-center gap-2.5 mb-3.5">
                  {badgeList.map((b) => (
                    <div
                      key={b.key}
                      title={`${b.label}: ${b.count}`}
                      className="transition-transform duration-200 hover:scale-110"
                    >
                      <BadgeIcon tier={b.key} size={34} earned={b.count > 0} />
                    </div>
                  ))}
                </div>

                <div className="space-y-2 text-[14px]">
                  {badgeList.map((b) => (
                    <div key={b.key} className="flex items-center justify-between">
                      <span className="text-white/90">{b.label}</span>
                      <span className="font-bold text-white tabular-nums text-[15px]">
                        {b.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Global + Mode Breakdown Cards */}
          <div className="flex flex-col gap-4">
            {/* Global Wide Card */}
            <div className="rounded-xl overflow-hidden border border-[#3a4d6b]/85 bg-[#111c30] shadow-lg">
              <div className="bg-[#445773] px-4 py-2.5 flex items-center gap-2 border-b border-[#5b7090]/40">
                <GlobalStatsIcon />
                <h2 className="text-white font-bold text-[17px] tracking-tight">Global</h2>
              </div>

              <div className="px-3 sm:px-4 py-4 sm:py-6 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-xl sm:text-[30px] font-bold text-white tabular-nums leading-tight">
                    {globalBest}
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-300/90 mt-1">Best Time</div>
                </div>
                <div>
                  <div className="text-xl sm:text-[30px] font-bold text-white tabular-nums leading-tight">
                    {globalAvg}
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-300/90 mt-1">Average Time</div>
                </div>
                <div>
                  <div className="text-xl sm:text-[30px] font-bold text-white tabular-nums leading-tight">
                    {globalPlayed}
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-300/90 mt-1">Games Played</div>
                </div>
              </div>
            </div>

            {/* Primary Mode Row: Classic & Irregular */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Classic Card */}
              <div className="rounded-xl overflow-hidden border border-[#3c6da8]/80 bg-[#12284a] shadow-lg">
                <div className="bg-[#3c6da8] px-3.5 py-2 flex items-center gap-2 border-b border-[#5689c7]/40">
                  <ClassicMiniIcon />
                  <h3 className="text-white font-bold text-[16px] tracking-tight">Classic</h3>
                </div>

                <div className="p-3.5">
                  <div className="relative">
                    <select
                      aria-label="Classic difficulty"
                      value={classicDiff}
                      onChange={(e) => setClassicDiff(e.target.value)}
                      className="w-full appearance-none rounded-md bg-[#0b1931] border border-[#2d4e80] px-3 py-1.5 pr-8 text-center text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-sky-400/70 cursor-pointer"
                    >
                      {DIFFICULTY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value} className="bg-[#0b1931] text-white">
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <SelectChevron />
                  </div>

                  <ModeStatRows stat={classicStat} />
                </div>
              </div>

              {/* Irregular Card */}
              <div className="rounded-xl overflow-hidden border border-[#d95f02]/85 bg-[#54270a] shadow-lg">
                <div className="bg-[#d95f02] px-3.5 py-2 flex items-center gap-2 border-b border-[#f07b1f]/40">
                  <IrregularMiniIcon />
                  <h3 className="text-white font-bold text-[16px] tracking-tight">Irregular</h3>
                </div>

                <div className="p-3.5">
                  <div className="relative">
                    <select
                      aria-label="Irregular difficulty"
                      value={irregularDiff}
                      onChange={(e) => setIrregularDiff(e.target.value)}
                      className="w-full appearance-none rounded-md bg-[#2f1404] border border-[#8e4410] px-3 py-1.5 pr-8 text-center text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-orange-400/70 cursor-pointer"
                    >
                      {DIFFICULTY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value} className="bg-[#2f1404] text-white">
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <SelectChevron />
                  </div>

                  <ModeStatRows stat={irregularStat} />
                </div>
              </div>
            </div>

            {/* Secondary Mode Row: Ice Breaker & Mini Sudoku */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Ice Breaker Card */}
              <div className="rounded-xl overflow-hidden border border-[#177886]/80 bg-[#0b353d] shadow-lg">
                <div className="bg-[#146672] px-3.5 py-2 flex items-center gap-2 border-b border-[#248998]/40">
                  <IceBreakerMiniIcon />
                  <h3 className="text-white font-bold text-[16px] tracking-tight">Ice Breaker</h3>
                </div>

                <div className="p-3.5">
                  <div className="relative">
                    <select
                      aria-label="Ice Breaker difficulty"
                      value={iceDiff}
                      onChange={(e) => setIceDiff(e.target.value)}
                      className="w-full appearance-none rounded-md bg-[#062126] border border-[#1d6e7b] px-3 py-1.5 pr-8 text-center text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/70 cursor-pointer"
                    >
                      {DIFFICULTY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value} className="bg-[#062126] text-white">
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <SelectChevron />
                  </div>

                  <ModeStatRows stat={iceStat} />
                </div>
              </div>

              {/* Mini Sudoku Card */}
              <div className="rounded-xl overflow-hidden border border-[#237a66]/80 bg-[#0d332b] shadow-lg">
                <div className="bg-[#1c6b59] px-3.5 py-2 flex items-center gap-2 border-b border-[#2e917b]/40">
                  <MiniGridIcon />
                  <h3 className="text-white font-bold text-[16px] tracking-tight">Mini Sudoku</h3>
                </div>

                <div className="p-3.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="relative">
                      <select
                        aria-label="Mini Sudoku size"
                        value={miniSize}
                        onChange={(e) => setMiniSize(e.target.value)}
                        className="w-full appearance-none rounded-md bg-[#07201b] border border-[#256f5d] px-2.5 py-1.5 pr-7 text-center text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-emerald-400/70 cursor-pointer"
                      >
                        {MINI_SIZE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value} className="bg-[#07201b] text-white">
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <SelectChevron />
                    </div>

                    <div className="relative">
                      <select
                        aria-label="Mini Sudoku difficulty"
                        value={miniDiff}
                        onChange={(e) => setMiniDiff(e.target.value)}
                        className="w-full appearance-none rounded-md bg-[#07201b] border border-[#256f5d] px-2.5 py-1.5 pr-7 text-center text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-emerald-400/70 cursor-pointer"
                      >
                        {MINI_DIFFICULTY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value} className="bg-[#07201b] text-white">
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  <ModeStatRows stat={miniStat} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default StatsView;
