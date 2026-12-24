import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icons.jsx";
import { Picture } from "../components/Bottle.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { authFetch } from "../auth/session.js";
import { useStore, useQuote, API } from "../store/Store.jsx";
import { openCheckout } from "../cart/razorpay.js";
import { askUrl, inr, kindOf, panelOf } from "../lib/catalog.js";
import { reached } from "../lib/visits.js";
import { pts } from "../lib/points.js";
import EmptyHelp from "../components/EmptyHelp.jsx";
import UnboxNote from "../components/UnboxNote.jsx";

async function call(path, body) {
  let res;
  try {
    res = await authFetch(`/api/orders${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch { throw new Error("Cannot reach the server. Check your connection and try again."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "We couldn't reach our order system just now. Please try again in a moment."), { code: data.code, status: res.status });
  return data;
}

/** An Indian mobile number as the server accepts it: 10 digits from 6 to 9, with or without 0, 91 or +91 in front. */
const mobileOk = (v) => /^(?:\+?91|0)?[6-9]\d{9}$/.test(String(v).replace(/[\s().-]/g, ""));

const BLANK = { name: "", phone: "", line1: "", city: "", state: "", pincode: "" };
const FIELDS = ["name", "phone", "line1", "pincode", "city", "state"]; // in the order they appear, so the first wrong one takes focus
/** What is wrong with one checkout field, in words, or "" when it is fine. */
function problem(k, raw) {
  const v = String(raw || "").trim();
  switch (k) {
    case "name": return v ? "" : "Enter the name to deliver to.";
    case "phone": return !v ? "Enter a mobile number so the courier can reach you." : mobileOk(v) ? "" : "Enter a 10-digit mobile number, like 98765 43210.";
    case "line1": return v ? "" : "Enter the house, street and area.";
    case "pincode": return !v ? "Enter the 6-digit pincode." : /^[1-9]\d{5}$/.test(v) ? "" : "A pincode has 6 digits and does not start with 0.";
    case "city": return v ? "" : "Enter the city.";
    case "state": return v ? "" : "Enter the state.";
    default: return "";
  }
}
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
  const { cart, extras, setExtras, settings, demo, clearBag, setPlaced, openProduct } = useStore();
  const [couponIn, setCouponIn] = useState("");
  const [coupon, setCoupon] = useState("");
  const [couponErr, setCouponErr] = useState("");
  const [form, setForm] = useState(BLANK);
  const [pay, setPay] = useState("cod");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [errs, setErrs] = useState({}); // field -> message, shown under the field instead of the browser's pop-up
  const [pending, setPending] = useState(null); // an online order created but not paid yet
  const errRef = useRef(null);

  const [usePoints, setUsePoints] = useState(false);
  const [again, setAgain] = useState(0); // asks the server for the price once more, when the points it depends on have changed
  const { quote, error: quoteErr, code: quoteCode } = useQuote({ cart, coupon, extras, usePoints, again, enabled: !demo && cart.length > 0 });
  const points = quote?.points;
  useEffect(() => { if (quoteCode === "COUPON") { setCouponErr(quoteErr); setCoupon(""); } }, [quoteCode, quoteErr]);
  const online = pay !== "cod";
  const onlineOk = quote?.paymentMethods?.includes("online");
  useEffect(() => { if (quote && !onlineOk && online) setPay("cod"); }, [quote, onlineOk]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (cart.length) reached("checkout"); }, [cart.length]);
  useEffect(() => { if (user && cart.length) reached("details"); }, [user, cart.length]);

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
  const filled = useRef(null); // the city and state the last pincode gave
  useEffect(() => {
    const code = form.pincode.trim();
    if (!/^[1-9]\d{5}$/.test(code)) { setPin({ state: "idle", text: "" }); return; }
    let live = true;
    setPin({ state: "looking", text: "Finding your city…" });
    const fallback = "Could not look up this pincode. Please enter your city and state";
    fetch(`${API}/api/pincode/${code}`).catch(() => { throw new Error(fallback); })
      .then(async (res) => { const d = await res.json().catch(() => ({})); if (!res.ok) throw new Error(d.error || fallback); return d; })
      .then((d) => { if (!live) return; filled.current = d; setForm((f) => ({ ...f, city: d.city, state: d.state })); setErrs((x) => ({ ...x, city: "", state: "" })); setPin({ state: "found", text: `${d.city}, ${d.state}` }); })
      .catch((e) => {
        if (!live) return;
        // Don't leave the previous pincode's city and state beside this one; anything typed by hand stays.
        const old = filled.current;
        filled.current = null;
        if (old) setForm((f) => (f.city === old.city && f.state === old.state ? { ...f, city: "", state: "" } : f));
        setPin({ state: "error", text: e.message });
      });
    return () => { live = false; };
  }, [form.pincode]);

  // Lets go of an unpaid online order. Its stock is free again, and so are its points: the price is asked for once they are back.
  const abandon = (o) => call(`/${o.orderNo}/abandon`, {}).catch(() => {}).then(() => { if (o.points?.used) setAgain((n) => n + 1); });
  // The bag, coupon, extras or points changed after an online order was created: that order no longer matches, so give its stock back.
  const sig = JSON.stringify([cart.map((i) => [i.variantId, i.qty]), coupon, extras.delivery, extras.giftWrap, usePoints]);
  useEffect(() => { if (pending) abandon(pending); setPending(null); }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (err) errRef.current?.focus(); }, [err]);

  if (!cart.length) {
    return (
      <section className="page co-empty"><div className="narrow">
        <h1 className="ph"><span className="it">Checkout</span><span className="big2">Your bag is empty</span></h1>
        <p>Add a perfume and come back here to order it.</p>
        <a className="cbtn" href="#shop">See all perfumes <Icon name="arrow" size={18} /></a>
        <EmptyHelp onPick={openProduct} />
      </div></section>
    );
  }

  // Each field checks itself when left (only once something is typed, so tabbing through stays quiet) and clears its message as soon as it is right.
  const field = (k, { describe, clean = (v) => v } = {}) => ({
    id: `co-${k}`, name: k, value: form[k],
    onChange: (e) => { const v = clean(e.target.value); setForm((f) => ({ ...f, [k]: v })); if (errs[k] && !problem(k, v)) setErrs((x) => ({ ...x, [k]: "" })); },
    onBlur: (e) => { if (e.target.value.trim()) setErrs((x) => ({ ...x, [k]: problem(k, e.target.value) })); },
    "aria-invalid": errs[k] ? true : undefined,
    "aria-describedby": [errs[k] && `co-${k}-err`, describe].filter(Boolean).join(" ") || undefined,
  });
  const errOf = (k) => errs[k] && <span className="err" id={`co-${k}-err`}>{errs[k]}</span>;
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
    reached("order");
    setPlaced({ ...order, address: form, email: user?.email || null, giftNote: extras.giftWrap ? extras.giftNote : "" });
    setPending(null); clearBag(); setCoupon("");
    window.location.hash = "order";
  };
  const dropPending = () => { if (pending) abandon(pending); setPending(null); };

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
    const found = Object.fromEntries(FIELDS.map((k) => [k, problem(k, form[k])]));
    setErrs(found);
    const first = FIELDS.find((k) => found[k]);
    if (first) { document.getElementById(`co-${first}`)?.focus(); return; }
    reached("pay");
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
        usePoints: points?.used || undefined, // the number in the total on screen: the server refuses rather than charge anything else
      });
      if (order.paymentMethod !== "online") return finish(order);
      setPending(order);
      await payOnline(order, order.razorpay);
    } catch (e2) {
      if (e2.code === "POINTS") setAgain((n) => n + 1);
      setErr(e2.status === 401 ? "Your session has ended. Please sign in again to place your order." : e2.message);
    } finally { setBusy(false); }
  };

  const label = busy === "paying" ? "Waiting for payment…" : busy === "verifying" ? "Confirming payment…" : busy ? (online ? "Starting payment…" : "Placing order…")
    : pending ? `Try paying ${inr(pending.total)} again` : total == null ? "Place order" : online ? `Pay ${inr(total)}` : `Place order · ${inr(total)}`;

  // The same order and total, signed in or not: the cost is plain before anyone is asked to make an account.
  const itemList = (
    <ul>
      {cart.map((i) => (
        <li key={i.key}>
          <span className="bthumb" data-panel={panelOf(i)}><Picture p={i} /><i className="q">{i.qty}</i></span>
          <span className="nm"><b>{i.name}</b><small>{[i.sizeMl && `${i.sizeMl} ml`, kindOf(i)].filter(Boolean).join(" · ")}</small></span>
          <b>{inr(i.price * i.qty)}</b>
        </li>
      ))}
    </ul>
  );
  const totals = (
    <dl className="tot">
      <div><dt>Subtotal</dt><dd>{quote ? inr(quote.subtotal) : "…"}</dd></div>
      {quote?.discount > 0 && <div className="off"><dt>Coupon {quote.couponCode}</dt><dd>−{inr(quote.discount)}</dd></div>}
      {points?.used > 0 && <div className="off"><dt>{pts(points.used)}</dt><dd>−{inr(points.used)}</dd></div>}
      <div><dt>{extras.delivery === "express" ? "Express delivery" : "Delivery"}</dt><dd>{quote ? (quote.shipping ? inr(quote.shipping) : "Free") : "…"}</dd></div>
      {quote?.giftFee > 0 && <div><dt>Gift wrapping</dt><dd>{inr(quote.giftFee)}</dd></div>}
      <div className="grand"><dt>Total</dt><dd>{quote ? inr(quote.total) : "…"}</dd></div>
    </dl>
  );
  const brings = points?.earn > 0 && <p className="co-brings"><Icon name="drop" size={18} /><span>This order brings you <b>{pts(points.earn)}</b> once it is delivered{user ? "" : `, worth ${inr(points.earn)} off a later one`}.</span></p>;

  return (
    <section className="page checkout">
      <div className="co-wrap">
        <a className="back" href="#shop" onClick={dropPending}><Icon name="back" size={18} />Back to shop</a>
        <h1 className="ph"><span className="it">Almost yours</span><span className="big2">Checkout</span></h1>

        {!user ? (
          <div className="co-grid">
            <div className="co-main">
              <div className="co-signin">
                {quote && <p className="co-due"><span>Total with delivery</span><b>{inr(quote.total)}</b></p>}
                {!checked ? <p>Checking your account…</p> : (
                  <>
                    <ul className="co-why">
                      <li><Icon name="cash" size={20} /><span>Pay in cash when the parcel reaches you{onlineOk ? ", or online when you place the order" : ""}.</span></li>
                      <li><Icon name="user" size={20} /><span>Sign in, or create an account, to order. It takes a minute: we send a 6&#8209;digit code to check it&rsquo;s you, and your orders stay in one place.</span></li>
                    </ul>
                    <div className="row">
                      <button type="button" className="cbtn" onClick={() => open("signin", "#checkout")}>Sign in</button>
                      <button type="button" className="ghost" onClick={() => open("signup", "#checkout")}>Create an account</button>
                    </div>
                    <p className="co-ask">Your bag will be waiting here. A question first?{" "}
                      <a href={askUrl(`Hello Pathan Perfumes, I have a question before I order ${cart.map((i) => `${i.name} (${i.sizeMl} ml)`).join(", ")}.`)} target="_blank" rel="noopener noreferrer">Message us on WhatsApp</a></p>
                  </>
                )}
              </div>
            </div>
            <aside className="co-sum" aria-label="Order summary">
              <h2>Your order</h2>
              {itemList}
              {totals}
              {brings}
              {quoteErr && quoteCode !== "COUPON" && <p className="err" role="alert">{quoteErr}</p>}
              <p className="fine">Have a coupon? You can add it once you sign in.</p>
            </aside>
          </div>
        ) : (
          <form className="co-grid" onSubmit={place} noValidate>
            <div className="co-main">
              <fieldset className="co-box">
                <legend><span className="n">1</span>Contact</legend>
                <div className="two">
                  <label htmlFor="co-name">Full name<input required autoComplete="name" maxLength={120} {...field("name")} />{errOf("name")}</label>
                  <label htmlFor="co-phone">Mobile number<span className="pfx"><i>+91</i><input required type="tel" inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" maxLength={16}
                    {...field("phone")} /></span>
                    {errOf("phone")}</label>
                </div>
                {user.email && <p className="hint">Order updates go to <b>{user.email}</b>. We will also call or WhatsApp you to confirm.</p>}
              </fieldset>

              <fieldset className="co-box">
                <legend><span className="n">2</span>Delivery address</legend>
                <label htmlFor="co-line1">House, street and area<input required autoComplete="street-address" maxLength={300} placeholder="Flat 4B, Rose Apartments, MG Road" {...field("line1")} />{errOf("line1")}</label>
                <div className="three">
                  <label htmlFor="co-pincode">Pincode
                    <input required inputMode="numeric" pattern="[1-9][0-9]{5}" autoComplete="postal-code"
                      {...field("pincode", { describe: "co-pin-note", clean: (v) => v.replace(/\D/g, "").slice(0, 6) })} />
                    {errOf("pincode")}
                  </label>
                  <label htmlFor="co-city">City<input required autoComplete="address-level2" maxLength={100} {...field("city")} />{errOf("city")}</label>
                  <label htmlFor="co-state">State<input required autoComplete="address-level1" maxLength={100} {...field("state")} />{errOf("state")}</label>
                </div>
                <p id="co-pin-note" className={`pin pin--${pin.state}`} aria-live="polite">{pin.text}</p>
              </fieldset>

              <fieldset className="co-box">
                <legend><span className="n">3</span>Delivery</legend>
                <div className="opts" role="radiogroup">
                  <label className={`opt${extras.delivery !== "express" ? " on" : ""}`}>
                    <input type="radio" name="delivery" checked={extras.delivery !== "express"} disabled={Boolean(busy)} onChange={() => setExtras((x) => ({ ...x, delivery: "standard" }))} />
                    <span className="ot"><b>Standard</b><small>{std.days || "3–5 working days"}</small></span>
                    <span className="op">{quote && extras.delivery !== "express" ? (quote.shipping ? inr(quote.shipping) : "Free") : std.freeOver ? `Free from ${inr(std.freeOver)}` : inr(std.fee)}</span>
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
              {itemList}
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
              {points?.usable > 0 && (
                <div className={`giftrow co-pts${usePoints ? " on" : ""}`}>
                  <label className="gift-toggle">
                    <input type="checkbox" checked={usePoints} disabled={Boolean(busy)} onChange={(e) => { setErr(""); setUsePoints(e.target.checked); }} />
                    <span className="gico"><Icon name="drop" size={20} /></span>
                    <span><b>Use {pts(points.usable)}</b><small>{inr(points.usable)} off.{points.usable < points.balance ? ` You have ${pts(points.balance)}; they can pay for up to ${settings.points?.share || 50}% of the perfumes.` : ""}</small></span>
                    <span className="sw" aria-hidden="true" />
                  </label>
                </div>
              )}
              {totals}
              {brings}
              {quoteErr && quoteCode !== "COUPON" && <p className="err" role="alert">{quoteErr}</p>}
              {err && <p className="err" role="alert" tabIndex={-1} ref={errRef}>{err}{" "}
                <a href={askUrl(`Hello Pathan Perfumes, I couldn't place my order${pending ? ` ${pending.orderNo}` : ""}. Can you help?`)} target="_blank" rel="noopener noreferrer">Message us on WhatsApp</a></p>}
              <UnboxNote />
              <button type="submit" className="goldbuy goldbuy--wide" disabled={Boolean(busy) || !quote}>{label}</button>
              <p className="fine">{online ? "You will finish paying in the Razorpay window." : "Pay in cash when it arrives."} We will call or WhatsApp you to confirm.</p>
            </aside>
          </form>
        )}
      </div>
    </section>
  );
}
