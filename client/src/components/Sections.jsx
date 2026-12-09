import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons.jsx";
import { Bottle } from "./Art.jsx";
import { GlassBottle, HouseArt } from "./AureliaArt.jsx";
import { Logo } from "./Header.jsx";
import { TRUST, NAV, NOTES, HOUSE, inr, WHATSAPP_NUMBER } from "../data/dummy.js";
import { imgUrl } from "../lib/media.js";

const SHARDS = [
  { x: "13%", y: "9%", s: 38, r: "16deg", d: "0s" },
  { x: "56%", y: "2%", s: 26, r: "38deg", d: "-2s" },
  { x: "82%", y: "20%", s: 34, r: "-12deg", d: "-4s" },
  { x: "88%", y: "58%", s: 46, r: "14deg", d: "-1s" },
  { x: "6%", y: "70%", s: 30, r: "-24deg", d: "-3s" },
  { x: "24%", y: "92%", s: 40, r: "8deg", d: "-5s" },
  { x: "60%", y: "92%", s: 24, r: "30deg", d: "-6s" },
];

/** The default banner. Shown when the admin has not added any hero slides, or while the API cannot be reached. */
function StaticHero({ featured }) {
  return (
    <section className="hero hero--static">
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <p className="eyebrow rise" style={{ "--i": 0 }}>Fine fragrance &amp; attar · 2026</p>
          <h1 className="rise" style={{ "--i": 1 }}>Where light <em className="line2">meets <i>mystery.</i></em></h1>
          <p className="hero-sub rise" style={{ "--i": 2 }}>A quiet tension of black tea, smoked rose and amber—captured in glass, composed to linger.</p>
          <div className="hero-cta rise" style={{ "--i": 3 }}>
            <a className="btn btn-dark" href="#shop">Discover the collection <Icon name="arrow" size={15} /></a>
            {featured != null && <span className="hero-price">From {inr(featured)}</span>}
          </div>
        </div>
        <div className="hero-scene rise" style={{ "--i": 2 }} aria-hidden="false">
          <i className="ring ring--a" /><i className="ring ring--b" /><i className="ring ring--c" />
          <GlassBottle className="hero-bottle" />
          <i className="floor" />
          {SHARDS.map((h, k) => <i key={k} className="shard" style={{ "--x": h.x, "--y": h.y, "--s": `${h.s}px`, "--r": h.r, "--d": h.d }} />)}
        </div>
        <p className="hero-foot hero-foot--l"><span>Scroll to unfold</span><i /></p>
        <p className="hero-foot hero-foot--r">No. 01 / Olfactive studies</p>
      </div>
    </section>
  );
}

const SLIDE_MS = 6000;

function HeroSlide({ s, active }) {
  const link = s.ctaLink || "#shop";
  const external = /^https?:/i.test(link);
  const label = s.ctaLabel || (s.product ? "Shop now" : "Explore collection");
  return (
    <div className={`hs hs--${s.kind}${s.image ? "" : " hs--noimg"}${active ? " is-active" : ""}`} aria-hidden={!active} role="group" aria-roledescription="slide">
      <div className="wrap hs-inner">
        <div className="hs-copy">
          {s.badge && <span className="hs-badge">{s.badge}</span>}
          {s.eyebrow && <p className="kicker">{s.eyebrow}</p>}
          <h2>{s.title}</h2>
          {s.subtitle && <p className="hero-sub">{s.subtitle}</p>}
          {s.product && s.product.price != null && <p className="hs-product">{s.product.name} <span>· from {inr(s.product.price)}</span></p>}
          <a className="btn btn-dark" href={link} tabIndex={active ? 0 : -1} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {label} <Icon name="arrow" size={14} />
          </a>
        </div>
        {s.image && <div className="hs-media"><img src={imgUrl(s.image)} alt={s.product?.name || s.title} loading={active ? "eager" : "lazy"} /></div>}
      </div>
    </div>
  );
}

/** Rotating banner managed from the admin panel (offers, premium perfumes, anything else). */
function HeroCarousel({ slides }) {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const touch = useRef(null);
  const n = slides.length;
  const at = Math.min(i, n - 1); // the admin may have removed slides since this one was shown
  const go = (to) => setI(((to % n) + n) % n);

  useEffect(() => {
    if (n < 2 || hold || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((c) => (c + 1) % n), SLIDE_MS);
    return () => clearInterval(t);
  }, [n, hold, at]);

  const onKey = (e) => {
    if (e.key === "ArrowRight") go(at + 1);
    else if (e.key === "ArrowLeft") go(at - 1);
  };
  const onTouchEnd = (e) => {
    const dx = e.changedTouches[0].clientX - touch.current;
    if (Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1));
    touch.current = null;
  };

  return (
    <section className="hero hero--slides" aria-roledescription="carousel" aria-label="Featured offers and perfumes" tabIndex={n > 1 ? 0 : undefined}
      onKeyDown={onKey} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }} onTouchEnd={onTouchEnd}>
      <div className="hs-track" aria-live={hold ? "polite" : "off"}>
        {slides.map((s, k) => <HeroSlide key={s.id} s={s} active={k === at} />)}
      </div>
      {n > 1 && (
        <>
          <button type="button" className="hs-arrow hs-prev" onClick={() => go(at - 1)} aria-label="Previous slide"><Icon name="arrow" size={20} /></button>
          <button type="button" className="hs-arrow hs-next" onClick={() => go(at + 1)} aria-label="Next slide"><Icon name="arrow" size={20} /></button>
          <div className="hs-dots">
            {slides.map((s, k) => (
              <button key={s.id} type="button" className={k === at ? "on" : ""} onClick={() => go(k)} aria-label={`Show slide ${k + 1} of ${n}`} aria-current={k === at} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function Hero({ slides = [], featured }) {
  return slides.length ? <HeroCarousel slides={slides} /> : <StaticHero featured={featured} />;
}

/** "Three moments" - the structure of the fragrance. Wording lives in data/dummy.js. */
export function Notes() {
  return (
    <section className="notes" id="notes" aria-labelledby="notes-title">
      <div className="wrap">
        <div className="notes-head">
          <p className="eyebrow">{NOTES.eyebrow}</p>
          <h2 id="notes-title">{NOTES.title[0]}<br />{NOTES.title[1]}</h2>
        </div>
        <ol className="notes-grid">
          {NOTES.moments.map((m, i) => (
            <li key={m.title}>
              <span className="notes-no">0{i + 1}</span>
              <h3>{m.title}</h3>
              <p className="notes-list">{m.notes}</p>
              <p>{m.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function TrustStrip() {
  return (
    <section className="trust" aria-label="Our promises">
      <ul className="wrap trust-grid">
        {TRUST.map((t) => (
          <li key={t.title}>
            <Icon name={t.icon} size={28} />
            <span><b>{t.title}</b><small>{t.sub}</small></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Stars({ value }) {
  return (
    <span className="stars" aria-label={`Rated ${value} out of 5`}>
      {"★★★★★".split("").map((s, i) => <i key={i} className={i < Math.round(value) ? "on" : ""}>{s}</i>)}
    </span>
  );
}

export function ProductCard({ p, onAdd }) {
  const [added, setAdded] = useState(false);
  const vs = p.variants || [];
  const [vid, setVid] = useState(() => (vs.find((x) => x.stock > 0) || vs[0])?.id);
  const v = vs.find((x) => x.id === vid);
  const soldOut = vs.length > 0 && (!vs.some((x) => x.stock > 0) || (v && v.stock < 1));
  const add = () => {
    onAdd(p, v || null);
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  };
  return (
    <article className="product">
      <a className="product-img" href={`#${p.slug}`} aria-label={p.name}>
        {p.image ? <img src={p.image} alt={p.name} loading="lazy" /> : <Bottle {...p.art} />}
      </a>
      <h3>{p.name}</h3>
      <p className="product-brand">{p.brand}</p>
      {p.rating && <p className="product-rate"><Stars value={p.rating} /> <span>{p.rating} ({p.reviews})</span></p>}
      {vs.length > 1 && (
        <select className="product-size" aria-label={`Size for ${p.name}`} value={vid} onChange={(e) => setVid(e.target.value)}>
          {vs.map((x) => <option key={x.id} value={x.id} disabled={x.stock < 1}>{x.sizeMl} ml{x.stock < 1 ? " (sold out)" : ""}</option>)}
        </select>
      )}
      <p className="product-price">{inr(v ? v.price : p.price)}{vs.length === 1 && <small> · {v.sizeMl} ml</small>}</p>
      <button type="button" className="btn btn-outline" onClick={add} disabled={soldOut}>
        {soldOut ? "Sold out" : added ? "Added ✓" : "Add to cart"}
      </button>
    </article>
  );
}

/** Every section the admin has created, in order, each with its perfumes. */
export function Shop({ sections, onAdd }) {
  if (!sections.length) {
    return (
      <section className="best" id="shop">
        <div className="wrap"><p className="shop-empty">Our collection is being updated. Please check back soon.</p></div>
      </section>
    );
  }
  return (
    <div id="shop">
      {sections.map((s, k) => (
        <section className="best" id={`shop-${s.slug}`} key={s.id} aria-label={s.name}>
          <div className="wrap">
            <header className="sec-head">
              <p className="eyebrow">The collection · {String(k + 1).padStart(2, "0")}</p>
              <h2>{s.name}</h2>
            </header>
            <div className="product-grid">
              {s.products.map((p) => <ProductCard key={p.id} p={p} onAdd={onAdd} />)}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

export function House() {
  return (
    <section className="house" id="about">
      <div className="house-art"><HouseArt className="house-svg" /><p className="house-cap">{HOUSE.caption}</p></div>
      <div className="house-copy">
        <p className="eyebrow">{HOUSE.eyebrow}</p>
        <h2>{HOUSE.title.map((t, i) => <span key={i}>{t}</span>)}</h2>
        <p className="house-text">{HOUSE.text}</p>
        <dl className="house-specs">
          {HOUSE.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <a className="link-arrow" href="#shop">Explore the collection <Icon name="arrow" size={14} /></a>
      </div>
    </section>
  );
}

export function Newsletter() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    if (!email) return;
    // TODO: POST to /api/subscribe once the backend route exists
    setDone(true);
  };
  return (
    <section className="news">
      <div className="wrap news-inner">
        <div>
          <p className="eyebrow">Stay in touch</p>
          <h2>Be the first to know about new arrivals and exclusive offers.</h2>
        </div>
        {done ? (
          <p className="news-done" role="status">Thank you. You’re on the list.</p>
        ) : (
          <form className="news-form" onSubmit={submit}>
            <label className="sr" htmlFor="nl-email">Email address</label>
            <input id="nl-email" type="email" required placeholder="Your email address" value={email}
              onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <button type="submit" className="btn btn-dark">Subscribe</button>
          </form>
        )}
      </div>
    </section>
  );
}

export function Footer() {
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
        <p><a href="#privacy">PRIVACY POLICY</a><a href="#terms">TERMS OF SERVICE</a></p>
      </div>
    </footer>
  );
}
