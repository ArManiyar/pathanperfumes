import { createHash, createHmac, randomBytes, randomUUID } from "crypto";
import jwt from "jsonwebtoken";
import * as defaultRepo from "../repositories/sessionRepo.js";
import { HttpError } from "../utils/errors.js";

/**
 * Sign-in session rules, in one place:
 *  - the access token (JWT) lasts 15 minutes and is sent with every request
 *  - the refresh token lasts 30 days from its last use, and is replaced each time it is used
 *  - a replaced refresh token still works for 60 seconds, because two tabs can refresh at the same moment
 *    or a response can get lost. It leads to the SAME new token, so everyone ends up with the current one
 *  - a replaced token used after that was probably copied: the whole session is ended
 * The database and clock are passed in, so it can be tested without them.
 */
export function createSessionService({
  repo = defaultRepo,
  now = () => new Date(),
  secret,
  accessTtlSeconds = 15 * 60,
  refreshTtlMs = 30 * 24 * 3_600_000,
  graceMs = 60_000,
} = {}) {
  const key = () => {
    const k = secret || process.env.JWT_SECRET;
    if (!k) throw new HttpError(500, "Server is missing JWT_SECRET");
    return k;
  };
  const hash = (token) => createHash("sha256").update(token).digest("hex");
  const successor = (id, token) => `${id}.${createHmac("sha256", key()).update(`refresh:${token}`).digest("base64url")}`;
  const idOf = (token) => (typeof token === "string" ? token.split(".")[0] : "");

  const tokens = (id, userId, refreshToken) => ({
    userId,
    refreshToken,
    refreshTtlMs,
    accessToken: jwt.sign({ id: userId, sid: id }, key(), { expiresIn: accessTtlSeconds }),
    expiresIn: accessTtlSeconds,
  });

  /** Sign a person in on this browser. */
  async function start(userId) {
    const t = now();
    const id = randomUUID();
    const refreshToken = `${id}.${randomBytes(32).toString("base64url")}`;
    const result = tokens(id, userId, refreshToken);
    await repo.purgeExpired(t);
    await repo.insert({ id, userId, tokenHash: hash(refreshToken), expiresAt: new Date(t.getTime() + refreshTtlMs) });
    return result;
  }

  /** Swap a refresh token for new tokens. Returns null when the person has to sign in again. */
  async function refresh(token) {
    const id = idOf(token);
    if (!id) return null;
    const t = now();
    const given = hash(token);
    const next = successor(id, token);

    let row = await repo.find(id);
    if (!row || new Date(row.expires_at) <= t) return null;

    if (row.token_hash === given) {
      const swapped = await repo.rotate({
        id, fromHash: given, toHash: hash(next), at: t, expiresAt: new Date(t.getTime() + refreshTtlMs),
      });
      if (swapped) return tokens(id, row.user_id, next);
      row = await repo.find(id); // another tab got there first, or the person just signed out
      if (!row) return null;
    }
    if (row.previous_hash === given && t - new Date(row.rotated_at) <= graceMs) return tokens(id, row.user_id, next);

    await repo.remove(id);
    return null;
  }

  /** Sign out: the refresh token and every access token of this session stop working at once. */
  async function end(token) {
    const id = idOf(token);
    const row = id && (await repo.find(id));
    if (row && [row.token_hash, row.previous_hash].includes(hash(token))) await repo.remove(id);
  }

  return { start, refresh, end };
}

export const sessions = createSessionService();
