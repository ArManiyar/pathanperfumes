import rateLimit from "express-rate-limit";

const make = (limit, windowMinutes, message) =>
  rateLimit({
    windowMs: windowMinutes * 60_000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: message, code: "RATE_LIMITED" },
  });

/** Every other /api/auth request, per IP. */
export const authLimiter = make(60, 15, "Too many requests. Please try again in a few minutes");
/** Session refresh and sign-out, per IP. Generous: every page load refreshes, and mobile networks share IPs. */
export const sessionLimiter = make(600, 15, "Too many requests. Please try again in a few minutes");
/** Anything that sends a code or checks one, per IP (on top of the per-account limits in otpService). */
export const otpLimiter = make(15, 15, "Too many attempts. Please try again in a few minutes");
/** Password guessing on /login, per IP. */
export const loginLimiter = make(10, 15, "Too many sign-in attempts. Please try again in a few minutes");
/** Cart pricing and order placement, per IP. */
export const orderLimiter = make(60, 15, "Too many requests. Please try again in a few minutes");
/** Newsletter sign-ups, per IP. */
export const subscribeLimiter = make(10, 15, "Too many requests. Please try again in a few minutes");
/** "Email me when it is back" requests, per IP. */
export const stockAlertLimiter = make(20, 15, "Too many requests. Please try again in a few minutes");
/** Pincode to city/state lookups at checkout, per IP. */
export const pincodeLimiter = make(60, 15, "Too many requests. Please try again in a few minutes");
/** Writing reviews, per IP. */
export const reviewLimiter = make(20, 60, "Too many reviews in a short time. Please try again later");
/** Counting visits, per IP. Generous: a visit sends a handful, and mobile networks share IPs. */
export const visitLimiter = make(900, 15, "Too many requests. Please try again in a few minutes");
