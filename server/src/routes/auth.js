import { Router } from "express";
import * as users from "../repositories/userRepo.js";
import { otp } from "../services/otpService.js";
import { sessions } from "../services/sessionService.js";
import { asyncHandler, protect } from "../middleware/auth.js";
import { authLimiter, otpLimiter, loginLimiter, sessionLimiter } from "../middleware/rateLimit.js";
import { hashPassword, checkPassword } from "../utils/password.js";
import { passwordKey, readEncryptedPassword } from "../utils/passwordCrypto.js";
import { parseRegister, parseLogin, parseIdentifier, parseCode } from "../utils/validate.js";
import { maskDestination } from "../utils/contact.js";
import { setRefreshCookie, clearRefreshCookie, readRefreshCookie } from "../utils/refreshCookie.js";
import { HttpError } from "../utils/errors.js";

/**
 * Account flow
 *   register  -> account is created UNVERIFIED and a code is sent (email or SMS)
 *   verify    -> right code marks the contact verified and signs the person in
 *   login     -> password check; unverified accounts get 403 NOT_VERIFIED (the app then offers /resend)
 *   refresh   -> the refresh cookie is swapped for a new one plus a new 15-minute access token
 *   logout    -> ends the session on the server and clears the cookie
 *   delete    -> /delete/request (password) sends a code, DELETE /me (code) removes the account
 *
 * Passwords are sent as `encryptedPassword` (see utils/passwordCrypto.js), never as readable text.
 */
const router = Router();

router.get("/password-key", (req, res) => res.set("Cache-Control", "no-store").json(passwordKey()));

const publicUser = (u) => ({
  id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role,
  emailVerified: Boolean(u.email_verified_at), phoneVerified: Boolean(u.phone_verified_at),
});
/** The refresh token goes in an httpOnly cookie, the access token in the body. */
function sendSession(req, res, session, user) {
  setRefreshCookie(req, res, session.refreshToken, session.refreshTtlMs);
  res.set("Cache-Control", "no-store").json({ token: session.accessToken, expiresIn: session.expiresIn, user: publicUser(user) });
}
const sent = (info) => ({
  verificationRequired: true,
  channel: info.channel,
  destination: maskDestination(info.channel, info.destination),
  resendAfterSeconds: info.resendAfterSeconds,
});

// ---------- keep the session going, or end it ----------
router.post("/refresh", sessionLimiter, asyncHandler(async (req, res) => {
  const session = await sessions.refresh(readRefreshCookie(req));
  const user = session && (await users.findById(session.userId));
  if (!user) {
    clearRefreshCookie(req, res);
    throw new HttpError(401, "Your session has ended. Please sign in again", "SESSION_ENDED");
  }
  sendSession(req, res, session, user);
}));

router.post("/logout", sessionLimiter, asyncHandler(async (req, res) => {
  await sessions.end(readRefreshCookie(req));
  clearRefreshCookie(req, res);
  res.status(204).end();
}));

router.use(authLimiter); // everything below

// ---------- sign up ----------
router.post("/register", otpLimiter, readEncryptedPassword, asyncHandler(async (req, res) => {
  const { name, password, channel, destination } = parseRegister(req.body);

  let user = await users.findByContact(channel, destination);
  if (user && users.isVerified(user, channel)) {
    throw new HttpError(409, channel === "email" ? "This email is already registered. Try signing in" : "This mobile number is already registered. Try signing in", "ALREADY_REGISTERED");
  }
  const passwordHash = await hashPassword(password);
  if (user) await users.refreshUnverified(user.id, { name, passwordHash });
  // role is never taken from the request: new accounts are always customers
  else user = await users.create({ name, channel, destination, passwordHash });

  const info = await otp.issue({ userId: user.id, name, purpose: "register", channel, destination });
  res.status(202).json(sent(info));
}));

// ---------- verify the code, then sign in ----------
router.post("/verify", otpLimiter, asyncHandler(async (req, res) => {
  const id = parseIdentifier(req.body?.identifier);
  const code = parseCode(req.body?.code);
  const user = await users.findByContact(id.channel, id.value);
  // same message for "no such account" and "wrong code" so this can't be used to find registered contacts
  if (!user) throw new HttpError(400, "That code is not correct", "OTP_WRONG");

  const { channel } = await otp.verify({ userId: user.id, purpose: "register", code });
  await users.markVerified(user.id, channel);
  const fresh = await users.findById(user.id);
  sendSession(req, res, await sessions.start(fresh.id), fresh);
}));

// ---------- send a new code ----------
router.post("/resend", otpLimiter, asyncHandler(async (req, res) => {
  const id = parseIdentifier(req.body?.identifier);
  const user = await users.findByContact(id.channel, id.value);
  // Always answer "sent" so the endpoint doesn't reveal who has an account.
  if (!user || users.isVerified(user, id.channel)) return res.status(202).json({ sent: true });
  const info = await otp.issue({ userId: user.id, name: user.name, purpose: "register", channel: id.channel, destination: id.value });
  res.status(202).json(sent(info));
}));

// ---------- sign in ----------
router.post("/login", loginLimiter, readEncryptedPassword, asyncHandler(async (req, res) => {
  const { channel, value, password } = parseLogin(req.body);
  const user = await users.findByContact(channel, value);
  if (!(await checkPassword(password, user?.password_hash)) || !user) {
    throw new HttpError(401, "Wrong email/mobile or password");
  }
  if (!users.isVerified(user, channel)) {
    throw new HttpError(403, "Please verify your account first", "NOT_VERIFIED");
  }
  sendSession(req, res, await sessions.start(user.id), user);
}));

router.get("/me", protect, (req, res) => res.json({ user: publicUser(req.user) }));

// ---------- delete account (password, then a code sent to the verified contact) ----------
const deletionContact = (user) =>
  user.email_verified_at
    ? { channel: "email", destination: user.email }
    : { channel: "sms", destination: user.phone };

async function assertNotLastAdmin(user) {
  if (user.role === "admin" && (await users.countAdmins()) <= 1) {
    throw new HttpError(400, "This is the only admin account, so it cannot be deleted", "LAST_ADMIN");
  }
}

router.post("/delete/request", protect, otpLimiter, readEncryptedPassword, asyncHandler(async (req, res) => {
  const full = await users.findByIdWithHash(req.user.id);
  if (!(await checkPassword(req.body.password, full.password_hash))) {
    throw new HttpError(401, "Wrong password");
  }
  await assertNotLastAdmin(full);
  const { channel, destination } = deletionContact(full);
  const info = await otp.issue({ userId: full.id, name: req.user.name, purpose: "delete", channel, destination });
  res.status(202).json(sent(info));
}));

router.delete("/me", protect, otpLimiter, asyncHandler(async (req, res) => {
  const code = parseCode(req.body?.code);
  await assertNotLastAdmin(req.user);
  await otp.verify({ userId: req.user.id, purpose: "delete", code });
  await users.remove(req.user.id); // their sessions go with the account
  clearRefreshCookie(req, res);
  res.json({ deleted: true });
}));

export default router;
