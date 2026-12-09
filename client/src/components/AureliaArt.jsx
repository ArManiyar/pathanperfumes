import { useId } from "react";

/** Hero bottle: clear glass, amber liquid, a cream label. Pure SVG so it stays sharp on every screen. */
export function GlassBottle({ className, brand = "PATHAN", line = "EAU DE PARFUM" }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 300 430" className={className} role="img" aria-label="Glass perfume bottle with amber fragrance">
      <defs>
        <linearGradient id={`gl${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".62" />
          <stop offset=".18" stopColor="#fff" stopOpacity=".12" />
          <stop offset=".7" stopColor="#fff" stopOpacity=".08" />
          <stop offset="1" stopColor="#6d6454" stopOpacity=".2" />
        </linearGradient>
        <linearGradient id={`lq${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d6a850" />
          <stop offset=".55" stopColor="#c48f36" />
          <stop offset="1" stopColor="#a8741f" />
        </linearGradient>
        <linearGradient id={`cap${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#d9d5cc" stopOpacity=".95" />
          <stop offset=".5" stopColor="#a9a498" stopOpacity=".92" />
          <stop offset="1" stopColor="#8b8678" stopOpacity=".95" />
        </linearGradient>
        <linearGradient id={`sh${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`bd${id}`}><rect x="22" y="112" width="256" height="300" rx="5" /></clipPath>
      </defs>

      <ellipse cx="150" cy="418" rx="124" ry="9" fill="#3a2f1c" opacity=".2" />

      {/* neck + cap */}
      <rect x="126" y="76" width="48" height="42" fill={`url(#gl${id})`} stroke="#fff" strokeOpacity=".6" />
      <rect x="126" y="76" width="48" height="42" fill="#cbbf9f" opacity=".35" />
      <rect x="92" y="6" width="116" height="78" rx="5" fill={`url(#cap${id})`} />
      <rect x="92" y="6" width="116" height="78" rx="5" fill="none" stroke="#fff" strokeOpacity=".55" />
      <path d="M150 6h18l-40 78h-18z" fill={`url(#sh${id})`} opacity=".8" />

      {/* body */}
      <rect x="22" y="112" width="256" height="300" rx="5" fill="#f6f1e6" fillOpacity=".34" />
      <g clipPath={`url(#bd${id})`}>
        <rect x="34" y="238" width="232" height="168" rx="30" fill={`url(#lq${id})`} />
        <rect x="34" y="238" width="232" height="5" fill="#ecc878" opacity=".85" />
        <rect x="22" y="112" width="256" height="300" fill={`url(#gl${id})`} />
        <rect x="46" y="120" width="9" height="282" fill="#fff" opacity=".4" />
        <rect x="248" y="130" width="4" height="262" fill="#fff" opacity=".18" />
      </g>
      <rect x="22" y="112" width="256" height="300" rx="5" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="1.5" />
      <rect x="32" y="122" width="236" height="280" rx="3" fill="none" stroke="#fff" strokeOpacity=".25" />

      {/* label */}
      <rect x="86" y="258" width="128" height="86" fill="#f1e9d9" />
      <rect x="86" y="258" width="128" height="86" fill="none" stroke="#c9b99a" strokeOpacity=".7" />
      <text x="150" y="283" textAnchor="middle" fontFamily="DM Sans, sans-serif" fontSize="6.5" letterSpacing="3" fill="#6b5f4c">FINE FRAGRANCE</text>
      <text x="150" y="311" textAnchor="middle" fontFamily="Cormorant Garamond, Georgia, serif" fontSize="23" letterSpacing="3.5" fill="#2a2420">{brand}</text>
      <text x="150" y="331" textAnchor="middle" fontFamily="DM Sans, sans-serif" fontSize="5.5" letterSpacing="2.4" fill="#6b5f4c">{line}</text>
    </svg>
  );
}

/** Dark, smoky backdrop with a row of amber vials (some out of focus), for "The house" section. */
export function HouseArt({ className }) {
  const id = useId().replace(/:/g, "");
  const vials = [
    { x: 40, s: 1.9, blur: 5, o: 0.9 },
    { x: 205, s: 1.15, blur: 1.2, o: 1 },
    { x: 330, s: 1.15, blur: 0, o: 1 },
    { x: 455, s: 1.15, blur: 0.6, o: 1 },
    { x: 585, s: 1.3, blur: 2.4, o: 0.95 },
    { x: 735, s: 1.8, blur: 5, o: 0.9 },
  ];
  return (
    <svg viewBox="0 0 800 640" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label="Small amber glass vials on a dark surface">
      <defs>
        <radialGradient id={`bg${id}`} cx=".55" cy=".3" r=".9">
          <stop offset="0" stopColor="#4a493f" />
          <stop offset=".6" stopColor="#2c2b25" />
          <stop offset="1" stopColor="#1a1915" />
        </radialGradient>
        <linearGradient id={`fl${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2a22" />
          <stop offset="1" stopColor="#15140f" />
        </linearGradient>
        <linearGradient id={`am${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#7a4210" />
          <stop offset=".4" stopColor="#b5701f" />
          <stop offset="1" stopColor="#40220a" />
        </linearGradient>
        <filter id={`sm${id}`} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency=".006 .011" numOctaves="4" seed="7" />
          <feColorMatrix values="0 0 0 0 .85  0 0 0 0 .84  0 0 0 0 .78  0 0 0 1.5 -.55" />
          <feGaussianBlur stdDeviation="14" />
        </filter>
        {vials.map((v, i) => <filter key={i} id={`b${id}${i}`} x="-40%" y="-20%" width="180%" height="140%"><feGaussianBlur stdDeviation={v.blur} /></filter>)}
      </defs>
      <rect width="800" height="640" fill={`url(#bg${id})`} />
      <rect width="800" height="640" filter={`url(#sm${id})`} opacity=".55" />
      <rect y="420" width="800" height="220" fill={`url(#fl${id})`} opacity=".9" />
      {vials.map((v, i) => (
        <g key={i} transform={`translate(${v.x} ${470 - 96 * v.s}) scale(${v.s})`} filter={v.blur ? `url(#b${id}${i})` : undefined} opacity={v.o}>
          <ellipse cx="24" cy="100" rx="34" ry="5" fill="#000" opacity=".5" />
          <rect x="4" y="22" width="40" height="76" rx="9" fill={`url(#am${id})`} />
          <rect x="9" y="28" width="5" height="62" rx="2.5" fill="#f3c27a" opacity=".35" />
          <rect x="15" y="9" width="18" height="16" fill="#5a3410" />
          <rect x="11" y="0" width="26" height="14" rx="3" fill="#0e0d0b" />
        </g>
      ))}
    </svg>
  );
}
