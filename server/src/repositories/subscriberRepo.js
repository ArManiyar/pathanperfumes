import { randomUUID } from "crypto";
import { query } from "../config/db.js";

/** Save an email for the newsletter. Signing up twice is fine: the first row is kept. */
export const add = (email) =>
  query("INSERT INTO newsletter_subscribers (id, email) VALUES (?, ?) ON DUPLICATE KEY UPDATE email = email", [randomUUID(), email]);

const toSubscriber = (r) => ({ id: r.id, email: r.email, createdAt: r.created_at });

/** Newest first. q matches any part of the address. */
export async function list({ q, page, limit }) {
  const where = q ? "WHERE email LIKE ?" : "";
  const params = q ? [`%${q.replace(/[\\%_]/g, "\\$&")}%`] : [];
  const [rows, [{ total }]] = await Promise.all([
    query(`SELECT * FROM newsletter_subscribers ${where} ORDER BY created_at DESC, id LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]),
    query(`SELECT COUNT(*) AS total FROM newsletter_subscribers ${where}`, params),
  ]);
  return { items: rows.map(toSubscriber), total: Number(total), page, pages: Math.max(Math.ceil(Number(total) / limit), 1) };
}

export const all = async () => (await query("SELECT * FROM newsletter_subscribers ORDER BY created_at DESC, id")).map(toSubscriber);

export const remove = async (id) => (await query("DELETE FROM newsletter_subscribers WHERE id = ?", [id])).affectedRows > 0;
