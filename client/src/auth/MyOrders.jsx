import { useCallback, useEffect, useState } from "react";
import { authFetch } from "./session.js";
import { inr } from "../lib/catalog.js";
import { Icon } from "../components/Icons.jsx";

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
    <ol className="track" aria-label="Order progress">
      {steps.map((s, i) => {
        const done = i <= last;
        const when = done && at(s);
        return (
          <li key={s} className={`${done ? "is-done" : ""}${closed && i === last ? " is-stop" : ""}`} aria-current={i === last ? "step" : undefined}>
            <span className="track-dot" aria-hidden="true" />
            <b>{LABEL[s]}</b>
            {when && <small>{day(when)}</small>}
          </li>
        );
      })}
    </ol>
  );
}

function Order({ o }) {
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
  return (
    <li className="myo">
      <p className="myo-meta">
        <span>Order {o.orderNo} · {dayTime(o.createdAt)}</span>
        <span className={`myo-status myo-status--${tone}`}>{LABEL[o.status] || o.status}</span>
      </p>
      <div className="myo-head">
        <h3>{first.name}{more > 0 && <span> and {more} more</span>}</h3>
        <b className="myo-price">{inr(o.total)}</b>
      </div>
      <p className="myo-sub">{more > 0 ? o.items.map((i) => `${i.name} ${i.sizeMl} ml × ${i.qty}`).join(", ") : [first.brand, `${first.sizeMl} ml × ${first.qty}`].filter(Boolean).join(", ")}</p>

      {o.status === "awaiting"
        ? <p className="myo-line">We are waiting for your online payment. Unpaid orders are released after a short while.</p>
        : <Track o={o} />}
      {closed && (reason || refunded) && (
        <p className="myo-line myo-line--stop">{reason && <>Reason: {reason}{/[.!?]$/.test(reason) ? "" : "."}</>}{reason && refunded && " "}{refunded && "Your refund has been issued."}</p>
      )}
      {o.trackingNo && (
        <p className="myo-line">Courier <b>{o.courier}</b>, tracking number <b className="myo-num">{o.trackingNo}</b></p>
      )}
      {o.status === "shipped" && o.expectedDelivery && (
        <p className="myo-line">Expected delivery <b>{longDay(o.expectedDelivery)}</b></p>
      )}

      <details className="myo-more">
        <summary>Details <Icon name="chevron" size={16} /></summary>
        <ul>
          {o.items.map((i, n) => <li key={n}><span>{i.name}, {i.sizeMl} ml × {i.qty}</span><span>{inr(i.unitPrice * i.qty)}</span></li>)}
          {o.discount > 0 && <li><span>Coupon {o.couponCode}</span><span>−{inr(o.discount)}</span></li>}
          <li><span>{o.delivery === "express" ? "Express delivery" : "Delivery"}</span><span>{o.shippingFee ? inr(o.shippingFee) : "Free"}</span></li>
          {o.giftWrap && <li><span>Gift wrapping</span><span>{inr(o.giftFee)}</span></li>}
          <li className="myo-sum"><span>Total</span><span>{inr(o.total)}</span></li>
        </ul>
        <dl>
          <div><dt>Delivering to</dt><dd>{o.address.line1}, {o.address.city}, {o.address.state} {o.address.pincode}</dd></div>
          <div><dt>Payment</dt><dd>{payment}</dd></div>
          {o.giftNote && <div><dt>Card message</dt><dd>“{o.giftNote}”</dd></div>}
        </dl>
      </details>
    </li>
  );
}

/** The signed-in customer's orders and where each one has got to. Checks again every minute and when the tab comes back. */
export default function MyOrders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const res = await authFetch("/api/orders/mine", { headers: { Accept: "application/json" } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load your orders");
      setOrders(data.items); setError("");
    } catch (e) {
      setError(e.message === "Failed to fetch" || e.message === "Load failed" ? "Cannot reach the server. Check your connection and try again." : e.message);
    } finally { setBusy(false); }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    const onShow = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onShow); };
  }, [load]);

  return (
    <div className="myorders">
      {error && <p className="err" role="alert">{error}</p>}
      {!orders && !error && <p className="hint" role="status">Loading your orders…</p>}
      {orders && orders.length === 0 && <p className="hint">You have not placed any orders yet. <a href="#shop">See all perfumes</a>.</p>}
      {orders && orders.length > 0 && <ul className="myo-list" aria-busy={busy}>{orders.map((o) => <Order key={o.orderNo} o={o} />)}</ul>}
      <p className="myo-refresh"><button type="button" className="linkbtn" onClick={load} disabled={busy}>{busy ? "Refreshing…" : "Refresh"}</button></p>
    </div>
  );
}
