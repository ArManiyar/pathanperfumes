import { query } from "../config/db.js";
import { sendMail } from "./notify.js";

/**
 * Tells the customer by email when an admin moves their order along (accepted, packed, shipped, …).
 * Best effort: it runs after the change is saved, and a mail that fails never undoes or blocks the change.
 */

const MESSAGES = {
  confirmed: { subject: "Your order is confirmed", lead: "Good news: we have accepted your order and are getting it ready." },
  packed: { subject: "Your order is packed", lead: "Your order is packed and will be handed to the courier soon." },
  shipped: { subject: "Your order is on its way", lead: "Your order has left us and is on its way to you." },
  delivered: { subject: "Your order has been delivered", lead: "Your order has been delivered. We hope you enjoy your fragrance." },
  cancelled: { subject: "Your order has been cancelled", lead: "Your order has been cancelled." },
  returned: { subject: "Your return has been received", lead: "We have received your returned order." },
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const inr = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const storeUrl = () => (process.env.STORE_URL || (process.env.CORS_ORIGIN || "http://localhost:3000").split(",")[0]).trim().replace(/\/+$/, "");

/** `order` is the admin view of the order after the change (repositories/adminRepo getOrder). */
export async function sendStatusEmail(order, note) {
  const msg = MESSAGES[order.status];
  if (!msg) return;
  // The email saved on the order, else the one on the customer's account now (they may have added it since).
  const [row] = await query(
    "SELECT COALESCE(o.customer_email, u.email) AS email FROM orders o LEFT JOIN users u ON u.id = o.user_id WHERE o.id = ?", [order.id]
  );
  const to = row?.email;
  if (!to) return; // a mobile-only customer: nothing to send to

  const name = order.customer.name.split(" ")[0];
  const shipping = order.status === "shipped" && order.courier ? `Courier: ${order.courier}\nTracking number: ${order.trackingNo}` : "";
  const reason = ["cancelled", "returned"].includes(order.status) && note ? `Reason: ${note}` : "";
  const refund = order.status === "cancelled" && order.payment.status === "paid" ? "As you paid online, your refund will be processed to the same account." : "";
  const lines = order.items.map((i) => `${i.name} ${i.sizeMl} ml x ${i.qty}`);
  const link = `${storeUrl()}/#orders`;

  const text = [
    `Hi ${name},`, "", msg.lead, "", `Order ${order.orderNo}`, ...lines, `Total: ${inr(order.total)}`,
    ...[shipping, reason, refund].filter(Boolean).flatMap((t) => ["", t]),
    "", `See your order any time in My orders: ${link}`, "", "Pathan Perfumes",
  ].join("\n");

  const html = `<div style="font-family:Georgia,serif;max-width:480px;margin:auto;color:#2b1a1a">
    <h2 style="font-weight:500;letter-spacing:.08em">PATHAN PERFUMES</h2>
    <p>Hi ${esc(name)},</p>
    <p>${esc(msg.lead)}</p>
    <p style="margin:18px 0 6px"><b>Order ${esc(order.orderNo)}</b></p>
    <ul style="padding-left:18px;margin:0">${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
    <p style="margin:8px 0 0">Total: <b>${esc(inr(order.total))}</b></p>
    ${shipping ? `<p>Courier: <b>${esc(order.courier)}</b><br>Tracking number: <b>${esc(order.trackingNo)}</b></p>` : ""}
    ${reason ? `<p>${esc(reason)}</p>` : ""}
    ${refund ? `<p>${esc(refund)}</p>` : ""}
    <p style="margin:24px 0"><a href="${esc(link)}" style="background:#7c4b35;color:#fff;padding:12px 22px;border-radius:99px;text-decoration:none">View my orders</a></p>
    <p style="color:#7b6b62;font-size:14px">Questions about your order? Just reply to this email.</p></div>`;

  await sendMail({ to, subject: `${msg.subject} (${order.orderNo})`, text, html });
}
