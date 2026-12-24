import { query } from "../config/db.js";
import { HttpError } from "../utils/errors.js";
import * as settings from "../repositories/settingsRepo.js";
import { getOrder } from "../repositories/adminRepo.js";
import { sendMail } from "./notify.js";
import { emailContext, photoUrl } from "./emailContext.js";
import { alertTestEmail, ownerOrderEmail } from "./emailTemplates.js";

/**
 * Emails the owner about every new order: a cash order as soon as it is placed, an online one once it is paid. A payment that
 * arrives after its order was cancelled is announced too, because it has to be refunded.
 * orders.owner_alerted_at remembers who has been told, so an order is announced once, and one whose email failed is tried
 * again by the sweep in index.js for a day.
 */

/** An order worth announcing that has not been. A cash order cancelled before the email got out is no longer news. */
const DUE = "owner_alerted_at IS NULL AND ((payment_method = 'cod' AND status <> 'cancelled') OR payment_status = 'paid')";

/** Where alerts go: the address chosen in Store design, else the business email, else the admin accounts. */
async function recipients() {
  const { alerts, business } = await settings.get();
  if (!alerts.enabled) return null;
  if (alerts.email || business.email) return [alerts.email || business.email];
  return (await query("SELECT email FROM users WHERE role = 'admin' AND email IS NOT NULL")).map((u) => u.email);
}

/** Announce one order. Returns true if this call sent the email. */
async function alert(orderId) {
  // Claim it first, so the order and the sweep (or a second server) can never both send.
  const claim = await query(
    `UPDATE orders SET owner_alerted_at = UTC_TIMESTAMP(3), updated_at = updated_at
      WHERE id = ? AND ${DUE}`, [orderId]);
  if (!claim.affectedRows) return false;
  try {
    const to = await recipients();
    if (!to) return false; // switched off
    if (!to.length) throw new Error("no address to send to. Set one in Store design > Checkout");
    const order = await getOrder(orderId);
    const items = order.items.map((i) => ({ ...i, photo: photoUrl(i.image) }));
    await sendMail({ to: to.join(", "), replyTo: order.customer.email || undefined, ...ownerOrderEmail({ order: { ...order, items }, ctx: await emailContext() }) });
    return true;
  } catch (e) {
    await query("UPDATE orders SET owner_alerted_at = NULL, updated_at = updated_at WHERE id = ?", [orderId]);
    throw e;
  }
}

/** Fire and forget: an alert never delays or fails the customer's order. */
export function alertOwner(orderNo) {
  if (!orderNo) return;
  query("SELECT id FROM orders WHERE order_no = ?", [orderNo])
    .then(([o]) => o && alert(o.id))
    .catch((e) => console.error(`Owner alert for ${orderNo} failed, will try again:`, e.message));
}

/** Orders of the last day the owner has not been told about (the mail server was down, or this server stopped mid-way). */
export async function retryAlerts() {
  const due = await query(
    `SELECT id, order_no FROM orders
      WHERE ${DUE}
        AND COALESCE(paid_at, created_at) BETWEEN UTC_TIMESTAMP(3) - INTERVAL 1 DAY AND UTC_TIMESTAMP(3) - INTERVAL 1 MINUTE
      ORDER BY created_at LIMIT 20`);
  for (const o of due) {
    try { await alert(o.id); }
    catch (e) { console.error(`Owner alert for ${o.order_no} failed, will try again:`, e.message); break; } // the next would most likely fail too
  }
}

/** "Send a test" in the admin panel. Says plainly what went wrong, because this is how the owner finds out that email is not working. */
export async function sendTestAlert(email) {
  const to = email ? [email] : (await recipients()) || [];
  if (!to.length) throw new HttpError(400, "Enter the email address that should get the alerts");
  try {
    await sendMail({ to: to.join(", "), ...alertTestEmail({ ctx: await emailContext() }) });
  } catch (e) {
    if (e instanceof HttpError) throw e;
    console.error("Test alert failed:", e.message);
    throw new HttpError(502, "The email could not be sent. Check the email settings (SMTP) on the server");
  }
  return { sentTo: to };
}
