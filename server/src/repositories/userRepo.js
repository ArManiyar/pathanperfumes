import { randomUUID } from "crypto";
import { query } from "../config/db.js";

const PUBLIC = "id, name, email, email_verified_at, phone, phone_verified_at, role, created_at";

/** Is the contact the person is using (email or sms) proven? */
export const isVerified = (user, channel) =>
  Boolean(channel === "email" ? user.email_verified_at : user.phone_verified_at);

export const findById = async (id) =>
  (await query(`SELECT ${PUBLIC} FROM users WHERE id = ?`, [id]))[0] || null;

/** The user, but only while the session they signed in with still exists (signing out deletes it). */
export const findBySession = async (id, sessionId) =>
  (await query(
    `SELECT ${PUBLIC} FROM users WHERE id = ? AND EXISTS (
       SELECT 1 FROM sessions s WHERE s.id = ? AND s.user_id = users.id AND s.expires_at > CURRENT_TIMESTAMP(3))`,
    [id, sessionId]
  ))[0] || null;

/** Includes password_hash: only for password checks. Never send it to clients. */
export const findByIdWithHash = async (id) =>
  (await query(`SELECT ${PUBLIC}, password_hash FROM users WHERE id = ?`, [id]))[0] || null;

// Emails are stored and looked up in lowercase and compared letter for letter (migration 024); phones are stored as
// +E.164. A plain equality check therefore uses the unique index.
const COLUMN = { email: "email", sms: "phone" };

/** The account's own email or phone. Codes go here, never to the address someone typed. */
export const contactOf = (user, channel) => user[COLUMN[channel]];

export const findByContact = async (channel, value) =>
  (await query(`SELECT ${PUBLIC}, password_hash FROM users WHERE ${COLUMN[channel]} = ?`, [value]))[0] || null;

/**
 * Create an account. Email signups get `email`, mobile signups get `phone`.
 * `verified: true` (used by the seed script) marks that contact as already proven.
 */
export const create = async ({ name, channel, destination, passwordHash, role = "customer", verified = false }) => {
  const id = randomUUID();
  const email = channel === "email" ? destination.toLowerCase() : null;
  const phone = channel === "sms" ? destination : null;
  await query(
    `INSERT INTO users (id, name, email, phone, password_hash, role, email_verified_at, phone_verified_at)
     VALUES (?, ?, ?, ?, ?, ?, ${verified && email ? "CURRENT_TIMESTAMP(3)" : "NULL"}, ${verified && phone ? "CURRENT_TIMESTAMP(3)" : "NULL"})`,
    [id, name, email, phone, passwordHash, role]
  );
  return findById(id);
};

/** Someone signing up again with a contact they never verified: refresh their details instead of blocking them. */
export const refreshUnverified = (id, { name, passwordHash }) =>
  query("UPDATE users SET name = ?, password_hash = ? WHERE id = ?", [name, passwordHash, id]);

export const markVerified = (id, channel) =>
  query(`UPDATE users SET ${channel === "email" ? "email_verified_at" : "phone_verified_at"} = CURRENT_TIMESTAMP(3) WHERE id = ?`, [id]);

/** Replace the password, but only if it is still `previousHash`. Returns false if it changed meanwhile. */
export const replacePassword = async (id, previousHash, passwordHash) =>
  (await query("UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?", [passwordHash, id, previousHash])).affectedRows === 1;

export const countAdmins = async () =>
  Number((await query("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'"))[0].n);

/** Permanently delete the account (its one-time codes go with it). */
export const remove = async (id) => (await query("DELETE FROM users WHERE id = ?", [id])).affectedRows > 0;
