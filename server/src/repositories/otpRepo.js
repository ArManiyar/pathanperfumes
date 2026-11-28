import { query } from "../config/db.js";

/** All SQL for one-time codes. The rules (expiry, cooldowns, hashing) live in services/otpService.js. */

export const insert = ({ id, userId, purpose, channel, destination, codeHash, expiresAt }) =>
  query(
    `INSERT INTO otp_codes (id, user_id, purpose, channel, destination, code_hash, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, purpose, channel, destination, codeHash, expiresAt]
  );

/** Retire every unused code for this user and purpose (a new code replaces the old ones). */
export const retireActive = (userId, purpose, at) =>
  query(
    "UPDATE otp_codes SET consumed_at = ? WHERE user_id = ? AND purpose = ? AND consumed_at IS NULL",
    [at, userId, purpose]
  );

/** The newest code ever sent for this user and purpose (used for the resend cooldown). */
export const latest = async (userId, purpose) =>
  (await query(
    "SELECT created_at FROM otp_codes WHERE user_id = ? AND purpose = ? ORDER BY created_at DESC LIMIT 1",
    [userId, purpose]
  ))[0] || null;

export const countSince = async (userId, purpose, since) =>
  Number((await query(
    "SELECT COUNT(*) AS n FROM otp_codes WHERE user_id = ? AND purpose = ? AND created_at >= ?",
    [userId, purpose, since]
  ))[0].n);

/** The one code that can still be used, if any. */
export const findActive = async (userId, purpose) =>
  (await query(
    `SELECT id, channel, destination, code_hash, attempts, expires_at
       FROM otp_codes WHERE user_id = ? AND purpose = ? AND consumed_at IS NULL
      ORDER BY created_at DESC LIMIT 1`,
    [userId, purpose]
  ))[0] || null;

/** Count one guess. Returns false once the limit is used up (atomic, so parallel guesses can't sneak past). */
export const bumpAttempts = async (id, max) =>
  (await query(
    "UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ? AND attempts < ? AND consumed_at IS NULL",
    [id, max]
  )).affectedRows === 1;

/** Mark a code as used. Returns false if someone else already used it. */
export const consume = async (id, at) =>
  (await query("UPDATE otp_codes SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL", [at, id])).affectedRows === 1;

export const purgeOlderThan = (date) => query("DELETE FROM otp_codes WHERE created_at < ?", [date]);
