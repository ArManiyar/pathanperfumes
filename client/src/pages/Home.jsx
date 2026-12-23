import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icons.jsx";
import { Picture } from "../components/Bottle.jsx";
import { Mark } from "../components/Logo.jsx";
import BrandScene from "../components/BrandScene.jsx";
import Shop from "../components/Shop.jsx";
import { finderWorks } from "../lib/scent.js";
import { useStore, API } from "../store/Store.jsx";
import { askUrl, inr, kindOf } from "../lib/catalog.js";
import { imgUrl } from "../lib/media.js";
import { motionLevel } from "../lib/storeSettings.js";
import { NOTES, HOUSE, trust } from "../lib/content.js";
import { introDone } from "../intro.js";

const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function Home({ hash }) {
  const { settings } = useStore();
  const s = settings.sections || {};
  return (
    <>
      <Hero />
      <AskCard />
      {s.trust !== false && <TrustStrip />}
      <Shop hash={hash} />
      {s.notes !== false && <Notes />}
      {s.house !== false && <House />}
      {s.newsletter !== false && <Newsletter />}
    </>
  );
}

/* ---------------- hero carousel ---------------- */
const Away = (link) => (/^https?:/i.test(link || "") ? { target: "_blank", rel: "noopener noreferrer" } : {});

function SlideText({ eyebrow, small, big, children, cta }) {
  return (
    <div className="stx">
      {eyebrow && <span className="sey">{eyebrow}</span>}
      <h2 className="sh1">{small && <span className="ss">{small}</span>}<span className="sb">{big}</span></h2>
      {children && <p className="sp">{children}</p>}
      <div className="scta">{cta}</div>
    </div>
  );
}

/** The first perfume of the owner's first section, priced, so the first screen always shows something you can buy. */
function FirstPick() {
  const { sections, demo, openProduct } = useStore();
  const p = !demo && sections[0]?.products.find((x) => x.variants.some((v) => v.stock > 0));
  if (!p) return null;
  return (
    <button type="button" className="pick" onClick={() => openProduct(p.id)}>
      <span className="pick-nm"><small>Our pick · {kindOf(p)}</small>{p.name}</span>
      <span className="pick-pr">{p.variants.length > 1 && "from "}{inr(p.price)}</span>
      <Icon name="arrow" size={16} />
    </button>
  );
}

function BrandSlide() {
  return (
    <div className="sl-in">
      <section className="stx stx--brand">
        <h1 className="sh1">
          <span className="ss"><span className="w" style={{ "--d": ".30s" }}>Fragrance</span> <span className="w" style={{ "--d": ".38s" }}>that</span></span>
          <span className="sb sb--hero"><span className="w" style={{ "--d": ".50s" }}>stays</span> <span className="w" style={{ "--d": ".62s" }}>with</span> <span className="w" style={{ "--d": ".74s" }}>you</span></span>
        </h1>
        <p className="sp fade" style={{ "--d": "1.05s" }}>Perfume, attar and oud for every day, at prices that make sense.</p>
        <div className="scta fade" style={{ "--d": "1.25s" }}><a href="#shop" className="cbtn cbtn--lg">See all perfumes <Icon name="arrow" size={18} /></a><FirstPick /></div>
      </section>
      <div className="scene-frame fade" style={{ "--d": ".15s" }}><BrandScene /></div>
    </div>
  );
}

/** One of the owner's banner slides (Admin > Hero banner): an offer, a premium perfume or anything custom. */
function OwnerSlide({ s }) {
  const { products, openProduct } = useStore();
  const p = s.product && products.find((x) => x.slug === s.product.slug);
  const price = p ? p.price : s.product?.price;
  const label = s.ctaLabel || (p ? "See it" : "Shop now");
  const cta = p && !s.ctaLink
    ? <button type="button" className="cbtn" onClick={() => openProduct(p.id)}>{label} <Icon name="arrow" size={18} /></button>
    : <a href={s.ctaLink || "#shop"} className="cbtn" {...Away(s.ctaLink)}>{label} <Icon name="arrow" size={18} /></a>;
  return (
    <div className="sl-in">
      <SlideText small={s.eyebrow} big={s.title} cta={<>{cta}{price != null && s.product && <span className="sprice">{s.product.name}, {p && p.variants.length > 1 && "from "}<b>{inr(price)}</b></span>}</>}>
        {s.subtitle}
      </SlideText>
      {s.image ? (
        <div className="svis svis--photo"><img src={imgUrl(s.image)} alt="" loading="lazy" decoding="async" /></div>
      ) : p ? (
        <div className="svis newin">
          <button type="button" className="nb" onClick={() => openProduct(p.id)} aria-label={`See ${p.name}`}>
            {s.badge && <span className="tagn">{s.badge}</span>}
            <span className="nb-pic"><Picture p={p} /></span>
            <b>{p.name}</b><span>{kindOf(p)} · {inr(p.price)}</span>
          </button>
        </div>
      ) : (
        <div className="svis offerv" aria-hidden="true"><span className="big">{s.badge || "Offer"}</span><span className="lbl">{s.title}</span><Mark className="offer-mark" /></div>
      )}
    </div>
  );
}

/** "Sale starts in": counts down to the owner's start time, and adds it to the shopper's calendar. */
function useCountdown(to) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  let s = Math.max(0, Math.floor((new Date(to) - now) / 1000));
  const d = Math.floor(s / 86400); s %= 86400; const h = Math.floor(s / 3600); s %= 3600;
  return [d, h, Math.floor(s / 60), s % 60].map((n) => String(n).padStart(2, "0"));
}
const icsText = (t) => String(t || "").replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
function addToCalendar(sale) {
  const start = new Date(sale.startsAt), end = new Date(start.getTime() + 3600e3);
  const f = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pathan Perfumes//Sale//EN", "BEGIN:VEVENT",
    `UID:sale-${start.getTime()}@pathanperfumes.com`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(end)}`,
    `SUMMARY:${icsText(`${sale.name} at Pathan Perfumes`)}`, `DESCRIPTION:${icsText(sale.line)}`, `URL:${window.location.origin}/#shop`,
    "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", `DESCRIPTION:${icsText(`${sale.name} starts in 30 minutes`)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
  a.download = "pathan-perfumes-sale.ics";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function SaleSlide({ sale }) {
  const { byId, toast } = useStore();
  const [d, h, m, s] = useCountdown(sale.startsAt);
  const p = sale.productId && byId(sale.productId);
  const when = new Date(sale.startsAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
  return (
    <div className="sl-in">
      <SlideText eyebrow="Coming soon" small={sale.line} big={sale.name}
        cta={<button type="button" className="cbtn" onClick={() => { addToCalendar(sale); toast("Added. Your calendar will remind you 30 minutes before it starts."); }}><Icon name="calendar" size={18} />Add to my calendar</button>}>
        Starts <b>{when}</b>. Add it to your calendar so you do not miss the first day.
      </SlideText>
      <div className="svis sale">
        <span className="lbl2">Sale starts in</span>
        <div className="cd" role="timer" aria-label={`Starts in ${+d} days, ${+h} hours and ${+m} minutes`}>
          {[[d, "days"], [h, "hours"], [m, "min"], [s, "sec"]].map(([n, l]) => <div key={l}><b>{n}</b><span>{l}</span></div>)}
        </div>
        <div className="solo">{p ? <Picture p={p} /> : <Mark className="sale-mark" />}</div>
      </div>
    </div>
  );
}

function Hero() {
  const { heroSlides, settings, productId, bagOpen, finderOpen } = useStore();
  const slides = [{ key: "brand" }, ...heroSlides.map((s) => ({ key: s.id, slide: s })), ...(settings.sale ? [{ key: "sale", sale: settings.sale }] : [])];
  const track = useRef(null);
  const [cur, setCur] = useState(0);
  const [paused, setPaused] = useState(() => reduced() || motionLevel() === "off");
  const [hold, setHold] = useState(false);
  // The first slide (the brand and the page's heading) gets a full turn once the intro is over, not while it plays.
  const [shown, setShown] = useState(false);
  useEffect(() => { let on = true; introDone.then(() => on && setShown(true)); return () => { on = false; }; }, []);
  const n = slides.length;

  const go = (i) => {
    const t = track.current; if (!t || !n) return;
    const k = ((i % n) + n) % n;
    t.scrollTo({ left: k * t.clientWidth, behavior: reduced() ? "auto" : "smooth" });
    setCur(k);
  };
  useEffect(() => {
    const t = track.current; if (!t) return;
    let timer;
    const onScroll = () => { clearTimeout(timer); timer = setTimeout(() => setCur(Math.round(t.scrollLeft / t.clientWidth)), 80); };
    const onResize = () => t.scrollTo({ left: Math.round(t.scrollLeft / t.clientWidth) * t.clientWidth });
    t.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => { t.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onResize); clearTimeout(timer); };
  }, []);
  // Turns by itself every 6.5 s once the intro is over, never while a pointer or keyboard is on it, a dialog is open, or the tab is hidden.
  useEffect(() => {
    if (!shown || paused || hold || n < 2 || productId || bagOpen || finderOpen) return;
    const t = setTimeout(() => { if (document.visibilityState === "visible") go(cur + 1); }, 6500);
    return () => clearTimeout(t);
  }, [shown, paused, hold, n, cur, productId, bagOpen, finderOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="hcar" aria-roledescription="carousel" aria-label="Highlights"
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      <div className="track" ref={track} tabIndex={0} aria-label="Highlights. Use the left and right arrow keys to move between slides."
        onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); go(cur + 1); } if (e.key === "ArrowLeft") { e.preventDefault(); go(cur - 1); } }}>
        {slides.map((s, i) => (
          <div key={s.key} className={`slide${i === cur ? " cur" : ""}`} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${n}`} inert={i !== cur ? "" : undefined}>
            {s.key === "brand" ? <BrandSlide /> : s.sale ? <SaleSlide sale={s.sale} /> : <OwnerSlide s={s.slide} />}
          </div>
        ))}
      </div>
      {n > 1 && (
        <div className="cctl">
          <button type="button" className="cb" onClick={() => go(cur - 1)} aria-label="Previous slide"><Icon name="prev" /></button>
          <div className="dots">{slides.map((s, i) => <button key={s.key} type="button" className={`dotb${i === cur ? " on" : ""}`} aria-current={i === cur} aria-label={`Go to slide ${i + 1}`} onClick={() => go(i)} />)}</div>
          <button type="button" className="cb" onClick={() => go(cur + 1)} aria-label="Next slide"><Icon name="next" /></button>
          <button type="button" className="cb" onClick={() => setPaused(!paused)} aria-pressed={paused} aria-label={paused ? "Play slides" : "Pause slides"}><Icon name={paused ? "play" : "pause"} size={18} /></button>
        </div>
      )}
    </section>
  );
}

/* ---------------- "Not sure what suits you?": the one place on the page that offers help choosing ---------------- */
function AskCard() {
  const { products, demo, ready, openFinder } = useStore();
  const finder = ready && finderWorks(products, demo); // with too few perfumes to ask about, help is a person
  return (
    <section className="askcard" aria-labelledby="ask-h">
      <div className="ask-in">
        <div className="ask-copy">
          <h2 id="ask-h"><span className="ital">Not sure what suits you?</span>{finder ? "Find your scent" : "Just ask us"}</h2>
          <p>{finder
            ? "Answer three quick questions and we’ll suggest perfumes from the shop, or tell us on WhatsApp and we’ll help you choose."
            : "Tell us a scent you already love, or who it is for. We know attar and oud well, and we will help you choose."}</p>
        </div>
        <div className="ask-acts">
          {finder && <button type="button" className="cbtn cbtn--lg" onClick={openFinder}>Answer 3 questions <Icon name="arrow" size={18} /></button>}
          <a className={finder ? "ghost ask-wa" : "ask-btn"} href={askUrl()} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={20} />Ask us on WhatsApp</a>
        </div>
      </div>
    </section>
  );
}

/* ---------------- sections the owner can switch off ---------------- */
function TrustStrip() {
  const { settings } = useStore();
  return (
    <section className="trust" aria-label="Our promises">
      <ul>{trust(settings.checkout?.standard?.freeOver ?? 999).map((t) => <li key={t.title}><Icon name={t.icon} size={24} /><span><b>{t.title}</b> {t.sub}</span></li>)}</ul>
    </section>
  );
}

/** Where each Notes card leads on the shelf, and which perfumes it counts. A card leads nowhere when the shelf has none. */
const NOTE_LINKS = {
  Perfume: { href: "#shop?q=perfume", label: "See perfumes", has: (p) => ["men", "women", "unisex"].includes(p.category) },
  Attar: { href: "#shop?type=attar", label: "See attars", has: (p) => p.category === "attar" },
  Oud: { href: "#shop?q=oud", label: "See oud", has: (p) => /\boud\b/i.test([p.name, ...p.notes.Top, ...p.notes.Heart, ...p.notes.Base].join(" ")) },
};

function Notes() {
  const { products, demo, ready, openFinder } = useStore();
  const finder = ready && finderWorks(products, demo);
  return (
    <section className="notes" id="notes" aria-labelledby="notes-h">
      <div className="notes-in">
        <h2 id="notes-h"><span className="it">{NOTES.title[0]}</span><span className="big2">{NOTES.title[1]}</span></h2>
        <ol>
          {NOTES.moments.map((m) => {
            const go = NOTE_LINKS[m.title], n = go && ready ? products.filter(go.has).length : 0;
            return (
              <li key={m.title} className={n ? "has-go" : undefined}>
                <span className="tier">{m.tier}</span><h3>{m.title}</h3><p>{m.notes && <><b>{m.notes}.</b> </>}{m.text}</p>
                {n > 0 && <a className="note-go" href={go.href}>{go.label} <span className="note-n">{n}</span><Icon name="arrow" size={16} /></a>}
              </li>
            );
          })}
        </ol>
        {finder
          ? <button type="button" className="ghost" onClick={openFinder}>Find yours in 3 questions</button>
          : <a className="ghost" href="#shop">Find yours</a>}
      </div>
    </section>
  );
}

function House() {
  return (
    <section className="house" id="about" aria-labelledby="house-h">
      <div className="house-in">
        <div className="house-art"><img src="/art/house.webp" alt="" width="1067" height="800" loading="lazy" decoding="async" /></div>
        <div className="house-copy">
          <h2 id="house-h"><span className="it">{HOUSE.title[0]}</span><span className="big2">{HOUSE.title[1]}</span></h2>
          <p>{HOUSE.text}</p>
          <dl>{HOUSE.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </div>
    </section>
  );
}

function Newsletter() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr("");
    try {
      const res = await fetch(`${API}/api/subscribe`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) setDone(true);
      else setErr(res.status < 500 && data.error ? data.error : "We couldn’t save your email. Please try again in a few minutes.");
    } catch { setErr("We couldn’t save your email. Check your connection and try again."); } finally { setBusy(false); }
  };
  return (
    <section className="news" aria-labelledby="news-h">
      <div className="news-in">
        <h2 id="news-h"><span className="it">Be the first to know about</span><span className="big2">New arrivals and offers</span></h2>
        {done ? <p className="news-done" role="status"><Icon name="check" size={20} />Thank you. You’re on the list.</p> : (
          <form className="news-form" onSubmit={submit} noValidate={false}>
            <label className="news-lbl" htmlFor="nl-email">Your email address</label>
            <input id="nl-email" type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)}
              autoComplete="email" maxLength={254} aria-invalid={Boolean(err)} aria-describedby={err ? "nl-error" : undefined} />
            <button type="submit" className="cbtn" disabled={busy}>{busy ? "Subscribing…" : "Subscribe"}</button>
            {err && <p className="err" id="nl-error" role="alert">{err}</p>}
          </form>
        )}
      </div>
    </section>
  );
}
