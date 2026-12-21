import { query } from "../config/db.js";
import { sendMail } from "./notify.js";
import { emailContext, photoUrl } from "./emailContext.js";
import { orderEmail } from "./emailTemplates.js";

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
