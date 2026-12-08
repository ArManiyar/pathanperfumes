import { useEffect, useState } from "react";
import { Icon } from "../components/Icons.jsx";
import { Bottle } from "../components/Art.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { inr, FREE_SHIPPING_MIN } from "../data/dummy.js";
import "./cart.css";

const API = import.meta.env.VITE_API_URL || "";
const readToken = () => { try { return localStorage.getItem("pp_token"); } catch { return null; } };

async function call(path, body, signedIn) {
  let res;
  try {
    res = await fetch(`${API}/api/orders${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(signedIn && { Authorization: `Bearer ${readToken()}` }) },
      body: JSON.stringify(body),
    });
  } catch { throw new Error("Cannot reach the server. Check your connection and try again."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong"), { code: data.code, status: res.status });
  return data;
}

const BLANK = { name: "", phone: "", line1: "", city: "", state: "", pincode: "" };

export default function CartDrawer({ open, onClose, cart, setCart }) {
  const { user, open: openAuth } = useAuth();
  const [view, setView] = useState("cart"); // cart | checkout | done
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState("");
  const [couponErr, setCouponErr] = useState("");
  const [quote, setQuote] = useState(null);
  const [quoteErr, setQuoteErr] = useState("");
  const [form, setForm] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [placed, setPlaced] = useState(null);

  const orderable = cart.length > 0 && cart.every((i) => i.variantId);
  const lines = cart.map((i) => ({ variantId: i.variantId, qty: i.qty }));
  const sig = JSON.stringify(lines);
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);

  // Server prices the cart (stock, coupon, shipping); the browser only shows what it returns.
  useEffect(() => {
    if (!open || !orderable) { setQuote(null); setQuoteErr(""); return; }
    let live = true;
    call("/quote", { items: lines, couponCode: applied || undefined })
      .then((q) => { if (live) { setQuote(q); setQuoteErr(""); } })
      .catch((e) => {
        if (!live) return;
        if (e.code === "COUPON") { setApplied(""); setCouponErr(e.message); } else { setQuote(null); setQuoteErr(e.message); }
      });
    return () => { live = false; };
  }, [open, orderable, sig, applied]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!open) { setView((v) => (v === "done" ? "cart" : v)); setErr(""); } }, [open]);
  useEffect(() => { if (user) setForm((f) => ({ ...f, name: f.name || user.name || "", phone: f.phone || user.phone || "" })); }, [user]);
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); };
  }, [open, onClose]);
  if (!open) return null;

  const setQty = (key, qty) =>
    setCart((c) => (qty < 1 ? c.filter((i) => i.key !== key) : c.map((i) => (i.key === key ? { ...i, qty: Math.min(qty, i.stock ?? 10, 10) } : i))));
  const field = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  const apply = async (e) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!c) return;
    setCouponErr("");
    try { setQuote(await call("/quote", { items: lines, couponCode: c })); setApplied(c); setCode(""); }
    catch (e2) { setCouponErr(e2.message); }
  };

  const place = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const order = await call("", { items: lines, couponCode: applied || undefined, address: form }, true);
      setPlaced(order); setCart([]); setApplied(""); setView("done");
    } catch (e2) {
      setErr(e2.status === 401 ? "Your session has ended. Please sign in again to place your order." : e2.message);
      if (e2.code === "OUT_OF_STOCK" || e2.code === "ITEM_UNAVAILABLE") setView("cart");
    } finally { setBusy(false); }
  };

  const total = quote ? quote.total : subtotal;
  const toFree = quote && quote.shipping > 0 ? FREE_SHIPPING_MIN - (quote.subtotal - quote.discount) : 0;
  const title = { cart: "Your cart", checkout: "Checkout", done: "Order placed" }[view];

  const Totals = () => (
    <dl className="cart-totals">
      <div><dt>Subtotal</dt><dd>{inr(quote ? quote.subtotal : subtotal)}</dd></div>
      {quote?.discount > 0 && <div><dt>Coupon {quote.couponCode}</dt><dd>−{inr(quote.discount)}</dd></div>}
      <div><dt>Shipping</dt><dd>{quote ? (quote.shipping ? inr(quote.shipping) : "Free") : "Calculated at checkout"}</dd></div>
      <div className="grand"><dt>Total</dt><dd>{inr(total)}</dd></div>
    </dl>
  );

  return (
    <div className="cart" role="dialog" aria-modal="true" aria-label={title}>
      <div className="cart-scrim" onClick={onClose} />
      <aside className="cart-panel">
        <header className="cart-head">
          <h2>{title}</h2>
          <button className="icon-btn" type="button" aria-label="Close cart" onClick={onClose}><Icon name="close" size={22} /></button>
        </header>

        {view === "done" && placed && (
          <div className="cart-body cart-done">
            <p className="cart-kicker">Thank you</p>
            <h3>Your order is placed</h3>
            <p>Order number <b>{placed.orderNo}</b></p>
            <p>Please keep <b>{inr(placed.total)}</b> ready in cash. You pay when the parcel reaches you. We will confirm your order by phone or WhatsApp shortly.</p>
            <button type="button" className="btn btn-dark" onClick={onClose}>Continue shopping</button>
          </div>
        )}

        {view !== "done" && cart.length === 0 && (
          <div className="cart-body cart-empty">
            <p>Your cart is empty.</p>
            <a className="btn btn-dark" href="#shop" onClick={onClose}>Explore collection</a>
          </div>
        )}

        {view === "cart" && cart.length > 0 && (
          <>
            <div className="cart-body">
              <ul className="cart-items">
                {cart.map((i) => (
                  <li key={i.key}>
                    <div className="cart-thumb">{i.image ? <img src={i.image} alt="" /> : <Bottle {...i.art} />}</div>
                    <div className="cart-info">
                      <b>{i.name}</b>
                      <small>{i.brand}{i.sizeMl ? ` · ${i.sizeMl} ml` : ""}</small>
                      <span>{inr(i.price)}</span>
                      <div className="cart-qty">
                        <button type="button" aria-label={`Fewer ${i.name}`} onClick={() => setQty(i.key, i.qty - 1)}>−</button>
                        <output aria-live="polite">{i.qty}</output>
                        <button type="button" aria-label={`More ${i.name}`} onClick={() => setQty(i.key, i.qty + 1)} disabled={i.qty >= Math.min(i.stock ?? 10, 10)}>+</button>
                        <button type="button" className="cart-remove" onClick={() => setQty(i.key, 0)}>Remove</button>
                      </div>
                    </div>
                    <b className="cart-line">{inr(i.price * i.qty)}</b>
                  </li>
                ))}
              </ul>

              {orderable ? (
                applied ? (
                  <p className="cart-coupon-on">Coupon <b>{applied}</b> applied <button type="button" onClick={() => setApplied("")}>Remove</button></p>
                ) : (
                  <form className="cart-coupon" onSubmit={apply}>
                    <label className="sr" htmlFor="cp-code">Coupon code</label>
                    <input id="cp-code" placeholder="Coupon code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={20} />
                    <button type="submit" className="btn btn-outline">Apply</button>
                  </form>
                )
              ) : <p className="cart-error">The store is offline right now, so these items cannot be ordered yet. Please try again shortly.</p>}
              {couponErr && <p className="cart-error" role="alert">{couponErr}</p>}
              {quoteErr && <p className="cart-error" role="alert">{quoteErr}</p>}
              {err && <p className="cart-error" role="alert">{err}</p>}
            </div>
            <footer className="cart-foot">
              {toFree > 0 && <p className="cart-nudge">Add {inr(toFree)} more for free shipping</p>}
              <Totals />
              <button type="button" className="btn btn-dark" disabled={!orderable || Boolean(quoteErr)} onClick={() => { setErr(""); setView("checkout"); }}>Checkout</button>
            </footer>
          </>
        )}

        {view === "checkout" && cart.length > 0 && (
          <form className="cart-checkout" onSubmit={place}>
            <div className="cart-body">
              <button type="button" className="cart-back" onClick={() => setView("cart")}>← Back to cart</button>
              {!user ? (
                <div className="cart-signin">
                  <p>Sign in to place your order. Your cart will be waiting.</p>
                  <button type="button" className="btn btn-dark" onClick={() => openAuth("signin")}>Sign in or create account</button>
                </div>
              ) : (
                <>
                  <h3>Delivery address</h3>
                  <label>Full name<input required autoComplete="name" {...field("name")} /></label>
                  <label>Mobile number<input required type="tel" autoComplete="tel" inputMode="tel" placeholder="9876543210" {...field("phone")} /></label>
                  <label>Address<input required autoComplete="street-address" placeholder="House no., street, area" {...field("line1")} /></label>
                  <div className="cart-two">
                    <label>City<input required autoComplete="address-level2" {...field("city")} /></label>
                    <label>State<input required autoComplete="address-level1" {...field("state")} /></label>
                  </div>
                  <label>Pincode<input required inputMode="numeric" maxLength={6} autoComplete="postal-code" {...field("pincode")} /></label>
                  <h3>Payment</h3>
                  <div className="cart-pay"><b>Cash on delivery</b><small>Pay in cash when your order arrives. Online payment is coming soon.</small></div>
                  {err && <p className="cart-error" role="alert">{err}</p>}
                </>
              )}
            </div>
            {user && (
              <footer className="cart-foot">
                <Totals />
                <button className="btn btn-dark" disabled={busy || !quote}>{busy ? "Placing order…" : `Place order · ${inr(total)}`}</button>
              </footer>
            )}
          </form>
        )}
      </aside>
    </div>
  );
}
