import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons.jsx";
import { Bottle } from "./Bottle.jsx";
import { shareUrl, useStore } from "../store/Store.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { bagCap, bagKey, firstVariant, hasNotes, inr } from "../lib/catalog.js";
import { photoClass } from "../lib/media.js";
import { reached } from "../lib/visits.js";
import { landsIn } from "../lib/motion.js";
import { Stars, avgText, ratingText } from "./Stars.jsx";

/** What a perfume's window (ProductDialog) and its own page (pages/Perfume) share: the stage, choosing a size, buying, sharing, reviews. */

const API = import.meta.env.VITE_API_URL || "";
export const TIERS = ["Top", "Heart", "Base"];

/** Where the notes float, as [right, top] in % of the stage: anchored from the right so a long name grows into the empty side, never over the bottle. */
const SPOTS = [[9, 8], [3, 20], [9, 38], [3, 50], [9, 68], [3, 80]];

/** The size a link asked for, if it is still sold and in stock; otherwise the usual first size. */
const sizeFrom = (p, ml) => (ml && p.variants.find((x) => x.sizeMl === ml && x.stock > 0)) || firstVariant(p);

/** Choosing and buying one perfume: the size, how many, what is in the bag already, and sharing it. */
export function useBuying(p, size) {
  const { add, qtyOf, toast, keepSize } = useStore();
  const [vid, setVid] = useState(() => sizeFrom(p, size)?.id);
  const v = p.variants.find((x) => x.id === vid) || firstVariant(p);
  const picked = useRef(false);
  const pick = (id) => { picked.current = true; setVid(id); };
  useEffect(() => { if (picked.current && v) keepSize(p, v.sizeMl); }, [vid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { reached("perfume", p.id); }, [p.id]);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  useEffect(() => { setQty(1); setAdded(false); }, [vid]);

  const inBag = v ? qtyOf(bagKey(v)) : 0;
  const room = v ? Math.max(0, bagCap(v) - inBag) : 0;
  const out = !v || v.stock < 1;
  const onShare = async () => {
    const url = shareUrl(p, v && p.variants.length > 1 ? v.sizeMl : null);
    const what = [p.brand ? `${p.name} by ${p.brand}` : p.name, v && `${v.sizeMl} ml`].filter(Boolean).join(", ");
    const text = v && !out ? `${what} · ${inr(v.price)}` : what;
    if (navigator.share) {
      try { await navigator.share({ title: p.name, text, url }); return; }
      catch (e) { if (e?.name === "AbortError") return; } // closed the share sheet: nothing to do
    }
    try { await navigator.clipboard.writeText(url); toast("Link copied. Paste it into WhatsApp or anywhere you like."); }
    catch { window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, "_blank", "noopener,noreferrer"); }
  };
  return {
    v, pick, qty, setQty, added, inBag, room, out, onShare,
    stockLine: out ? "Sold out for now" : v.stock <= 5 ? `Only ${v.stock} left in ${v.sizeMl} ml` : "In stock",
    onAdd: (e) => { if (add(p, v, qty, { quiet: true, from: e.currentTarget })) setAdded(true); }, // the button and the line below say so; no message over the buy bar
  };
}

/** The bottle sprays (cap presses, mist, droplets) and its notes float out beside it, top first. A photo keeps still while they do. */
export function Stage({ p, alt = p.name, clear = false }) {
  const [run, setRun] = useState(0);
  useEffect(() => { const t = setTimeout(() => setRun(1), landsIn() + 16); return () => clearTimeout(t); }, []); // once the bottle stands in its place
  const chips = [];
  TIERS.forEach((tier, t) => p.notes[tier].forEach((n, j) => {
    const k = chips.length; if (k > 5) return;
    const [x, y] = SPOTS[k]; const d = 1 + t * 0.45 + j * 0.14;
    chips.push(<div key={`${run}${tier}${n}`} className="note" style={{ right: `${x}%`, top: `${y}%`, animationDelay: `${d}s, ${d + 1}s` }}><span className="tier">{tier}</span><span className="nn">{n}</span></div>);
  }));
  return (
    <div className={`pd-stage${run ? " run" : ""}${p.image ? " has-photo" : ""}`}>
      {p.image ? <img className={`pd-photo ${photoClass(p.image)}`} src={p.image} alt={alt} /> : <Bottle key={run} p={p} spray vb={p.category === "attar" ? "110 0 240 300" : "110 60 240 240"} className="bottle pd-bottle" />}
      {!p.image && <span className="art-note">Illustration</span>}
      {!(clear && p.image) && chips}
      {!p.image && hasNotes(p) && <button type="button" className="again" onClick={() => setRun((r) => r + 1)}>{p.category === "attar" ? "Show again" : "Spray again"}</button>}
    </div>
  );
}

/** The stars under a name, leading to the reviews further down. */
export function RatingLink({ p }) {
  if (!p.rating) return null;
  return (
    <a className="pd-rate" href="#pd-reviews" onClick={(e) => { e.preventDefault(); document.getElementById("pd-reviews")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
      <Stars value={p.rating.avg} label={`Rated ${ratingText(p.rating)}`} /><span aria-hidden="true">{avgText(p.rating.avg)} · {p.rating.count} {p.rating.count === 1 ? "review" : "reviews"}</span></a>
  );
}

/** Size pills and the quantity. `prices` puts each size's price in its pill, where there is room to compare them. */
export function Pick({ p, buy: { v, pick, qty, setQty, room, out }, prices = false }) {
  return (
    <div className="pd-pick">
      {p.variants.length > 1 ? (
        <div className="sizes" role="group" aria-label={`Size of ${p.name}`}>
          {p.variants.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === v?.id} disabled={x.stock < 1} onClick={() => pick(x.id)}
              aria-label={x.stock < 1 ? `${x.sizeMl} ml, sold out` : `${x.sizeMl} ml, ${inr(x.price)}`}>{x.sizeMl} ml{prices && <span className="size-p">{x.stock < 1 ? "Sold out" : inr(x.price)}</span>}</button>
          ))}
        </div>
      ) : v && <span className="size1">{v.sizeMl} ml</span>}
      {!out && (
        <div className="qty" role="group" aria-label="Quantity">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Fewer"><Icon name="minus" size={18} /></button>
          <span aria-live="polite">{qty}</span>
          <button type="button" onClick={() => setQty((q) => Math.min(Math.max(room, 1), q + 1))} disabled={qty >= room} aria-label="More"><Icon name="plus" size={18} /></button>
        </div>
      )}
    </div>
  );
}

/**
 * One email when a sold-out size is back. Open when the whole perfume is sold out; when only some sizes are, a line that opens it.
 * The server sends it (services/stockAlerts.js).
 */
export function BackInStock({ p, buy: { v, out } }) {
  const { user } = useAuth();
  const gone = p.variants.filter((x) => x.stock < 1);
  const [open, setOpen] = useState(false);
  const [ml, setMl] = useState(() => (gone.find((x) => x.id === v?.id) || gone[0])?.sizeMl);
  const [typed, setTyped] = useState(null); // null = untouched, so the account's address shows once it is known
  const [state, setState] = useState({ busy: false, err: "", done: null });
  if (!gone.length) return null;
  const email = typed ?? user?.email ?? "";
  const sizes = gone.map((x) => `${x.sizeMl} ml`).join(", ").replace(/, ([^,]*)$/, " and $1");

  const send = async (e) => {
    e.preventDefault();
    if (state.busy) return;
    setState({ busy: true, err: "", done: null });
    try {
      const res = await fetch(`${API}/api/stock-alerts`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: p.id, sizeMl: ml, email }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) setState({ busy: false, err: "", done: { ml, email } });
      else setState({ busy: false, done: null, err: data.error && (res.status < 500 || data.code) ? data.error : "We couldn’t save your request. Please try again in a few minutes." });
    } catch { setState({ busy: false, done: null, err: "We couldn’t save your request. Check your connection and try again." }); }
  };

  if (state.done) return <p className="bis-done" role="status"><Icon name="check" size={18} /><span>We’ll email {state.done.email} when {state.done.ml} ml is back.</span></p>;
  if (!out && !open) return <button type="button" className="linkbtn bis-open" onClick={() => setOpen(true)}>{sizes} sold out. Email me when {gone.length > 1 ? "one is" : "it is"} back</button>;
  return (
    <form className="bis" onSubmit={send}>
      <label className="bis-lbl" htmlFor="bis-email">Email me when {gone.length > 1 ? "it" : `${ml} ml`} is back in stock</label>
      <div className="bis-row">
        {gone.length > 1 && <select aria-label="Size to wait for" value={ml} onChange={(e) => setMl(Number(e.target.value))}>{gone.map((x) => <option key={x.id} value={x.sizeMl}>{x.sizeMl} ml</option>)}</select>}
        <input id="bis-email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setTyped(e.target.value)}
          aria-invalid={Boolean(state.err)} aria-describedby={state.err ? "bis-err bis-hint" : "bis-hint"} />
        <button className="ghost" disabled={state.busy}>{state.busy ? "Saving…" : "Email me"}</button>
      </div>
      {state.err && <p className="err" id="bis-err" role="alert">{state.err}</p>}
      <small id="bis-hint">One email about this perfume, nothing else.</small>
    </form>
  );
}

/** What is in the bag already, then the price and Add to bag: always plain, never animated. */
export function BuyBar({ buy: { v, qty, added, inBag, room, out, onAdd } }) {
  const { openBag } = useStore();
  return (
    <>
      <p className="pd-inbag" role="status">{inBag > 0 && <>{added ? `Added. ${inBag} in your bag` : `${inBag} already in your bag`}{room === 0 ? ", the most you can order of this size" : ""}.{" "}
        <button type="button" className="linkbtn" onClick={openBag}>View bag</button></>}</p>
      <div className="pd-buy">
        <span className="pd-price">{v && <><small>{v.sizeMl} ml{qty > 1 ? ` × ${qty}` : ""}</small>{inr(v.price)}</>}</span>
        <button type="button" className="goldbuy" onClick={onAdd} disabled={out || room === 0}>
          {out ? "Sold out" : added ? <><Icon name="check" size={18} className="drawn" />Added to bag</> : "Add to bag"}
        </button>
      </div>
    </>
  );
}

const reviewDay = (d) => new Date(d).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

/** Reviews already fetched, so on Back they are there at once and the page does not move under the visitor. */
const read = new Map();
/** Approved reviews, loaded when the perfume opens. Only drawn for perfumes that have some. */
export function Reviews({ p, heading: H = "h3" }) {
  const [data, setData] = useState(() => read.get(p.id) || null);
  const [err, setErr] = useState(false);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let live = true;
    fetch(`${API}/api/reviews/product/${p.id}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { read.set(p.id, d); if (live) setData(d); }).catch(() => live && !read.has(p.id) && setErr(true));
    return () => { live = false; };
  }, [p.id]);
  const items = data?.items || [];
  const shown = all ? items : items.slice(0, 3);
  return (
    <section id="pd-reviews" className="pd-reviews" aria-labelledby="pd-rev-h">
      <H id="pd-rev-h">What customers say</H>
      {err && <p className="pd-rev-note">Reviews could not be loaded just now.</p>}
      {!data && !err && <p className="pd-rev-note" role="status">Loading reviews…</p>}
      {shown.length > 0 && (
        <ul>
          {shown.map((r) => (
            <li key={r.id}>
              <div className="pd-rev-top"><Stars value={r.rating} size={14} /><span>{r.author} · {reviewDay(r.createdAt)}</span></div>
              {r.body && <p>{r.body}</p>}
            </li>
          ))}
        </ul>
      )}
      {items.length > 3 && !all && <button type="button" className="linkbtn" onClick={() => setAll(true)}>Show all {items.length} reviews</button>}
      <p className="pd-rev-note">Reviews are from customers who received this perfume.</p>
    </section>
  );
}
