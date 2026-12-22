import { query } from "../config/db.js";

/** Ids of the live perfumes a customer saved for later, newest first. Hidden or deleted perfumes drop out. */
export async function list(userId) {
  const rows = await query(
    `SELECT s.product_id FROM saved_products s JOIN products p ON p.id = s.product_id
      WHERE s.user_id = ? AND p.is_active = 1 ORDER BY s.created_at DESC LIMIT 200`, [userId]
  );
  return rows.map((r) => r.product_id);
}

/** Save several at once (used when a guest's hearts are carried into their account). Unknown ids are skipped. */
export async function add(userId, productIds) {
  if (!productIds.length) return;
  await query(
    `INSERT IGNORE INTO saved_products (user_id, product_id)
     SELECT ?, p.id FROM products p WHERE p.id IN (?)`, [userId, productIds]
  );
}

export const remove = (userId, productId) =>
  query("DELETE FROM saved_products WHERE user_id = ? AND product_id = ?", [userId, productId]);
