import { useId, useMemo } from "react";
import { lookOf } from "../lib/catalog.js";
import { photoClass } from "../lib/media.js";
import { STEM, BOWL, DOTS } from "./Logo.jsx";

const GLASS = {
  black: ["#3A3A3A", "#0E0E0E", "#050505", "#0E0E0E", "#2E2E2E"],
  amber: ["#8A5A30", "#4A2A12", "#33200E", "#4A2A12", "#7A4E28"],
  clear: ["#CFC6BB", "#EFE9E1", "#FAF7F2", "#EFE9E1", "#C8BEB2"],
};
const METAL = {
  gold: ["#5C4410", "#C9A13B", "#FFF4C7", "#B08A2E", "#E8C766", "#5C4410"],
  silver: ["#3E3E3E", "#9A9A9A", "#FFFFFF", "#8A8A8A", "#D6D6D6", "#3E3E3E"],
  copper: ["#4A2812", "#C98A5C", "#FBE3C8", "#B8733F", "#E3A77A", "#4A2812"],
};
const Stops = ({ list }) => list.map((c, i) => <stop key={i} offset={(i / (list.length - 1)).toFixed(2)} stopColor={c} />);

/** Mist and droplets leaving the nozzle. Fixed per bottle so a re-render never reshuffles them; the CSS plays them on .run. */
function Spray({ u, top }) {
  const nx = 223, ny = top - 32;
  const drops = useMemo(() => Array.from({ length: 26 }, (_, i) => {
    const r = (k) => { const x = Math.sin((i + 1) * 9301 + k * 49297) * 233280; return x - Math.floor(x); };
    const a = (-40 + r(1) * 45) * Math.PI / 180, d = 40 + r(2) * 120;
    return { r: (1 + r(3) * 1.8).toFixed(1), fill: ["#FFF4C7", "#E8C766", "#FFFFFF"][i % 3], dx: (d * Math.cos(a)).toFixed(0), dy: (d * Math.sin(a)).toFixed(0), delay: (0.55 + r(4) * 0.4).toFixed(2) };
  }), []);
  return (
    <>
      <ellipse className="mist" cx={nx + 70} cy={ny + 4} rx="70" ry="22" fill="#FFF2D6" filter={`url(#bl${u})`} opacity="0" />
      {drops.map((d, i) => <circle key={i} className="drop" cx={nx} cy={ny} r={d.r} fill={d.fill} opacity="0" style={{ "--dx": `${d.dx}px`, "--dy": `${d.dy}px`, animationDelay: `${d.delay}s` }} />)}
    </>
  );
}

/**
 * A black-and-gold (or amber, or clear) bottle carrying the P mark, drawn for perfumes that have no photo yet.
 * `spray` adds the mist and droplets the product view plays; `vb` widens the frame so the spray has room.
 */
export function Bottle({ p, spray = false, vb = "110 60 180 240", className = "bottle", label = true }) {
  if (p.category === "attar") return <Flacon p={p} animate={spray} vb={vb} className={className} label={label} />;
  return <SprayBottle p={p} spray={spray} vb={vb} className={className} label={label} />;
}

/**
 * An attar: oil in a cut-glass flacon with a gold collar and a glass stopper whose dauber reaches into the oil. Attar is
 * dabbed on, never sprayed, so `animate` (the product view) lifts the stopper aside, lets one drop fall from the dauber
 * and sets the stopper back. Proportions vary a little per attar, like the bottles.
 */
function Flacon({ p, animate, vb, className, label }) {
  const u = useId().replace(/:/g, "");
  const L = lookOf(p);
  const W = Math.round(L.w * 1.22), H = Math.round(L.h * 1.12), w2 = W / 2, top = 286 - H, sh = 286 - H * 0.46; // body width and height, top and shoulder
  const oil = top + H * 0.3; // oil level
  const tip = top + H * 0.42; // the dauber's tip, in the oil
  const m = METAL[L.metal];
  const monoW = Math.max(20, W / 4.4), monoH = monoW * 214 / 140;
  const body = `M${200 - w2 + 6} 281L${200 - w2} ${sh}L${200 - w2 * 0.56} ${top}H${200 + w2 * 0.56}L${200 + w2} ${sh}L${200 + w2 - 6} 281Q200 290 ${200 - w2 + 6} 281Z`;
  const fill = `M${200 - w2 + 10} 278L${200 - w2 + 5} ${sh + 2}L${200 - w2 * 0.6 + 3} ${oil}H${200 + w2 * 0.6 - 3}L${200 + w2 - 5} ${sh + 2}L${200 + w2 - 10} 278Q200 285 ${200 - w2 + 10} 278Z`;
  return (
    <svg className={className} viewBox={vb} style={{ overflow: "visible" }} {...(label ? { role: "img", "aria-label": `Illustration of an attar flacon of ${p.name}` } : { "aria-hidden": true })} focusable="false">
      <defs>
        <linearGradient id={`fg${u}`} x1={200 - w2} x2={200 + w2} y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#E9D3B4" stopOpacity=".9" /><stop offset=".3" stopColor="#FFF8EE" stopOpacity=".55" /><stop offset=".7" stopColor="#F4E3CC" stopOpacity=".35" /><stop offset="1" stopColor="#CDAE88" stopOpacity=".9" /></linearGradient>
        <linearGradient id={`fo${u}`} x1="0" x2="0" y1={oil} y2="280" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#D99A3A" /><stop offset=".55" stopColor="#A9661C" /><stop offset="1" stopColor="#6E3A0E" /></linearGradient>
        <linearGradient id={`fm${u}`} x1="0" x2="1" y1="0" y2="0"><Stops list={m} /></linearGradient>
        <radialGradient id={`fs${u}`}><stop offset="0" stopColor="#000" stopOpacity=".55" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="200" cy="289" rx={w2 * 1.2} ry="7" fill={`url(#fs${u})`} />
      <path d={body} fill={`url(#fg${u})`} />
      <path d={fill} fill={`url(#fo${u})`} />
      <path d={`M${200 - w2 * 0.6 + 3} ${oil}H${200 + w2 * 0.6 - 3}`} stroke="#F2C878" strokeOpacity=".8" strokeWidth="2" />
      <svg x={200 - monoW / 2} y={sh + (281 - sh) / 2 - monoH / 2} width={monoW} height={monoH} viewBox="30 20 140 214" opacity=".9">
        <path d={STEM} fill={m[2]} /><path d={BOWL} fill={m[2]} />{DOTS.map((d) => <path key={d} d={d} fill={m[4]} />)}
      </svg>
      {/* The stopper: finial, neck and the glass dauber, one piece that lifts out. */}
      <g className="stopper">
        <rect x="197.6" y={top - 52} width="4.8" height={tip - top + 52} rx="2.4" fill="#FFF8EE" opacity=".75" stroke="#B48C62" strokeOpacity=".5" />
        <path d={`M200 ${top - 92}C210 ${top - 78} 214 ${top - 66} 200 ${top - 52}C186 ${top - 66} 190 ${top - 78} 200 ${top - 92}Z`} fill={`url(#fm${u})`} />
        <path d={`M197 ${top - 80}C194 ${top - 73} 194 ${top - 66} 196 ${top - 61}`} stroke="#FFF8DC" strokeOpacity=".75" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        {animate && <path d={`M200 ${tip - 1}C203 ${tip + 4} 204 ${tip + 8} 200 ${tip + 10}C196 ${tip + 8} 197 ${tip + 4} 200 ${tip - 1}Z`} fill="#E3A548" className="bead" />}
      </g>
      {/* The facets and the collar sit over the dauber, so it reads as inside the glass. */}
      <path d={`M${200 - w2 * 0.22} ${top + 2}L${200 - w2 * 0.3} 283M${200 + w2 * 0.22} ${top + 2}L${200 + w2 * 0.3} 283M${200 - w2} ${sh}H${200 + w2}`} stroke="#FFF6E6" strokeOpacity=".45" strokeWidth="1.3" />
      <path d={`M${200 - w2 + 5} ${sh + 6}L${200 - w2 + 9} 270`} stroke="#fff" strokeOpacity=".75" strokeWidth="4" strokeLinecap="round" />
      <path d={body} fill="none" stroke="#B48C62" strokeOpacity=".75" strokeWidth="1.5" />
      <rect x="187" y={top - 22} width="26" height="23" rx="3.5" fill={`url(#fm${u})`} />
      <path d={`M187 ${top - 15}H213M187 ${top - 8}H213`} stroke="#3A2A08" strokeOpacity=".45" />
      <rect x="187" y={top - 22} width="26" height="3" rx="1.5" fill="#FFF8DC" opacity=".55" />
      {animate && (
        <>
          {/* One drop leaves the lifted dauber and lands on the stage. */}
          <path className="oil" d={`M262 ${tip - 64}C266 ${tip - 58} 267 ${tip - 54} 262 ${tip - 51}C257 ${tip - 54} 258 ${tip - 58} 262 ${tip - 64}Z`} fill="#E3A548" style={{ "--fall": `${289 - (tip - 51)}px` }} />
          <ellipse className="gleam" cx="262" cy="289" rx="14" ry="3" fill="#F6D28A" />
        </>
      )}
    </svg>
  );
}

function SprayBottle({ p, spray, vb, className, label }) {
  const u = useId().replace(/:/g, "");
  const L = lookOf(p), W = L.w, H = L.h, x = 200 - W / 2, top = 286 - H, r = Math.min(18, W / 6);
  const g = GLASS[L.glass], m = METAL[L.metal];
  const monoW = Math.max(22, W / 4), monoH = monoW * 214 / 140;
  const monoFill = L.glass === "clear" ? m[1] : `url(#mo${u})`;
  return (
    <svg className={className} viewBox={vb} style={{ overflow: "visible" }} {...(label ? { role: "img", "aria-label": `Illustration of a bottle of ${p.name}` } : { "aria-hidden": true })} focusable="false">
      <defs>
        <linearGradient id={`gl${u}`} x1={x} x2={x + W} y1="0" y2="0" gradientUnits="userSpaceOnUse"><Stops list={g} /></linearGradient>
        <linearGradient id={`lq${u}`} x1="0" x2="0" y1={top + 16} y2="262" gradientUnits="userSpaceOnUse"><Stops list={L.liquid} /></linearGradient>
        <linearGradient id={`mt${u}`} x1="0" x2="1" y1="0" y2="0"><Stops list={m} /></linearGradient>
        <linearGradient id={`mo${u}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={m[2]} /><stop offset="1" stopColor={m[1]} /></linearGradient>
        <linearGradient id={`sh${u}`} x1="0" x2="0" y1={top} y2="280" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fff" stopOpacity=".75" /><stop offset=".55" stopColor="#fff" stopOpacity=".2" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <linearGradient id={`ed${u}`} x1={x} y1={top} x2={x + W} y2="286" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fff" /><stop offset=".35" stopColor="#8a8a8a" /><stop offset=".7" stopColor="#2a2a2a" /><stop offset="1" stopColor={m[1]} /></linearGradient>
        <radialGradient id={`sd${u}`}><stop offset="0" stopColor="#000" stopOpacity=".6" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        {spray && <filter id={`bl${u}`} x="-60%" y="-90%" width="220%" height="280%"><feGaussianBlur stdDeviation="10" /></filter>}
      </defs>
      <ellipse cx="200" cy="289" rx={W * 0.78} ry="8" fill={`url(#sd${u})`} />
      {spray && <Spray u={u} top={top} />}
      <g className="cap">
        <rect x="183" y={top - 44} width="34" height="26" rx="4" fill={`url(#mt${u})`} />
        <rect x="183" y={top - 44} width="34" height="3" rx="1.5" fill="#fff" opacity=".5" />
        <rect x="215" y={top - 36} width="7" height="8" rx="2" fill={`url(#mt${u})`} />
        <ellipse cx="222" cy={top - 32} rx="1.2" ry="1.8" fill="#000" />
      </g>
      <rect x="190" y={top - 22} width="22" height="8" fill="#2A2008" />
      <rect x="179" y={top - 18} width="42" height="20" rx="3" fill={`url(#mt${u})`} />
      <path d={`M179 ${top - 12}H221M179 ${top - 7}H221M179 ${top - 2}H221`} stroke="#000" strokeOpacity=".35" />
      <rect x={x} y={top} width={W} height={H} rx={r} fill={`url(#gl${u})`} />
      <path d={`M${x + 11} ${top + 22}Q200 ${top + 15} ${x + W - 11} ${top + 22}V254Q${x + W - 11} 262 ${x + W - 19} 262H${x + 19}Q${x + 11} 262 ${x + 11} 254Z`} fill={`url(#lq${u})`} opacity={L.glass === "black" ? 1 : 0.92} />
      <ellipse cx="200" cy={top + 20} rx={W / 2 - 13} ry="2.6" fill="#fff" opacity=".22" />
      <path d={`M200 ${top + 2}V256`} stroke="#fff" strokeOpacity=".2" strokeWidth="2" />
      <svg x={200 - monoW / 2} y={top + H * 0.5 - monoH / 2} width={monoW} height={monoH} viewBox="30 20 140 214">
        <path d={STEM} fill={monoFill} /><path d={BOWL} fill={monoFill} />{DOTS.map((d) => <path key={d} d={d} fill={m[4]} />)}
      </svg>
      <rect x={x + 3} y="262" width={W - 6} height="22" rx="10" fill={L.glass === "clear" ? "#E9E2D8" : "#1A1A1A"} opacity=".8" />
      <rect x={x} y={top} width={W} height={H} rx={r} fill="none" stroke={`url(#ed${u})`} strokeWidth="3" />
      <rect x={x + 5} y={top + 6} width="7" height={H - 18} rx="3.5" fill={`url(#sh${u})`} />
      <rect x={x + 15} y={top + 10} width="2.5" height={H - 50} rx="1.2" fill={`url(#sh${u})`} opacity=".7" />
      <rect x={x + W - 11} y={top + 12} width="3" height={H - 38} rx="1.5" fill={`url(#sh${u})`} opacity=".55" />
    </svg>
  );
}

/** A perfume's own photo when the owner has uploaded one (true colours, never tinted), else the drawn bottle. */
export function Picture({ p, eager = false, className = "" }) {
  if (p.image) return <img className={`${photoClass(p.image)} ${className}`} src={p.image} alt={p.name} loading={eager ? "eager" : "lazy"} decoding="async" />;
  return <Bottle p={p} className={`bottle ${className}`} />;
}
