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

