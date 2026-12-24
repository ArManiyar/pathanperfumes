import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons.jsx";
import { Brand, Mark, UrduName } from "./Logo.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { useStore } from "../store/Store.jsx";
import { WHATSAPP_NUMBER } from "../lib/catalog.js";
import { LEGAL_PAGES } from "../pages/Legal.jsx";

const firstName = (n) => (n || "").trim().split(/\s+/)[0];

const ACCOUNT_PAGES = ["account", "orders", "saved", "points"];
/** Signs out, leaves the account pages for the home page and says so, from wherever it is pressed. */
export function useSignOut() {
  const { signOut } = useAuth();
  const { toast } = useStore();
  const done = () => { signOut(); toast("You are signed out. See you soon."); };
  return () => {
    // On an account page, leave it first: signing out while it still shows would send the visitor to the sign-in form.
    if (!ACCOUNT_PAGES.includes(window.location.hash.replace(/^#/, ""))) return done();
    window.addEventListener("hashchange", done, { once: true });
    window.location.hash = "";
  };
}

/** The signed-in name in the header opens a short menu: where your things are, and Sign out set apart at the end. */
function AccountMenu({ user, page }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null), btn = useRef(null), byKey = useRef(false);
  const signOut = useSignOut();
  const { settings } = useStore();
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", key);
    if (byKey.current) box.current?.querySelector(".am-list a")?.focus(); // keyboard users land in the menu; a click leaves focus on the name
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]);
  useEffect(() => setOpen(false), [page]);
  const name = firstName(user.name);
  return (
    <div className="am" ref={box} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <button type="button" ref={btn} className={`am-btn${ACCOUNT_PAGES.includes(page) ? " cur" : ""}`} aria-expanded={open} aria-controls="am-list" onClick={(e) => { byKey.current = e.detail === 0; setOpen((o) => !o); }}>
        <span className="avatar" aria-hidden="true">{name[0]?.toUpperCase() || "P"}</span>{name || "Account"}<Icon name="chevron" size={16} />
      </button>
      {open && (
        <div className="am-pop" id="am-list">
          <p className="am-who"><b>{user.name}</b>{(user.email || user.phone) && <span>{user.email || user.phone}</span>}</p>
          <ul className="am-list">
            <li><a href="#account" onClick={() => setOpen(false)}><Icon name="user" size={18} />Your account</a></li>
            <li><a href="#orders" onClick={() => setOpen(false)}><Icon name="bag" size={18} />Your orders</a></li>
            {settings.points && <li><a href="#points" onClick={() => setOpen(false)}><Icon name="drop" size={18} />Your points</a></li>}
            <li><a href="#saved" onClick={() => setOpen(false)}><Icon name="heart" size={18} />Saved perfumes</a></li>
            {user.role === "admin" && <li><a href="#admin" onClick={() => setOpen(false)}><Icon name="grid" size={18} />Admin panel</a></li>}
          </ul>
          <button type="button" className="am-out" onClick={() => { setOpen(false); signOut(); }}><Icon name="exit" size={18} />Sign out</button>
        </div>
      )}
    </div>
  );
}

/** The menu, without links to sections the owner has switched off. */
export function useNav() {
  const { settings } = useStore();
  const s = settings.sections || {};
  return [
    { label: "Shop", href: "#shop" },
    s.notes !== false && { label: "Notes", href: "#notes" },
    s.house !== false && { label: "The House", href: "#about" },
    { label: "Contact", href: "#contact" },
  ].filter(Boolean);
}

/** The owner's one-line message above the header (Store design > Announcement bar). */
export function Announcement() {
  const { settings } = useStore();
  const a = settings.announce;
  if (!a?.text) return null;
  const away = /^https?:/i.test(a.link || "") ? { target: "_blank", rel: "noopener noreferrer" } : {};
  return <div className="ann">{a.link ? <a href={a.link} {...away}>{a.text}</a> : <span>{a.text}</span>}</div>;
}

/** On the home page, the section the visitor is reading (#shop, #notes, …); null over the hero and the parts in between. */
function useHere(nav, on) {
  const [here, setHere] = useState(null);
  const ids = nav.map((n) => n.href.slice(1)).join(" ");
  useEffect(() => {
    if (!on) { setHere(null); return undefined; }
    let raf = 0;
    const look = () => {
      raf = 0;
      const line = window.innerHeight * 0.35; // a section counts once it reaches a third of the way down the screen
      let found = null;
      for (const id of ids.split(" ")) {
        const r = document.getElementById(id)?.getBoundingClientRect();
        if (r && r.top <= line && r.bottom > line) found = `#${id}`;
      }
      setHere(found);
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(look); };
    look();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    const t = setInterval(queue, 1500); // sections appear as the shop loads
    return () => { window.removeEventListener("scroll", queue); window.removeEventListener("resize", queue); clearInterval(t); cancelAnimationFrame(raf); };
  }, [ids, on]);
  return here;
}

export function Header({ page }) {
  const nav = useNav();
  const here = useHere(nav, page === "home");
  const { user } = useAuth();
  const { count, openBag } = useStore();
  return (
    <header className="hdr">
      <div className="hin">
        <Brand />
        <nav className="nav" aria-label="Main">
          {nav.map((n) => <a key={n.href} href={n.href} className={n.href === here ? "cur" : undefined} aria-current={n.href === here ? "location" : undefined}>{n.label}</a>)}
        </nav>
        <div className="hr">
          {user ? <AccountMenu user={user} page={page} /> : <a href="#signin"><Icon name="user" size={22} />Sign in</a>}
          <button type="button" data-bag onClick={openBag} aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`}>
            <Icon name="bag" size={22} />Bag {count > 0 && <span className="bag-count" key={count}>{count}</span>}
          </button>
        </div>
      </div>
    </header>
  );
}

/** Phones: the four things people do, always under the thumb. Hidden at checkout so nothing sits over the pay button. */
export function MobileTabs({ page }) {
  const { count, openBag } = useStore();
  const { user } = useAuth();
  if (page === "checkout") return null;
  return (
    <nav className="mtab" aria-label="Quick links">
      <a className={`t-home${page === "home" ? " on" : ""}`} href="#" onClick={() => window.scrollTo({ top: 0 })}><Icon name="home" size={22} />Home</a>
      <a className="t-shop" href="#shop"><Icon name="flask" size={22} />Shop</a>
      <button type="button" data-bag onClick={openBag} aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`}><Icon name="bag" size={22} />Bag{count > 0 && <span className="bag-count" key={count}>{count}</span>}</button>
      <a className={`t-acct${[...ACCOUNT_PAGES, "signin", "signup", "forgot", "verify"].includes(page) ? " on" : ""}`} href={user ? "#account" : "#signin"}><Icon name="user" size={22} />Account</a>
    </nav>
  );
}

const spaced = (d) => (d.length === 12 && d.startsWith("91") ? `+91 ${d.slice(2, 7)} ${d.slice(7)}` : `+${d}`);

/** How to reach the shop: the WhatsApp number always, and the owner's phone, email, address and hours once they are set (Admin › Business & policies). */
function Reach({ b }) {
  const phone = (b?.phone || "").trim(), email = (b?.email || "").trim(), address = (b?.address || "").trim(), hours = (b?.hours || "").trim();
  const callDigits = (phone || `+${WHATSAPP_NUMBER}`).replace(/[^\d+]/g, "");
  return (
    <div className="fo-reach">
      <b>Reach us</b>
      <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=Hello%20Pathan%20Perfumes`} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={18} /><span>WhatsApp <span className="fo-num"></span></span></a>
      <a href={`tel:${callDigits}`}><Icon name="phone" size={18} /><span>Call <span className="fo-num">{phone}</span></span></a>
      {email && <a href={`mailto:${email}`}><Icon name="mail" size={18} /><span className="fo-mail">{email}</span></a>}
      {hours && <p className="fo-line"><Icon name="clock" size={18} /><span>{hours}</span></p>}
      {address && <address className="fo-line"><Icon name="pin" size={18} /><span>{address}</span></address>}
    </div>
  );
}

export function Footer() {
  const nav = useNav();
  const signOut = useSignOut();
  const { user } = useAuth();
  const { settings } = useStore();
  return (
    <footer className="ftr" id="contact">
      <div className="fo">
        <div className="fo-brand">
          <span className="fb"><Mark className="fb-mark" />Pathan Perfumes</span>
          <UrduName className="fo-urdu" />
          <span>Perfume, attar and oud for every day, at prices that make sense.</span>
        </div>
        <nav aria-label="Footer">
          {nav.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
          <a href={user ? "#account" : "#signin"}>{user ? "Your account" : "Sign in"}</a>
          {user && <button type="button" className="fo-out" onClick={signOut}>Sign out</button>}
        </nav>
        {settings.legalReady && (
          <nav aria-label="Policies" className="fo-pol">
            <b>Policies</b>
            {Object.entries(LEGAL_PAGES).map(([k, t]) => <a key={k} href={`#${k}`}>{t}</a>)}
          </nav>
        )}
        <Reach b={settings.business} />
        <div className="fo-talk">
          <b>Follow us</b>
          <a href="https://www.instagram.com/pathan_perfumes" target="_blank" rel="noopener noreferrer"><Icon name="instagram" size={18} />Instagram</a>
          <a href="https://www.facebook.com/share/1EGk9p39KA/?mibextid=wwXIfr" target="_blank" rel="noopener noreferrer"><Icon name="facebook" size={18} />Facebook</a>
        </div>
      </div>
      <p className="fo-base">© {new Date().getFullYear()} Pathan Perfumes. All rights reserved.</p>
    </footer>
  );
}
