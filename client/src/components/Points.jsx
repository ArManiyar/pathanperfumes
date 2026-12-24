import { useEffect, useId, useRef, useState } from "react";
import { STEM, BOWL, DOTS } from "./Logo.jsx";
import { authFetch } from "../auth/session.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { useStore } from "../store/Store.jsx";
import { inr } from "../lib/catalog.js";
import { pointRules, pts } from "../lib/points.js";

/** How full the flacon is drawn: a picture, not a gauge (the number is always written beside it). A few points show, and it never quite fills. */
const levelOf = (n) => (n > 0 ? 0.16 + 0.7 * (1 - Math.exp(-n / 220)) : 0);

/**
 * The store's flacon, filling with points. When they grow (`from` is what it held before) the stopper lifts, one drop falls in and the oil
 * rises to its new level, once it can be seen. Drawn for daylight, on a stone panel.
 */
export function PointsFlacon({ points, from = points }) {
  const u = useId().replace(/:/g, "");
  const lv = levelOf(points), was = levelOf(from);
  const top = 146, floor = 281, room = 128, surface = floor - lv * room; // the same proportions as an attar in Bottle.jsx
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!("IntersectionObserver" in window)) { el.classList.add("pf-go"); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add("pf-go"); io.disconnect(); } }, { threshold: 0.7 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const glass = "M156 281L150 222L172 146H228L250 222L244 281Q200 290 156 281Z";
  return (
    <svg ref={ref} className={`pf${lv > was ? " pf-grow" : ""}`} viewBox="124 0 152 296" aria-hidden="true" focusable="false" style={{ "--lv": lv, "--was": was, "--fall": `${surface - top - 6}px` }}>
      <defs>
        <linearGradient id={`g${u}`} x1="150" x2="250" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#F6EBDC" /><stop offset=".3" stopColor="#FFFDF9" /><stop offset=".7" stopColor="#FAF0E2" /><stop offset="1" stopColor="#E6D2B8" /></linearGradient>
        <linearGradient id={`o${u}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#D99A3A" /><stop offset=".55" stopColor="#A9661C" /><stop offset="1" stopColor="#6E3A0E" /></linearGradient>
        <linearGradient id={`m${u}`} x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#5C4410" /><stop offset=".25" stopColor="#C9A13B" /><stop offset=".5" stopColor="#FFF4C7" /><stop offset=".75" stopColor="#B08A2E" /><stop offset="1" stopColor="#5C4410" /></linearGradient>
        <radialGradient id={`s${u}`}><stop offset="0" stopColor="#3A2418" stopOpacity=".38" /><stop offset="1" stopColor="#3A2418" stopOpacity="0" /></radialGradient>
        <clipPath id={`c${u}`}><path d="M160 278L155 223L176 150H224L245 223L240 278Q200 285 160 278Z" /></clipPath>
      </defs>
      <ellipse cx="200" cy="289" rx="60" ry="7" fill={`url(#s${u})`} />
      <path d={glass} fill={`url(#g${u})`} />
      <g className="pf-stopper">
        <rect x="197.6" y={top - 52} width="4.8" height="96" rx="2.4" fill="#FFF8EE" opacity=".85" stroke="#B48C62" strokeOpacity=".6" />
        <path d={`M200 ${top - 92}C210 ${top - 78} 214 ${top - 66} 200 ${top - 52}C186 ${top - 66} 190 ${top - 78} 200 ${top - 92}Z`} fill={`url(#m${u})`} />
      </g>
      <g clipPath={`url(#c${u})`}>
        <g className="pf-oil"><rect x="150" y={floor} width="100" height="140" fill={`url(#o${u})`} opacity=".94" /><path d={`M150 ${floor}H250`} stroke="#F6D28A" strokeWidth="2.5" /></g>
        {lv > was && <>
          <path className="pf-drop" d={`M200 ${top - 2}C203 ${top + 4} 205 ${top + 8} 200 ${top + 11}C195 ${top + 8} 197 ${top + 4} 200 ${top - 2}Z`} fill="#D99A3A" />
          <ellipse className="pf-ripple" cx="200" cy={surface} rx="20" ry="3.4" fill="none" stroke="#FFF1CF" strokeWidth="1.6" />
        </>}
      </g>
      <svg x="184" y="222" width="32" height="49" viewBox="30 20 140 214" opacity=".9"><path d={STEM} fill="#FFF1CF" stroke="#8A5A2B" strokeWidth="3" /><path d={BOWL} fill="#FFF1CF" stroke="#8A5A2B" strokeWidth="3" />{DOTS.map((d) => <path key={d} d={d} fill="#FFF1CF" stroke="#8A5A2B" strokeWidth="3" />)}</svg>
      <path d="M189 148L185 283M211 148L215 283M150 222H250" stroke="#fff" strokeOpacity=".5" strokeWidth="1.3" />
      <path d="M155 228L159 270" stroke="#fff" strokeOpacity=".85" strokeWidth="4" strokeLinecap="round" />
      <path d={glass} fill="none" stroke="#A67C50" strokeWidth="1.6" />
      <rect x="187" y={top - 22} width="26" height="23" rx="3.5" fill={`url(#m${u})`} />
      <path d={`M187 ${top - 15}H213M187 ${top - 8}H213`} stroke="#3A2A08" strokeOpacity=".45" />
    </svg>
  );
}

const day = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
/** Each change in words. The order is the reason for all of them. */
const WHY = {
  earned: (no) => `Order ${no} was delivered`,
  used: (no) => `Used on order ${no}`,
  refunded: (no, status) => `Back from order ${no}, which was ${status === "returned" ? "returned" : "cancelled"}`,
  reversed: (no) => `Order ${no} was returned`,
};

/** What each customer last saw here, so the flacon only fills by what is new. Kept in memory: gone when the page is. */
const seen = new Map();

/** The Points panel of the account: what they have, what is on its way, how it works and every change. */
export default function MyPoints() {
  const { user } = useAuth();
  const { settings } = useStore();
  const [d, setD] = useState(null);
  const [from, setFrom] = useState(0);
  const [err, setErr] = useState("");
  const load = () => {
    setErr("");
    authFetch("/api/points", { headers: { Accept: "application/json" } })
      .then(async (r) => { const x = await r.json().catch(() => ({})); if (!r.ok) throw new Error(x.error || "Your points could not be loaded."); return x; })
      .then((x) => { setFrom(seen.get(user.id) || 0); if (x.on) seen.set(user.id, x.balance); setD(x); })
      .catch((e) => setErr(/fetch|Load failed/.test(e.message) ? "Cannot reach the server. Check your connection and try again." : e.message));
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <div className="pts-err"><p className="err" role="alert">{err}</p><button type="button" className="ghost" onClick={load}>Try again</button></div>;
  if (!d) return <p className="hint" role="status">Loading your points…</p>;
  if (!d.on) return <p className="hint">Points are not available right now.</p>;
  const { balance, coming, moves } = d;
  const rules = pointRules(settings.points || d);
  return (
    <div className="pts">
      <section className="pts-now">
        <span className="pts-pic"><PointsFlacon points={balance} from={from} /></span>
        <h2>{balance > 0 ? <><span className="it">You have</span><span className="big2">{pts(balance)}</span></> : <><span className="it">You have</span><span className="big2">no points yet</span></>}</h2>
        <div>
          <p>{balance > 0 ? <>They take <b>{inr(balance)}</b> off your next orders. Switch them on at checkout.</>
            : balance < 0 ? `An order you returned had brought points that were already used. Your next ${pts(-balance)} make up for that.`
            : `Order a perfume and you get ${pts(d.earn)} for every ₹100, each worth ₹1 off a later order.`}</p>
          {coming > 0 && <p className="pts-coming">{coming.toLocaleString("en-IN")} {balance > 0 ? "more " : ""}{coming === 1 ? "point" : "points"} on the way, yours on delivery.</p>}
          <a className={balance > 0 ? "cbtn" : "ghost"} href="#shop">See all perfumes</a>
        </div>
      </section>
      {moves.length > 0 && (
        <section aria-labelledby="pts-log-h">
          <h3 id="pts-log-h">What changed</h3>
          <ul className="pts-log">
            {moves.map((m, i) => <li key={i}><span>{(WHY[m.kind] || (() => "Changed"))(m.orderNo, m.orderStatus)}<small>{day(m.at)}</small></span><b className={m.points > 0 ? "up" : undefined}>{m.points > 0 ? "+" : "−"}{Math.abs(m.points).toLocaleString("en-IN")}</b></li>)}
          </ul>
        </section>
      )}
      <section aria-labelledby="pts-how-h">
        <h3 id="pts-how-h">How points work</h3>
        <ul className="pts-how">{rules.map((r) => <li key={r}>{r}</li>)}</ul>
      </section>
    </div>
  );
}
