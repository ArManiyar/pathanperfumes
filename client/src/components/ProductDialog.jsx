import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons.jsx";
import { Bottle } from "./Bottle.jsx";
import { shareUrl, useStore } from "../store/Store.jsx";
import { askUrl, bagCap, bagKey, firstVariant, hasNotes, inr, kindOf } from "../lib/catalog.js";
import { photoClass } from "../lib/media.js";
import { Stars, avgText, ratingText } from "./Stars.jsx";
import { useDialog } from "./useDialog.js";

const API = import.meta.env.VITE_API_URL || "";

/** Where the notes float, as [right, top] in % of the stage: anchored from the right so a long name grows into the empty side, never over the bottle. */
const SPOTS = [[9, 8], [3, 20], [9, 38], [3, 50], [9, 68], [3, 80]];

/**
 * A perfume up close: the bottle sprays (cap presses, mist, droplets) and its notes float out beside it, top first.
 * Size, quantity, price and Add to bag sit at the foot, always visible and never animated.
 */
export default function ProductDialog() {
  const { productId, byId, closeProduct, routeSize } = useStore();
  const p = productId && byId(productId);
  if (!p) return null;
  return <Sheet key={p.id} p={p} onClose={closeProduct} size={routeSize} />;
}

/** The size a link asked for, if it is still sold and in stock; otherwise the usual first size. */
const sizeFrom = (p, ml) => (ml && p.variants.find((x) => x.sizeMl === ml && x.stock > 0)) || firstVariant(p);

function Sheet({ p, onClose, size }) {
  const { add, qtyOf, openBag, toast, keepSize, demo } = useStore();
  const ref = useRef(null);
  useDialog(ref, onClose);
  const [vid, setVid] = useState(() => sizeFrom(p, size)?.id);
  const v = p.variants.find((x) => x.id === vid) || firstVariant(p);
  const picked = useRef(false);
  const pick = (id) => { picked.current = true; setVid(id); };
  useEffect(() => { if (picked.current && v) keepSize(p, v.sizeMl); }, [vid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const before = document.title;
    document.title = `${p.name}${p.brand ? ` by ${p.brand}` : ""} · Pathan Perfumes`;
    return () => { document.title = before; };
  }, [p.name, p.brand]);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [run, setRun] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => setRun(1)); return () => cancelAnimationFrame(t); }, []);
  useEffect(() => { setQty(1); setAdded(false); }, [vid]);

  const inBag = v ? qtyOf(bagKey(v)) : 0;
  const room = v ? Math.max(0, bagCap(v) - inBag) : 0;
  const out = !v || v.stock < 1;
  const chips = [];
  ["Top", "Heart", "Base"].forEach((tier, t) => p.notes[tier].forEach((n, j) => {
    const k = chips.length; if (k > 5) return;
    const [x, y] = SPOTS[k]; const d = 1 + t * 0.45 + j * 0.14;
    chips.push(<div key={`${run}${tier}${n}`} className="note" style={{ right: `${x}%`, top: `${y}%`, animationDelay: `${d}s, ${d + 1}s` }}><span className="tier">{tier}</span><span className="nn">{n}</span></div>);
  }));
  const stockLine = out ? "Sold out. Check back soon." : v.stock <= 5 ? `Only ${v.stock} left in ${v.sizeMl} ml` : "In stock";
  const text = p.description && p.description.toLowerCase() !== p.name.toLowerCase() ? p.description : "";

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

  const onAdd = () => {
    if (add(p, v, qty, { quiet: true })) setAdded(true); // the button and the line below say so; no message over the buy bar
  };

  return (
    <>
      <button type="button" className="scrim" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <section id="pd" ref={ref} role="dialog" aria-modal="true" aria-labelledby="pd-name">
        <div id="pd-stage" className={`${run ? "run" : ""}${p.image ? " has-photo" : ""}`}>
          {p.image ? <img className={`pd-photo ${photoClass(p.image)}`} src={p.image} alt={p.name} /> : <Bottle key={run} p={p} spray vb={p.category === "attar" ? "110 0 240 300" : "110 60 240 240"} className="bottle pd-bottle" />}
          {!p.image && <span className="art-note">Illustration</span>}
          {chips}
          {!p.image && hasNotes(p) && <button type="button" className="again" onClick={() => setRun((r) => r + 1)}>{p.category === "attar" ? "Show again" : "Spray again"}</button>}
        </div>
        <div className="pdd">
          <div className="pdd-top"><span className="kicker">{kindOf(p)}{p.brand && ` · ${p.brand}`}</span>
            <span className="pdd-acts">
              {!demo && p.slug && <button type="button" className="xbtn" id="pd-share" onClick={onShare} aria-label={`Share ${p.name}`} title="Share"><Icon name="share" /></button>}
              <button type="button" className="xbtn" id="pd-close" onClick={onClose} aria-label="Close" data-autofocus><Icon name="close" /></button>
            </span></div>
          <h2 id="pd-name">{p.name}</h2>
          {text && <p>{text}</p>}
          {p.rating && <a className="pd-rate" href="#pd-reviews" onClick={(e) => { e.preventDefault(); document.getElementById("pd-reviews")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
            <Stars value={p.rating.avg} label={`Rated ${ratingText(p.rating)}`} /><span aria-hidden="true">{avgText(p.rating.avg)} · {p.rating.count} {p.rating.count === 1 ? "review" : "reviews"}</span></a>}
          <span className={`pdst${out ? " is-out" : ""}`}>{stockLine}</span>
          {!hasNotes(p) && !text && (
            <p className="pd-thin">We haven&rsquo;t written up how {p.name} smells yet.{" "}
              <a href={askUrl(`Hello Pathan Perfumes, how does ${p.name}${p.brand ? ` by ${p.brand}` : ""} smell?`)} target="_blank" rel="noopener noreferrer">Ask us on WhatsApp</a> and we&rsquo;ll tell you.</p>
          )}
          {hasNotes(p) && (
            <div className="pyr-wrap"><h3 className="pyr-h">What it smells of</h3>
              <span className="pyr-hint">Top is the first few minutes, heart the next hours, base what stays on skin.</span>
              {["Top", "Heart", "Base"].filter((t) => p.notes[t].length).map((t) => <div className="pyr" key={t}><span>{t}</span><span>{p.notes[t].join(", ")}</span></div>)}
            </div>
          )}
          <div className="pd-pick">
            {p.variants.length > 1 ? (
              <div className="sizes" role="group" aria-label={`Size of ${p.name}`}>
                {p.variants.map((x) => (
                  <button key={x.id} type="button" aria-pressed={x.id === v?.id} disabled={x.stock < 1} onClick={() => pick(x.id)}
                    aria-label={x.stock < 1 ? `${x.sizeMl} ml, sold out` : `${x.sizeMl} ml, ${inr(x.price)}`}>{x.sizeMl} ml</button>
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
          <p className="pd-inbag" role="status">{inBag > 0 && <>{added ? `Added. ${inBag} in your bag` : `${inBag} already in your bag`}{room === 0 ? ", the most you can order of this size" : ""}.{" "}
            <button type="button" className="linkbtn" onClick={openBag}>View bag</button></>}</p>
          <div className="pd-buy">
            <span className="pd-price">{v && <><small>{v.sizeMl} ml{qty > 1 ? ` × ${qty}` : ""}</small>{inr(v.price)}</>}</span>
            <button type="button" className="goldbuy" onClick={onAdd} disabled={out || room === 0}>
              {out ? "Sold out" : added ? <><Icon name="check" size={18} />Added to bag</> : "Add to bag"}
            </button>
          </div>
          {(hasNotes(p) || text) && (
            <a className="pd-ask" href={askUrl(`Hello Pathan Perfumes, I'd like to know more about ${p.name}${v ? ` (${v.sizeMl} ml)` : ""}.`)} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" size={18} />Ask us about this perfume on WhatsApp</a>
          )}
          {p.rating && <Reviews p={p} />}
        </div>
      </section>
    </>
  );
}

const reviewDay = (d) => new Date(d).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

/** Approved reviews, loaded when the dialog opens. Only drawn for perfumes that have some. */
function Reviews({ p }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let live = true;
    fetch(`${API}/api/reviews/product/${p.id}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => live && setData(d)).catch(() => live && setErr(true));
    return () => { live = false; };
  }, [p.id]);
  const items = data?.items || [];
  const shown = all ? items : items.slice(0, 3);
  return (
    <section id="pd-reviews" className="pd-reviews" aria-labelledby="pd-rev-h">
      <h3 id="pd-rev-h">What customers say</h3>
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
