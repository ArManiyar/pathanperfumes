import { randomUUID } from "crypto";
import { query } from "../config/db.js";

const PUBLIC = "id, name, email, phone, role, created_at";

export const findById = async (id) =>
  (await query(`SELECT ${PUBLIC} FROM users WHERE id = ?`, [id]))[0] || null;

// Emails are stored lowercase and the column collation is case-insensitive,
// so a plain equality check is case-insensitive and uses the unique index.

/** Includes password_hash: only for login checks. Never send it to clients. */
export const findByEmailWithHash = async (email) =>
  (await query(`SELECT ${PUBLIC}, password_hash FROM users WHERE email = ?`, [email]))[0] || null;

export const emailExists = async (email) =>
  (await query("SELECT 1 FROM users WHERE email = ?", [email])).length > 0;

export const create = async ({ name, email, phone = null, passwordHash, role = "customer" }) => {
  const id = randomUUID();
  await query(
    `INSERT INTO users (id, name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?, ?)`,
    [id, name, email.toLowerCase(), phone || null, passwordHash, role]
  );
  return findById(id);
};
