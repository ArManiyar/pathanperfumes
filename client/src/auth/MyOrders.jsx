import { useCallback, useEffect, useState } from "react";
import { authFetch } from "./session.js";
import { inr } from "../lib/catalog.js";
import { pts } from "../lib/points.js";
import { Icon } from "../components/Icons.jsx";
import { StarInput } from "../components/Stars.jsx";
import { Picture } from "../components/Bottle.jsx";
import { useStore } from "../store/Store.jsx";
import { bagCap, bagKey, panelOf } from "../lib/catalog.js";

/** What each status is called for the customer. */
const LABEL = {
  awaiting: "Awaiting payment", pending: "Order placed", confirmed: "Accepted", packed: "Packed",
  shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", returned: "Returned",
};
/** The road every order travels; cancelled and returned step off it. */
const STEPS = ["pending", "confirmed", "packed", "shipped", "delivered"];

/** "YYYY-MM-DD" as "Thursday, 24 December": a calendar day, so no time zone moves it. */
export const longDay = (ymd) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const day = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const dayTime = (d) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** The newest event that moved the order to `status`. */
const lastEvent = (o, status) => [...o.events].reverse().find((e) => e.status === status);

/**
 * Placed → Accepted → Packed → Shipped → Delivered, with the date each step was reached.
 * A cancelled or returned order keeps the steps it got through and ends on a red Cancelled or Returned step.
 */
function Track({ o }) {
  const closed = o.status === "cancelled" || o.status === "returned";
  // How far along the road it got: its status now, or for a closed order the furthest step in its history (placing it counts).
  const reached = closed ? Math.max(0, ...o.events.map((e) => STEPS.indexOf(e.status))) : STEPS.indexOf(o.status);
  const steps = closed ? [...STEPS.slice(0, reached + 1), o.status] : STEPS;
  const last = closed ? steps.length - 1 : reached;
  const at = (s) => (s === "pending" ? o.createdAt : lastEvent(o, s)?.at);
  return (
    <ol className="track" aria-label="Order progress" style={{ "--n": steps.length }}>
      {steps.map((s, i) => {
        const done = i <= last;
        const when = done && at(s);
        return (
          <li key={s} style={{ "--i": i }} className={`${done ? "is-done" : ""}${closed && i === last ? " is-stop" : ""}`} aria-current={i === last ? "step" : undefined}>
            <span className="track-dot" aria-hidden="true" />
            <b>{LABEL[s]}</b>
            {when && <small>{day(when)}</small>}
          </li>
        );
      })}
    </ol>
  );
}

/** One perfume from a delivered order, waiting for the customer's review. The form opens in place. */
function ReviewItem({ item, onDone }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const send = async (e) => {
    e.preventDefault();
    if (!rating) { setErr("Choose from 1 to 5 stars."); return; }
    setBusy(true); setErr("");
    try {
      const res = await authFetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: item.productId, rating, body }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok && res.status !== 409) throw new Error(data.error || "Your review could not be sent. Please try again.");
      onDone(item);
    } catch (e2) {
      setErr(e2.message === "Failed to fetch" || e2.message === "Load failed" ? "Cannot reach the server. Check your connection and try again." : e2.message);
    } finally { setBusy(false); }
  };
  if (!open) return <li><button type="button" className="linkbtn" onClick={() => setOpen(true)}><Icon name="plus" size={16} />Review {item.name}</button></li>;
  return (
    <li>
      <form className="rv-form" onSubmit={send} noValidate>
        <b>How was {item.name}?</b>
        <StarInput value={rating} onChange={(n) => { setRating(n); setErr(""); }} name={`rv-${item.productId}`} />
        <label>
          <span>Your review <small>optional</small></span>
          <textarea rows={3} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="How long did it last? When do you wear it?" />
        </label>
        <small className="rv-hint">Shown with your first name and last initial, once we have checked it.</small>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="rv-act">
          <button className="cbtn" disabled={busy}>{busy ? "Sending…" : "Send review"}</button>
          <button type="button" className="linkbtn" onClick={() => { setOpen(false); setErr(""); }}>Cancel</button>
        </div>
      </form>
    </li>
  );
}

/**
 * Puts a finished order's perfumes back in the bag, at today's price and stock. It tops the bag up to what was ordered, so a second
 * press never doubles it. A perfume that is sold out leads to "Email me when it is back"; one no longer sold is left out.
 */
function BuyAgain({ o }) {
  const { products, demo, ready, add, qtyOf, toast, openBag, openProduct } = useStore();
  if (demo || !ready) return null;
  const lines = o.items.flatMap((i) => {
    for (const p of products) { const v = p.variants.find((x) => x.id === i.variantId); if (v) return [{ i, p, v }]; }
    return [];
  });
  const can = lines.filter((l) => l.v.stock > 0), out = lines.filter((l) => l.v.stock < 1);
  if (!lines.length) return null;
  const missing = ({ i, v }) => Math.min(i.qty, bagCap(v)) - qtyOf(bagKey(v));
  const held = can.every((l) => missing(l) <= 0);
  const onAgain = (e) => {
    const from = e.currentTarget;
    const added = can.filter((l) => missing(l) > 0).filter((l, n) => add(l.p, l.v, missing(l), { quiet: true, from: n ? null : from }));
    if (!added.length) return;
    toast([
      `${added.length === 1 ? added[0].p.name : `${added.length} perfumes`} added to your bag.`,
      can.length < o.items.length && "Some of this order is not available now.",
      added.some(({ i, v }) => i.qty > bagCap(v)) && "We have fewer than you ordered last time.",
      added.some(({ i, v }) => i.unitPrice !== Number(v.price)) && "Prices have changed since then.",
    ].filter(Boolean).join(" "), { label: "View bag", run: openBag });
  };
  return (
    <div className="myo-again">
      {can.length > 0 && (held
        ? <button type="button" className="ghost" onClick={openBag}><Icon name="check" size={18} />In your bag</button>
        : <button type="button" className="ghost" onClick={onAgain}>Buy again</button>)}
      {out.map(({ i, p }) => <button key={i.variantId} type="button" className="linkbtn" onClick={() => openProduct(p.id)}>{i.name} {i.sizeMl} ml is sold out. Get an email when it is back</button>)}
    </div>
  );
}

function Order({ o, toReview = [], thanks = [], onReviewed }) {
  const closed = o.status === "cancelled" || o.status === "returned";
  const reason = closed && lastEvent(o, o.status)?.note;
  const refunded = o.payment.status === "refunded";
  const [first] = o.items;
  const more = o.items.length - 1;
  const paid = o.payment.status;
  const payment = o.payment.method === "online"
    ? (paid === "paid" ? "Paid online" : refunded ? "Paid online, refunded" : "Online payment, not completed")
    : (paid === "paid" ? "Cash on delivery, paid" : "Cash on delivery");
  const tone = closed ? "stop" : o.status === "delivered" ? "done" : o.status === "awaiting" ? "wait" : "live";
  // Order lines carry the perfume's name, not its id: find it in the shop for its photo, else draw a stand-in bottle.
  const { products, settings } = useStore();
  const pic = products.find((p) => p.name === first.name) || { id: first.name, name: first.name, category: "" };
  return (
    <li className="myo">
      <div className="myo-top">
        <span className="myo-pic" data-panel={panelOf(pic)} aria-hidden="true"><Picture p={pic} /></span>
        <div className="myo-what">
          <h3>{first.name}{more > 0 && <span> and {more} more</span>}</h3>
          <p className="myo-sub">{more > 0 ? o.items.map((i) => `${i.name} ${i.sizeMl} ml × ${i.qty}`).join(", ") : [first.brand, `${first.sizeMl} ml × ${first.qty}`].filter(Boolean).join(", ")}</p>
          <p className="myo-meta">Order <span className="myo-no">{o.orderNo}</span> · {dayTime(o.createdAt)}</p>
        </div>
        <div className="myo-end">
          <b className="myo-price">{inr(o.total)}</b>
          <span className={`myo-status myo-status--${tone}`}>{LABEL[o.status] || o.status}</span>
        </div>
      </div>

      {o.status === "awaiting"
        ? <p className="myo-line">We are waiting for your online payment. Unpaid orders are released after a short while.</p>
        : <Track o={o} />}
      {closed && (reason || refunded) && (
        <p className="myo-line myo-line--stop">{reason && <>Reason: {reason}{/[.!?]$/.test(reason) ? "" : "."}</>}{reason && refunded && " "}{refunded && "Your refund has been issued."}</p>
      )}
      {closed && o.points.used > 0 && <p className="myo-line">The <b>{pts(o.points.used)}</b> you used {o.points.used === 1 ? "is" : "are"} back in your account.</p>}
      {o.trackingNo && (
        <p className="myo-line">Courier <b>{o.courier}</b>, tracking number <b className="myo-num">{o.trackingNo}</b></p>
      )}
      {o.status === "shipped" && o.expectedDelivery && (
        <p className="myo-line">Expected delivery <b>{longDay(o.expectedDelivery)}</b></p>
      )}

      {(closed || o.status === "delivered") && <BuyAgain o={o} />}

      {(toReview.length > 0 || thanks.length > 0) && (
        <div className="myo-review">
          {thanks.map((n) => <p key={n} className="myo-line" role="status"><Icon name="check" size={16} /> Thank you. Your review of {n} will show once we have checked it.</p>)}
          {toReview.length > 0 && <ul>{toReview.map((it) => <ReviewItem key={it.productId} item={it} onDone={onReviewed} />)}</ul>}
        </div>
      )}

      <details className="myo-more">
        <summary>Details <Icon name="chevron" size={16} /></summary>
        <ul>
          {o.items.map((i, n) => <li key={n}><span>{i.name}, {i.sizeMl} ml × {i.qty}</span><span>{inr(i.unitPrice * i.qty)}</span></li>)}
          {o.discount > 0 && <li><span>Coupon {o.couponCode}</span><span>−{inr(o.discount)}</span></li>}
          {o.points.used > 0 && <li><span>{pts(o.points.used)} used</span><span>−{inr(o.points.used)}</span></li>}
          <li><span>{o.delivery === "express" ? "Express delivery" : "Delivery"}</span><span>{o.shippingFee ? inr(o.shippingFee) : "Free"}</span></li>
          {o.giftWrap && <li><span>Gift wrapping</span><span>{inr(o.giftFee)}</span></li>}
          <li className="myo-sum"><span>Total</span><span>{inr(o.total)}</span></li>
        </ul>
        <dl>
          <div><dt>Delivering to</dt><dd>{o.address.line1}, {o.address.city}, {o.address.state} {o.address.pincode}</dd></div>
          <div><dt>Payment</dt><dd>{payment}</dd></div>
          {settings.points && !closed && o.status !== "awaiting" && o.points.earn > 0 && <div><dt>Points</dt><dd>{o.status === "delivered" ? `This order brought you ${pts(o.points.earn)}` : `${pts(o.points.earn)} when it is delivered`}</dd></div>}
          {o.giftNote && <div><dt>Card message</dt><dd>“{o.giftNote}”</dd></div>}
        </dl>
      </details>
    </li>
  );
}

/** One turn of the refresh icon, in ms: the same as .myo-refresh in styles.css. */
const TURN = 700;

/** The signed-in customer's orders and where each one has got to. Checks again every minute and when the tab comes back. */
export default function MyOrders({ onCount }) {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [canReview, setCanReview] = useState([]);
  const [thanks, setThanks] = useState([]); // [orderNo, perfume name] of reviews sent on this visit

  const load = useCallback(async () => {
    // Perfumes from delivered orders still waiting for a review. Not needed to show the orders, so failures stay quiet.
    authFetch("/api/reviews/eligible", { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null)).then((d) => d && setCanReview(d.items)).catch(() => {});
    setBusy(true);
    try {
      const res = await authFetch("/api/orders/mine", { headers: { Accept: "application/json" } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load your orders");
      setOrders(data.items); setError(""); onCount?.(data.items.length);
    } catch (e) {
      setError(e.message === "Failed to fetch" || e.message === "Load failed" ? "Cannot reach the server. Check your connection and try again." : e.message);
    } finally { setBusy(false); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The icon turns only when it is pressed, not for the checks the page makes by itself, and always finishes the turn it is on.
  const [turning, setTurning] = useState(false);
  const refresh = async () => {
    if (turning) return;
    const since = Date.now();
    setTurning(true);
    await load();
    await new Promise((r) => setTimeout(r, TURN - ((Date.now() - since) % TURN)));
    setTurning(false);
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    const onShow = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onShow); };
  }, [load]);

  return (
    <div className="myorders">
      <button type="button" className="xbtn myo-refresh" onClick={refresh} aria-busy={turning} aria-label={turning ? "Refreshing your orders" : "Refresh your orders"} title="Refresh"><Icon name="refresh" /></button>
      {error && <p className="err" role="alert">{error}</p>}
      {!orders && !error && <p className="hint" role="status">Loading your orders…</p>}
      {orders && orders.length === 0 && <p className="hint">You have not placed any orders yet. <a href="#shop">See all perfumes</a>.</p>}
      {orders && orders.length > 0 && <ul className="myo-list" aria-busy={busy}>{orders.map((o) => (
        <Order key={o.orderNo} o={o} toReview={o.status === "delivered" ? canReview.filter((e) => e.orderNo === o.orderNo) : []}
          thanks={thanks.filter(([no]) => no === o.orderNo).map(([, n]) => n)}
          onReviewed={(it) => { setThanks((t) => [...t, [it.orderNo, it.name]]); setCanReview((c) => c.filter((e) => e.productId !== it.productId)); }} />
      ))}</ul>}
    </div>
  );
}
