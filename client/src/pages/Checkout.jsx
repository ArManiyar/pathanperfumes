import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icons.jsx";
import { Picture } from "../components/Bottle.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { authFetch } from "../auth/session.js";
import { useStore, useQuote, API } from "../store/Store.jsx";
import { openCheckout } from "../cart/razorpay.js";
import { inr, kindOf } from "../lib/catalog.js";

async function call(path, body) {
  let res;
  try {
    res = await authFetch(`/api/orders${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch { throw new Error("Cannot reach the server. Check your connection and try again."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong"), { code: data.code, status: res.status });
  return data;
}

const BLANK = { name: "", phone: "", line1: "", city: "", state: "", pincode: "" };
const PAY = [
  ["cod", "Cash on delivery", "Pay in cash when the parcel reaches you."],
  ["upi", "UPI", "Google Pay, PhonePe, Paytm or any UPI app."],
  ["card", "Card", "Debit or credit card, through Razorpay."],
  ["other", "Netbanking or wallet", "Every other way Razorpay offers."],
];

/**
 * Checkout as a full page: contact, address (a pincode fills city and state), delivery speed, payment, and the summary.
 * The server prices everything; an online order holds its stock until Razorpay's signature is checked.
 */
export default function Checkout() {
  const { user, checked, open } = useAuth();
  const { cart, extras, setExtras, settings, demo, clearBag, setPlaced } = useStore();
  const [couponIn, setCouponIn] = useState("");
  const [coupon, setCoupon] = useState("");
  const [couponErr, setCouponErr] = useState("");
  const [form, setForm] = useState(BLANK);
  const [pay, setPay] = useState("cod");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [pending, setPending] = useState(null); // an online order created but not paid yet
  const errRef = useRef(null);

  const { quote, error: quoteErr, code: quoteCode } = useQuote({ cart, coupon, extras, enabled: !demo && cart.length > 0 });
  useEffect(() => { if (quoteCode === "COUPON") { setCouponErr(quoteErr); setCoupon(""); } }, [quoteCode, quoteErr]);
  const online = pay !== "cod";
  const onlineOk = quote?.paymentMethods?.includes("online");
  useEffect(() => { if (quote && !onlineOk && online) setPay("cod"); }, [quote, onlineOk]); // eslint-disable-line react-hooks/exhaustive-deps

  // Prefill from the account, then from the last order's address.
  useEffect(() => {
    if (!user) return;
    setForm((f) => ({ ...f, name: f.name || user.name || "", phone: f.phone || (user.phone || "").replace(/^\+91/, "") }));
    let live = true;
    authFetch("/api/orders/mine", { headers: { Accept: "application/json" } }).then((r) => (r.ok ? r.json() : null)).then((d) => {
      const a = live && d?.items?.[0]?.address;
      if (a) setForm((f) => (f.line1 ? f : { ...f, line1: a.line1 || "", city: a.city || "", state: a.state || "", pincode: a.pincode || "" }));
    }).catch(() => {});
    return () => { live = false; };
  }, [user]);

  // A full pincode fills in the city and state (both stay editable).
  const [pin, setPin] = useState({ state: "idle", text: "" });
  useEffect(() => {
    const code = form.pincode.trim();
    if (!/^[1-9]\d{5}$/.test(code)) { setPin({ state: "idle", text: "" }); return; }
    let live = true;
    setPin({ state: "looking", text: "Finding your city…" });
    const fallback = "Could not look up this pincode. Please enter your city and state";
    fetch(`${API}/api/pincode/${code}`).catch(() => { throw new Error(fallback); })
      .then(async (res) => { const d = await res.json().catch(() => ({})); if (!res.ok) throw new Error(d.error || fallback); return d; })
      .then((d) => { if (!live) return; setForm((f) => ({ ...f, city: d.city, state: d.state })); setPin({ state: "found", text: `${d.city}, ${d.state}` }); })
      .catch((e) => { if (live) setPin({ state: "error", text: e.message }); });
    return () => { live = false; };
  }, [form.pincode]);

  // The bag, coupon or extras changed after an online order was created: that order no longer matches, so give its stock back.
  const sig = JSON.stringify([cart.map((i) => [i.variantId, i.qty]), coupon, extras.delivery, extras.giftWrap]);
  useEffect(() => { setPending((p) => { if (p) call(`/${p.orderNo}/abandon`, {}).catch(() => {}); return null; }); }, [sig]);
  useEffect(() => { if (err) errRef.current?.focus(); }, [err]);

  if (!cart.length) {
    return (
      <section className="page co-empty"><div className="narrow">
        <h1 className="ph"><span className="it">Checkout</span><span className="big2">Your bag is empty</span></h1>
        <p>Add a perfume and come back here to order it.</p>
        <a className="cbtn" href="#shop">See all perfumes <Icon name="arrow" size={18} /></a>
      </div></section>
    );
  }

  const field = (k, extra = {}) => ({ id: `co-${k}`, name: k, value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }), ...extra });
  const express = settings.checkout?.express;
  const gift = settings.checkout?.giftWrap;
  const std = settings.checkout?.standard || {};
  const total = quote ? quote.total : null;

  const applyCoupon = (e) => {
    e.preventDefault();
    const c = couponIn.trim().toUpperCase(); if (!c) return;
    setCouponErr(""); setCoupon(c); setCouponIn("");
  };
  const finish = (order) => {
    setPlaced({ ...order, address: form, email: user?.email || null, giftNote: extras.giftWrap ? extras.giftNote : "" });
    setPending(null); clearBag(); setCoupon("");
    window.location.hash = "order";
  };
  const dropPending = () => { if (pending) call(`/${pending.orderNo}/abandon`, {}).catch(() => {}); setPending(null); };

  const payOnline = async (order, rz) => {
    setBusy("paying");
    const result = await openCheckout({ ...rz, orderNo: order.orderNo, method: pay, prefill: { name: form.name, contact: form.phone, ...(user?.email && { email: user.email }) } });
    if (!result.paid) {
      setErr(`${result.error ? result.error + " " : ""}Payment not completed. Your order ${order.orderNo} is held for ${rz.expiresInMinutes} minutes, so you can try again.`);
      return;
    }
    setBusy("verifying");
    const r = result.response;
    const v = await call(`/${order.orderNo}/verify`, { razorpayOrderId: r.razorpay_order_id, razorpayPaymentId: r.razorpay_payment_id, razorpaySignature: r.razorpay_signature });
    finish({ ...order, paid: true, status: v?.status || order.status });
  };

  const place = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr("");
    try {
      if (pending) {
        let rz;
        try { rz = await call(`/${pending.orderNo}/pay`, {}); } catch (e2) {
          if (e2.code === "ALREADY_PAID") return finish({ ...pending, paid: true });
          if (e2.code === "NOT_AWAITING") { setPending(null); throw new Error("That payment window has closed. Please place your order again."); }
          throw e2;
        }
        return await payOnline(pending, rz);
      }
      const order = await call("", {
        items: cart.map((i) => ({ variantId: i.variantId, qty: i.qty })), couponCode: coupon || undefined, address: form,
        paymentMethod: online ? "online" : "cod", delivery: extras.delivery, giftWrap: extras.giftWrap, giftNote: extras.giftWrap ? extras.giftNote : undefined,
      });
      if (order.paymentMethod !== "online") return finish(order);
      setPending(order);
      await payOnline(order, order.razorpay);
    } catch (e2) {
      setErr(e2.status === 401 ? "Your session has ended. Please sign in again to place your order." : e2.message);
    } finally { setBusy(false); }
  };

  const label = busy === "paying" ? "Waiting for payment…" : busy === "verifying" ? "Confirming payment…" : busy ? (online ? "Starting payment…" : "Placing order…")
    : pending ? `Try paying ${inr(pending.total)} again` : total == null ? "Place order" : online ? `Pay ${inr(total)}` : `Place order · ${inr(total)}`;

  return (
    <section className="page checkout">
      <div className="co-wrap">
        <a className="back" href="#" onClick={(e) => { e.preventDefault(); dropPending(); history.length > 1 ? history.back() : (window.location.hash = ""); }}><Icon name="back" size={18} />Back to shop</a>
        <h1 className="ph"><span className="it">Almost yours</span><span className="big2">Checkout</span></h1>

        {!user ? (
          <div className="co-signin">
            <p>{checked ? "Sign in to place your order. Your bag will be waiting here." : "Checking your account…"}</p>
            {checked && <div className="row">
              <button type="button" className="cbtn" onClick={() => open("signin", "#checkout")}>Sign in</button>
              <button type="button" className="ghost" onClick={() => open("signup", "#checkout")}>Create an account</button>
            </div>}
          </div>
        ) : (
          <form className="co-grid" onSubmit={place}>
            <div className="co-main">
              <fieldset className="co-box">
                <legend><span className="n">1</span>Contact</legend>
                <div className="two">
                  <label htmlFor="co-name">Full name<input required autoComplete="name" maxLength={120} {...field("name")} /></label>
                  <label htmlFor="co-phone">Mobile number<span className="pfx"><i>+91</i><input required type="tel" inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" maxLength={14} {...field("phone")} /></span></label>
                </div>
                {user.email && <p className="hint">Order updates go to <b>{user.email}</b>. We will also call or WhatsApp you to confirm.</p>}
              </fieldset>

              <fieldset className="co-box">
                <legend><span className="n">2</span>Delivery address</legend>
                <label htmlFor="co-line1">House, street and area<input required autoComplete="street-address" maxLength={300} placeholder="Flat 4B, Rose Apartments, MG Road" {...field("line1")} /></label>
                <div className="three">
                  <label htmlFor="co-pincode">Pincode
                    <input required inputMode="numeric" maxLength={6} pattern="[1-9][0-9]{5}" autoComplete="postal-code" aria-describedby="co-pin-note"
                      {...field("pincode", { onChange: (e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, "") }) })} />
                  </label>
                  <label htmlFor="co-city">City<input required autoComplete="address-level2" maxLength={100} {...field("city")} /></label>
                  <label htmlFor="co-state">State<input required autoComplete="address-level1" maxLength={100} {...field("state")} /></label>
                </div>
                <p id="co-pin-note" className={`pin pin--${pin.state}`} aria-live="polite">{pin.text}</p>
              </fieldset>

              <fieldset className="co-box">
                <legend><span className="n">3</span>Delivery</legend>
                <div className="opts" role="radiogroup">
                  <label className={`opt${extras.delivery !== "express" ? " on" : ""}`}>
                    <input type="radio" name="delivery" checked={extras.delivery !== "express"} disabled={Boolean(busy)} onChange={() => setExtras((x) => ({ ...x, delivery: "standard" }))} />
                    <span className="ot"><b>Standard</b><small>{std.days || "3–5 working days"}</small></span>
                    <span className="op">{quote && extras.delivery !== "express" ? (quote.shipping ? inr(quote.shipping) : "Free") : std.freeOver ? `Free over ${inr(std.freeOver)}` : inr(std.fee)}</span>
                  </label>
                  {express && (
                    <label className={`opt${extras.delivery === "express" ? " on" : ""}`}>
                      <input type="radio" name="delivery" checked={extras.delivery === "express"} disabled={Boolean(busy)} onChange={() => setExtras((x) => ({ ...x, delivery: "express" }))} />
                      <span className="ot"><b>Express</b><small>{express.days}</small></span>
                      <span className="op">{inr(express.price)}</span>
                    </label>
                  )}
                </div>
                {gift && (
                  <div className={`giftrow${extras.giftWrap ? " on" : ""}`}>
                    <label className="gift-toggle">
                      <input type="checkbox" checked={extras.giftWrap} disabled={Boolean(busy)} onChange={(e) => setExtras((x) => ({ ...x, giftWrap: e.target.checked }))} />
                      <span className="gico"><Icon name="gift" size={20} /></span>
                      <span><b>Gift wrap it</b><small>Wrapped by hand, with a card in your words. {inr(gift.price)}</small></span>
                      <span className="sw" aria-hidden="true" />
                    </label>
                    {extras.giftWrap && (
                      <label className="gift-note"><span className="sr">Message on the card (optional)</span>
                        <textarea rows={2} maxLength={200} placeholder="Message on the card (optional)" value={extras.giftNote} onChange={(e) => setExtras((x) => ({ ...x, giftNote: e.target.value }))} />
                      </label>
                    )}
                  </div>
                )}
              </fieldset>

              <fieldset className="co-box">
                <legend><span className="n">4</span>Payment</legend>
                <div className="opts" role="radiogroup">
                  {PAY.filter(([m]) => m === "cod" || onlineOk).map(([m, t, d]) => (
                    <label key={m} className={`opt${pay === m ? " on" : ""}`}>
                      <input type="radio" name="pay" value={m} checked={pay === m} disabled={Boolean(busy)}
                        onChange={() => { if (pending && m === "cod") dropPending(); setErr(""); setPay(m); }} />
                      <span className="ot"><b>{t}</b><small>{d}</small></span>
                    </label>
                  ))}
                </div>
                {quote && !onlineOk && <p className="hint">Online payment is not available right now, so you pay in cash when your order arrives.</p>}
                {online && <p className="hint"><Icon name="lock" size={16} />Payments are handled by Razorpay. We never see your card or UPI details.</p>}
              </fieldset>
            </div>

            <aside className="co-sum" aria-label="Order summary">
              <h2>Your order</h2>
              <ul>
                {cart.map((i) => (
                  <li key={i.key}>
                    <span className="bthumb" data-panel={i.category === "attar" ? "clay" : "stone"}><Picture p={i} /><i className="q">{i.qty}</i></span>
                    <span className="nm"><b>{i.name}</b><small>{[i.sizeMl && `${i.sizeMl} ml`, kindOf(i)].filter(Boolean).join(" · ")}</small></span>
                    <b>{inr(i.price * i.qty)}</b>
                  </li>
                ))}
              </ul>
              {coupon && !couponErr ? (
                <p className="coupon-on">Coupon <b>{coupon}</b> applied <button type="button" className="linkbtn" onClick={() => setCoupon("")} disabled={Boolean(busy)}>Remove</button></p>
              ) : (
                <div className="coupon">
                  <label htmlFor="co-coupon" className="sr">Coupon code</label>
                  <input id="co-coupon" placeholder="Coupon code" value={couponIn} maxLength={20} onChange={(e) => setCouponIn(e.target.value.toUpperCase())}
                    onKeyDown={(e) => { if (e.key === "Enter") applyCoupon(e); }} aria-invalid={Boolean(couponErr)} aria-describedby={couponErr ? "co-coupon-err" : undefined} />
                  <button type="button" className="ghost" onClick={applyCoupon} disabled={!couponIn.trim()}>Apply</button>
                </div>
              )}
              {couponErr && <p className="err" id="co-coupon-err" role="alert">{couponErr}</p>}
              <dl className="tot">
                <div><dt>Subtotal</dt><dd>{quote ? inr(quote.subtotal) : "…"}</dd></div>
                {quote?.discount > 0 && <div className="off"><dt>Coupon {quote.couponCode}</dt><dd>−{inr(quote.discount)}</dd></div>}
                <div><dt>{extras.delivery === "express" ? "Express delivery" : "Delivery"}</dt><dd>{quote ? (quote.shipping ? inr(quote.shipping) : "Free") : "…"}</dd></div>
                {quote?.giftFee > 0 && <div><dt>Gift wrapping</dt><dd>{inr(quote.giftFee)}</dd></div>}
                <div className="grand"><dt>Total</dt><dd>{quote ? inr(quote.total) : "…"}</dd></div>
              </dl>
              {quoteErr && quoteCode !== "COUPON" && <p className="err" role="alert">{quoteErr}</p>}
              {err && <p className="err" role="alert" tabIndex={-1} ref={errRef}>{err}</p>}
              <button type="submit" className="goldbuy goldbuy--wide" disabled={Boolean(busy) || !quote}>{label}</button>
              <p className="fine">{online ? "You will finish paying in the Razorpay window." : "Pay in cash when it arrives."} We will call or WhatsApp you to confirm.</p>
            </aside>
          </form>
        )}
      </div>
    </section>
  );
}
