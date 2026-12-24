import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./Icons.jsx";
import { Picture } from "./Bottle.jsx";
import { Mark } from "./Logo.jsx";
import { avgText, ratingText } from "./Stars.jsx";
import { useStore } from "../store/Store.jsx";
import { askUrl, bagCap, bagKey, firstVariant, inr, KIND, kindOf, panelOf, soldOut, sizesText } from "../lib/catalog.js";
import { motionLevel } from "../lib/storeSettings.js";
import { trust } from "../lib/content.js";
import { SMELLS, finderWorks } from "../lib/scent.js";
import { address, note, perfumePath, plainClick } from "../lib/address.js";
import { fillHeart, openedFrom } from "../lib/motion.js";

const EASE = "cubic-bezier(.22,1,.36,1)";
const moving = () => motionLevel() === "full";
/** Cards coming onto the shelf, in ms: the gap between one card and the next, and the longest any card waits for its turn. */
const NEXT_CARD = 130, LONGEST_WAIT = 910;

/** Type chips, in this order, for the categories present. */
const TYPES = [["men", "Men"], ["women", "Women"], ["unisex", "Unisex"], ["attar", "Attar"], ["gift-set", "Gift sets"]];
const SORTS = [["featured", "Featured"], ["price", "Price: low to high"], ["-price", "Price: high to low"], ["name", "Name: A to Z"]];
/** Search box and controls only appear once there are enough perfumes to need them. */
const TOOLS_FROM = 4;
/** The filter slug for the visitor's saved perfumes (#shop-saved). */
const SAVED = "saved";

/** Lower case with accents removed, so "Oud" finds "oūd" and "OUD". */
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const haystack = (p) => fold([p.name, p.brand, KIND[p.category], p.category, ...p.notes.Top, ...p.notes.Heart, ...p.notes.Base].join(" "));
/** Every word typed must appear somewhere in the perfume's name, brand, kind or notes. */
const matches = (p, words) => { if (!words.length) return true; const h = haystack(p); return words.every((w) => h.includes(w)); };
const sorters = {
  price: (a, b) => a.price - b.price,
  "-price": (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name, "en-IN"),
};

/** "#shop", "#shop-attar", "#shop?q=oud&type=attar&sort=price&stock=1" -> the shop's state, or null for other hashes. */
export function parseShopHash(hash) {
  const [path, qs = ""] = String(hash || "").replace(/^#/, "").split("?");
  if (path !== "shop" && !path.startsWith("shop-")) return null;
  const prm = new URLSearchParams(qs);
  const type = prm.get("type") || "", sort = prm.get("sort") || "";
  return {
    slug: path.startsWith("shop-") ? path.slice(5) : "",
    q: (prm.get("q") || "").slice(0, 60),
    type: KIND[type] ? type : "",
    sort: SORTS.some(([k]) => k === sort) ? sort : "featured",
    stock: prm.get("stock") === "1",
    hasQuery: Boolean(qs),
  };
}
const shopHash = ({ slug, q, type, sort, stock }) => {
  const prm = new URLSearchParams();
  if (q.trim()) prm.set("q", q.trim());
  if (type) prm.set("type", type);
  if (sort !== "featured") prm.set("sort", sort);
  if (stock) prm.set("stock", "1");
  const qs = prm.toString();
  return `#shop${slug ? `-${slug}` : ""}${qs ? `?${qs}` : ""}`;
};

/** The page turns to night while the collection fills the middle of the screen, and back to cream after it. */
function useNightTone(ref) {
  useEffect(() => {
    const el = ref.current; if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((es) => document.body.classList.toggle("dark", es[es.length - 1].isIntersecting), { rootMargin: "-54% 0px -45% 0px" });
    io.observe(el);
    return () => { io.disconnect(); document.body.classList.remove("dark"); };
  }, [ref]);
}

/** One note from each stage (top, heart, base), so the shelf can be read for oud, rose or saffron without opening every bottle. */
const keyNotes = (p) => ["Top", "Heart", "Base"].map((t) => p.notes[t][0]).filter(Boolean).join(" · ");

/** One perfume on the stone wall: picture panel, kind, name, size, price, and Add (or − n + once it is in the bag). */
export function Card({ p, eager }) {
  const { demo, openProduct, add, qtyOf, setQty, saved, toggleSaved } = useStore();
  const v = firstVariant(p);
  const out = soldOut(p);
  const many = p.variants.length > 1;
  const left = v && !out && !many && v.stock <= 5 ? v.stock : 0;
  const inBag = v && !many ? qtyOf(bagKey(v)) : 0;
  const isSaved = saved.includes(p.id);
  const open = (e) => { openedFrom(e.currentTarget.closest(".card")); openProduct(p.id); };
  const tag = out ? "Sold out" : left ? `Only ${left} left` : null;
  return (
    <article className={`card${out ? " out" : ""}`} data-id={p.id} data-panel={panelOf(p)} data-photo={p.image ? "" : undefined}>
      <div className="media"><Picture p={p} eager={eager} /></div>
      {demo || !p.slug
        ? <button type="button" className="open" onClick={open} aria-label={`View ${p.name}, ${kindOf(p)}`} />
        : <a className="open" href={perfumePath(p)} aria-label={`View ${p.name}, ${kindOf(p)}`} onClick={(e) => { if (plainClick(e)) { e.preventDefault(); open(e); } }} />}
      <div className="top">
        <span className="tl">
          {tag && <span className={`tag${left ? " warm" : ""}`}>{tag}</span>}
          {!p.image && <span className="art-note">Illustration</span>}
        </span>
        <button type="button" className="heart" aria-pressed={isSaved} aria-label={isSaved ? `Remove ${p.name} from saved` : `Save ${p.name} for later`} onClick={(e) => { if (!isSaved) fillHeart(e.currentTarget); toggleSaved(p); }}>
          <Icon name="heart" fill={isSaved ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="info">
        <div className="meta">
          <span className="kicker">{kindOf(p)}{p.rating && <span className="rate" aria-label={`, rated ${ratingText(p.rating)}`}><span aria-hidden="true"> · ★ {avgText(p.rating.avg)} ({p.rating.count})</span></span>}</span>
          <h3>{p.name}</h3>
          <span className="sub">{[p.brand, sizesText(p)].filter(Boolean).join(" · ")}</span>
          {keyNotes(p) && <span className="nts">{keyNotes(p)}</span>}
        </div>
        <span className="price">{many && <small>from </small>}{inr(p.price)}</span>
        {out ? null : many ? (
          <button type="button" className="add add--txt" onClick={open} aria-label={`Choose a size of ${p.name}`}>Choose size</button>
        ) : inBag ? (
          <div className="step" role="group" aria-label={`${p.name} in your bag`}>
            <button type="button" onClick={() => setQty(bagKey(v), inBag - 1)} aria-label={inBag === 1 ? `Remove ${p.name} from your bag` : `Remove one ${p.name}`}><Icon name="minus" /></button>
            <span aria-live="polite">{inBag}</span>
            <button type="button" onClick={(e) => add(p, v, 1, { quiet: true, from: e.currentTarget })} disabled={inBag >= bagCap(v)} aria-label={`Add another ${p.name}, ${inBag} in your bag`}><Icon name="plus" /></button>
          </div>
        ) : (
          <button type="button" className="add add--txt" onClick={(e) => add(p, v, 1, { from: e.currentTarget })} aria-label={`Add ${p.name} to bag`}><Icon name="plus" size={18} />Add</button>
        )}
      </div>
    </article>
  );
}

/** On phones the promises sit in the shelf after its first rows, so bottles come first; wider screens show the strip above the shop. */
function Promises({ freeOver }) {
  return (
    <aside className="promises" aria-label="Our promises">
      <ul>{trust(freeOver).map((t) => <li key={t.title}><Icon name={t.icon} size={20} /><span><b>{t.title}</b> {t.sub}</span></li>)}</ul>
    </aside>
  );
}

function AskCell() {
  return (
    <aside className="card askc">
      <span className="ring"><Mark /></span>
      <div><span className="ital">Not what you were after?</span><span className="big">Ask us</span>
        <span className="small">Tell us a scent you love, or who it is for, and we will suggest a few.</span></div>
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
  const { sections, products, ready, demo, saved, settings, openFinder } = useStore();
  const shop = useRef(null), grid = useRef(null), seg = useRef(null);
  useNightTone(shop);
  useTilt(grid);

  // Filters are the owner's sections ("Best Sellers", "Attars", …), plus search, type, sort and in-stock.
  // The hash carries them all (#shop-attar?q=oud&sort=price), so a link opens on the same results.
  // "Saved" joins them once something is saved, for guests too, so a heart always leads somewhere.
  const savedList = products.filter((p) => saved.includes(p.id));
  const mine = savedList.length ? [{ slug: SAVED, name: `Saved · ${savedList.length}`, products: savedList }] : [];
  const filters = sections.length > 1 || mine.length ? [{ slug: "", name: "All" }, ...(sections.length > 1 ? sections : []), ...mine] : [];
  const [filter, setFilter] = useState("");
  const [q, setQ] = useState("");
  const [qDeb, setQDeb] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState("featured");
  const [stockOnly, setStockOnly] = useState(false);
  // The type, stock and sort controls sit behind one "Filters" button, so the sticky bar stays one quiet row.
  const [moreOpen, setMoreOpen] = useState(false);
  const ffilt = useRef(null);
  const touched = useRef(false);
  // An open panel folds away once the visitor scrolls on to the perfumes (or presses Escape). Picking keeps it open, so a
  // type and "In stock" can be combined; the scroll mark resets after each pick, because a shorter shelf can move the page.
  const openedAt = useRef(0);
  const closeMore = (refocus) => {
    setMoreOpen(false);
    if (refocus || document.getElementById("fopts")?.contains(document.activeElement)) ffilt.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!moreOpen) return;
    openedAt.current = window.scrollY;
    const onScroll = () => { if (Math.abs(window.scrollY - openedAt.current) > 140) closeMore(false); };
    const onKey = (e) => { const a = document.activeElement;
      if (e.key === "Escape" && (a === document.body || document.querySelector(".fbar")?.contains(a))) closeMore(a !== document.body); };
    window.addEventListener("scroll", onScroll, { passive: true }); window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("keydown", onKey); };
  }, [moreOpen]);
  useEffect(() => {
    if (!moreOpen) return;
    const t = setTimeout(() => { openedAt.current = window.scrollY; }, 450);
    return () => clearTimeout(t);
  }, [type, stockOnly, sort, moreOpen]);
  useEffect(() => {
    const st = parseShopHash(hash);
    if (!st || !ready || (!st.slug && !st.hasQuery)) return; // plain #shop just scrolls (App does that)
    const slug = sections.some((s) => s.slug === st.slug) || st.slug === SAVED ? st.slug : "";
    setFilter(slug); setQ(st.q); setQDeb(st.q); setType(st.type); setSort(st.sort); setStockOnly(st.stock);
    requestAnimationFrame(() => shop.current?.scrollIntoView());
  }, [hash, ready, sections]);

  // Remember where every card is, so they can glide to their new places (see the layout effect below).
  const flip = () => { touched.current = true; if (moving() && grid.current) grid.current._before = new Map([...grid.current.children].map((c) => [c.dataset.key, c.getBoundingClientRect()])); };
  useEffect(() => {
    if (q === qDeb) return undefined;
    const t = setTimeout(() => { flip(); setQDeb(q); }, 150);
    return () => clearTimeout(t);
  }, [q, qDeb]);
  useEffect(() => {
    if (!touched.current || address().inWindow) return;
    note(`/${window.location.search}${shopHash({ slug: filter, q: qDeb, type, sort, stock: stockOnly })}`);
  }, [filter, qDeb, type, sort, stockOnly]);

  // Unsaving the last perfume while looking at "Saved" goes back to everything rather than an empty shelf.
  useEffect(() => { if (filter === SAVED && ready && !savedList.length) setFilter(""); }, [filter, ready, savedList.length]);
  const current = filter && (filter === SAVED ? { slug: SAVED, name: "Saved", products: savedList } : sections.find((s) => s.slug === filter));
  const base = current ? current.products : products;
  const words = fold(qDeb).split(/\s+/).filter(Boolean);
  const active = words.length > 0 || Boolean(type) || sort !== "featured" || stockOnly;
  const found = base.filter((p) => matches(p, words) && (!type || p.category === type) && (!stockOnly || !soldOut(p)));
  const list = sorters[sort] ? found.slice().sort(sorters[sort]) : found;
  const cats = new Set(base.map((p) => p.category));
  const types = TYPES.filter(([k]) => cats.has(k) || k === type);
  const tools = products.length >= TOOLS_FROM;
  const items = [...list.map((p) => ({ key: p.id, p })), ...(current || active ? [{ key: "_ask" }] : [])]; // the help card above the shop covers the full shelf
  if (settings.sections?.trust !== false) items.splice(Math.min(4, list.length), 0, { key: "_trust" });

  // A search that finds nothing, for a note we know ("jasmine"): name its family and the notes of that family the shelf does carry.
  const near = (() => {
    if (!active || list.length || !words.length) return null;
    const said = fold(qDeb.trim());
    const fam = SMELLS.find((s) => s.words.includes(said));
    if (!fam) return null;
    const pool = base.filter((p) => (!type || p.category === type) && (!stockOnly || !soldOut(p)));
    const notes = fam.words.filter((w) => w !== said)
      .map((w) => [w, pool.filter((p) => [...p.notes.Top, ...p.notes.Heart, ...p.notes.Base].some((n) => new RegExp(`\\b${w}\\b`, "i").test(n))).length])
      .filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return { fam, notes };
  })();
  const searchFor = (w) => { flip(); setQ(w); setQDeb(w); };
  const finder = ready && finderWorks(products, demo);

  const pick = (slug) => { flip(); setFilter(slug); };
  // The chosen collection is centred in its row however it was chosen (a tap, a link, "See saved"), so it is never off-screen.
  useEffect(() => {
    const sg = seg.current, btn = sg?.querySelector(".chip.on");
    if (sg && btn) sg.scrollTo({ left: btn.offsetLeft - (sg.clientWidth - btn.offsetWidth) / 2, behavior: moving() ? "smooth" : "auto" });
  }, [filter, filters.length]);
  const clearAll = () => { flip(); setQ(""); setQDeb(""); setType(""); setSort("featured"); setStockOnly(false); };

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
  }, [filter, qDeb, type, sort, stockOnly]);

  // First sight: cards come in one after another as they scroll into view, the left half of the shelf from the left edge of the screen and
  // the rest from the right. In a row the inner cards go first, so none passes over one already in place. Nothing fades: price and button
  // ride in with their card. Without overflow clip (old browsers) the right-hand ones would widen the page, so there the shelf stays still.
  useEffect(() => {
    const g = grid.current; if (!g || !moving() || !("IntersectionObserver" in window) || !CSS.supports("overflow-x", "clip")) return;
    let next = 0; // when the next card may set off
    const io = new IntersectionObserver((es) => {
      const shelf = g.getBoundingClientRect(), middle = shelf.left + shelf.width / 2, now = performance.now();
      es.filter((e) => e.isIntersecting)
        .map((e) => ({ el: e.target, r: e.boundingClientRect, off: Math.round(e.boundingClientRect.left + e.boundingClientRect.width / 2 - middle) }))
        .sort((a, b) => Math.round(a.r.top - b.r.top) || Math.abs(a.off) - Math.abs(b.off) || a.off - b.off)
        .forEach(({ el, r, off }) => {
          const left = off < -1, x = left ? -r.right : document.documentElement.clientWidth - r.left;
          const delay = Math.min(Math.max(next - now, 0), LONGEST_WAIT);
          next = now + delay + NEXT_CARD;
          io.unobserve(el); el.classList.remove("wait");
          el.animate([{ transform: `translateX(${x}px)` }, { transform: "none" }], { duration: 900, delay, easing: EASE, fill: "backwards" });
          el.querySelector(".media > *")?.animate([{ transform: `translateX(${left ? -34 : 34}px) scale(.94)` }, { transform: "none" }], { duration: 1200, delay: delay + 60, easing: EASE, fill: "backwards" });
        });
    }, { threshold: 0.2 });
    const fold = innerHeight;
    [...g.children].forEach((c) => { if (c.dataset.seen) return; c.dataset.seen = "1"; if (c.getBoundingClientRect().top > fold * 0.9) { c.classList.add("wait"); io.observe(c); } });
    // The shelf can change before it is reached (the store finishes loading, a filter): cards still waiting are looked at afresh.
    return () => { io.disconnect(); [...g.children].forEach((c) => { if (c.classList.contains("wait")) { c.classList.remove("wait"); delete c.dataset.seen; } }); };
  }, [items.length, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const count = list.length;
  const countText = active ? `${count} of ${base.length} ${base.length === 1 ? "perfume" : "perfumes"}` : `${count} ${count === 1 ? "perfume" : "perfumes"}`;
  return (
    <section id="shop" className="shop" ref={shop} aria-labelledby="shop-h">
      <div className="sh">
        <h2 id="shop-h"><span className="it">Browse</span><span className="big2">{current ? current.name : "all perfumes"}</span></h2>
        <p>Tap any perfume to see what it smells of.</p>
      </div>
      {(filters.length > 0 || tools) && (
        <div className="fbar">
          {filters.length > 0 && (
            <div className="fin">
              <div id="seg" ref={seg} role="group" aria-label="Filter by collection">
                {filters.map((f) => (
                  <button key={f.slug} type="button" className={`chip${filter === f.slug ? " on" : ""}`} aria-pressed={filter === f.slug} onClick={() => pick(f.slug)}>{f.name}</button>
                ))}
              </div>
              {!tools && <span id="count" aria-live="polite">{countText}</span>}
            </div>
          )}
          {tools && (
            <div className="fin ftools">
              <div className="fsearch" role="search">
                <Icon name="search" size={18} />
                <input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder="Name, brand or note"
                  aria-label="Search perfumes by name, brand or note" enterKeyHint="search" autoComplete="off" spellCheck={false} />
                {q && <button type="button" className="fclear" onClick={() => { flip(); setQ(""); setQDeb(""); }} aria-label="Clear search"><Icon name="close" size={16} /></button>}
              </div>
              <button type="button" ref={ffilt} className={`pill ffilt${type || stockOnly || sort !== "featured" ? " on" : ""}`} aria-expanded={moreOpen} aria-controls="fopts" onClick={() => setMoreOpen((o) => !o)}>
                Filters{[type, stockOnly, sort !== "featured"].filter(Boolean).length ? ` · ${[type, stockOnly, sort !== "featured"].filter(Boolean).length}` : ""}
                <Icon name="chevron" size={16} />
              </button>
              <div className={`fopts${moreOpen ? " open" : ""}`} id="fopts">
                {types.length > 1 && (
                  <div className="ftype" role="group" aria-label="Type of fragrance">
                    {types.map(([k, label]) => (
                      <button key={k} type="button" className={`pill${type === k ? " on" : ""}`} aria-pressed={type === k} onClick={() => { flip(); setType(type === k ? "" : k); }}>{label}</button>
                    ))}
                  </div>
                )}
                <button type="button" className={`pill${stockOnly ? " on" : ""}`} aria-pressed={stockOnly} onClick={() => { flip(); setStockOnly(!stockOnly); }}>In stock</button>
                <label className="fsort"><span className="sr-only">Sort by</span>
                  <select value={sort} onChange={(e) => { flip(); setSort(e.target.value); }}>
                    {SORTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                  </select>
                  <Icon name="chevron" size={16} />
                </label>
              </div>
              <span id="count" aria-live="polite">{countText}</span>
            </div>
          )}
        </div>
      )}
      <div className="gw">
        {active && !list.length && (
          <div className="shop-empty shop-none">
            <p>{words.length ? <>Nothing matches “{qDeb.trim()}”{type || stockOnly ? " with these filters" : ""}</> : "Nothing matches these filters"}{current ? ` in ${current.name}` : ""}.{" "}
              <button type="button" className="linkbtn" onClick={clearAll}>Clear filters</button> or ask us below.</p>
            {near && (
              <p className="near">
                {near.notes.length
                  ? <>{cap(qDeb.trim())} is a {near.fam.say} note. On our shelf: {near.notes.map(([w, n], i) => <span key={w}>{i ? " " : ""}<button type="button" className="pill near-pill" onClick={() => searchFor(w)}>{cap(w)} <span className="note-n">{n}</span></button></span>)}</>
                  : <>{cap(qDeb.trim())} is a {near.fam.say} note.</>}
                {finder && <>{" "}<button type="button" className="linkbtn" onClick={openFinder}>Or find your scent in 3 questions</button></>}
              </p>
            )}
          </div>
        )}
        {!base.length ? <p className="shop-empty">Our collection is being updated. Please check back soon.</p> : (
          <div id="grid" ref={grid} className={ready ? "" : "loading"}>
            {items.map((it, i) => (
              <div key={it.key} data-key={it.key} className={`cell${it.p && soldOut(it.p) ? " out" : ""}${it.key === "_ask" ? " ask" : ""}${it.key === "_trust" ? " trustcell" : ""}`}>
                {it.p ? <Card p={it.p} eager={i === 0} /> : it.key === "_trust" ? <Promises freeOver={settings.checkout?.standard?.freeOver ?? 999} /> : <AskCell />}
              </div>
            ))}
          </div>
        )}
      </div>
      {demo && ready && <p className="sample">The store is offline right now. These bottles are examples and cannot be ordered yet.</p>}
    </section>
  );
}
