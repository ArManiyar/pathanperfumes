import { Icon } from "../components/Icons.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { useStore } from "../store/Store.jsx";
import { inr, askUrl } from "../lib/catalog.js";

/** Thank you: order number, what happens next, and where to follow it. Reached only right after placing an order. */
export default function OrderPlaced() {
  const { placed } = useStore();
  const { open } = useAuth();
  if (!placed) {
    return (
      <section className="page placed"><div className="narrow">
        <h1 className="ph"><span className="it">Your orders</span><span className="big2">Nothing placed just now</span></h1>
        <p>Your past orders and their progress are in your account.</p>
        <div className="row"><button type="button" className="cbtn" onClick={() => open("orders")}>See my orders</button><a className="ghost" href="#shop">Back to shop</a></div>
      </div></section>
    );
  }
  const a = placed.address || {};
  const express = placed.delivery === "express";
  const steps = [
    ["Order placed", "Just now", true],
    placed.status === "confirmed"
      ? ["Confirmed", "Done. We are getting it ready", true]
      : ["Confirmed", "We check it and confirm, usually within a few hours", false],
    ["Packed and shipped", "You get the tracking number", false],
    ["Delivered", express ? "In 1–2 working days" : "In 3–5 working days", false],
  ];
  return (
    <section className="page placed">
      <div className="narrow">
        <span className="tick" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" /><path d="M15 27l7 7 15-16" /></svg></span>
        <h1 className="ph"><span className="it">Thank you{a.name ? `, ${a.name.split(" ")[0]}` : ""}</span><span className="big2">Your order is placed</span></h1>
        <p className="ono">Order number <b>{placed.orderNo}</b></p>
        <p>{placed.paid
          ? <>We have received your payment of <b>{inr(placed.total)}</b>.</>
          : <>Please keep <b>{inr(placed.total)}</b> ready in cash. You pay when the parcel reaches you.</>}
          {" "}{placed.email ? <>We have emailed the details to <b>{placed.email}</b>.</> : null}</p>
        <ol className="tl">{steps.map(([t, d, on]) => <li key={t} className={on ? "on" : ""}><b>{t}</b><span>{d}</span></li>)}</ol>
        <div className="placed-meta">
          <div><span className="k">Delivering to</span><span>{[a.name, a.line1, [a.city, a.state].filter(Boolean).join(", "), a.pincode].filter(Boolean).join(" · ")}</span></div>
          <div><span className="k">Delivery</span><span>{express ? "Express" : "Standard"}{placed.giftWrap ? " · Gift wrapped" : ""}</span></div>
          {placed.giftNote && <div><span className="k">Card message</span><span>“{placed.giftNote}”</span></div>}
        </div>
        <div className="row">
          <button type="button" className="cbtn" onClick={() => open("orders")}>Track my order <Icon name="arrow" size={18} /></button>
          <a className="ghost" href="#shop">Continue shopping</a>
        </div>
        <p className="fine">A question about this order? <a href={askUrl(`Hello, I have a question about my order ${placed.orderNo}.`)} target="_blank" rel="noopener noreferrer">Message us on WhatsApp</a>.</p>
      </div>
    </section>
  );
}
