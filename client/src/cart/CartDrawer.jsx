import { useEffect, useState } from "react";
import { Icon } from "../components/Icons.jsx";
import { artUrl } from "../components/ProductArt.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { authFetch } from "../auth/session.js";
import { inr, FREE_SHIPPING_MIN } from "../data/dummy.js";
import { openCheckout } from "./razorpay.js";
import "./cart.css";

const API = import.meta.env.VITE_API_URL || "";

async function call(path, body, signedIn) {
  let res;
  try {
    const options = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
    res = signedIn ? await authFetch(`/api/orders${path}`, options) : await fetch(`${API}/api/orders${path}`, options);
  } catch { throw new Error("Cannot reach the server. Check your connection and try again."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong"), { code: data.code, status: res.status });
  return data;
}

// What kind of fragrance a bag line is, from the product's category; older bags saved without one show the brand instead.
const KIND = { attar: "Attar", men: "Perfume for men", women: "Perfume for women", unisex: "Unisex perfume", "gift-set": "Gift set" };
const kindOf = (i) => KIND[i.category] || i.brand || "";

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
  const [payMethod, setPayMethod] = useState("cod");
  const [pending, setPending] = useState(null); // online order created but not paid yet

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

  // The bag changed (e.g. something added from the shop) after an online order was created: that order no longer matches.
  useEffect(() => {
    setPending((p) => { if (p) call(`/${p.orderNo}/abandon`, {}, true).catch(() => {}); return null; });
  }, [sig, applied]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!open) { setView((v) => (v === "done" ? "cart" : v)); setErr(""); } }, [open]);
  // A full pincode fills in the city and state (both stay editable).
  const [pin, setPin] = useState({ state: "idle", text: "" }); // idle | looking | found | error
  useEffect(() => {
    const code = form.pincode.trim();
    if (!/^[1-9]\d{5}$/.test(code)) { setPin({ state: "idle", text: "" }); return; }
    let live = true;
    setPin({ state: "looking", text: "Finding your city…" });
    const fallback = "Could not look up this pincode. Please enter your city and state";
    fetch(`${API}/api/pincode/${code}`)
      .catch(() => { throw new Error(fallback); })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || fallback);
        return data;
      })
      .then((d) => {
        if (!live) return;
        setForm((f) => ({ ...f, city: d.city, state: d.state }));
        setPin({ state: "found", text: `${d.city}, ${d.state}` });
      })
      .catch((e) => { if (live) setPin({ state: "error", text: e.message }); });
    return () => { live = false; };
  }, [form.pincode]);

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

  const online = payMethod === "online";
  const finish = (order) => { setPlaced(order); setPending(null); setCart([]); setApplied(""); setView("done"); };

  // Give back the stock an unpaid online order is holding (the server also does this after a timeout).
  const dropPending = () => {
    if (pending) call(`/${pending.orderNo}/abandon`, {}, true).catch(() => {});
    setPending(null);
  };

  // Open Razorpay for an online order, then have the server check the payment's signature.
  const pay = async (order, rz) => {
    setBusy("paying");
    const result = await openCheckout({
      ...rz, orderNo: order.orderNo, prefill: { name: form.name, contact: form.phone, ...(user?.email && { email: user.email }) },
    });
    if (!result.paid) {
      setErr(`${result.error ? result.error + " " : ""}Payment not completed. Your order ${order.orderNo} is held for ${rz.expiresInMinutes} minutes, so you can try again.`);
      return;
    }
    setBusy("verifying");
    const r = result.response;
    await call(`/${order.orderNo}/verify`, { razorpayOrderId: r.razorpay_order_id, razorpayPaymentId: r.razorpay_payment_id, razorpaySignature: r.razorpay_signature }, true);
    finish({ ...order, paid: true });
  };

  const place = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      if (pending) { // try paying again for the order already created
        let rz;
        try { rz = await call(`/${pending.orderNo}/pay`, {}, true); } catch (e2) {
          if (e2.code === "ALREADY_PAID") return finish({ ...pending, paid: true });
          if (e2.code === "NOT_AWAITING") { setPending(null); throw new Error("That payment window has closed. Please place your order again."); }
          throw e2;
        }
        return await pay(pending, rz);
      }
      const order = await call("", { items: lines, couponCode: applied || undefined, address: form, paymentMethod: payMethod }, true);
      if (order.paymentMethod !== "online") return finish(order);
      setPending(order);
      await pay(order, order.razorpay);
    } catch (e2) {
      setErr(e2.status === 401 ? "Your session has ended. Please sign in again to place your order." : e2.message);
      if (e2.code === "OUT_OF_STOCK" || e2.code === "ITEM_UNAVAILABLE") setView("cart");
    } finally { setBusy(false); }
  };

  const total = quote ? quote.total : subtotal;
  const toFree = quote && quote.shipping > 0 ? FREE_SHIPPING_MIN - (quote.subtotal - quote.discount) : 0;
  const title = { cart: "Your bag", checkout: "Checkout", done: "Order placed" }[view];
  const count = cart.reduce((n, i) => n + i.qty, 0);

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
          <h2>{title}{view === "cart" && count > 0 && <span className="cart-count">({count} {count === 1 ? "item" : "items"})</span>}</h2>
          <button className="cart-close" type="button" aria-label="Close bag" onClick={onClose}><Icon name="close" size={22} /></button>
        </header>

        {view === "done" && placed && (
          <div className="cart-body cart-done">
            <h3>Thank you</h3>
            <p>Order number <b>{placed.orderNo}</b></p>
            {placed.paid
              ? <p>We have received your payment of <b>{inr(placed.total)}</b>. We will confirm your order by phone or WhatsApp shortly.</p>
              : <p>Please keep <b>{inr(placed.total)}</b> ready in cash. You pay when the parcel reaches you. We will confirm your order by phone or WhatsApp shortly.</p>}
            <p>You can follow it any time in <b>My orders</b>{user?.email ? ", and we will email you as it is accepted, packed and shipped" : ""}.</p>
            <button type="button" className="btn btn-dark" onClick={() => { onClose(); openAuth("orders"); }}>Track my order</button>
            <button type="button" className="btn btn-outline" onClick={onClose}>Continue shopping</button>
          </div>
        )}

        {view !== "done" && cart.length === 0 && (
          <div className="cart-body cart-empty">
            <p>Your bag is empty.</p>
            <a className="btn btn-dark" href="#shop" onClick={onClose}>Explore collection</a>
          </div>
        )}

        {view === "cart" && cart.length > 0 && (
          <>
            <div className="cart-body">
              <ul className="cart-items">
                {cart.map((i) => {
                  const max = Math.min(i.stock ?? 10, 10);
                  return (
                    <li key={i.key}>
                      <div className="cart-thumb"><img src={i.image || artUrl(i.art)} alt="" width="80" height="80" /></div>
                      <div className="cart-info">
                        <b className="cart-name">{i.name}</b>
                        <b className="cart-line">{inr(i.price * i.qty)}</b>
                        <small className="cart-kind">{[i.sizeMl && `${i.sizeMl} ml`, kindOf(i)].filter(Boolean).join(" · ")}</small>
                        {i.qty > 1 && <small className="cart-each">{inr(i.price)} each</small>}
                        <div className="cart-row cart-row--act">
                          <div className="cart-qty" role="group" aria-label={`Quantity of ${i.name}`}>
                            <button type="button" aria-label={i.qty === 1 ? `Remove ${i.name}` : `Fewer ${i.name}`} onClick={() => setQty(i.key, i.qty - 1)}><Icon name="minus" size={18} /></button>
                            <output aria-live="polite">{i.qty}</output>
                            <button type="button" aria-label={`More ${i.name}`} onClick={() => setQty(i.key, i.qty + 1)} disabled={i.qty >= max}><Icon name="plus" size={18} /></button>
                          </div>
                          <button type="button" className="cart-remove" onClick={() => setQty(i.key, 0)}>Remove</button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {orderable ? (
                applied ? (
                  <p className="cart-coupon-on">Coupon <b>{applied}</b> applied <button type="button" onClick={() => setApplied("")}>Remove</button></p>
                ) : (
                  <form className="cart-coupon" onSubmit={apply}>
                    <label htmlFor="cp-code"><b>Have a coupon?</b><small>Enter the code and it comes off the subtotal.</small></label>
                    <div className="cart-coupon-row">
                      <input id="cp-code" placeholder="Coupon code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={20} />
                      <button type="submit" className="btn btn-outline">Apply</button>
                    </div>
                  </form>
                )
              ) : <p className="cart-error">The store is offline right now, so these items cannot be ordered yet. Please try again shortly.</p>}
              {couponErr && <p className="cart-error" role="alert">{couponErr}</p>}
              {quoteErr && <p className="cart-error" role="alert">{quoteErr}</p>}
              {err && <p className="cart-error" role="alert">{err}</p>}
            </div>
            <footer className="cart-foot">
              <dl className="cart-sum">
                <div><dt>Subtotal</dt><dd>{inr(quote ? quote.subtotal : subtotal)}</dd></div>
                {quote?.discount > 0 && <div className="cart-sum-off"><dt>Coupon {quote.couponCode}</dt><dd>−{inr(quote.discount)}</dd></div>}
              </dl>
              <p className="cart-note">
                {toFree > 0 && <b>Add {inr(toFree)} more for free delivery. </b>}
                {quote ? (quote.shipping ? `Delivery of ${inr(quote.shipping)} is added at checkout.` : "Delivery is free.") : "Delivery is worked out at checkout."}
                {" "}We will call or WhatsApp you to confirm your order.
              </p>
              <button type="button" className="btn btn-dark" disabled={!orderable || Boolean(quoteErr)} onClick={() => { setErr(""); setView("checkout"); }}>Checkout</button>
              <button type="button" className="cart-more" onClick={onClose}>Continue shopping</button>
            </footer>
          </>
        )}

        {view === "checkout" && cart.length > 0 && (
          <form className="cart-checkout" onSubmit={place}>
            <div className="cart-body">
              <button type="button" className="cart-back" onClick={() => { dropPending(); setErr(""); setView("cart"); }}>Back to bag</button>
              {!user ? (
                <div className="cart-signin">
                  <p>Sign in to place your order. Your bag will be waiting.</p>
                  <button type="button" className="btn btn-dark" onClick={() => openAuth("signin")}>Sign in or create account</button>
                </div>
              ) : (
                <>
                  <h3>Delivery address</h3>
                  <label>Full name<input required autoComplete="name" {...field("name")} /></label>
                  <label>Mobile number<input required type="tel" autoComplete="tel" inputMode="tel" placeholder="9876543210" {...field("phone")} /></label>
                  <label>Address<input required autoComplete="street-address" placeholder="House no., street, area" {...field("line1")} /></label>
                  <label>Pincode
                    <input required inputMode="numeric" maxLength={6} pattern="[1-9][0-9]{5}" autoComplete="postal-code" aria-describedby="cart-pin-note"
                      value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, "") })} />
                  </label>
                  <p id="cart-pin-note" className={`cart-pin cart-pin--${pin.state}`} aria-live="polite">{pin.text}</p>
                  <div className="cart-two">
                    <label>City<input required autoComplete="address-level2" {...field("city")} /></label>
                    <label>State<input required autoComplete="address-level1" {...field("state")} /></label>
                  </div>
                  <h3>Payment</h3>
                  {quote?.paymentMethods?.includes("online") ? (
                    <div className="cart-pay-opts" role="radiogroup" aria-label="Payment method">
                      {[["cod", "Cash on delivery", "Pay in cash when your order arrives."], ["online", "Pay online", "UPI, cards, netbanking or wallets, through Razorpay."]].map(([m, t, d]) => (
                        <label key={m} className={`cart-pay${payMethod === m ? " on" : ""}`}>
                          <input type="radio" name="pay" value={m} checked={payMethod === m} disabled={Boolean(busy)}
                            onChange={() => { if (pending && m !== "online") dropPending(); setErr(""); setPayMethod(m); }} />
                          <span><b>{t}</b><small>{d}</small></span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div className="cart-pay"><b>Cash on delivery</b><small>Pay in cash when your order arrives.</small></div>
                  )}
                  {err && <p className="cart-error" role="alert">{err}</p>}
                </>
              )}
            </div>
            {user && (
              <footer className="cart-foot">
                <Totals />
                <button className="btn btn-dark" disabled={Boolean(busy) || !quote}>
                  {busy === "paying" ? "Waiting for payment…" : busy === "verifying" ? "Confirming payment…" : busy ? (online ? "Starting payment…" : "Placing order…")
                    : pending ? `Try paying ${inr(pending.total)} again` : online ? `Pay ${inr(total)}` : `Place order for ${inr(total)}`}
                </button>
              </footer>
            )}
          </form>
        )}
      </aside>
    </div>
  );
}
