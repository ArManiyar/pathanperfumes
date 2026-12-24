import { randomUUID } from "crypto";
import { query } from "../config/db.js";

/**
 * People waiting for a sold-out size. An alert is for a perfume and a size in ml, not for a variant id, so it survives the owner
 * replacing the size list. It is deleted as soon as its email has gone out.
 */

/** One address can wait for this many sizes, so nobody can fill a stranger's inbox. */
const MAX_PER_EMAIL = 20;

/** A size of a perfume that is on sale: { stock }, or null. */
export const findSize = async (productId, sizeMl) =>
  (await query(
    `SELECT v.stock FROM product_variants v JOIN products p ON p.id = v.product_id
      WHERE p.id = ? AND p.is_active = 1 AND v.size_ml = ?`, [productId, sizeMl]))[0] || null;

/** Asking twice is fine: the first row is kept. Beyond the limit nothing is saved. */
export async function add({ productId, sizeMl, email }) {
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM stock_alerts WHERE email = ?", [email]);
  if (Number(n) >= MAX_PER_EMAIL) return;
  await query(
    "INSERT INTO stock_alerts (id, product_id, size_ml, email) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE email = stock_alerts.email",
    [randomUUID(), productId, sizeMl, email]);
}

/** How many people wait for each size: [{ productId, sizeMl, n }]. For the owner, who sees numbers and no addresses. */
export const counts = async () =>
  (await query("SELECT product_id, size_ml, COUNT(*) AS n FROM stock_alerts GROUP BY product_id, size_ml"))
    .map((r) => ({ productId: r.product_id, sizeMl: r.size_ml, n: Number(r.n) }));

/** Not being sent right now. A claim older than an hour was left behind by a server that stopped mid-way. */
const FREE = "(a.claimed_at IS NULL OR a.claimed_at < UTC_TIMESTAMP(3) - INTERVAL 1 HOUR)";

/** Alerts whose size can be bought again, longest wait first; ones that failed before go to the back. */
export const due = (limit) =>
  query(
    `SELECT a.id, a.email, a.attempts, a.size_ml, v.price, p.name, p.brand, p.slug, p.image
       FROM stock_alerts a
       JOIN products p ON p.id = a.product_id AND p.is_active = 1
       JOIN product_variants v ON v.product_id = a.product_id AND v.size_ml = a.size_ml AND v.stock > 0
      WHERE ${FREE} ORDER BY a.attempts, a.created_at LIMIT ?`, [limit]);

/** Take an alert before sending it, so two sweeps (or two servers) never both send. */
export const claim = async (id) =>
  (await query(`UPDATE stock_alerts a SET a.claimed_at = UTC_TIMESTAMP(3) WHERE a.id = ? AND ${FREE}`, [id])).affectedRows > 0;

export const release = (id) => query("UPDATE stock_alerts SET claimed_at = NULL, attempts = attempts + 1 WHERE id = ?", [id]);
export const remove = (id) => query("DELETE FROM stock_alerts WHERE id = ?", [id]);

/** Nobody still expects an email a year later. */
export const forgetOld = () => query("DELETE FROM stock_alerts WHERE created_at < UTC_TIMESTAMP(3) - INTERVAL 1 YEAR");
