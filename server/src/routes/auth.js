import { Router } from "express";
import * as users from "../repositories/userRepo.js";
import { otp } from "../services/otpService.js";
import { phoneVia } from "../services/notify.js";
import { sessions } from "../services/sessionService.js";
import { passwordReset } from "../services/passwordResetService.js";
import * as sessionRepo from "../repositories/sessionRepo.js";
import { asyncHandler, protect } from "../middleware/auth.js";
import { authLimiter, otpLimiter, loginLimiter, sessionLimiter } from "../middleware/rateLimit.js";
import { hashPassword, checkPassword } from "../utils/password.js";
import { passwordKey, readEncryptedPassword } from "../utils/passwordCrypto.js";
import { parseRegister, parseLogin, parseIdentifier, parseCode, parseNewPassword } from "../utils/validate.js";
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
 *   forgot    -> /forgot sends a code to a verified contact, /forgot/verify swaps it for a 10-minute reset
 *                ticket, /forgot/reset (ticket + new password) sets it and signs the account out everywhere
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
  via: info.via, // "email", "whatsapp" or "sms": how the code actually travelled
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

  const info = await otp.issue({ userId: user.id, name, purpose: "register", channel, destination: users.contactOf(user, channel) });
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
  const info = await otp.issue({ userId: user.id, name: user.name, purpose: "register", channel: id.channel, destination: users.contactOf(user, id.channel) });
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

// ---------- forgot password ----------
// Every answer looks the same whether or not the contact has an account, so this can't be used to find customers.
router.post("/forgot", otpLimiter, asyncHandler(async (req, res) => {
  const id = parseIdentifier(req.body?.identifier);
  const generic = { channel: id.channel, via: id.channel === "email" ? "email" : phoneVia(), destination: maskDestination(id.channel, id.value), resendAfterSeconds: 60 };
  const user = await users.findByContact(id.channel, id.value);
  // only a contact the person has already proven can receive a reset code
  if (!user || !users.isVerified(user, id.channel)) return res.status(202).json(generic);
  try {
    await otp.issue({ userId: user.id, name: user.name, purpose: "reset", channel: id.channel, destination: users.contactOf(user, id.channel) });
  } catch (err) {
    if (err.code !== "OTP_COOLDOWN") throw err; // on a cooldown, the code sent a moment ago still works
  }
  // Not what `issue` returned: even a WhatsApp-to-SMS fallback would reveal that this number has an account
  res.status(202).json(generic);
}));

router.post("/forgot/verify", otpLimiter, asyncHandler(async (req, res) => {
  const id = parseIdentifier(req.body?.identifier);
  const code = parseCode(req.body?.code);
  const user = await users.findByContact(id.channel, id.value);
  if (!user || !users.isVerified(user, id.channel)) throw new HttpError(400, "That code is not correct", "OTP_WRONG");
  await otp.verify({ userId: user.id, purpose: "reset", code });
  res.set("Cache-Control", "no-store").json({ ticket: passwordReset.issue(user), expiresIn: passwordReset.ttlSeconds });
}));

router.post("/forgot/reset", otpLimiter, readEncryptedPassword, asyncHandler(async (req, res) => {
  const ticket = passwordReset.read(req.body?.ticket);
  const password = parseNewPassword(req.body.password);
  const user = await users.findByIdWithHash(ticket.sub);
  passwordReset.assertFresh(ticket, user);
  if (!(await users.replacePassword(user.id, user.password_hash, await hashPassword(password)))) {
    throw new HttpError(400, "This reset has expired. Please ask for a new code", "RESET_EXPIRED"); // the ticket was just used
  }
  await sessionRepo.removeAllForUser(user.id); // anyone signed in with the old password is signed out
  clearRefreshCookie(req, res);
  res.json({ reset: true });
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
