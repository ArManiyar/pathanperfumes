import { createHmac, timingSafeEqual } from "crypto";
import { HttpError } from "../utils/errors.js";

/**
 * Razorpay over its REST API (no SDK needed). Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to turn online payment on;
 * RAZORPAY_WEBHOOK_SECRET enables the webhook. Test keys (rzp_test_...) take test payments only.
 */
const API = "https://api.razorpay.com/v1";
const keyId = () => process.env.RAZORPAY_KEY_ID || "";
const keySecret = () => process.env.RAZORPAY_KEY_SECRET || "";

export const isEnabled = () => Boolean(keyId() && keySecret());
export const publicKey = () => keyId();
/** Minutes an online order holds its stock while waiting for payment. */
export const holdMinutes = () => Math.max(Number(process.env.RAZORPAY_HOLD_MINUTES) || 30, 10);

async function call(method, path, body) {
  if (!isEnabled()) throw new HttpError(503, "Online payment is not available right now. Please choose cash on delivery");
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: {
        Authorization: "Basic " + Buffer.from(`${keyId()}:${keySecret()}`).toString("base64"),
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    console.error("Razorpay unreachable:", e.message);
    throw new HttpError(502, "Could not reach the payment gateway. Please try again");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("Razorpay error", res.status, data?.error?.description || data);
    throw new HttpError(502, "The payment gateway refused the request. Please try again or choose cash on delivery");
  }
  return data;
}

/** amount is in rupees; Razorpay wants paise. */
export const createOrder = ({ amount, receipt, notes }) =>
  call("POST", "/orders", { amount: Math.round(amount * 100), currency: "INR", receipt, notes });
export const fetchOrder = (id) => call("GET", `/orders/${encodeURIComponent(id)}`);
export const fetchOrderPayments = (id) => call("GET", `/orders/${encodeURIComponent(id)}/payments`);

function sameHex(expected, given) {
  if (typeof given !== "string") return false;
  const a = Buffer.from(expected, "utf8"), b = Buffer.from(given, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Checks the signature Razorpay Checkout returns to the browser after a successful payment. */
export const verifyPaymentSignature = ({ orderId, paymentId, signature }) =>
  isEnabled() && sameHex(createHmac("sha256", keySecret()).update(`${orderId}|${paymentId}`).digest("hex"), signature);

/** Checks a webhook's X-Razorpay-Signature against the raw request body. */
export function verifyWebhookSignature(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  return Boolean(secret) && sameHex(createHmac("sha256", secret).update(rawBody).digest("hex"), signature);
}
