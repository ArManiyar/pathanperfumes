import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./Icons.jsx";
import { Picture } from "./Bottle.jsx";
import { Mark } from "./Logo.jsx";
import { useStore } from "../store/Store.jsx";
import { askUrl, bagCap, bagKey, firstVariant, inr, kindOf, panelOf, soldOut, sizesText } from "../lib/catalog.js";
import { motionLevel } from "../lib/storeSettings.js";

const EASE = "cubic-bezier(.22,1,.36,1)";
const moving = () => motionLevel() === "full";

/** The page turns to night while the collection fills the middle of the screen, and back to cream after it. */
function useNightTone(ref) {
  useEffect(() => {
    const el = ref.current; if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((es) => document.body.classList.toggle("dark", es[es.length - 1].isIntersecting), { rootMargin: "-54% 0px -45% 0px" });
    io.observe(el);
    return () => { io.disconnect(); document.body.classList.remove("dark"); };
  }, [ref]);
}

/** One perfume on the stone wall: picture panel, kind, name, size, price, and Add (or − n + once it is in the bag). */
function Card({ p, featured }) {
  const { openProduct, add, qtyOf, setQty, saved, toggleSaved } = useStore();
  const v = firstVariant(p);
  const out = soldOut(p);
  const many = p.variants.length > 1;
  const left = v && !out && !many && v.stock <= 5 ? v.stock : 0;
  const inBag = v && !many ? qtyOf(bagKey(v)) : 0;
  const isSaved = saved.includes(p.id);
  const tag = out ? "Sold out" : left ? `Only ${left} left` : null;
  return (
    <article className={`card${out ? " out" : ""}`} data-panel={panelOf(p)} data-photo={p.image ? "" : undefined}>
      <div className="media"><Picture p={p} eager={featured} />{!p.image && <span className="art-note">Illustration</span>}</div>
      <button type="button" className="open" onClick={() => openProduct(p.id)} aria-label={`View ${p.name}, ${kindOf(p)}`} />
      <div className="top">
        {tag && <span className={`tag${left ? " warm" : ""}`}>{tag}</span>}
        <span className="grow" />
        <button type="button" className="heart" aria-pressed={isSaved} aria-label={isSaved ? `Remove ${p.name} from saved` : `Save ${p.name} for later`} onClick={() => toggleSaved(p)}>
          <Icon name="heart" fill={isSaved ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="info">
        <div className="meta">
          <span className="kicker">{kindOf(p)}</span>
          <h3 title={p.name}>{p.name}</h3>
          <span className="sub">{[p.brand, sizesText(p)].filter(Boolean).join(" · ")}</span>
          <span className="price">{many && "from "}{inr(p.price)}</span>
        </div>
        {out ? null : many ? (
          <button type="button" className="add" onClick={() => openProduct(p.id)} aria-label={`Choose a size of ${p.name}`}><Icon name="plus" /></button>
        ) : inBag ? (
          <div className="step" role="group" aria-label={`${p.name} in your bag`}>
            <button type="button" onClick={() => setQty(bagKey(v), inBag - 1)} aria-label={inBag === 1 ? `Remove ${p.name} from your bag` : `Remove one ${p.name}`}><Icon name="minus" /></button>
            <span aria-live="polite">{inBag}</span>
            <button type="button" onClick={() => add(p, v, 1, { quiet: true })} disabled={inBag >= bagCap(v)} aria-label={`Add another ${p.name}, ${inBag} in your bag`}><Icon name="plus" /></button>
          </div>
        ) : (
          <button type="button" className="add" onClick={() => add(p, v)} aria-label={`Add ${p.name} to bag`}><Icon name="plus" /></button>
        )}
      </div>
    </article>
  );
}

function AskCell() {
  return (
    <aside className="card askc">
      <span className="ring"><Mark /></span>
      <div><span className="ital">Not sure what suits you?</span><span className="big">Just ask us</span>
        <span className="small">Tell us a scent you love, or who it is for. We will help you choose.</span></div>
      <a className="gold-btn" href={askUrl()} target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a>
    </aside>
  );
}

/** Leans the card a few degrees toward a mouse pointer, eased one frame at a time. Mouse only, full motion and hover effects on. */
function useTilt(grid) {
  useEffect(() => {
    const g = grid.current;
    if (!g || !matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    const st = new Map(); let raf = 0;
    const step = () => {
      raf = 0;
      st.forEach((s, c) => {
        s.rx += (s.tx - s.rx) * 0.11; s.ry += (s.ty - s.ry) * 0.11;
        const done = !s.over && Math.abs(s.rx) < 0.02 && Math.abs(s.ry) < 0.02;
        c.style.transform = done ? "" : `perspective(1100px) rotateX(${s.ry.toFixed(3)}deg) rotateY(${s.rx.toFixed(3)}deg)`;
        if (done || !c.isConnected) st.delete(c);
      });
      if (st.size) raf = requestAnimationFrame(step);
    };
    const on = (e) => {
      if (e.pointerType !== "mouse" || !moving() || document.documentElement.dataset.hover === "off") return;
      const cell = e.target.closest(".cell"), c = cell?.querySelector(".card:not(.askc)"); if (!c) return;
      const r = cell.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      const s = st.get(c) || { rx: 0, ry: 0 }; st.set(c, Object.assign(s, { over: true, tx: (x - 0.5) * 7, ty: (0.5 - y) * 5.5 }));
      if (!raf) raf = requestAnimationFrame(step);
    };
    const off = (e) => {
      const cell = e.target.closest(".cell"); if (!cell || cell.contains(e.relatedTarget)) return;
      const s = st.get(cell.querySelector(".card")); if (s) Object.assign(s, { over: false, tx: 0, ty: 0 });
      if (!raf && st.size) raf = requestAnimationFrame(step);
    };
    g.addEventListener("pointermove", on); g.addEventListener("pointerout", off);
    return () => { g.removeEventListener("pointermove", on); g.removeEventListener("pointerout", off); cancelAnimationFrame(raf); };
  }, [grid]);
}

export default function Shop({ hash }) {
  const { sections, products, ready, demo } = useStore();
  const shop = useRef(null), grid = useRef(null), seg = useRef(null);
  useNightTone(shop);
  useTilt(grid);

  // Filters are the owner's sections ("Best Sellers", "Attars", …). #shop-<slug> in a link opens on that one.
  const filters = sections.length > 1 ? [{ slug: "", name: "All" }, ...sections] : [];
  const [filter, setFilter] = useState("");
  useEffect(() => {
    if (!hash?.startsWith("#shop-") || !ready) return;
    const slug = hash.slice(6);
    if (sections.some((s) => s.slug === slug)) { setFilter(slug); requestAnimationFrame(() => shop.current?.scrollIntoView()); }
  }, [hash, ready, sections]);
  const current = filter && sections.find((s) => s.slug === filter);
  const list = current ? current.products : products;
  const featuredId = !current && list.length >= 5 ? list[0].id : null;
  const items = [...list.map((p) => ({ key: p.id, p })), ...(!current ? [{ key: "_ask" }] : [])];

  const pick = (slug, btn) => {
    // Remember where every card is, so they can glide to their new places (see the layout effect below).
    if (moving() && grid.current) grid.current._before = new Map([...grid.current.children].map((c) => [c.dataset.key, c.getBoundingClientRect()]));
    setFilter(slug);
    history.replaceState(null, "", slug ? `#shop-${slug}` : "#shop");
    const sg = seg.current; if (sg && btn) sg.scrollTo({ left: btn.offsetLeft - (sg.clientWidth - btn.offsetWidth) / 2, behavior: "smooth" });
  };

  // Filter change: cards that stay glide from where they were; new ones fade up. Transform and opacity only.
  useLayoutEffect(() => {
    const g = grid.current, before = g?._before; if (!before) return;
    g._before = null;
    const bar = shop.current.querySelector(".fbar"), under = parseFloat(getComputedStyle(bar).top) + bar.offsetHeight + 16;
    const top = g.getBoundingClientRect().top;
    if (top < under - 17) window.scrollBy({ top: top - under, behavior: "instant" });
    [...g.children].forEach((c) => {
      const o = before.get(c.dataset.key), n = c.getBoundingClientRect();
      if (!o || Math.abs(o.width - n.width) > 2 || Math.abs(o.top - n.top) > innerHeight * 1.2) c.animate([{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 560, delay: 80, easing: EASE, fill: "backwards" });
      else if (o.left !== n.left || o.top !== n.top) c.animate([{ transform: `translate(${o.left - n.left}px,${o.top - n.top}px)` }, { transform: "none" }], { duration: 620, easing: EASE });
    });
  }, [filter]);

  // First sight: cards rise into place in reading order as they scroll in. Prices and buttons are inside, so they come with them, never after.
  useEffect(() => {
    const g = grid.current; if (!g || !moving() || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((es) => {
      es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
        .forEach((e, i) => {
          const el = e.target; io.unobserve(el); el.classList.remove("wait");
          el.animate([{ opacity: 0, transform: "translateY(36px)" }, { opacity: 1, transform: "none" }], { duration: 850, delay: i * 75, easing: EASE, fill: "backwards" });
          el.querySelector(".media > *")?.animate([{ transform: "translateY(22px) scale(.94)" }, { transform: "none" }], { duration: 1150, delay: i * 75 + 60, easing: EASE, fill: "backwards" });
        });
    }, { threshold: 0.06 });
    const fold = innerHeight;
    [...g.children].forEach((c) => { if (c.dataset.seen) return; c.dataset.seen = "1"; if (c.getBoundingClientRect().top > fold * 0.9) { c.classList.add("wait"); io.observe(c); } });
    return () => { io.disconnect(); [...g.children].forEach((c) => c.classList.remove("wait")); };
  }, [items.length, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const count = list.length;
  return (
    <section id="shop" className="shop" ref={shop} aria-labelledby="shop-h">
      <div className="sh">
        <h2 id="shop-h"><span className="it">The collection</span><span className="big2">{current ? current.name : "All perfumes"}</span></h2>
        <p>Tap any bottle to see it spray, and what it smells of.</p>
      </div>
      {filters.length > 0 && (
        <div className="fbar">
          <div className="fin">
            <div id="seg" ref={seg} role="group" aria-label="Filter by collection">
              {filters.map((f) => (
                <button key={f.slug} type="button" className={`chip${filter === f.slug ? " on" : ""}`} aria-pressed={filter === f.slug} onClick={(e) => pick(f.slug, e.currentTarget)}>{f.name}</button>
              ))}
            </div>
            <span id="count" aria-live="polite">{count} {count === 1 ? "perfume" : "perfumes"}</span>
          </div>
        </div>
      )}
      <div className="gw">
        {!list.length ? <p className="shop-empty">Our collection is being updated. Please check back soon.</p> : (
          <div id="grid" ref={grid} className={ready ? "" : "loading"}>
            {items.map((it) => (
              <div key={it.key} data-key={it.key} className={`cell${it.p && it.p.id === featuredId ? " feat" : ""}${it.p && soldOut(it.p) ? " out" : ""}${it.key === "_ask" ? " ask" : ""}`}>
                {it.p ? <Card p={it.p} featured={it.p.id === featuredId} /> : <AskCell />}
              </div>
            ))}
          </div>
        )}
      </div>
      {demo && ready && <p className="sample">The store is offline right now. These bottles are examples and cannot be ordered yet.</p>}
    </section>
  );
}
