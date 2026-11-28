import { useId } from "react";

/* ---------- Bottle ---------- */
const SHAPES = {
  // body: x, y, w, h, radius  |  neck: w,h  |  cap: w,h,radius
  square: { body: [38, 96, 124, 140, 6], neck: [34, 10], cap: [46, 46, 4], labelY: 150 },
  dark:   { body: [48, 82, 104, 154, 4], neck: [30, 12], cap: [44, 48, 3], labelY: 138 },
  round:  { body: [44, 110, 112, 126, 44], neck: [30, 8], cap: [54, 40, 24], labelY: 158 },
  tall:   { body: [54, 88, 92, 148, 10], neck: [30, 12], cap: [40, 44, 5], labelY: 140 },
};

export function Bottle({ shape = "square", liquid = "#d9a85a", cap = "#c9ccd0", label = [], monogram = false, className }) {
  const id = useId().replace(/:/g, "");
  const s = SHAPES[shape];
  const [bx, by, bw, bh, br] = s.body;
  const cx = bx + bw / 2;
  const [nw, nh] = s.neck;
  const [cw, ch, cr] = s.cap;
  const isDark = shape === "dark";
  const labelW = bw * 0.62;
  const labelH = isDark ? 60 : 56;
  return (
    <svg viewBox="0 0 200 260" className={className} role="img" aria-label="Perfume bottle illustration">
      <defs>
        <linearGradient id={`g${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset=".25" stopColor="#fff" stopOpacity=".05" />
          <stop offset=".8" stopColor="#000" stopOpacity=".08" />
          <stop offset="1" stopColor="#000" stopOpacity=".22" />
        </linearGradient>
        <linearGradient id={`l${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={liquid} stopOpacity={isDark ? 1 : ".78"} />
          <stop offset="1" stopColor={liquid} />
        </linearGradient>
        <linearGradient id={`c${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".5" />
          <stop offset=".3" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".35" />
        </linearGradient>
        <clipPath id={`k${id}`}><rect x={bx} y={by} width={bw} height={bh} rx={br} /></clipPath>
      </defs>
      {/* floor shadow */}
      <ellipse cx={cx} cy={by + bh + 4} rx={bw * 0.62} ry="7" fill="#3a2418" opacity=".18" />
      {/* cap + neck */}
      <rect x={cx - nw / 2} y={by - nh} width={nw} height={nh + 2} fill="#b9a487" />
      <rect x={cx - cw / 2} y={by - nh - ch} width={cw} height={ch} rx={cr} fill={cap} />
      <rect x={cx - cw / 2} y={by - nh - ch} width={cw} height={ch} rx={cr} fill={`url(#c${id})`} />
      {/* body glass */}
      <rect x={bx} y={by} width={bw} height={bh} rx={br} fill={isDark ? "#14100e" : "#f7efe4"} fillOpacity={isDark ? 1 : 0.7} />
      <g clipPath={`url(#k${id})`}>
        <rect x={bx + 6} y={by + (isDark ? 0 : 14)} width={bw - 12} height={bh} fill={`url(#l${id})`} />
        <rect x={bx} y={by} width={bw} height={bh} fill={`url(#g${id})`} />
      </g>
      <rect x={bx} y={by} width={bw} height={bh} rx={br} fill="none" stroke={isDark ? "#3b302a" : "#fff"} strokeOpacity={isDark ? 1 : 0.7} strokeWidth="1.5" />
      {/* label */}
      <rect x={cx - labelW / 2} y={s.labelY} width={labelW} height={labelH} fill={isDark ? "#14100e" : "#f6efe3"}
        stroke={isDark ? "#b8935a" : "#b9a487"} strokeWidth="1" />
      {isDark && <rect x={cx - labelW / 2 + 3} y={s.labelY + 3} width={labelW - 6} height={labelH - 6} fill="none" stroke="#b8935a" strokeWidth=".5" />}
      {monogram && (
        <g transform={`translate(${cx - 7} ${s.labelY + 8}) scale(.35)`} fill="none" stroke="#6b4a2f" strokeWidth="2.6">
          <path d="M9 40V7h9.500a7.500 7.500 0 0 1 0 15H9" />
        </g>
      )}
      {label.map((t, i) => (
        <text key={i} x={cx} y={s.labelY + 17 + i * (labelH > 56 ? 14 : 13)} textAnchor="middle"
          fontFamily="Cormorant Garamond, Georgia, serif" fontSize={i === 1 ? 10 : 6.500}
          letterSpacing={i === 1 ? 1 : 1.600} fill={isDark ? "#d8b983" : "#4a3426"}>{t}</text>
      ))}
    </svg>
  );
}

/* ---------- Flower ---------- */
export function Flower({ className, ...rest }) {
  const id = useId().replace(/:/g, "");
  const petal = "M0 0 C-34 -40 -30 -112 0 -140 C30 -112 34 -40 0 0Z";
  const ring = (n, scale, rot, op) =>
    Array.from({ length: n }, (_, i) => (
      <path key={`${n}${i}`} d={petal} fill={`url(#p${id})`} stroke="#c9b399" strokeOpacity=".5" strokeWidth=".8"
        opacity={op} transform={`rotate(${rot + (360 / n) * i}) scale(${scale})`} />
    ));
  return (
    <svg viewBox="-160 -160 320 320" className={className} aria-hidden="true" {...rest}>
      <defs>
        <radialGradient id={`p${id}`} cx=".5" cy=".95" r=".95">
          <stop offset="0" stopColor="#e9d9bd" />
          <stop offset=".45" stopColor="#f7efe1" />
          <stop offset="1" stopColor="#fffaf1" />
        </radialGradient>
      </defs>
      {ring(7, 1, 10, 0.92)}
      {ring(7, 0.8, 35, 0.97)}
      {ring(6, 0.55, 5, 1)}
      <circle r="16" fill="#e6c98a" />
      {Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2, r = 34 + (i % 3) * 7;
        return (
          <g key={i}>
            <line x1={Math.cos(a) * 8} y1={Math.sin(a) * 8} x2={Math.cos(a) * r} y2={Math.sin(a) * r} stroke="#d9b56b" strokeWidth="1.2" />
            <circle cx={Math.cos(a) * r} cy={Math.sin(a) * r} r="2.600" fill="#c99a45" />
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Hero scene: wine backdrop, silk drape, flower, bottle ---------- */
export function HeroArt({ className, viewBox = "0 0 1440 600" }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox={viewBox} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`bg${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#2a0f12" />
          <stop offset=".34" stopColor="#3d1a1a" />
          <stop offset=".5" stopColor="#8a6a4f" />
          <stop offset="1" stopColor="#d9c3a5" />
        </linearGradient>
        <linearGradient id={`s1${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3e3c8" /><stop offset=".5" stopColor="#c9a47a" /><stop offset="1" stopColor="#8f6a48" />
        </linearGradient>
        <linearGradient id={`s2${id}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#a67f56" /><stop offset=".5" stopColor="#ead7b8" /><stop offset="1" stopColor="#fff3dc" />
        </linearGradient>
        <linearGradient id={`gl${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".6" /><stop offset=".3" stopColor="#fff" stopOpacity=".05" />
          <stop offset="1" stopColor="#000" stopOpacity=".18" />
        </linearGradient>
        <linearGradient id={`jc${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d6a35a" stopOpacity=".85" /><stop offset="1" stopColor="#b8782e" />
        </linearGradient>
        <filter id={`b${id}`}><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      <rect width="1440" height="600" fill={`url(#bg${id})`} />
      {/* silk folds */}
      <g filter={`url(#b${id})`}>
        <path d="M430 600 C560 430 640 380 780 400 C960 430 1080 330 1440 280 L1440 600Z" fill={`url(#s1${id})`} opacity=".9" />
        <path d="M520 600 C700 500 820 520 980 480 C1120 445 1260 400 1440 380 L1440 600Z" fill={`url(#s2${id})`} opacity=".95" />
        <path d="M900 0 C1000 140 1180 200 1440 150 L1440 0Z" fill="#f3e4cb" opacity=".55" />
        <path d="M640 600 C760 560 900 580 1060 540 C1200 510 1320 520 1440 500 L1440 600Z" fill="#fff6e4" opacity=".7" />
      </g>
      {/* flower behind bottle */}
      <g transform="translate(830 230) rotate(-14)">
        <Flower x="-210" y="-210" width="420" height="420" overflow="visible" />
      </g>
      {/* bottle */}
      <g transform="translate(1010 95) rotate(8) scale(1.42)">
        <ellipse cx="100" cy="240" rx="80" ry="8" fill="#3a2418" opacity=".28" />
        <rect x="88" y="62" width="24" height="14" fill="#b69a6f" />
        <rect x="70" y="14" width="60" height="52" rx="5" fill="#5a1f26" />
        <rect x="70" y="14" width="60" height="52" rx="5" fill={`url(#gl${id})`} />
        <rect x="30" y="76" width="140" height="160" rx="8" fill="#f3e6d2" fillOpacity=".55" />
        <rect x="36" y="96" width="128" height="134" fill={`url(#jc${id})`} />
        <rect x="30" y="76" width="140" height="160" rx="8" fill={`url(#gl${id})`} />
        <rect x="30" y="76" width="140" height="160" rx="8" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.800" />
        <rect x="58" y="128" width="84" height="72" fill="#f4ecdf" stroke="#b9a487" strokeWidth=".8" />
        <g transform="translate(88 136) scale(.62)" fill="none" stroke="#6b4a2f" strokeWidth="2.400">
          <path d="M9 40V7h9.500a7.500 7.500 0 0 1 0 15H9" /><path d="M17 44V13h8.500a6.500 6.500 0 0 1 0 13H17" opacity=".7" />
        </g>
        <text x="100" y="188" textAnchor="middle" fontFamily="Cormorant Garamond, Georgia, serif" fontSize="9" letterSpacing="2" fill="#4a3426">PATHAN PERFUMES</text>
      </g>
    </svg>
  );
}

/* ---------- Brand story scene ---------- */
export function StoryArt({ className }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 800 560" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`sb${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#c9b394" /><stop offset="1" stopColor="#e5d5bb" />
        </linearGradient>
        <linearGradient id={`fb${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7a2630" /><stop offset=".5" stopColor="#4a141b" /><stop offset="1" stopColor="#2f0d12" />
        </linearGradient>
      </defs>
      <rect width="800" height="560" fill={`url(#sb${id})`} />
      <path d="M520 0 C560 140 500 300 580 560 L800 560 L800 0Z" fill={`url(#fb${id})`} />
      <path d="M610 0 C650 150 600 320 680 560" stroke="#8c3a42" strokeOpacity=".5" strokeWidth="14" fill="none" />
      <path d="M700 0 C730 140 690 330 760 560" stroke="#1e0709" strokeOpacity=".5" strokeWidth="22" fill="none" />
      <g transform="translate(400 290) rotate(18)">
        <Flower x="-240" y="-240" width="480" height="480" overflow="visible" />
      </g>
    </svg>
  );
}
