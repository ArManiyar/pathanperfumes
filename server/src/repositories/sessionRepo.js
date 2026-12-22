import { query } from "../config/db.js";

/** All SQL for sign-in sessions. The rules (rotation, expiry, reuse) live in services/sessionService.js. */

export const insert = ({ id, userId, tokenHash, expiresAt }) =>
  query("INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)", [id, userId, tokenHash, expiresAt]);

export const find = async (id) =>
  (await query(
    "SELECT id, user_id, token_hash, previous_hash, rotated_at, expires_at FROM sessions WHERE id = ?",
    [id]
  ))[0] || null;

/** Swap the refresh token. Returns false if another request already swapped it (or the session is gone). */
export const rotate = async ({ id, fromHash, toHash, at, expiresAt }) =>
  (await query(
    `UPDATE sessions SET token_hash = ?, previous_hash = ?, rotated_at = ?, expires_at = ?
      WHERE id = ? AND token_hash = ?`,
    [toHash, fromHash, at, expiresAt, id, fromHash]
  )).affectedRows === 1;

export const remove = (id) => query("DELETE FROM sessions WHERE id = ?", [id]);

/** Sign the person out on every device (used after a password reset). */
export const removeAllForUser = (userId) => query("DELETE FROM sessions WHERE user_id = ?", [userId]);

export const purgeExpired = (at) => query("DELETE FROM sessions WHERE expires_at <= ?", [at]);
