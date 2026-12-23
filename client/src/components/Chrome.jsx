import { Icon } from "./Icons.jsx";
import { Brand, Mark, UrduName } from "./Logo.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { useStore } from "../store/Store.jsx";
import { WHATSAPP_NUMBER } from "../lib/catalog.js";
import { LEGAL_PAGES } from "../pages/Legal.jsx";

const firstName = (n) => (n || "").trim().split(/\s+/)[0];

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

export function Header({ page }) {
  const nav = useNav();
  const { user } = useAuth();
  const { count, openBag } = useStore();
  return (
    <header className="hdr">
      <div className="hin">
        <Brand />
        <nav className="nav" aria-label="Main">
          {nav.map((n) => <a key={n.href} href={n.href} className={n.href === "#shop" && page === "home" ? "cur" : undefined}>{n.label}</a>)}
        </nav>
        <div className="hr">
          {user?.role === "admin" && <a href="#admin" className="hadmin"><Icon name="grid" size={18} />Admin panel</a>}
          {user
            ? <a href="#account" className={page === "account" ? "cur" : undefined}><span className="avatar" aria-hidden="true">{firstName(user.name)[0]?.toUpperCase() || "P"}</span>{firstName(user.name)}</a>
            : <a href="#signin"><Icon name="user" size={22} />Sign in</a>}
          <button type="button" onClick={openBag} aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`}>
            <Icon name="bag" size={22} />Bag <span className="bag-count" key={count}>{count}</span>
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
      <button type="button" onClick={openBag} aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`}><Icon name="bag" size={22} />Bag<span className="bag-count" key={count}>{count}</span></button>
      <a className={`t-acct${["account", "orders", "signin", "signup", "forgot", "verify"].includes(page) ? " on" : ""}`} href={user ? "#account" : "#signin"}><Icon name="user" size={22} />Account</a>
    </nav>
  );
}

export function Footer() {
  const nav = useNav();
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
        </nav>
        {settings.legalReady && (
          <nav aria-label="Policies" className="fo-pol">
            <b>Policies</b>
            {Object.entries(LEGAL_PAGES).map(([k, t]) => <a key={k} href={`#${k}`}>{t}</a>)}
          </nav>
        )}
        <div className="fo-talk">
          <b>Talk to us</b>
          <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=Hello%20Pathan%20Perfumes`} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={18} />WhatsApp</a>
          <a href="https://www.instagram.com/pathan_perfumes" target="_blank" rel="noopener noreferrer"><Icon name="instagram" size={18} />Instagram</a>
          <a href="https://www.facebook.com/share/1EGk9p39KA/?mibextid=wwXIfr" target="_blank" rel="noopener noreferrer"><Icon name="facebook" size={18} />Facebook</a>
        </div>
      </div>
      <p className="fo-base">© {new Date().getFullYear()} Pathan Perfumes. All rights reserved.</p>
    </footer>
  );
}
