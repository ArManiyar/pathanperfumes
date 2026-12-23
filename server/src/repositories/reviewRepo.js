import { randomUUID } from "crypto";
import { query } from "../config/db.js";

export const REVIEW_STATUSES = ["pending", "approved", "hidden"];

/** "Ayesha Khan" -> "Ayesha K.", so a review never shows a customer's full name. */
export const shortName = (name) => {
  const [first = "", ...rest] = String(name || "").trim().split(/\s+/);
  const last = rest.length ? rest[rest.length - 1][0] : "";
  return first ? `${first}${last ? ` ${last.toUpperCase()}.` : ""}` : "A customer";
};

/**
 * Perfumes this customer may review: in one of their delivered orders, still on the store, not reviewed yet.
 * Each comes with the most recent delivered order that held it.
 */
export async function eligible(userId) {
  const rows = await query(
    `SELECT v.product_id, p.name, p.slug, MAX(o.created_at) AS bought_at,
            SUBSTRING_INDEX(GROUP_CONCAT(o.id ORDER BY o.created_at DESC), ',', 1) AS order_id,
            SUBSTRING_INDEX(GROUP_CONCAT(o.order_no ORDER BY o.created_at DESC), ',', 1) AS order_no
       FROM orders o
       JOIN order_items i ON i.order_id = o.id
       JOIN product_variants v ON v.id = i.variant_id
       JOIN products p ON p.id = v.product_id
      WHERE o.user_id = ? AND o.status = 'delivered' AND p.is_active = 1
        AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.user_id = o.user_id AND r.product_id = v.product_id)
      GROUP BY v.product_id, p.name, p.slug
      ORDER BY bought_at DESC LIMIT 100`, [userId]
  );
  return rows.map((r) => ({ productId: r.product_id, name: r.name, slug: r.slug, orderId: r.order_id, orderNo: r.order_no }));
}

/** Ids of perfumes this customer has already reviewed, whatever the review's status. */
export const reviewedIds = async (userId) =>
  (await query("SELECT product_id FROM reviews WHERE user_id = ?", [userId])).map((r) => r.product_id);

export async function create({ productId, userId, orderId, rating, body }) {
  const id = randomUUID();
  await query("INSERT INTO reviews (id, product_id, user_id, order_id, rating, body) VALUES (?, ?, ?, ?, ?, ?)",
    [id, productId, userId, orderId, rating, body]);
  return id;
}

/** Approved reviews of one perfume, newest first, with the average over all of them. */
export async function listApproved(productId, limit = 20) {
  const [rows, [sum]] = await Promise.all([
    query(
      `SELECT r.id, r.rating, r.body, r.created_at, u.name
         FROM reviews r JOIN users u ON u.id = r.user_id
        WHERE r.product_id = ? AND r.status = 'approved'
        ORDER BY r.created_at DESC LIMIT ?`, [productId, limit]
    ),
    query("SELECT AVG(rating) AS avg, COUNT(*) AS n FROM reviews WHERE product_id = ? AND status = 'approved'", [productId]),
  ]);
  return {
    rating: { avg: sum.n ? Math.round(Number(sum.avg) * 10) / 10 : 0, count: Number(sum.n) },
    items: rows.map((r) => ({ id: r.id, rating: r.rating, body: r.body, createdAt: r.created_at, author: shortName(r.name) })),
  };
}

/** productId -> { avg, count } for every perfume with an approved review. One grouped query for the whole shop. */
export async function summaries() {
  const rows = await query("SELECT product_id, AVG(rating) AS avg, COUNT(*) AS n FROM reviews WHERE status = 'approved' GROUP BY product_id");
  return new Map(rows.map((r) => [r.product_id, { avg: Math.round(Number(r.avg) * 10) / 10, count: Number(r.n) }]));
}

// ----- admin -----
export async function adminList(status) {
  const rows = await query(
    `SELECT r.id, r.rating, r.body, r.status, r.created_at, r.product_id, p.name AS product_name,
            u.name AS user_name, o.order_no
       FROM reviews r
       JOIN products p ON p.id = r.product_id
       JOIN users u ON u.id = r.user_id
       JOIN orders o ON o.id = r.order_id
      WHERE r.status = ? ORDER BY r.created_at ${status === "pending" ? "ASC" : "DESC"} LIMIT 300`, [status]
  );
  return rows.map((r) => ({
    id: r.id, rating: r.rating, body: r.body, status: r.status, createdAt: r.created_at,
    productId: r.product_id, productName: r.product_name, customer: r.user_name, author: shortName(r.user_name), orderNo: r.order_no,
  }));
}

export async function counts() {
  const rows = await query("SELECT status, COUNT(*) AS n FROM reviews GROUP BY status");
  return Object.fromEntries(REVIEW_STATUSES.map((s) => [s, Number(rows.find((r) => r.status === s)?.n || 0)]));
}

export const setStatus = async (id, status) =>
  (await query("UPDATE reviews SET status = ? WHERE id = ?", [status, id])).affectedRows > 0;
