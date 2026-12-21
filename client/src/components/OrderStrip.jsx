import { useCallback, useEffect, useState } from "react";
import { Icon } from "./Icons.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { authFetch } from "../auth/session.js";

/** What the bar says while an order is on its way to the customer. Orders waiting for payment, delivered or closed show nothing. */
const SAYS = {
  pending: (o) => `We have your order ${o.orderNo} and will confirm it shortly.`,
  confirmed: (o) => `Order ${o.orderNo} is accepted and being prepared.`,
  packed: (o) => `Order ${o.orderNo} is packed and will be with the courier soon.`,
  shipped: (o) => `Order ${o.orderNo} is on its way${o.courier ? ` with ${o.courier}` : ""}.${o.expectedDelivery ? ` Expected ${shortDay(o.expectedDelivery)}.` : ""}`,
};

/** "YYYY-MM-DD" as "Thu, 24 Dec", short enough for one line on a phone; a calendar day, so no time zone moves it. */
const shortDay = (ymd) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

const HIDDEN_KEY = "pp_order_strip_hidden"; // "orderNo:status" the customer closed; a new status brings the bar back
const readHidden = () => { try { return localStorage.getItem(HIDDEN_KEY) || ""; } catch { return ""; } };

/**
 * A slim bar under the header for a signed-in customer whose newest order is still travelling:
 * where it has got to, and a link to follow it in My orders. Checks again every two minutes and when the tab comes back.
 */
export default function OrderStrip() {
  const { user, open: openAuth } = useAuth();
  const [order, setOrder] = useState(null);
  const [hidden, setHidden] = useState(readHidden);

  const load = useCallback(async () => {
    try {
      const res = await authFetch("/api/orders/mine", { headers: { Accept: "application/json" } });
      if (!res.ok) return;
      const { items = [] } = await res.json();
      setOrder(items.find((o) => SAYS[o.status]) || null); // newest first
    } catch { /* offline: keep what is showing */ }
  }, []);

  useEffect(() => {
    if (!user) { setOrder(null); return; }
    load();
    const t = setInterval(load, 120_000);
    const onShow = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onShow); };
  }, [user, load]);

  if (!order) return null;
  const id = `${order.orderNo}:${order.status}`;
  if (hidden === id) return null;

  const hide = () => { try { localStorage.setItem(HIDDEN_KEY, id); } catch { /* storage unavailable */ } setHidden(id); };

  return (
    <div className="order-strip" role="status">
      <div className="wrap order-strip-inner">
        <Icon name="truck" size={20} />
        <p>{SAYS[order.status](order)}</p>
        <button type="button" className="order-strip-link" onClick={() => openAuth("orders")}>Track order</button>
        <button type="button" className="order-strip-x" aria-label="Hide this message" onClick={hide}><Icon name="close" size={16} /></button>
      </div>
    </div>
  );
}
