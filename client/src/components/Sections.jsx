import { useState } from "react";
import { Icon } from "./Icons.jsx";
import { Logo } from "./Logo.jsx";
import { ProductArt } from "./ProductArt.jsx";
import { Showcase, showcaseItems } from "./Showcase.jsx";
import { useBuy } from "./useBuy.js";
import { useTilt } from "./motion.js";
import { TRUST, navFor, NOTES, HOUSE, inr, WHATSAPP_NUMBER } from "../data/dummy.js";

const API = import.meta.env.VITE_API_URL || "";
const ASK_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello Pathan Perfumes, please help me choose a scent. I like ")}`;

/** The lit room: headline in the arch, then the showcase and the "ask us" card overlapping its lower edge. */
export function Hero({ slides = [], sections, onAdd }) {
  const items = showcaseItems(slides, sections);
  return (
    <section className={`room${items.length ? "" : " room--bare"}`}>
      <picture className="room-bg">
        <source media="(max-width: 760px)" srcSet="/art/room-tall.webp" width="1080" height="1440" />
        <img src="/art/room.webp" alt="" width="1920" height="1200" fetchpriority="high" />
      </picture>
      <div className="wrap room-grid">
        <div className="room-copy">
          <h1><small>Fragrance that</small>stays with you</h1>
          <p>Perfume, attar and oud for every day, at prices that make sense.</p>
          <a className="btn btn-glass" href="#shop">See all perfumes</a>
        </div>
        {items.length > 0 && <Showcase items={items} onAdd={onAdd} />}
        <aside className="card ask">
          <h2><small>Not sure what suits you?</small>Just ask us</h2>
          <p>Tell us a scent you already love, or who it is for. We know attar and oud well, and we will help you choose.</p>
          <a className="btn btn-outline" href={ASK_URL} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={18} /> Ask on WhatsApp</a>
        </aside>
      </div>
    </section>
  );
}

export function TrustStrip() {
  return (
    <section className="trust" aria-label="Our promises">
      <ul className="wrap trust-grid">
        {TRUST.map((t) => (
          <li key={t.title}><Icon name={t.icon} size={24} /><span><b>{t.title}</b> {t.sub}</span></li>
        ))}
      </ul>
    </section>
  );
}

export function ProductCard({ p, onAdd, tone, i = 0 }) {
  const b = useBuy(p, onAdd);
  const tilt = useTilt();
  return (
    <article className="product" id={p.slug} {...tilt.handlers}>
      <div ref={tilt.ref} className={`product-img product-img--${tone}`} data-reveal style={{ "--i": i % 4 }}><ProductArt p={p} tone={tone} /></div>
      <div className="product-info">
        <h3>{p.name}</h3>
        <p className="product-brand">{p.brand}</p>
        {p.notes && <p className="product-notes">{p.notes}</p>}
        {b.sizes}
        <div className="product-buy">
          <p className="product-price">{inr(b.price)}{b.single && <span> {b.single} ml</span>}</p>
          <button type="button" className="btn btn-dark" onClick={b.add} disabled={b.soldOut} aria-label={`${b.label}: ${p.name}`}>{b.label}</button>
        </div>
      </div>
    </article>
  );
}

/** Every section the admin has created, in order, each with its perfumes. */
export function Shop({ sections, onAdd }) {
  if (!sections.length) {
    return <section className="shelf" id="shop"><div className="wrap"><p className="shop-empty">Our collection is being updated. Please check back soon.</p></div></section>;
  }
  return (
    <div id="shop">
      {sections.length > 1 && (
        <nav className="wrap shelf-nav" aria-label="Collections">
          {sections.map((s) => <a key={s.id} href={`#shop-${s.slug}`}>{s.name}</a>)}
        </nav>
      )}
      {sections.map((s) => (
        <section className="shelf" id={`shop-${s.slug}`} key={s.id} aria-labelledby={`h-${s.slug}`}>
          <div className="wrap">
            <h2 id={`h-${s.slug}`} data-reveal>{s.name}</h2>
            <div className={`product-grid${s.products.length < 3 ? ` is-few few-${s.products.length}` : ""}`}>
              {s.products.map((p, i) => <ProductCard key={p.id} p={p} i={i} onAdd={onAdd} tone={s.products.length > 1 && [0, 3].includes(i % 4) ? "light" : "dark"} />)}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

/** "Three moments": how a fragrance opens, settles and stays. Wording lives in data/dummy.js. */
export function Notes() {
  return (
    <section className="notes" id="notes" aria-labelledby="notes-title">
      <div className="wrap notes-inner">
        <div className="card notes-head" data-reveal>
          <h2 id="notes-title"><small>{NOTES.title[0]}</small>{NOTES.title[1]}</h2>
          <a className="btn btn-outline" href="#shop">Find yours</a>
        </div>
        <ol className="card card--silk notes-list" data-reveal style={{ "--i": 2 }}>
          {NOTES.moments.map((m) => (
            <li key={m.title}><h3>{m.title}</h3><p><b>{m.notes.replace(" · ", ", ")}.</b> {m.text}</p></li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function House() {
  return (
    <section className="house" id="about">
      <div className="wrap house-inner">
        <div className="house-art" data-reveal><img src="/art/house.webp" alt="" width="1067" height="800" loading="lazy" decoding="async" /></div>
        <div className="card house-copy" data-reveal style={{ "--i": 2 }}>
          <h2><small>{HOUSE.title[0]}</small>{HOUSE.title.slice(1).join(" ")}</h2>
          <p>{HOUSE.text}</p>
          <dl className="house-specs">
            {HOUSE.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>
      </div>
    </section>
  );
}

export function Newsletter() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr("");
    try {
      const res = await fetch(`${API}/api/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) setDone(true);
      else setErr(res.status < 500 && data.error ? data.error : "We couldn’t save your email. Please try again in a few minutes.");
    } catch {
      setErr("We couldn’t save your email. Check your connection and try again.");
    } finally { setBusy(false); }
  };
  return (
    <section className="news">
      <div className="wrap news-inner">
        <div className="news-copy" data-reveal>
          <h2><small>Be the first to know about</small>New arrivals and offers</h2>
        </div>
        {done ? (
          <p className="news-done" role="status">Thank you. You’re on the list.</p>
        ) : (
          <form className="news-form" onSubmit={submit}>
            <label className="sr" htmlFor="nl-email">Email address</label>
            <input id="nl-email" type="email" required placeholder="Your email address" value={email}
              onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254}
              aria-invalid={Boolean(err)} aria-describedby={err ? "nl-error" : undefined} />
            <button type="submit" className="btn btn-dark" aria-disabled={busy}>{busy ? "Subscribing…" : "Subscribe"}</button>
            {err && <p className="news-error" id="nl-error" role="alert">{err}</p>}
          </form>
        )}
      </div>
    </section>
  );
}

export function Footer({ shown }) {
  const NAV = navFor(shown);
  return (
    <footer className="footer" id="contact">
      <div className="wrap footer-inner">
        <Logo className="logo--footer" />
        <nav className="footer-nav" aria-label="Footer">
          {NAV.map((n) => <a key={n.label} href={n.href}>{n.label}</a>)}
        </nav>
        <div className="social">
          <a href={`https://www.instagram.com/pathan_perfumes`} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><Icon name="instagram" size={19} /></a>
          <a href={`https://www.facebook.com/share/1EGk9p39KA/?mibextid=wwXIfr`} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Icon name="facebook" size={19} /></a>
          <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=Hello%20Pathan%20Perfumes`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
            <Icon name="whatsapp" size={19} />
          </a>
        </div>
      </div>
      <div className="wrap footer-base">
        <p>© {new Date().getFullYear()} PATHAN PERFUMES. ALL RIGHTS RESERVED.</p>
      </div>
    </footer>
  );
}
