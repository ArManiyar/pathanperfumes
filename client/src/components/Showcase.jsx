import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons.jsx";
import { artUrl } from "./ProductArt.jsx";
import { useBuy } from "./useBuy.js";
import { inr } from "../data/dummy.js";
import { imgUrl } from "../lib/media.js";
import { motionLevel } from "../lib/storeSettings.js";

const SLIDE_MS = 7000;
/** Offer slides stop turning by themselves when the visitor's device asks for less motion, or the owner switched motion off. */
const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || motionLevel() === "off";

/** What the showcase turns through: the owner's hero slides when there are any, otherwise the first perfumes in the shop. */
export function showcaseItems(slides, sections) {
  if (slides.length) return slides.map((s) => ({ key: s.id, slide: s, image: imgUrl(s.image), art: { shape: "square" } }));
  const seen = new Set();
  return sections.flatMap((s) => s.products).filter((p) => !seen.has(p.id) && seen.add(p.id)).slice(0, 5)
    .map((p) => ({ key: p.id, product: p, image: p.image, art: p.art }));
}

const sources = (it) => (it.image ? [it.image, it.image] : [artUrl(it.art, "light"), artUrl(it.art, "dark")]);

/** Resolves once both halves can be painted, so they never slide in blank. Gives up waiting after a quarter of a second. */
const loaded = (it) => Promise.all(sources(it).map((src) => { const im = new Image(); im.src = src; return im.decode().catch(() => {}); }));
const painted = (it) => Promise.race([
  loaded(it),
  new Promise((r) => setTimeout(r, 250)),
]);

/** One half of the split picture. The two halves travel in opposite directions, so the old bottle parts and the next one closes in. */
function Half({ side, now, old, dir, onDone }) {
  const pick = (it) => sources(it)[side === "l" ? 0 : 1];
  const from = (side === "l" ? -1 : 1) * dir;
  return (
    <div className={`split-half split-half--${side}`} style={{ "--from": from }}>
      {old && <img key={old.key} className={`split-img is-out${old.image ? " is-photo" : ""}`} src={pick(old)} alt="" onAnimationEnd={onDone} />}
      <img key={now.key} className={`split-img${old ? " is-in" : ""}${now.image ? " is-photo" : ""}`} src={pick(now)} alt="" fetchpriority="high" />
    </div>
  );
}

function SlideCopy({ s }) {
  const link = s.ctaLink || "#shop";
  const away = /^https?:/i.test(link) ? { target: "_blank", rel: "noopener noreferrer" } : {};
  return (
    <>
      {(s.badge || s.eyebrow) && <p className="show-tags"><b>{s.badge || s.eyebrow}</b>{s.badge && s.eyebrow}</p>}
      <h2>{s.title}</h2>
      {s.subtitle && <p className="show-text">{s.subtitle}</p>}
      <div className="show-buy">
        {s.product?.price != null && <p className="show-price"><span>{s.product.name}, from</span> {inr(s.product.price)}</p>}
        <a className="btn btn-light" href={link} {...away}>{s.ctaLabel || (s.product ? "Shop now" : "Explore collection")}</a>
      </div>
    </>
  );
}

function ProductCopy({ p, onAdd }) {
  const b = useBuy(p, onAdd);
  const text = p.description && p.description.trim().toLowerCase() !== p.name.trim().toLowerCase() ? p.description : p.notes;
  return (
    <>
      <h2><small>{p.brand}</small>{p.name}</h2>
      {text && <p className="show-text">{text}</p>}
      {b.sizes}
      <div className="show-buy">
        <p className="show-price">{inr(b.price)}{b.single && <span> {b.single} ml</span>}</p>
        <button type="button" className="btn btn-light" onClick={b.add} disabled={b.soldOut}>{b.label}</button>
      </div>
    </>
  );
}

export function Showcase({ items, onAdd }) {
  const [st, setSt] = useState({ i: 0, old: null, dir: 1 });
  const [hold, setHold] = useState(false);
  const [paused, setPaused] = useState(false);
  const touch = useRef(null);
  const want = useRef(0); // the perfume asked for last: quick taps add up, and only the newest one is shown
  const n = items.length;
  const i = Math.min(st.i, n - 1);
  const now = items[i];
  const old = st.old && st.old.key !== now.key ? st.old : null;
  const auto = Boolean(now.slide) && n > 1 && !calm();

  const go = async (to, dir) => {
    const next = ((to % n) + n) % n;
    const way = dir || (next > i ? 1 : -1);
    want.current = next;
    await painted(items[next]);
    // A change that lands while the halves are still moving swaps straight over, so the picture never jumps back first.
    setSt((s) => (want.current !== next || s.i === next ? s : { i: next, old: s.old ? null : items[s.i], dir: way }));
  };
  const step = (d) => go(want.current + d, d);

  useEffect(() => { // only the owner's offers turn by themselves; perfumes wait for the shopper
    if (!auto || hold || paused) return;
    const t = setTimeout(() => step(1), SLIDE_MS);
    return () => clearTimeout(t);
  }, [auto, hold, paused, i, n]); // eslint-disable-line react-hooks/exhaustive-deps

  const pictures = items.flatMap(sources).join("\n");
  useEffect(() => { // fetch every picture soon after the page opens, one at a time, so the halves never slide in empty
    let live = true;
    const t = setTimeout(async () => { for (const it of items) { if (!live) return; await loaded(it); } }, 600);
    return () => { live = false; clearTimeout(t); };
  }, [pictures]); // eslint-disable-line react-hooks/exhaustive-deps

  const onTouchEnd = (e) => {
    const dx = e.changedTouches[0].clientX - (touch.current ?? 0);
    if (n > 1 && touch.current != null && Math.abs(dx) > 48) step(dx < 0 ? 1 : -1);
    touch.current = null;
  };

  return (
    <div className="show" role="group" aria-roledescription="carousel" aria-label={now.slide ? "Offers" : "Featured perfumes"}
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }} onTouchEnd={onTouchEnd}>
      <div className="split" role="img" aria-label={now.slide ? now.slide.title : now.image ? now.product.name : `Illustration of a perfume bottle for ${now.product.name}`}>
        <Half side="l" now={now} old={old} dir={st.dir} />
        <Half side="r" now={now} old={old} dir={st.dir} onDone={() => setSt((s) => ({ ...s, old: null }))} />
        {!now.image && <span className="art-note">Illustration</span>}
      </div>
      <div className="show-card">
        <div className="show-copy" key={now.key} aria-live={auto && !hold && !paused ? "off" : "polite"}>
          {now.slide ? <SlideCopy s={now.slide} /> : <ProductCopy p={now.product} onAdd={onAdd} />}
        </div>
        {n > 1 && (
          <div className="show-nav">
            <button type="button" onClick={() => step(-1)} aria-label="Previous"><Icon name="arrow" className="flip" size={18} /></button>
            <div className="show-dots">
              {items.map((it, k) => (
                <button key={it.key} type="button" onClick={() => go(k)} aria-current={k === i} aria-label={`Show ${it.slide ? it.slide.title : it.product.name}`} />
              ))}
            </div>
            <button type="button" onClick={() => step(1)} aria-label="Next"><Icon name="arrow" size={18} /></button>
            {auto && <button type="button" className="show-pause" onClick={() => setPaused(!paused)}>{paused ? "Play" : "Pause"}</button>}
          </div>
        )}
      </div>
    </div>
  );
}
