import { createHmac, randomInt, randomUUID, timingSafeEqual } from "crypto";
import * as defaultRepo from "../repositories/otpRepo.js";
import { deliver as defaultDeliver } from "./notify.js";
import { HttpError } from "../utils/errors.js";

/**
 * One-time-code rules, in one place:
 *  - 6 digits, valid for 10 minutes, usable once
 *  - at most 5 wrong guesses per code, then the person must ask for a new one
 *  - a new code can be requested every 60 seconds, at most 5 per hour
 *  - sending a new code cancels the previous one
 *  - only an HMAC of the code is stored
 * Everything it touches (database, sending, clock) is passed in, so it can be tested without any of them.
 */
export function createOtpService({
  repo = defaultRepo,
  deliver = defaultDeliver,
  now = () => new Date(),
  secret,
  generate = () => String(randomInt(0, 1_000_000)).padStart(6, "0"),
  ttlMs = 10 * 60_000,
  maxAttempts = 5,
  cooldownMs = 60_000,
  maxPerHour = 5,
} = {}) {
  const key = () => secret || process.env.OTP_SECRET || process.env.JWT_SECRET;
  const hash = (id, code) => createHmac("sha256", key()).update(`${id}:${code}`).digest("hex");

  const same = (a, b) => {
    const x = Buffer.from(a, "hex"), y = Buffer.from(b, "hex");
    return x.length === y.length && timingSafeEqual(x, y);
  };

  /** Create a code and send it (`name` is only for the greeting in the email). Throws 429 if asked too often, 503/502 if it can't be delivered. */
  async function issue({ userId, name, purpose, channel, destination }) {
    if (!key()) throw new HttpError(500, "Server is missing JWT_SECRET");
    const t = now();

    const last = await repo.latest(userId, purpose);
    if (last) {
      const wait = cooldownMs - (t - new Date(last.created_at));
      if (wait > 0) throw new HttpError(429, `Please wait ${Math.ceil(wait / 1000)} seconds before asking for another code`, "OTP_COOLDOWN");
    }
    if ((await repo.countSince(userId, purpose, new Date(t - 3_600_000))) >= maxPerHour) {
      throw new HttpError(429, "Too many codes requested. Please try again in an hour", "OTP_LIMIT");
    }

    const code = generate();
    const id = randomUUID();
    await repo.retireActive(userId, purpose, t);
    await repo.insert({ id, userId, purpose, channel, destination, codeHash: hash(id, code), expiresAt: new Date(t.getTime() + ttlMs) });

    let via = channel === "email" ? "email" : "sms";
    try {
      const result = await deliver({ channel, destination, name, code, purpose, ttlMinutes: Math.round(ttlMs / 60_000) });
      if (result?.via) via = result.via;
    } catch (err) {
      await repo.consume(id, now()); // a code the person never received must not stay valid
      if (err instanceof HttpError) throw err;
      console.error("OTP delivery failed:", err.message);
      throw new HttpError(502, "We could not send the code. Please try again shortly");
    }
    return { channel, via, destination, expiresAt: new Date(t.getTime() + ttlMs), resendAfterSeconds: cooldownMs / 1000 };
  }

  /** Check a code. Returns { channel, destination } of the code on success, throws 400 otherwise. */
  async function verify({ userId, purpose, code }) {
    const row = await repo.findActive(userId, purpose);
    if (!row || new Date(row.expires_at) <= now()) {
      throw new HttpError(400, "That code has expired. Please request a new one", "OTP_EXPIRED");
    }
    if (!(await repo.bumpAttempts(row.id, maxAttempts))) {
      throw new HttpError(400, "Too many wrong attempts. Please request a new code", "OTP_LOCKED");
    }
    if (!same(row.code_hash, hash(row.id, code))) {
      throw new HttpError(400, "That code is not correct", "OTP_WRONG");
    }
    if (!(await repo.consume(row.id, now()))) {
      throw new HttpError(400, "That code has already been used", "OTP_USED");
    }
    return { channel: row.channel, destination: row.destination };
  }

  return { issue, verify };
}

export const otp = createOtpService();
