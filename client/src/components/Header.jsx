import { useEffect, useState } from "react";
import { Icon, Monogram } from "./Icons.jsx";
import { NAV_LEFT, NAV_RIGHT } from "../data/dummy.js";
import { useAuth } from "../auth/AuthContext.jsx";

export function Logo() {
  return (
    <a className="logo" href="/" aria-label="Pathan Perfumes home">
      <Monogram />
      <span>PATHAN PERFUMES</span>
    </a>
  );
}

export default function Header({ cartCount, shippingMin, onCart }) {
  const [open, setOpen] = useState(false);
  const { user, open: openAuth } = useAuth();
  const accountLabel = user ? user.name.split(" ")[0] : "Account";

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);

  return (
    <header className="site-header">
      <div className="topbar">
        <div className="wrap topbar-inner">
          <span className="topbar-spacer" aria-hidden="true" />
          <p className="topbar-msg"><i /> Free shipping on orders over ₹{shippingMin} <i /></p>
          <nav className="topbar-tools" aria-label="Account and cart">
            <button type="button">Search <Icon name="search" size={13} /></button>
            <button type="button" onClick={() => openAuth()}>{accountLabel} <Icon name="user" size={13} /></button>
            <button type="button" onClick={onCart}>Cart ({cartCount}) <Icon name="bag" size={13} /></button>
          </nav>
        </div>
      </div>

      <div className="navbar">
        <div className="wrap navbar-inner">
          <button className="icon-btn menu-btn" type="button" aria-label="Open menu" aria-expanded={open}
            onClick={() => setOpen(true)}><Icon name="menu" size={24} /></button>

          <nav className="nav nav-left" aria-label="Primary">
            {NAV_LEFT.map((n, i) => (
              <a key={n} href={`#${n.toLowerCase()}`}>{n}{i === 0 && <Icon name="chevron" size={12} />}</a>
            ))}
          </nav>

          <Logo />

          <nav className="nav nav-right" aria-label="Secondary">
            {NAV_RIGHT.map((n) => <a key={n} href={`#${n.toLowerCase()}`}>{n}</a>)}
          </nav>

          <div className="mobile-tools">
            <button className="icon-btn" type="button" aria-label="Search"><Icon name="search" size={21} /></button>
            <button className="icon-btn cart-btn" type="button" onClick={onCart} aria-label={`Cart, ${cartCount} items`}>
              <Icon name="bag" size={22} />
              {cartCount > 0 && <b>{cartCount}</b>}
            </button>
          </div>
        </div>
      </div>

      <div className={`drawer ${open ? "is-open" : ""}`} aria-hidden={!open}>
        <div className="drawer-scrim" onClick={() => setOpen(false)} />
        <aside className="drawer-panel" role="dialog" aria-label="Menu">
          <div className="drawer-head">
            <Logo />
            <button className="icon-btn" type="button" aria-label="Close menu" onClick={() => setOpen(false)}>
              <Icon name="close" size={22} />
            </button>
          </div>
          <nav className="drawer-nav">
            {[...NAV_LEFT, ...NAV_RIGHT].map((n) => (
              <a key={n} href={`#${n.toLowerCase()}`} onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>{n}</a>
            ))}
          </nav>
          <div className="drawer-foot">
            <a href="#account" tabIndex={open ? 0 : -1} onClick={(e) => { e.preventDefault(); setOpen(false); openAuth(); }}><Icon name="user" size={16} /> {accountLabel}</a>
            <a href="#cart" tabIndex={open ? 0 : -1} onClick={(e) => { e.preventDefault(); setOpen(false); onCart(); }}><Icon name="bag" size={16} /> Cart ({cartCount})</a>
          </div>
        </aside>
      </div>
    </header>
  );
}
