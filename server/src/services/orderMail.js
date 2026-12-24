import { query } from "../config/db.js";
import { sendMail } from "./notify.js";
import { emailContext, photoUrl } from "./emailContext.js";
import { orderEmail } from "./emailTemplates.js";
import { getOrder } from "../repositories/adminRepo.js";
import { idByOrderNo } from "../repositories/orderRepo.js";
import { alertOwner } from "./ownerAlert.js";

/**
 * Tells the customer by email when an admin moves their order along (accepted, packed, shipped, …).
 * Best effort: it runs after the change is saved, and a mail that fails never undoes or blocks the change.
 * The wording and look of each email live in emailTemplates.js.
 */

/** `order` is the admin view of the order after the change (repositories/adminRepo getOrder). */
export async function sendStatusEmail(order, note) {
  // The email saved on the order, else the one on the customer's account now (they may have added it since).
  const [row] = await query(
    "SELECT COALESCE(o.customer_email, u.email) AS email FROM orders o LEFT JOIN users u ON u.id = o.user_id WHERE o.id = ?", [order.id]
  );
  const to = row?.email;
  if (!to) return; // a mobile-only customer: nothing to send to

  const photos = await query(
    `SELECT DISTINCT i.sku, p.image FROM order_items i JOIN product_variants v ON v.id = i.variant_id JOIN products p ON p.id = v.product_id
      WHERE i.order_id = ?`, [order.id]
  ).catch(() => []); // photos are a nicety: without them the email still goes, with plain tiles
  const items = order.items.map((i) => ({ ...i, photo: photoUrl(photos.find((r) => r.sku === i.sku)?.image) }));

  const mail = orderEmail({ order: { ...order, items }, note, ctx: await emailContext() });
  if (mail) await sendMail({ to, ...mail });
}

/**
 * A new order is real: cash on delivery placed, or an online payment verified. Tells the owner, and sends the customer
 * "your order is confirmed", or "we have your order" when it waits for the owner to confirm it.
 * `result` is what placeOrder or markPaid returned. Fire and forget: mail never delays or fails the order.
 */
export function mailNewOrder(result) {
  if (!result?.orderNo || result.already || !["pending", "confirmed", "cancelled"].includes(result.status)) return;
  alertOwner(result.orderNo);
  if (result.late) return; // paid after it was cancelled: the owner refunds it, and nothing is on its way to the customer
  (async () => {
    const id = await idByOrderNo(result.orderNo);
    const order = id && (await getOrder(id));
    if (order) await sendStatusEmail(order, "");
  })().catch((err) => console.error(`New order email for ${result.orderNo} failed:`, err.message));
}
