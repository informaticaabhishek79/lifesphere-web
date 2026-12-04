/** Illustrations for the Family pages. Hand-drawn SVG so they stay sharp and theme-free. */

function Smile({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-12 0h24c0 10-5 15-12 15S-12 10-12 0z" fill="#8a2c2c" />
      <path d="M-11 0h22c0 3-1 4.5-2 4.5h-18c-1 0-2-1.5-2-4.5z" fill="#fff" />
    </g>
  );
}

/** A smiling elderly couple: grandpa in a purple sweater with glasses, grandma in a yellow saree with a bindi. */
export function CoupleArt({ className }: { className?: string }) {
  const skin = '#f3c4a0';
  const skin2 = '#eab48d';
  return (
    <svg viewBox="0 0 360 210" className={className} aria-hidden>
      <defs>
        <clipPath id="ca-clip">
          <rect x="0" y="0" width="360" height="210" />
        </clipPath>
        <radialGradient id="ca-glow" cx="0.5" cy="0.8" r="0.6">
          <stop offset="0" stopColor="#ffd3e4" />
          <stop offset="1" stopColor="#ffd3e4" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g clipPath="url(#ca-clip)">
        <ellipse cx="190" cy="190" rx="175" ry="110" fill="url(#ca-glow)" />
        {/* sun rays + heart */}
        <path d="M28 40l16 10M20 66l20 0M48 18l6 18" stroke="#f5b82e" strokeWidth="6" strokeLinecap="round" />
        <path d="M70 50c-6-12 6-24 18-18 6-12 24-8 24 6 0 14-20 28-28 34-6-8-11-12-14-22z" fill="none" stroke="#f0447e" strokeWidth="5" strokeLinejoin="round" />
        {/* leaves */}
        <path d="M58 210c-6-46 10-80 40-92 2 40-14 72-40 92zM40 210c-20-24-22-52-8-66 14 20 16 44 8 66z" fill="#5fb547" />
        <path d="M322 210c6-46-10-80-40-92-2 40 14 72 40 92zM340 210c20-24 22-52 8-66-14 20-16 44-8 66z" fill="#6cc04f" />
        {/* grandpa */}
        <g transform="translate(16 4) scale(1.06)">
        <path d="M76 230c0-58 30-90 76-90s76 32 76 90z" fill="#7c3aed" />
        <path d="M130 142l22 22 22-22z" fill="#fff" />
        <path d="M134 142l18 18 18-18" stroke="#6526c9" strokeWidth="3" fill="none" />
        <rect x="140" y="118" width="24" height="26" rx="9" fill={skin2} />
        <circle cx="114" cy="84" r="9" fill={skin} />
        <circle cx="190" cy="84" r="9" fill={skin} />
        <ellipse cx="152" cy="84" rx="38" ry="42" fill={skin} />
        <path d="M112 78c-6-30 12-50 40-50s46 20 40 50c-2-10-8-20-14-22-8 6-44 6-52 0-6 2-12 12-14 22z" fill="#f2f2f5" />
        <path d="M114 70c0-22 16-38 38-38" stroke="#d9d9e2" strokeWidth="4" fill="none" />
        {/* glasses */}
        <circle cx="137" cy="82" r="12" fill="#fff" fillOpacity="0.3" stroke="#2b2238" strokeWidth="3.4" />
        <circle cx="167" cy="82" r="12" fill="#fff" fillOpacity="0.3" stroke="#2b2238" strokeWidth="3.4" />
        <path d="M149 82h6M125 80l-10-3M179 80l10-3" stroke="#2b2238" strokeWidth="3" />
        <path d="M131 83q6-5 12 0M161 83q6-5 12 0" stroke="#2b1a14" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M128 66q9-5 18-1M158 65q9-4 18 1" stroke="#e6e6ee" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M134 102q18-10 36 0q-6 6-18 4q-12 2-18-4z" fill="#f2f2f5" />
        <Smile x={152} y={106} s={1.05} />
        <circle cx="124" cy="98" r="6" fill="#f59b9b" opacity="0.5" />
        <circle cx="180" cy="98" r="6" fill="#f59b9b" opacity="0.5" />
        </g>
        {/* grandma */}
        <g transform="translate(-34 8) scale(1.04)">
        <path d="M196 230c0-56 28-86 72-86s72 30 72 86z" fill="#f9b928" />
        <path d="M222 150c30 8 60 40 70 80h-26c-6-30-24-56-48-66z" fill="#f28a1c" />
        <path d="M222 150c30 8 60 40 70 80" stroke="#e8336f" strokeWidth="7" fill="none" />
        <rect x="256" y="124" width="24" height="26" rx="9" fill={skin2} />
        <circle cx="268" cy="38" r="17" fill="#dcdce4" />
        <ellipse cx="268" cy="90" rx="35" ry="39" fill={skin} />
        <path d="M232 88c-6-30 12-50 36-50s42 20 36 50c-4-16-14-28-36-30-22 2-32 14-36 30z" fill="#e4e4ec" />
        <path d="M236 70c6-14 18-22 32-22" stroke="#c9c9d6" strokeWidth="3" fill="none" />
        <path d="M252 88q6-5 12 0M274 88q6-5 12 0" stroke="#2b1a14" strokeWidth="3.2" fill="none" strokeLinecap="round" />
        <circle cx="269" cy="72" r="3.4" fill="#e11d48" />
        <path d="M248 76q8-4 16-1M274 75q8-3 16 1" stroke="#cfcfd9" strokeWidth="3" fill="none" strokeLinecap="round" />
        <Smile x={269} y={104} s={0.82} />
        <circle cx="244" cy="100" r="5.5" fill="#f59b9b" opacity="0.55" />
        <circle cx="294" cy="100" r="5.5" fill="#f59b9b" opacity="0.55" />
        {/* her hand on his shoulder */}
        <path d="M206 160c-10 0-18 6-20 14" stroke="#f9b928" strokeWidth="16" strokeLinecap="round" />
        <ellipse cx="190" cy="170" rx="11" ry="8" fill={skin} />
        </g>
      </g>
    </svg>
  );
}

/** A purple phone showing a profile with ticked check-ins, a heart badge, leaves and sun rays. */
export function PhoneArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 250" className={className} aria-hidden>
      <defs>
        <linearGradient id="pa-phone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b38af7" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id="pa-heart" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff6b9a" />
          <stop offset="1" stopColor="#e8336f" />
        </linearGradient>
      </defs>
      <ellipse cx="160" cy="232" rx="135" ry="16" fill="#ead9f8" />
      <path d="M86 30l14 16M70 58l22 4M114 12l2 22" stroke="#f5b82e" strokeWidth="6" strokeLinecap="round" />
      <path d="M78 214c-14-44 4-82 38-94 2 40-14 74-38 94zM60 200c-24-14-34-38-26-54 20 10 30 30 26 54z" fill="#66bb3a" />
      <path d="M232 170c10-40 34-64 60-64-6 34-28 58-60 64zM236 200c24-14 48-12 58 0-16 12-38 12-58 0z" fill="#7cc84a" />
      <g transform="rotate(-8 160 130)">
        <rect x="102" y="26" width="118" height="200" rx="22" fill="url(#pa-phone)" />
        <rect x="112" y="40" width="98" height="172" rx="14" fill="#f8f4ff" />
        <rect x="144" y="32" width="34" height="6" rx="3" fill="#5b2fb8" />
        <circle cx="161" cy="80" r="22" fill="#d9c6fb" />
        <circle cx="161" cy="74" r="8" fill="#9a6cf3" />
        <path d="M147 96c2-10 8-14 14-14s12 4 14 14" fill="#9a6cf3" />
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x="124" y={116 + i * 28} width="16" height="16" rx="4" fill={i < 2 ? '#4caf50' : '#e5dcfb'} />
            {i < 2 && <path d={`M127 ${124 + i * 28}l4 4 7-8`} stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
            <rect x="146" y={119 + i * 28} width="50" height="5" rx="2.5" fill="#d8cbf5" />
            <rect x="146" y={127 + i * 28} width="34" height="4" rx="2" fill="#ece5fb" />
          </g>
        ))}
      </g>
      <circle cx="226" cy="190" r="30" fill="url(#pa-heart)" />
      <path d="M226 204s-14-8-14-17a7 7 0 0 1 14-3 7 7 0 0 1 14 3c0 9-14 17-14 17z" fill="#fff" />
    </svg>
  );
}
