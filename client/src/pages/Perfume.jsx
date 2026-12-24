import { useEffect, useRef } from "react";
import { Icon } from "../components/Icons.jsx";
import { Card } from "../components/Shop.jsx";
import { BackInStock, BuyBar, Pick, RatingLink, Reviews, Stage, TIERS, useBuying } from "../components/PerfumeParts.jsx";
import { useStore } from "../store/Store.jsx";
import { pts } from "../lib/points.js";
import { fillHeart } from "../lib/motion.js";
import { askUrl, hasNotes, inr, kindOf, soldOut, toProduct } from "../lib/catalog.js";

/**
 * A perfume's own page, /perfume/<slug>: what a search result, a shared link or a reload opens. The night room of the perfume window
 * at full size, with what a first-time visitor still has to know (delivery, returns) and where to go next.
 */

/** The perfume the server wrote into the page (services/perfumePage.js), so it shows at once, before the shop has loaded. */
const given = (() => { try { return toProduct(JSON.parse(document.getElementById("perfume-data").textContent)); } catch { return null; } })();

export default function PerfumePage({ slug, size }) {
  const { products, ready, demo } = useStore();
  const p = (!demo && products.find((x) => x.slug === slug)) || (given?.slug === slug && (demo || !ready) ? given : null);
  if (p) return <Room key={p.id} p={p} size={size} />;
  if (!ready) return <div className="pp pp-wait" aria-busy="true"><div className="pp-top"><div className="pd-stage" /><div className="pp-info"><p role="status">Fetching this perfume…</p></div></div></div>;
  return <Missing offline={demo} />;
}

/** Sold through, renamed, or a mistyped link; or the shop cannot be reached at all. */
function Missing({ offline }) {
  useEffect(() => { document.title = `${offline ? "Store offline" : "Perfume not found"} · Pathan Perfumes`; }, [offline]);
  return (
    <section className="page pp-none"><div className="narrow">
      <h1 className="ph"><span className="it">{offline ? "We can’t show this perfume" : "We don’t have"}</span><span className="big2">{offline ? "just now" : "that perfume"}</span></h1>
      <p>{offline ? "The store can’t be reached. Please try again in a few minutes, or ask us about it on WhatsApp." : "It may have sold through or changed its name. Tell us what you were after and we’ll look for it, or something close."}</p>
      <div className="row"><a className="cbtn" href="#shop">See all perfumes</a>
        <a className="ghost" href={askUrl("Hello Pathan Perfumes, I was looking for a perfume on your website: ")} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={18} />Ask on WhatsApp</a></div>
    </div></section>
  );
}

const has = (p, note) => TIERS.some((t) => p.notes[t].some((n) => n.toLowerCase() === note));

/**
 * Where to go next, and why, in words that are true of every card shown: perfumes sharing this one's most common note,
 * else the same kind, else simply the rest of the shelf. In stock only.
 */
const KIND_OTHERS = { attar: ["More", "attars"], men: ["More", "perfumes for men"], women: ["More", "perfumes for women"], unisex: ["More", "unisex perfumes"], "gift-set": ["More", "gift sets"] };
function nextUp(p, products) {
  const others = products.filter((x) => x.id !== p.id && !soldOut(x));
  const row = Math.min(3, others.length); // a heading that names something has a row to show for it
  const mine = TIERS.flatMap((t) => p.notes[t].map((n) => n.toLowerCase()));
  const shared = (x) => mine.filter((n) => has(x, n)).length;
  const closest = (list) => list.slice().sort((a, b) => shared(b) - shared(a) || (b.category === p.category) - (a.category === p.category)).slice(0, 4);
  const byNote = mine.map((n) => [n, others.filter((x) => has(x, n))]).sort((a, b) => b[1].length - a[1].length)[0];
  if (byNote?.[1].length >= row) return { title: ["More perfumes with", byNote[0]], list: closest(byNote[1]) };
  const kin = others.filter((x) => x.category === p.category);
  if (kin.length >= row && KIND_OTHERS[p.category]) return { title: KIND_OTHERS[p.category], list: closest(kin) };
  return { title: ["Also", "on the shelf"], list: closest(others) };
}

/** Marks an element the first time it comes into view (the wear line then draws itself). Nothing in it is hidden before that. */
function useSeen() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    if (!("IntersectionObserver" in window)) { el.classList.add("seen"); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add("seen"); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

const WEAR = { Top: ["the first few minutes", "1fr", "#F3DC9A"], Heart: ["the next hours", "1.4fr", "#C9A13B"], Base: ["what stays on skin", "1.9fr", "#A8672F"] };

function Room({ p, size }) {
  const { demo, products, sections, settings, saved, toggleSaved } = useStore();
  const buy = useBuying(p, size);
  const wear = useSeen();
  const { v } = buy;
  // The page is night from edge to edge, like the shop it belongs to.
  useEffect(() => { document.body.classList.add("dark"); return () => document.body.classList.remove("dark"); }, []);
  const by = p.brand && p.brand !== "Pathan Perfumes" ? ` by ${p.brand}` : "";
  // The same title the server writes (server/src/services/perfumePage.js).
  useEffect(() => {
    const has = ["price", p.variants.length > 1 && "sizes", hasNotes(p) && "notes"].filter(Boolean);
    document.title = `${p.name}${by}: ${has.length > 1 ? `${has.slice(0, -1).join(", ")} and ${has[has.length - 1]}` : has[0]} | Pathan Perfumes`;
  }, [p, by]);

  const section = !demo && sections.length > 1 && sections.find((s) => s.products.some((x) => x.id === p.id));
  const tiers = TIERS.filter((t) => p.notes[t].length);
  const others = demo ? [] : products.filter((x) => x.id !== p.id);
  const linked = tiers.some((t) => p.notes[t].some((n) => others.some((x) => has(x, n.toLowerCase()))));
  const next = others.length ? nextUp(p, products) : null;
  const isSaved = saved.includes(p.id);

  const std = settings.checkout?.standard || {}, express = settings.checkout?.express, days = settings.business?.returnDays;
  const free = v && v.price * buy.qty >= std.freeOver;

  return (
    <article className="pp">
      <div className="pp-top">
        <Stage p={p} clear alt={`${p.name}${by}, ${kindOf(p).toLowerCase()}`} />
        <div className="pp-info">
          <div className="pp-head">
            <nav className="pp-crumb" aria-label="Breadcrumb"><a href="#shop">All perfumes</a>{section && <><span aria-hidden="true">/</span><a href={`#shop-${section.slug}`}>{section.name}</a></>}</nav>
            <span className="pp-acts">
              <button type="button" className="xbtn" aria-pressed={isSaved} aria-label={isSaved ? `Remove ${p.name} from saved` : `Save ${p.name} for later`} onClick={(e) => { if (!isSaved) fillHeart(e.currentTarget); toggleSaved(p); }}><Icon name="heart" fill={isSaved ? "currentColor" : "none"} /></button>
              <button type="button" className="xbtn" onClick={buy.onShare} aria-label={`Share ${p.name}`} title="Share"><Icon name="share" /></button>
            </span>
          </div>
          <h1 className={p.name.length > 30 ? "is-long" : undefined}>{p.name}</h1>
          <p className="pp-by">{kindOf(p)}{p.brand && ` by ${p.brand}`}</p>
          <RatingLink p={p} />
          {p.description && <p className="pp-text">{p.description}</p>}
          {!hasNotes(p) && !p.description && <p className="pd-thin pp-text">We haven&rsquo;t written up how {p.name} smells yet. Ask us below and we&rsquo;ll tell you.</p>}
          <span className={`pdst${buy.out ? " is-out" : ""}`}>{buy.stockLine}</span>
          <Pick p={p} buy={buy} prices />
          <BackInStock p={p} buy={buy} />
          <BuyBar buy={buy} />
          <ul className="pp-facts">
            <li><Icon name="truck" size={20} /><span><b>{free ? "Free delivery" : `Delivery ${inr(std.fee)}`}</b>{std.days ? ` in ${std.days}` : ""}{free ? "" : `. Free on orders of ${inr(std.freeOver)} or more`}{express ? `. Express in ${express.days} for ${inr(express.price)}` : ""}.</span></li>
            <li><Icon name="cash" size={20} /><span><b>Cash on delivery.</b> Pay when it reaches you.</span></li>
            {days > 0 && <li><Icon name="refresh" size={20} /><span><b>Easy returns</b> within {days} {days === 1 ? "day" : "days"} of delivery.{settings.legalReady && <> <a href="#returns">How returns work</a></>}</span></li>}
            {settings.points && <li><Icon name="drop" size={20} /><span><b>Earn {pts(settings.points.earn)} for every ₹100.</b> Each one takes ₹1 off a later order.</span></li>}
            <li><Icon name="shield" size={20} /><span><b>100% authentic</b> products.</span></li>
          </ul>
          <div className="pd-more">
            <a className="pd-ask" href={askUrl(`Hello Pathan Perfumes, ${buy.out ? `please tell me when ${p.name} is back in stock` : `I'd like to know more about ${p.name}`}${v ? ` (${v.sizeMl} ml)` : ""}.`)} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" size={18} />{buy.out ? "Ask us on WhatsApp when it is back" : "Ask us about this perfume on WhatsApp"}</a>
          </div>
        </div>
      </div>

      {tiers.length > 0 && (
        <section className="pp-sec" aria-labelledby="wear-h">
          <h2 id="wear-h"><span className="it">What it smells of,</span><span className="big2">from first {p.category === "attar" ? "touch" : "spray"} to last trace</span></h2>
          <ol className="wear" ref={wear} style={{ "--cols": tiers.map((t) => `minmax(0, ${WEAR[t][1]})`).join(" ") }}>
            {tiers.map((t, i) => (
              <li key={t} style={{ "--dot": WEAR[t][2], "--i": i }}>
                <span className="wear-k"><b>{t}</b>, {WEAR[t][0]}</span>
                <ul>{p.notes[t].map((n) => <li key={n}>{others.some((x) => has(x, n.toLowerCase())) ? <a href={`#shop?q=${encodeURIComponent(n)}`}>{n}</a> : n}</li>)}</ul>
              </li>
            ))}
          </ol>
          {linked && <p className="wear-tip">Tap an underlined note to see the other perfumes that have it.</p>}
        </section>
      )}

      {p.rating && <Reviews p={p} heading="h2" />}

      {next?.list.length > 0 && (
        <section className="pp-sec shop-like" aria-labelledby="more-h">
          <h2 id="more-h"><span className="it">{next.title[0]}</span><span className="big2">{next.title[1]}</span></h2>
          <div className="pp-next">{next.list.map((x) => <div key={x.id} className="cell"><Card p={x} /></div>)}</div>
          <p className="pp-all"><a className="ghost" href="#shop">See all perfumes</a></p>
        </section>
      )}
    </article>
  );
}
