import { useEffect, useState } from "react";
import { Icon } from "./Icons.jsx";
import { NAV } from "../data/dummy.js";
import { useAuth } from "../auth/AuthContext.jsx";

export function Logo({ className = "" }) {
  return (
    <a className={`logo ${className}`} href="#" aria-label="Pathan Perfumes home">
      PATHAN PERFUMES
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
        <p className="topbar-msg">Complimentary shipping on orders over ₹{shippingMin}</p>
      </div>

      <div className="navbar">
        <div className="wrap navbar-inner">
          <button className="icon-btn menu-btn" type="button" aria-label="Open menu" aria-expanded={open}
            onClick={() => setOpen(true)}><Icon name="menu" size={24} /></button>

          <Logo />

          <nav className="nav" aria-label="Primary">
            {NAV.map((n) => <a key={n.label} href={n.href}>{n.label}</a>)}
          </nav>

          <div className="tools">
            <button type="button" className="tool" aria-label="Account" onClick={() => openAuth()}>
              <Icon name="user" size={17} /><span>{accountLabel}</span>
            </button>
            <button type="button" className="tool cart-btn" onClick={onCart} aria-label={`Bag, ${cartCount} items`}>
              <Icon name="bag" size={17} /><span>Bag ({cartCount})</span>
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
            {NAV.map((n) => (
              <a key={n.label} href={n.href} onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>{n.label}</a>
            ))}
          </nav>
          <div className="drawer-foot">
            <a href="#account" tabIndex={open ? 0 : -1} onClick={(e) => { e.preventDefault(); setOpen(false); openAuth(); }}><Icon name="user" size={16} /> {accountLabel}</a>
            <a href="#cart" tabIndex={open ? 0 : -1} onClick={(e) => { e.preventDefault(); setOpen(false); onCart(); }}><Icon name="bag" size={16} /> Bag ({cartCount})</a>
          </div>
        </aside>
      </div>
    </header>
  );
}
