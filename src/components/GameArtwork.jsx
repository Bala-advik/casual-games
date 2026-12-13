import { useId } from 'react';

function useSvgIds(prefix) {
  const raw = useId().replace(/:/g, '');
  return (name) => `${prefix}-${raw}-${name}`;
}

export function SudokuArt({ className = 'w-full h-full' }) {
  const id = useSvgIds('sudoku');

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Sudoku artwork"
    >
      <defs>
        <radialGradient id={id('bg')} cx="50%" cy="56%" r="65%">
          <stop offset="0%" stopColor="#3da2ff" />
          <stop offset="42%" stopColor="#1462d4" />
          <stop offset="82%" stopColor="#0a388c" />
          <stop offset="100%" stopColor="#072566" />
        </radialGradient>
        <radialGradient id={id('burst')} cx="50%" cy="58%" r="48%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="35%" stopColor="#8fd3ff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#1e6ce0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('tileFace')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="68%" stopColor="#eef6ff" />
          <stop offset="100%" stopColor="#cfe3ff" />
        </linearGradient>
        <linearGradient id={id('tileSide')} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#58a6ff" />
          <stop offset="50%" stopColor="#1d5ed1" />
          <stop offset="100%" stopColor="#0d3180" />
        </linearGradient>
        <linearGradient id={id('tileMid')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2f7ff0" />
          <stop offset="100%" stopColor="#103d99" />
        </linearGradient>
        <filter id={id('shadow')} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#03143a" floodOpacity="0.65" />
        </filter>
        <clipPath id={id('sClip')}>
          <path d="M153 74 C140 69, 108 69, 95 81 C82 92, 84 114, 101 124 C115 132, 134 134, 144 142 C154 150, 151 163, 136 167 C122 171, 104 166, 92 158 L83 183 C98 193, 126 198, 148 191 C174 183, 184 159, 174 139 C165 120, 143 114, 128 108 C117 104, 114 96, 121 92 C130 88, 145 92, 156 97 Z" />
        </clipPath>
      </defs>

      {/* Deep royal blue backdrop */}
      <rect width="240" height="240" fill={`url(#${id('bg')})`} />

      {/* Crisp radial light rays */}
      <g opacity="0.28" transform="translate(120, 136)">
        {[0, 22, 44, 66, 88, 110, 132, 154, 176, 198, 220, 242, 264, 286, 308, 330].map((deg) => (
          <polygon
            key={deg}
            points="0,0 -7,-120 7,-120"
            fill="#ffffff"
            transform={`rotate(${deg})`}
          />
        ))}
      </g>

      {/* Center glow burst */}
      <circle cx="120" cy="136" r="95" fill={`url(#${id('burst')})`} />

      {/* 3D Stylized Sudoku 'S' Ribbon */}
      <g filter={`url(#${id('shadow')})`}>
        {/* Extruded 3D depth back-wall */}
        <path
          d="M153 74 C140 69, 108 69, 95 81 C82 92, 84 114, 101 124 C115 132, 134 134, 144 142 C154 150, 151 163, 136 167 C122 171, 104 166, 92 158 L83 183 C98 193, 126 198, 148 191 C174 183, 184 159, 174 139 C165 120, 143 114, 128 108 C117 104, 114 96, 121 92 C130 88, 145 92, 156 97 Z"
          transform="translate(-9, 11)"
          fill={`url(#${id('tileSide')})`}
          stroke="#7bc2ff"
          strokeWidth="1.5"
          strokeOpacity="0.65"
        />

        {/* Mid-layer bevel for sculpted thickness */}
        <path
          d="M153 74 C140 69, 108 69, 95 81 C82 92, 84 114, 101 124 C115 132, 134 134, 144 142 C154 150, 151 163, 136 167 C122 171, 104 166, 92 158 L83 183 C98 193, 126 198, 148 191 C174 183, 184 159, 174 139 C165 120, 143 114, 128 108 C117 104, 114 96, 121 92 C130 88, 145 92, 156 97 Z"
          transform="translate(-4, 5)"
          fill={`url(#${id('tileMid')})`}
        />

        {/* White Sudoku Grid Front Face of 'S' */}
        <g clipPath={`url(#${id('sClip')})`}>
          <rect x="65" y="60" width="130" height="150" fill={`url(#${id('tileFace')})`} />

          {/* Tilted crisp Sudoku grid lines inside the S ribbon */}
          <g transform="rotate(-11 125 135)" stroke="#6c9ce0" strokeWidth="1.8" opacity="0.72">
            <line x1="60" y1="88" x2="195" y2="88" />
            <line x1="60" y1="116" x2="195" y2="116" />
            <line x1="60" y1="144" x2="195" y2="144" />
            <line x1="60" y1="172" x2="195" y2="172" />
            <line x1="94" y1="55" x2="94" y2="210" />
            <line x1="122" y1="55" x2="122" y2="210" />
            <line x1="150" y1="55" x2="150" y2="210" />
            <line x1="178" y1="55" x2="178" y2="210" />
          </g>

          {/* Subtle inner shading along ribbon curve */}
          <path
            d="M84 128 C102 142, 134 142, 146 154 L138 164 C122 152, 95 148, 78 136 Z"
            fill="#1c57bd"
            opacity="0.16"
          />

          {/* Crisp Sudoku Numbers 8, 3, 4, 9, 5 */}
          <g
            fontFamily="'Segoe UI', Inter, system-ui, sans-serif"
            fontWeight="800"
            fill="#0d234a"
            textAnchor="middle"
          >
            <text x="111" y="96" fontSize="22" transform="rotate(-9 111 96)">8</text>
            <text x="139" y="91" fontSize="19" transform="rotate(-9 139 91)">3</text>
            <text x="108" y="125" fontSize="22" transform="rotate(-9 108 125)">4</text>
            <text x="155" y="156" fontSize="22" transform="rotate(-8 155 156)">9</text>
            <text x="128" y="185" fontSize="22" transform="rotate(-8 128 185)">5</text>
          </g>
        </g>

        {/* Crisp luminous outer rim of S */}
        <path
          d="M153 74 C140 69, 108 69, 95 81 C82 92, 84 114, 101 124 C115 132, 134 134, 144 142 C154 150, 151 163, 136 167 C122 171, 104 166, 92 158 L83 183 C98 193, 126 198, 148 191 C174 183, 184 159, 174 139 C165 120, 143 114, 128 108 C117 104, 114 96, 121 92 C130 88, 145 92, 156 97 Z"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.2"
          strokeOpacity="0.92"
        />
      </g>

      {/* Sparkling 4-point stars */}
      <g fill="#ffffff">
        <path d="M62 110 L65 117 L72 120 L65 123 L62 130 L59 123 L52 120 L59 117 Z" opacity="0.9" />
        <path d="M180 96 L182 101 L187 103 L182 105 L180 110 L178 105 L173 103 L178 101 Z" opacity="0.85" />
        <path d="M188 152 L190 157 L195 159 L190 161 L188 166 L186 161 L181 159 L186 157 Z" opacity="0.75" />
        <circle cx="72" cy="176" r="2.2" opacity="0.7" />
        <circle cx="176" cy="186" r="1.8" opacity="0.65" />
        <circle cx="64" cy="84" r="1.6" opacity="0.6" />
      </g>
    </svg>
  );
}

export function MahjongArt({ className = 'w-full h-full' }) {
  const id = useSvgIds('mahjong');

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Mahjong artwork"
    >
      <defs>
        <linearGradient id={id('bg')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#09968a" />
          <stop offset="55%" stopColor="#07877d" />
          <stop offset="100%" stopColor="#04615a" />
        </linearGradient>
        <radialGradient id={id('glow')} cx="50%" cy="56%" r="55%">
          <stop offset="0%" stopColor="#5fffe8" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#045952" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('backTile')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#94e0d8" />
          <stop offset="100%" stopColor="#53b3a9" />
        </linearGradient>
        <linearGradient id={id('ivory')} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#f5f7f8" />
          <stop offset="100%" stopColor="#dfe7eb" />
        </linearGradient>
        <linearGradient id={id('tileDepth')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1b837a" />
          <stop offset="100%" stopColor="#0a4a45" />
        </linearGradient>
        <linearGradient id={id('crimson')} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#de2f38" />
          <stop offset="100%" stopColor="#a31521" />
        </linearGradient>
        <filter id={id('shadow')} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#022e2b" floodOpacity="0.55" />
        </filter>
      </defs>

      {/* Lush teal backdrop */}
      <rect width="240" height="240" fill={`url(#${id('bg')})`} />
      <circle cx="120" cy="134" r="102" fill={`url(#${id('glow')})`} />

      {/* Layered Mahjong tiles */}
      <g filter={`url(#${id('shadow')})`}>
        {/* Rear tilted jade-mint tile */}
        <g transform="translate(96, 146) rotate(-13)">
          {/* White rim & green depth */}
          <rect x="-41" y="-54" width="82" height="108" rx="14" fill="#0d5b54" transform="translate(-3, 9)" />
          <rect x="-41" y="-54" width="82" height="108" rx="14" fill="#d9f3ef" transform="translate(-1.5, 4.5)" />
          <rect x="-41" y="-54" width="82" height="108" rx="14" fill={`url(#${id('backTile')})`} stroke="#c4f4ef" strokeWidth="1.5" />
        </g>

        {/* Front tilted ivory tile */}
        <g transform="translate(132, 134) rotate(12)">
          {/* 3D jade back bevel */}
          <rect x="-46" y="-58" width="92" height="116" rx="15" fill={`url(#${id('tileDepth')})`} transform="translate(-5, 11)" />
          {/* Mid white-gray thickness */}
          <rect x="-46" y="-58" width="92" height="116" rx="15" fill="#cbd7dc" transform="translate(-2.5, 5.5)" />
          {/* Crisp ivory top surface */}
          <rect x="-46" y="-58" width="92" height="116" rx="15" fill={`url(#${id('ivory')})`} stroke="#ffffff" strokeWidth="1.8" />

          {/* Subtle engraved inner border */}
          <rect x="-38" y="-50" width="76" height="100" rx="10" fill="none" stroke="#e4ecef" strokeWidth="1.5" />

          {/* Crisp sculpted Crimson Red Dragon '中' vector calligraphy */}
          <g fill={`url(#${id('crimson')})`}>
            {/* Center vertical spine */}
            <path d="M-4.5 -36 C-1.5 -39, 3 -39, 5 -35 L4.5 35 C3 41, -3.5 41, -4.5 34 Z" />
            {/* Top horizontal bar of mouth */}
            <path d="M-29 -13 C-10 -16, 12 -18, 29 -19 C34 -19, 34 -10, 28 -10 C12 -9, -9 -7, -27 -5 C-32 -5, -33 -12, -29 -13 Z" />
            {/* Left vertical stroke of mouth */}
            <path d="M-29 -11 C-26 -11, -22 -10, -21 -6 L-18 11 C-18 16, -24 17, -26 12 L-30 -6 C-31 -9, -30 -11, -29 -11 Z" />
            {/* Right vertical stroke of mouth */}
            <path d="M24 -16 C28 -16, 32 -14, 31 -9 L26 9 C24 14, 18 13, 19 8 L22 -11 C22 -14, 23 -16, 24 -16 Z" />
            {/* Bottom horizontal bar of mouth */}
            <path d="M-23 6 C-7 5, 10 3, 24 2 C28 2, 28 10, 23 10 C10 11, -6 12, -21 13 C-26 13, -27 6, -23 6 Z" />
          </g>
        </g>
      </g>
    </svg>
  );
}

export function BubbleArt({ className = 'w-full h-full' }) {
  const id = useSvgIds('bubble');

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Bubble artwork"
    >
      <defs>
        <linearGradient id={id('bg')} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#14072c" />
          <stop offset="50%" stopColor="#2b125c" />
          <stop offset="100%" stopColor="#461b7d" />
        </linearGradient>
        <linearGradient id={id('beam')} x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="#ff9ce6" stopOpacity="0.9" />
          <stop offset="45%" stopColor="#ff47b6" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#7a32ff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('pinkOrb')} cx="36%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#ff9bd2" />
          <stop offset="32%" stopColor="#f21d7b" />
          <stop offset="76%" stopColor="#99094e" />
          <stop offset="100%" stopColor="#ff73be" />
        </radialGradient>
        <radialGradient id={id('blueOrb')} cx="35%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#a6f0ff" />
          <stop offset="35%" stopColor="#1ea6ff" />
          <stop offset="78%" stopColor="#0a44b8" />
          <stop offset="100%" stopColor="#5ed7ff" />
        </radialGradient>
        <radialGradient id={id('goldOrb')} cx="35%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#fff8b0" />
          <stop offset="35%" stopColor="#ffbf1f" />
          <stop offset="78%" stopColor="#d95c00" />
          <stop offset="100%" stopColor="#ffe566" />
        </radialGradient>
        <filter id={id('orbGlow')} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#130229" floodOpacity="0.65" />
        </filter>
      </defs>

      {/* Cosmic purple archway hall */}
      <rect width="240" height="240" fill={`url(#${id('bg')})`} />

      {/* Outer temple arch */}
      <path
        d="M24 240 L24 128 C24 62, 68 28, 120 28 C172 28, 216 62, 216 128 L216 240"
        fill="none"
        stroke="#4f2596"
        strokeWidth="16"
        opacity="0.55"
      />
      <path
        d="M46 240 L46 134 C46 80, 78 50, 120 50 C162 50, 194 80, 194 134 L194 240"
        fill="#240f52"
        stroke="#7339cf"
        strokeWidth="6"
        opacity="0.7"
      />
      <path
        d="M72 240 L72 142 C72 104, 94 78, 120 78 C146 78, 168 104, 168 142 L168 240 Z"
        fill="#391b7a"
        opacity="0.75"
      />

      {/* Glowing magical upward light beam */}
      <polygon points="88,240 152,240 138,118 102,118" fill={`url(#${id('beam')})`} />
      <ellipse cx="120" cy="206" rx="34" ry="20" fill="#ffb8ef" opacity="0.32" />

      {/* Bubbles */}
      <g filter={`url(#${id('orbGlow')})`}>
        {/* Large Pink Center Bubble */}
        <g transform="translate(120, 122)">
          <circle r="40" fill={`url(#${id('pinkOrb')})`} />
          <path
            d="M-30 2 C-16 -12, 6 -6, 18 6 C26 14, 34 10, 36 4 C32 24, 14 36, -6 34 C-22 32, -32 18, -30 2 Z"
            fill="#ff79c6"
            opacity="0.32"
          />
          <ellipse cx="-14" cy="-16" rx="13" ry="7" transform="rotate(-32 -14 -16)" fill="#ffffff" opacity="0.65" />
          <circle cx="17" cy="-19" r="3.5" fill="#ffffff" opacity="0.85" />
          <circle r="39" fill="none" stroke="#ffc2e7" strokeOpacity="0.45" strokeWidth="1.5" />
        </g>

        {/* Bottom-left Cobalt Blue Bubble */}
        <g transform="translate(74, 178)">
          <circle r="27" fill={`url(#${id('blueOrb')})`} />
          <path
            d="M-19 2 C-8 -8, 6 -4, 18 6 C14 18, 2 24, -10 20 C-18 17, -21 10, -19 2 Z"
            fill="#7de8ff"
            opacity="0.3"
          />
          <ellipse cx="-9" cy="-11" rx="8.5" ry="4.5" transform="rotate(-34 -9 -11)" fill="#ffffff" opacity="0.7" />
          <circle r="26.2" fill="none" stroke="#9cecff" strokeOpacity="0.5" strokeWidth="1.4" />
        </g>

        {/* Bottom-right Golden Amber Bubble */}
        <g transform="translate(169, 166)">
          <circle r="28" fill={`url(#${id('goldOrb')})`} />
          <path
            d="M-18 4 C-6 -8, 8 -5, 20 5 C16 18, 4 24, -9 21 C-18 18, -21 11, -18 4 Z"
            fill="#fff185"
            opacity="0.32"
          />
          <ellipse cx="-9" cy="-11" rx="9" ry="4.8" transform="rotate(-32 -9 -11)" fill="#ffffff" opacity="0.72" />
          <circle r="27.2" fill="none" stroke="#fff3a8" strokeOpacity="0.55" strokeWidth="1.4" />
        </g>
      </g>

      {/* Specular sparkles */}
      <g fill="#ffffff">
        <path d="M148 92 L150 98 L156 100 L150 102 L148 108 L146 102 L140 100 L146 98 Z" opacity="0.95" />
        <circle cx="52" cy="112" r="2" opacity="0.7" />
        <circle cx="192" cy="126" r="1.8" opacity="0.65" />
        <circle cx="96" cy="212" r="2.2" opacity="0.6" />
      </g>
    </svg>
  );
}

export function JewelArt({ className = 'w-full h-full' }) {
  const id = useSvgIds('jewel');

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Jewel artwork"
    >
      <defs>
        <radialGradient id={id('bg')} cx="55%" cy="62%" r="72%">
          <stop offset="0%" stopColor="#4f1c9c" />
          <stop offset="55%" stopColor="#1d0d4d" />
          <stop offset="100%" stopColor="#0a0624" />
        </radialGradient>
        <radialGradient id={id('flash')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="40%" stopColor="#d1b5ff" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#7a2ef0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('emerald')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#86ff9d" />
          <stop offset="48%" stopColor="#11c44d" />
          <stop offset="100%" stopColor="#055e24" />
        </linearGradient>
        <linearGradient id={id('sapphire')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a3f0ff" />
          <stop offset="50%" stopColor="#1e8cff" />
          <stop offset="100%" stopColor="#0b349e" />
        </linearGradient>
        <linearGradient id={id('gold')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff8a8" />
          <stop offset="50%" stopColor="#ffc40e" />
          <stop offset="100%" stopColor="#c76600" />
        </linearGradient>
        <linearGradient id={id('amethyst')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e2c2ff" />
          <stop offset="50%" stopColor="#8a5cff" />
          <stop offset="100%" stopColor="#44169e" />
        </linearGradient>
        <linearGradient id={id('ruby')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff9bb8" />
          <stop offset="50%" stopColor="#eb1d4e" />
          <stop offset="100%" stopColor="#850726" />
        </linearGradient>
        <linearGradient id={id('amber')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffd591" />
          <stop offset="50%" stopColor="#ff881a" />
          <stop offset="100%" stopColor="#a83d00" />
        </linearGradient>
        <filter id={id('glow')} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#07021c" floodOpacity="0.7" />
        </filter>
      </defs>

      {/* Deep galaxy indigo backdrop */}
      <rect width="240" height="240" fill={`url(#${id('bg')})`} />

      {/* Distant stars */}
      <g fill="#ffffff" opacity="0.55">
        <circle cx="28" cy="48" r="1.3" />
        <circle cx="212" cy="42" r="1.5" />
        <circle cx="195" cy="70" r="1.2" />
        <circle cx="44" cy="76" r="1.1" />
      </g>

      {/* Tilted glowing galaxy grid board */}
      <g transform="translate(120, 152) rotate(-14)">
        <rect
          x="-115"
          y="-78"
          width="230"
          height="172"
          rx="14"
          fill="#100830"
          fillOpacity="0.72"
          stroke="#b07aff"
          strokeWidth="3"
        />
        {/* Subtle inner grid lines */}
        <g stroke="#7945d6" strokeOpacity="0.32" strokeWidth="1.2">
          <line x1="-58" y1="-76" x2="-58" y2="92" />
          <line x1="0" y1="-76" x2="0" y2="92" />
          <line x1="58" y1="-76" x2="58" y2="92" />
          <line x1="-114" y1="-22" x2="114" y2="-22" />
          <line x1="-114" y1="34" x2="114" y2="34" />
        </g>

        {/* Prismatic rays from central diamond */}
        <g opacity="0.55">
          {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
            <polygon
              key={deg}
              points="0,6 -8,-82 8,-82"
              fill={deg % 72 === 0 ? '#ffffff' : '#ff94ef'}
              opacity="0.35"
              transform={`rotate(${deg} 0 6)`}
            />
          ))}
        </g>
        <circle cx="0" cy="6" r="64" fill={`url(#${id('flash')})`} />

        {/* Faceted Gems */}
        <g filter={`url(#${id('glow')})`}>
          {/* Row 1 Left: Emerald */}
          <g transform="translate(-56, -46)">
            <polygon points="0,-20 19,-6 12,18 -12,18 -19,-6" fill={`url(#${id('emerald')})`} stroke="#bfffc9" strokeWidth="1.3" />
            <polygon points="0,-11 10,-3 6,10 -6,10 -10,-3" fill="#baffc5" fillOpacity="0.38" />
          </g>

          {/* Row 1 Center: Sapphire */}
          <g transform="translate(0, -48)">
            <polygon points="-10,-19 10,-19 20,-7 20,7 10,19 -10,19 -20,7 -20,-7" fill={`url(#${id('sapphire')})`} stroke="#ccf6ff" strokeWidth="1.3" />
            <polygon points="-5,-10 5,-10 11,-3 11,3 5,10 -5,10 -11,3 -11,-3" fill="#d9f8ff" fillOpacity="0.45" />
          </g>

          {/* Row 1 Right: Canary Gold */}
          <g transform="translate(58, -46)">
            <rect x="-17" y="-17" width="34" height="34" rx="7" fill={`url(#${id('gold')})`} stroke="#fff7bf" strokeWidth="1.4" />
            <rect x="-9" y="-9" width="18" height="18" rx="3" fill="#ffffff" fillOpacity="0.38" />
          </g>

          {/* Row 2 Far-Left: Ruby peek */}
          <g transform="translate(-102, -4)">
            <polygon points="0,-18 16,0 0,18 -16,0" fill={`url(#${id('ruby')})`} stroke="#ffbfd3" strokeWidth="1.2" />
          </g>

          {/* Row 2 Left: Amber */}
          <g transform="translate(-52, 8)">
            <polygon points="-11,-18 11,-18 19,-6 19,6 11,18 -11,18 -19,6 -19,-6" fill={`url(#${id('amber')})`} stroke="#ffe3b5" strokeWidth="1.3" />
            <polygon points="-6,-9 6,-9 10,0 6,9 -6,9 -10,0" fill="#fff2d6" fillOpacity="0.42" />
          </g>

          {/* Row 2 Center: Brilliant Faceted White Diamond */}
          <g transform="translate(4, 6)">
            <polygon points="0,-24 22,-4 0,24 -22,-4" fill="#ffffff" stroke="#d8f3ff" strokeWidth="1.6" />
            <polygon points="0,-24 12,-4 0,0 -12,-4" fill="#e0f4ff" />
            <polygon points="-22,-4 -12,-4 0,24" fill="#b7dbff" />
            <polygon points="22,-4 12,-4 0,24" fill="#d4c7ff" />
            <polygon points="-12,-4 12,-4 0,0" fill="#ffffff" />
          </g>

          {/* Row 2 Right: Amethyst */}
          <g transform="translate(60, 8)">
            <polygon points="-10,-19 10,-19 20,-7 20,7 10,19 -10,19 -20,7 -20,-7" fill={`url(#${id('amethyst')})`} stroke="#eeddff" strokeWidth="1.3" />
            <polygon points="-5,-9 5,-9 10,0 5,9 -5,9 -10,0" fill="#f7ebff" fillOpacity="0.45" />
          </g>

          {/* Row 3 Left: Emerald bottom */}
          <g transform="translate(-94, 48)">
            <polygon points="0,-18 16,0 0,18 -16,0" fill={`url(#${id('emerald')})`} stroke="#bfffc9" strokeWidth="1.2" />
          </g>

          {/* Row 3 Center-Right: Emerald */}
          <g transform="translate(8, 60)">
            <rect x="-15" y="-15" width="30" height="30" rx="6" transform="rotate(15)" fill={`url(#${id('emerald')})`} stroke="#bfffc9" strokeWidth="1.3" />
          </g>

          {/* Row 3 Right: Amber */}
          <g transform="translate(62, 60)">
            <polygon points="-10,-17 10,-17 18,-6 18,6 10,17 -10,17 -18,6 -18,-6" fill={`url(#${id('amber')})`} stroke="#ffe3b5" strokeWidth="1.3" />
          </g>
        </g>
      </g>
    </svg>
  );
}

export function GravityBlocksArt({ className = 'w-full h-full' }) {
  const id = useSvgIds('gravity');

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Gravity Blocks artwork"
    >
      <defs>
        <radialGradient id={id('bg')} cx="50%" cy="54%" r="70%">
          <stop offset="0%" stopColor="#2ea143" />
          <stop offset="52%" stopColor="#125928" />
          <stop offset="100%" stopColor="#062612" />
        </radialGradient>
        <linearGradient id={id('cyanBlock')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#94f7ff" />
          <stop offset="55%" stopColor="#2bc4d9" />
          <stop offset="100%" stopColor="#0e7b94" />
        </linearGradient>
        <linearGradient id={id('limeBlock')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#d9ff70" />
          <stop offset="55%" stopColor="#80d426" />
          <stop offset="100%" stopColor="#438a11" />
        </linearGradient>
        <linearGradient id={id('prism')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#8ceeff" />
          <stop offset="100%" stopColor="#9a6bff" />
        </linearGradient>
        <filter id={id('shadow')} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#031a0b" floodOpacity="0.7" />
        </filter>
      </defs>

      {/* Lush emerald jungle foliage backdrop */}
      <rect width="240" height="240" fill={`url(#${id('bg')})`} />

      {/* Layered tropical leaves */}
      <g opacity="0.55">
        <ellipse cx="26" cy="96" rx="46" ry="22" transform="rotate(-32 26 96)" fill="#1d7d34" />
        <ellipse cx="212" cy="92" rx="48" ry="22" transform="rotate(28 212 92)" fill="#186e2e" />
        <ellipse cx="32" cy="192" rx="54" ry="26" transform="rotate(22 32 192)" fill="#0f5422" />
        <ellipse cx="204" cy="196" rx="58" ry="26" transform="rotate(-24 204 196)" fill="#166b2c" />
        <ellipse cx="120" cy="222" rx="72" ry="24" fill="#0d4a1e" />
        <ellipse cx="18" cy="144" rx="38" ry="18" transform="rotate(8 18 144)" fill="#2fa343" opacity="0.5" />
        <ellipse cx="222" cy="148" rx="38" ry="18" transform="rotate(-12 222 148)" fill="#2ca140" opacity="0.45" />
      </g>

      {/* Carved glowing geometric tetromino blocks */}
      <g filter={`url(#${id('shadow')})`} transform="translate(120, 144) rotate(-8)">
        {/* Cyan L-Tetromino (bottom-left) */}
        {[
          { x: -64, y: -22 },
          { x: -64, y: 18 },
          { x: -24, y: 18 },
        ].map((tile, i) => (
          <g key={`c-${i}`} transform={`translate(${tile.x}, ${tile.y})`}>
            <rect x="0" y="5" width="38" height="38" rx="5" fill="#0a5469" />
            <rect x="0" y="0" width="38" height="38" rx="5" fill={`url(#${id('cyanBlock')})`} stroke="#cdfcff" strokeWidth="1.5" />
            {/* Carved stone geometric triangle etching */}
            <path d="M7 7 L31 7 L19 19 Z M7 31 L31 31 L19 19 Z" fill="#ffffff" fillOpacity="0.22" />
            <rect x="6" y="6" width="26" height="26" rx="2" fill="none" stroke="#0d6e85" strokeOpacity="0.45" strokeWidth="1.2" />
          </g>
        ))}

        {/* Lime Tetromino (top-right) */}
        {[
          { x: -16, y: -38 },
          { x: 24, y: -38 },
          { x: 24, y: 2 },
        ].map((tile, i) => (
          <g key={`l-${i}`} transform={`translate(${tile.x}, ${tile.y})`}>
            <rect x="0" y="5" width="38" height="38" rx="5" fill="#2b6108" />
            <rect x="0" y="0" width="38" height="38" rx="5" fill={`url(#${id('limeBlock')})`} stroke="#eeffb8" strokeWidth="1.5" />
            <path d="M8 8 L30 8 L19 19 Z M8 30 L30 30 L19 19 Z" fill="#ffffff" fillOpacity="0.22" />
            <rect x="6" y="6" width="26" height="26" rx="2" fill="none" stroke="#3c7a0c" strokeOpacity="0.45" strokeWidth="1.2" />
          </g>
        ))}

        {/* Glowing diamond crystal inset on upper-right lime block */}
        <g transform="translate(43, -19)">
          <polygon points="0,-16 15,0 0,16 -15,0" fill={`url(#${id('prism')})`} stroke="#ffffff" strokeWidth="1.5" />
          <polygon points="0,-16 7,0 0,16 -7,0" fill="#ffffff" fillOpacity="0.45" />
        </g>

        {/* Crisp white sparkles */}
        <path d="M-24 -25 L-21 -18 L-14 -15 L-21 -12 L-24 -5 L-27 -12 L-34 -15 L-27 -18 Z" fill="#ffffff" />
        <path d="M65 -36 L67 -31 L72 -29 L67 -27 L65 -22 L63 -27 L58 -29 L63 -31 Z" fill="#ffffff" opacity="0.9" />
      </g>
    </svg>
  );
}

export function JigsawArt({ className = 'w-full h-full' }) {
  const id = useSvgIds('jigsaw');

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Jigsaw artwork"
    >
      <defs>
        <linearGradient id={id('bg')} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#0f356e" />
          <stop offset="55%" stopColor="#0e486e" />
          <stop offset="100%" stopColor="#14635a" />
        </linearGradient>
        <linearGradient id={id('cyan')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6cf7ff" />
          <stop offset="55%" stopColor="#12c9f2" />
          <stop offset="100%" stopColor="#008bc9" />
        </linearGradient>
        <linearGradient id={id('green')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6aff38" />
          <stop offset="55%" stopColor="#1ed624" />
          <stop offset="100%" stopColor="#0a9114" />
        </linearGradient>
        <linearGradient id={id('blue')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#42aaff" />
          <stop offset="55%" stopColor="#126de0" />
          <stop offset="100%" stopColor="#083d9e" />
        </linearGradient>
        <linearGradient id={id('amber')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffe44d" />
          <stop offset="55%" stopColor="#ffb714" />
          <stop offset="100%" stopColor="#d97700" />
        </linearGradient>
        <filter id={id('shadow')} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#041933" floodOpacity="0.65" />
        </filter>
      </defs>

      {/* Deep navy-teal starry backdrop */}
      <rect width="240" height="240" fill={`url(#${id('bg')})`} />

      {/* Subtle stars */}
      <g fill="#b5f5ff" opacity="0.6">
        <circle cx="42" cy="82" r="1.6" />
        <circle cx="204" cy="112" r="1.8" />
        <circle cx="38" cy="178" r="1.5" />
        <circle cx="198" cy="196" r="1.5" />
        <circle cx="72" cy="212" r="1.3" />
      </g>

      {/* Interlocking 2x2 Jigsaw Puzzle */}
      <g filter={`url(#${id('shadow')})`} transform="translate(120, 146) rotate(-5)">
        {/* Top-Left Piece: Cyan (with right tab + bottom cutout) */}
        <path
          d="M-64 -50 C-64 -58, -58 -64, -50 -64 L-3 -64 L-3 -39 C3 -39, 9 -45, 13 -45 C19 -45, 22 -39, 22 -32 C22 -25, 19 -19, 13 -19 C9 -19, 3 -25, -3 -25 L-3 -3 L-23 -3 C-23 -9, -20 -15, -26 -19 C-32 -23, -41 -23, -46 -19 C-51 -15, -48 -9, -48 -3 L-64 -3 Z"
          fill={`url(#${id('cyan')})`}
          stroke="#bffcff"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Top-Right Piece: Lime Green (left cutout + bottom tab) */}
        <path
          d="M3 -64 L50 -64 C58 -64, 64 -58, 64 -50 L64 -3 L42 -3 C42 3, 46 9, 46 13 C46 19, 40 22, 33 22 C26 22, 20 19, 20 13 C20 9, 24 3, 24 -3 L3 -3 L3 -19 C9 -19, 14 -15, 19 -19 C24 -23, 25 -32, 24 -39 C22 -46, 13 -48, 3 -42 Z"
          fill={`url(#${id('green')})`}
          stroke="#c8ffb8"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Bottom-Left Piece: Royal Blue (top tab + right cutout) */}
        <path
          d="M-64 3 L-45 3 C-45 -3, -49 -9, -49 -13 C-49 -19, -43 -22, -35 -22 C-27 -22, -21 -19, -21 -13 C-21 -9, -25 -3, -25 3 L-3 3 L-3 22 C-9 22, -15 19, -19 25 C-23 31, -23 40, -19 45 C-15 50, -9 47, -3 47 L-3 64 L-50 64 C-58 64, -64 58, -64 50 Z"
          fill={`url(#${id('blue')})`}
          stroke="#99d2ff"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Bottom-Right Piece: Golden Amber (top cutout + left tab) */}
        <path
          d="M3 3 L21 3 C21 9, 18 15, 24 19 C30 23, 39 23, 44 19 C49 15, 46 9, 46 3 L64 3 L64 50 C64 58, 58 64, 50 64 L3 64 L3 44 C-3 44, -9 48, -13 48 C-19 48, -22 42, -22 34 C-22 26, -19 20, -13 20 C-9 20, -3 24, 3 24 Z"
          fill={`url(#${id('amber')})`}
          stroke="#fff0a6"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Glossy upper sheen across pieces */}
        <path
          d="M-58 -52 C-58 -56, -54 -59, -48 -59 L48 -59 C54 -59, 58 -56, 58 -52 L58 -40 C16 -30, -18 -30, -58 -40 Z"
          fill="#ffffff"
          opacity="0.18"
        />
      </g>
    </svg>
  );
}

export function GemDropArt({ className = 'w-full h-full' }) {
  const id = useSvgIds('gemdrop');

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Gem Drop artwork"
    >
      <defs>
        <linearGradient id={id('sky')} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#69235b" />
          <stop offset="38%" stopColor="#8f3d72" />
          <stop offset="68%" stopColor="#22577a" />
          <stop offset="100%" stopColor="#09384a" />
        </linearGradient>
        <linearGradient id={id('goldGem')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff89e" />
          <stop offset="45%" stopColor="#ffbb1c" />
          <stop offset="100%" stopColor="#c45c00" />
        </linearGradient>
        <linearGradient id={id('blueGem')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#b8f5ff" />
          <stop offset="45%" stopColor="#1ca2ff" />
          <stop offset="100%" stopColor="#0845b8" />
        </linearGradient>
        <linearGradient id={id('greenGem')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a8ffd6" />
          <stop offset="45%" stopColor="#18cc7b" />
          <stop offset="100%" stopColor="#086646" />
        </linearGradient>
        <filter id={id('glow')} x="-35%" y="-35%" width="170%" height="170%">
          <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#041c2c" floodOpacity="0.65" />
        </filter>
      </defs>

      {/* Twilight aurora mountain landscape */}
      <rect width="240" height="240" fill={`url(#${id('sky')})`} />

      {/* Layered mountain silhouettes */}
      <polygon points="0,160 52,90 112,158" fill="#4f2957" opacity="0.72" />
      <polygon points="88,162 162,84 240,152 240,175 88,175" fill="#3a2a61" opacity="0.7" />
      <polygon points="0,168 68,124 148,168" fill="#1e3c5c" opacity="0.82" />
      <polygon points="105,172 195,118 240,156 240,180 105,180" fill="#163b54" opacity="0.85" />

      {/* Misty glowing alpine lake */}
      <rect x="0" y="166" width="240" height="74" fill="#0d4a5e" opacity="0.75" />
      <ellipse cx="120" cy="198" rx="95" ry="22" fill="#34d6c5" opacity="0.22" />
      <ellipse cx="90" cy="212" rx="52" ry="6" fill="#ffd966" opacity="0.16" />
      <ellipse cx="152" cy="218" rx="46" ry="5" fill="#70f5c4" opacity="0.18" />

      {/* Trailing light streaks */}
      <g opacity="0.35">
        <rect x="74" y="64" width="20" height="58" rx="10" fill="#ffe47a" />
        <rect x="166" y="54" width="16" height="46" rx="8" fill="#7ce6ff" />
      </g>

      {/* Three Glowing Faceted Falling Crystals */}
      <g filter={`url(#${id('glow')})`}>
        {/* Golden Crystal (left) */}
        <g transform="translate(84, 146) rotate(-14)">
          <polygon points="0,-34 30,-16 30,18 0,34 -30,18 -30,-16" fill={`url(#${id('goldGem')})`} stroke="#fff5b8" strokeWidth="2" />
          <polygon points="0,-20 18,-10 18,10 0,20 -18,10 -18,-10" fill="#fff9bf" fillOpacity="0.48" />
          <line x1="0" y1="-34" x2="0" y2="-20" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1.5" />
          <line x1="30" y1="-16" x2="18" y2="-10" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1.5" />
          <line x1="-30" y1="-16" x2="-18" y2="-10" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1.5" />
        </g>

        {/* Sapphire Crystal (upper right) */}
        <g transform="translate(166, 126) rotate(16)">
          <polygon points="0,-30 26,-14 26,16 0,30 -26,16 -26,-14" fill={`url(#${id('blueGem')})`} stroke="#c9f7ff" strokeWidth="1.8" />
          <polygon points="0,-17 15,-8 15,9 0,17 -15,9 -15,-8" fill="#d9f9ff" fillOpacity="0.45" />
          <line x1="0" y1="-30" x2="0" y2="-17" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1.4" />
        </g>

        {/* Emerald Crystal (lower right) */}
        <g transform="translate(148, 186) rotate(-8)">
          <polygon points="0,-27 24,-12 24,14 0,27 -24,14 -24,-12" fill={`url(#${id('greenGem')})`} stroke="#c4ffe3" strokeWidth="1.8" />
          <polygon points="0,-15 13,-7 13,8 0,15 -13,8 -13,-7" fill="#dcffef" fillOpacity="0.42" />
        </g>
      </g>

      {/* Sparkles */}
      <g fill="#ffffff">
        <path d="M58 106 L60 111 L65 113 L60 115 L58 120 L56 115 L51 113 L56 111 Z" opacity="0.9" />
        <path d="M196 154 L198 158 L202 160 L198 162 L196 166 L194 162 L190 160 L194 158 Z" opacity="0.85" />
        <circle cx="118" cy="100" r="2" opacity="0.7" />
      </g>
    </svg>
  );
}

export function SolitaireArt({ className = 'w-full h-full' }) {
  const id = useSvgIds('solitaire');

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Solitaire artwork"
    >
      <defs>
        <radialGradient id={id('bg')} cx="50%" cy="54%" r="68%">
          <stop offset="0%" stopColor="#178c54" />
          <stop offset="56%" stopColor="#095230" />
          <stop offset="100%" stopColor="#042616" />
        </radialGradient>
        <linearGradient id={id('card')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="75%" stopColor="#f5f7fa" />
          <stop offset="100%" stopColor="#dfe6ee" />
        </linearGradient>
        <linearGradient id={id('goldTrim')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffe580" />
          <stop offset="100%" stopColor="#d99418" />
        </linearGradient>
        <filter id={id('shadow')} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#02170c" floodOpacity="0.65" />
        </filter>
      </defs>

      {/* Emerald felt radial glow */}
      <rect width="240" height="240" fill={`url(#${id('bg')})`} />

      {/* Subtle gold halo behind cards */}
      <circle cx="120" cy="144" r="76" fill="#52ffb0" opacity="0.12" />

      {/* Fanned Classic Playing Cards */}
      <g filter={`url(#${id('shadow')})`}>
        {/* Left card: King of Diamonds peek */}
        <g transform="translate(88, 150) rotate(-18)">
          <rect x="-34" y="-50" width="68" height="100" rx="9" fill={`url(#${id('card')})`} stroke="#d5e2dc" strokeWidth="1.2" />
          <text x="-25" y="-31" fontSize="15" fontWeight="800" fill="#cf2032" fontFamily="Georgia, serif">K</text>
          <polygon points="-20,-24 -15,-18 -20,-12 -25,-18" fill="#cf2032" />
          <polygon points="0,-14 14,2 0,18 -14,2" fill="#cf2032" opacity="0.88" />
        </g>

        {/* Right card: Ace of Hearts */}
        <g transform="translate(152, 150) rotate(17)">
          <rect x="-34" y="-50" width="68" height="100" rx="9" fill={`url(#${id('card')})`} stroke="#d5e2dc" strokeWidth="1.2" />
          <text x="-25" y="-31" fontSize="15" fontWeight="800" fill="#d91e36" fontFamily="Georgia, serif">A</text>
          <path
            d="M-20 -13 C-24 -18, -28 -14, -24 -9 L-20 -5 L-16 -9 C-12 -14, -16 -18, -20 -13 Z"
            fill="#d91e36"
          />
          <path
            d="M0 -6 C-8 -18, -22 -10, -14 4 L0 20 L14 4 C22 -10, 8 -18, 0 -6 Z"
            fill="#d91e36"
          />
        </g>

        {/* Center Front Card: Ace of Spades */}
        <g transform="translate(120, 144) rotate(-2)">
          <rect x="-38" y="-55" width="76" height="110" rx="10" fill={`url(#${id('card')})`} stroke={`url(#${id('goldTrim')})`} strokeWidth="2" />
          <rect x="-32" y="-49" width="64" height="98" rx="6" fill="none" stroke="#e2e8f0" strokeWidth="1" />
          {/* Top-left index */}
          <text x="-27" y="-33" fontSize="16" fontWeight="800" fill="#0f172a" fontFamily="Georgia, serif">A</text>
          <path d="M-22 -28 C-25 -24, -28 -21, -25 -19 C-23 -18, -22 -20, -22 -20 C-22 -20, -21 -18, -19 -19 C-16 -21, -19 -24, -22 -28 Z" fill="#0f172a" />

          {/* Bottom-right index */}
          <g transform="rotate(180)">
            <text x="-27" y="-33" fontSize="16" fontWeight="800" fill="#0f172a" fontFamily="Georgia, serif">A</text>
            <path d="M-22 -28 C-25 -24, -28 -21, -25 -19 C-23 -18, -22 -20, -22 -20 C-22 -20, -21 -18, -19 -19 C-16 -21, -19 -24, -22 -28 Z" fill="#0f172a" />
          </g>

          {/* Ornate Center Spade Emblem */}
          <path
            d="M0 -24 C-9 -10, -22 0, -16 11 C-12 18, -4 15, -2 10 L-5 24 L5 24 L2 10 C4 15, 12 18, 16 11 C22 0, 9 -10, 0 -24 Z"
            fill="#0f172a"
          />
          <circle cx="0" cy="-2" r="3" fill={`url(#${id('goldTrim')})`} />
        </g>
      </g>

      {/* Gold sparkles */}
      <g fill="#ffe98a">
        <path d="M46 114 L48 119 L53 121 L48 123 L46 128 L44 123 L39 121 L44 119 Z" opacity="0.85" />
        <path d="M196 106 L198 110 L202 112 L198 114 L196 118 L194 114 L190 112 L194 110 Z" opacity="0.8" />
        <circle cx="192" cy="188" r="2" opacity="0.65" />
      </g>
    </svg>
  );
}

export function CardGameArt({ className = 'w-full h-full' }) {
  const id = useSvgIds('cardgame');

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Indie Card Game artwork"
    >
      <defs>
        <radialGradient id={id('bg')} cx="50%" cy="52%" r="70%">
          <stop offset="0%" stopColor="#9f1239" />
          <stop offset="52%" stopColor="#58102d" />
          <stop offset="100%" stopColor="#220715" />
        </radialGradient>
        <radialGradient id={id('burst')} cx="50%" cy="56%" r="50%">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.45" />
          <stop offset="55%" stopColor="#fb7185" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#58102d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('card')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="72%" stopColor="#fdf6ec" />
          <stop offset="100%" stopColor="#e8dac5" />
        </linearGradient>
        <linearGradient id={id('gold')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id={id('chip')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="55%" stopColor="#059669" />
          <stop offset="100%" stopColor="#065f46" />
        </linearGradient>
        <filter id={id('shadow')} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="9" stdDeviation="7" floodColor="#18020c" floodOpacity="0.7" />
        </filter>
      </defs>

      {/* Velvet crimson table backdrop */}
      <rect width="240" height="240" fill={`url(#${id('bg')})`} />

      {/* Subtle golden felt ring */}
      <circle
        cx="120"
        cy="144"
        r="86"
        fill="none"
        stroke="#fbbf24"
        strokeOpacity="0.2"
        strokeWidth="1.5"
        strokeDasharray="6 6"
      />
      <circle cx="120" cy="140" r="88" fill={`url(#${id('burst')})`} />

      {/* Fanned Rummy / Sequence Run (7-8-9) + Wild Chip */}
      <g filter={`url(#${id('shadow')})`}>
        {/* Left Card: 7 of Clubs */}
        <g transform="translate(82, 148) rotate(-20)">
          <rect
            x="-33"
            y="-48"
            width="66"
            height="96"
            rx="9"
            fill={`url(#${id('card')})`}
            stroke="#f5d0a9"
            strokeWidth="1.4"
          />
          <text x="-24" y="-30" fontSize="15" fontWeight="800" fill="#0f172a" fontFamily="Georgia, serif">
            7
          </text>
          {/* Club emblem */}
          <g transform="translate(0, 2)" fill="#0f172a">
            <circle cx="0" cy="-9" r="6.5" />
            <circle cx="-7.5" cy="1" r="6.5" />
            <circle cx="7.5" cy="1" r="6.5" />
            <path d="M-2 3 L-5 15 L5 15 L2 3 Z" />
          </g>
        </g>

        {/* Right Card: 9 of Diamonds */}
        <g transform="translate(158, 148) rotate(19)">
          <rect
            x="-33"
            y="-48"
            width="66"
            height="96"
            rx="9"
            fill={`url(#${id('card')})`}
            stroke="#f5d0a9"
            strokeWidth="1.4"
          />
          <text x="-24" y="-30" fontSize="15" fontWeight="800" fill="#e11d48" fontFamily="Georgia, serif">
            9
          </text>
          <polygon points="0,-16 14,2 0,20 -14,2" fill="#e11d48" />
        </g>

        {/* Center Featured Card: Queen / Wild Heart */}
        <g transform="translate(120, 140) rotate(-2)">
          <rect
            x="-37"
            y="-54"
            width="74"
            height="108"
            rx="10"
            fill={`url(#${id('card')})`}
            stroke={`url(#${id('gold')})`}
            strokeWidth="2.4"
          />
          <rect
            x="-31"
            y="-48"
            width="62"
            height="96"
            rx="6"
            fill="none"
            stroke="#f59e0b"
            strokeOpacity="0.35"
            strokeWidth="1.1"
          />
          <text x="-26" y="-32" fontSize="16" fontWeight="800" fill="#be123c" fontFamily="Georgia, serif">
            Q
          </text>
          <g transform="rotate(180)">
            <text x="-26" y="-32" fontSize="16" fontWeight="800" fill="#be123c" fontFamily="Georgia, serif">
              Q
            </text>
          </g>
          {/* Crowned Heart center */}
          <path
            d="M0 -8 C-9 -22, -25 -12, -16 4 L0 22 L16 4 C25 -12, 9 -22, 0 -8 Z"
            fill="#e11d48"
          />
          <polygon
            points="-10,-16 -6,-24 0,-18 6,-24 10,-16"
            fill={`url(#${id('gold')})`}
          />
        </g>

        {/* Emerald Sequence Token Chip in bottom-right */}
        <g transform="translate(174, 186)">
          <circle r="21" fill={`url(#${id('chip')})`} stroke="#fef08a" strokeWidth="2.2" />
          <circle
            r="15"
            fill="none"
            stroke="#a7f3d0"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <polygon
            points="0,-8 2.4,-2.5 8.2,-2 3.8,2 5.2,7.8 0,4.6 -5.2,7.8 -3.8,2 -8.2,-2 -2.4,-2.5"
            fill="#fef08a"
          />
        </g>
      </g>

      {/* Gold sparkles */}
      <g fill="#fef08a">
        <path d="M46 106 L48.5 112 L54.5 114.5 L48.5 117 L46 123 L43.5 117 L37.5 114.5 L43.5 112 Z" opacity="0.9" />
        <path d="M194 98 L196 103 L201 105 L196 107 L194 112 L192 107 L187 105 L192 103 Z" opacity="0.85" />
        <circle cx="62" cy="192" r="2.2" opacity="0.7" />
      </g>
    </svg>
  );
}

export function ChessArt({ className = 'w-full h-full' }) {
  const id = useSvgIds('chess');

  return (
    <svg
      viewBox="0 0 240 240"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Chess artwork"
    >
      <defs>
        <radialGradient id={id('bg')} cx="50%" cy="46%" r="72%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="48%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#090d16" />
        </radialGradient>
        <radialGradient id={id('spotlight')} cx="50%" cy="50%" r="52%">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.42" />
          <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#090d16" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('ivoryPiece')} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#fffdf5" />
          <stop offset="55%" stopColor="#f3e5c3" />
          <stop offset="100%" stopColor="#c7a974" />
        </linearGradient>
        <linearGradient id={id('obsidianPiece')} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="45%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <linearGradient id={id('goldRim')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <filter id={id('shadow')} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="10" stdDeviation="7" floodColor="#020617" floodOpacity="0.75" />
        </filter>
      </defs>

      {/* Deep slate studio backdrop */}
      <rect width="240" height="240" fill={`url(#${id('bg')})`} />
      <circle cx="120" cy="122" r="96" fill={`url(#${id('spotlight')})`} />

      {/* Perspective Checkered Board Base */}
      <g transform="translate(120, 188)">
        <polygon
          points="-108,-18 108,-18 130,38 -130,38"
          fill="#1e1b18"
          stroke={`url(#${id('goldRim')})`}
          strokeWidth="2"
        />
        {/* Row 1 checkers */}
        <polygon points="-102,-14 -51,-14 -56,6 -112,6" fill="#d6c29f" opacity="0.88" />
        <polygon points="-51,-14 0,-14 0,6 -56,6" fill="#2c3545" />
        <polygon points="0,-14 51,-14 56,6 0,6" fill="#d6c29f" opacity="0.88" />
        <polygon points="51,-14 102,-14 112,6 56,6" fill="#2c3545" />
        {/* Row 2 checkers */}
        <polygon points="-112,6 -56,6 -62,32 -122,32" fill="#2c3545" />
        <polygon points="-56,6 0,6 0,32 -62,32" fill="#d6c29f" opacity="0.88" />
        <polygon points="0,6 56,6 62,32 0,32" fill="#2c3545" />
        <polygon points="56,6 112,6 122,32 62,32" fill="#d6c29f" opacity="0.88" />
      </g>

      {/* Chess Pieces */}
      <g filter={`url(#${id('shadow')})`}>
        {/* Rear Obsidian King (left) */}
        <g transform="translate(84, 134)">
          {/* Cross */}
          <rect x="-3" y="-66" width="6" height="17" rx="1.5" fill={`url(#${id('goldRim')})`} />
          <rect x="-8.5" y="-61" width="17" height="5.5" rx="1.5" fill={`url(#${id('goldRim')})`} />
          {/* Crown */}
          <path
            d="M-16 -46 C-18 -54, 18 -54, 16 -46 L12 -30 L-12 -30 Z"
            fill={`url(#${id('obsidianPiece')})`}
            stroke="#94a3b8"
            strokeWidth="1.4"
          />
          {/* Collar */}
          <rect x="-15" y="-31" width="30" height="6" rx="3" fill={`url(#${id('goldRim')})`} />
          {/* Body */}
          <path
            d="M-12 -25 C-14 0, -20 20, -24 38 L24 38 C20 20, 14 0, 12 -25 Z"
            fill={`url(#${id('obsidianPiece')})`}
            stroke="#64748b"
            strokeWidth="1.4"
          />
          {/* Pedestal */}
          <rect x="-27" y="36" width="54" height="10" rx="4" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.3" />
        </g>

        {/* Front Sculpted Ivory Knight (right-center) */}
        <g transform="translate(136, 138)">
          {/* Knight silhouette */}
          <path
            d="M-16 40 C-18 22, -8 10, -2 2 C-12 4, -22 6, -28 2 C-33 -2, -31 -12, -23 -18 L-10 -30 C-13 -37, -11 -46, -4 -52 C0 -47, 5 -45, 9 -47 C18 -40, 25 -26, 26 -10 C27 8, 22 25, 25 40 Z"
            fill={`url(#${id('ivoryPiece')})`}
            stroke="#ffffff"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Sculpted mane ridges */}
          <path
            d="M8 -38 C16 -28, 19 -14, 18 4 C17 16, 15 26, 16 36"
            fill="none"
            stroke="#b69156"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Eye detail */}
          <circle cx="-8" cy="-21" r="2.6" fill="#1e293b" />
          {/* Golden collar & base */}
          <rect x="-22" y="36" width="50" height="7" rx="3.5" fill={`url(#${id('goldRim')})`} />
          <rect
            x="-28"
            y="42"
            width="62"
            height="11"
            rx="4.5"
            fill={`url(#${id('ivoryPiece')})`}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </g>
      </g>

      {/* Crisp golden sparkles */}
      <g fill="#fef08a">
        <path d="M52 88 L54 93 L59 95 L54 97 L52 102 L50 97 L45 95 L50 93 Z" opacity="0.85" />
        <path d="M192 84 L194.5 90 L200.5 92.5 L194.5 95 L192 101 L189.5 95 L183.5 92.5 L189.5 90 Z" opacity="0.9" />
        <circle cx="186" cy="146" r="2" opacity="0.7" />
      </g>
    </svg>
  );
}
