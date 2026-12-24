import { randomUUID } from "crypto";
import { query } from "../config/db.js";

/**
 * Loyalty points. One point takes ₹1 off a later order, and that never changes, so points a customer holds keep their worth.
 *
 * Every change is a row in point_moves and a balance is the sum of its rows. The functions that take `db` run inside the transaction
 * that changes the order, so an order and its points can never disagree:
 *   placed        the points used are taken away at once (an online order holds them, like its stock, until it is paid)
 *   cancelled     the points used come back
 *   delivered     the points earned arrive
 *   returned      the points used come back, the points earned are taken back
 * A balance may drop below zero when points from a returned order were already spent: the next ones fill the gap first.
 */

/** Whole points for a percentage of an amount in rupees, counted in paise so no fraction is lost to rounding. */
const share = (rupees, percent) => Math.floor((Math.round(rupees * 100) * percent) / 10000);

/** What an order brings: `rate` points for every ₹100 paid for perfumes. Delivery and gift wrapping bring none. */
export const earnedOn = (paid, rate) => Math.max(0, share(paid, rate));
/** The most points an order can take: what the customer has, up to the owner's share of the perfumes' price. */
export const usableOn = (price, balance, percent) => Math.max(0, Math.min(balance, share(price, percent)));

/**
 * To spend from a balance, lock the customer's row first and read this only once every other lock is held: MariaDB refuses to lock a
 * row that someone else changed after a plain read like this one.
 */
export const balanceOf = async (userId, db) =>
  Number((await query("SELECT COALESCE(SUM(points), 0) AS n FROM point_moves WHERE user_id = ?", [userId], db))[0].n);

const add = (db, userId, orderId, kind, points) =>
  query("INSERT INTO point_moves (id, user_id, order_id, kind, points) VALUES (?, ?, ?, ?, ?)", [randomUUID(), userId, orderId, kind, points], db);

/** Undo an order's `kind` row with its opposite, exactly as many points as it moved. */
const undo = (db, orderId, kind, as) =>
  query(
    `INSERT INTO point_moves (id, user_id, order_id, kind, points)
     SELECT ?, m.user_id, m.order_id, ?, -m.points FROM point_moves m WHERE m.order_id = ? AND m.kind = ?`, [randomUUID(), as, orderId, kind], db);

export const take = (db, userId, orderId, points) => add(db, userId, orderId, "used", -points);

/**
 * An order moved to `to`. `o` is its row as it was, locked: { id, user_id, status, points_used, points_earn }.
 * Call this before touching stock: a new order locks the customer first and the stock second, and two transactions that lock in
 * opposite orders stop each other. Nothing happens for a customer who has deleted their account.
 */
export async function follow(db, o, to) {
  if (!o.user_id) return;
  const closes = to === "cancelled" || to === "returned";
  if (closes && o.points_used > 0) await undo(db, o.id, "used", "refunded");
  if (to === "returned" && o.status === "delivered" && o.points_earn > 0) await undo(db, o.id, "earned", "reversed");
  if (to === "delivered" && o.points_earn > 0) await add(db, o.user_id, o.id, "earned", o.points_earn);
}

/** The customer's own view: what they have, what is still on its way, and the latest changes. */
export async function forUser(userId, limit = 50) {
  const [balance, [{ coming }], moves] = await Promise.all([
    balanceOf(userId),
    query("SELECT COALESCE(SUM(points_earn), 0) AS coming FROM orders WHERE user_id = ? AND status IN ('pending','confirmed','packed','shipped')", [userId]),
    query(
      `SELECT m.kind, m.points, m.created_at, o.order_no, o.status FROM point_moves m LEFT JOIN orders o ON o.id = m.order_id
        WHERE m.user_id = ? ORDER BY m.created_at DESC, m.id LIMIT ?`, [userId, limit]),
  ]);
  return { balance, coming: Number(coming), moves: moves.map((m) => ({ kind: m.kind, points: m.points, at: m.created_at, orderNo: m.order_no, orderStatus: m.status })) };
}

/** For the owner: what customers hold (money off that is still to be given), what is on its way, and what has been used. */
export async function summary() {
  const [[held], [coming], [used]] = await Promise.all([
    query("SELECT COUNT(*) AS customers, COALESCE(SUM(b.n), 0) AS points FROM (SELECT SUM(points) AS n FROM point_moves GROUP BY user_id HAVING SUM(points) > 0) b"),
    query("SELECT COALESCE(SUM(points_earn), 0) AS points FROM orders WHERE user_id IS NOT NULL AND status IN ('pending','confirmed','packed','shipped')"),
    query("SELECT COUNT(*) AS orders, COALESCE(SUM(points_used), 0) AS points FROM orders WHERE points_used > 0 AND status NOT IN ('awaiting','cancelled','returned')"),
  ]);
  return { held: Number(held.points), customers: Number(held.customers), coming: Number(coming.points), used: Number(used.points), usedOrders: Number(used.orders) };
}
