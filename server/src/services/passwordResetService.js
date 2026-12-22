import { createHmac, timingSafeEqual } from "crypto";
import jwt from "jsonwebtoken";
import { HttpError } from "../utils/errors.js";

/**
 * Forgot-password rules, in one place:
 *  - the code itself follows otpService (purpose "reset"): 6 digits, 10 minutes, 5 guesses
 *  - a right code is swapped for a reset ticket that lasts 10 minutes, so the code screen and the
 *    new-password screen are separate steps
 *  - the ticket carries a fingerprint of the current password hash, so it stops working the moment
 *    the password changes: it can be used once
 *  - the ticket is signed with a key derived from JWT_SECRET for this purpose only, so it can never
 *    pass as an access token (and an access token never passes as a ticket)
 */
export function createPasswordResetService({ secret, ttlSeconds = 10 * 60 } = {}) {
  const key = () => {
    const k = secret || process.env.JWT_SECRET;
    if (!k) throw new HttpError(500, "Server is missing JWT_SECRET");
    return createHmac("sha256", k).update("password-reset").digest();
  };
  const fingerprint = (passwordHash) => createHmac("sha256", key()).update(String(passwordHash)).digest("base64url");

  const expired = () => new HttpError(400, "This reset has expired. Please ask for a new code", "RESET_EXPIRED");

  /** A ticket that allows one password change for this user. */
  const issue = (user) =>
    jwt.sign({ sub: user.id, purpose: "reset", ph: fingerprint(user.password_hash) }, key(), { expiresIn: ttlSeconds });

  /** The user id the ticket was issued for. Throws if it is forged, expired or not of this kind. */
  function read(ticket) {
    try {
      const data = jwt.verify(String(ticket || ""), key());
      if (data.purpose !== "reset" || typeof data.sub !== "string") throw expired();
      return data;
    } catch {
      throw expired();
    }
  }

  /** Throws unless the ticket was issued before the user's current password was set. */
  function assertFresh(data, user) {
    const a = Buffer.from(String(data.ph));
    const b = Buffer.from(fingerprint(user?.password_hash));
    if (!user || a.length !== b.length || !timingSafeEqual(a, b)) throw expired();
  }

  return { issue, read, assertFresh, ttlSeconds };
}

export const passwordReset = createPasswordResetService();
