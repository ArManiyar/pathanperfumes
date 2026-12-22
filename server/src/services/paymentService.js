import * as rzp from "./razorpay.js";
import * as orders from "../repositories/orderRepo.js";
import { HttpError } from "../utils/errors.js";
import { mailIfAutoConfirmed } from "./orderMail.js";

/** Details the browser needs to open Razorpay Checkout for an order. */
const checkoutFor = (order, rzpOrder) => ({
  keyId: rzp.publicKey(), orderId: rzpOrder.id, amount: rzpOrder.amount, currency: rzpOrder.currency,
  expiresInMinutes: rzp.holdMinutes(),
});

/** Create the Razorpay order for a freshly placed 'awaiting' order. If that fails, the order is released at once. */
export async function startPayment(order) {
  try {
    const rzpOrder = await rzp.createOrder({ amount: order.total, receipt: order.orderNo, notes: { order_no: order.orderNo } });
    if (rzpOrder.amount !== Math.round(order.total * 100)) throw new Error(`Razorpay amount ${rzpOrder.amount} does not match`);
    await orders.attachRazorpayOrder(order.id, rzpOrder.id);
    return checkoutFor(order, rzpOrder);
  } catch (e) {
    await orders.releaseOrder(order.id, "Payment could not be started, stock released").catch(() => {});
    throw e instanceof HttpError ? e : new HttpError(502, "Could not start the payment. Please try again or choose cash on delivery");
  }
}

/** Re-open payment for an order still awaiting it (e.g. the customer closed the Razorpay window). */
export async function resumePayment(userId, orderNo) {
  const o = await orders.findForUser(userId, orderNo);
  if (!o) throw new HttpError(404, "Order not found");
  if (o.status !== "awaiting" || !o.razorpay_order_id) throw new HttpError(409, "This order is no longer waiting for payment", "NOT_AWAITING");
  const rzpOrder = await rzp.fetchOrder(o.razorpay_order_id);
  if (rzpOrder.status === "paid") {
    await reconcile(o.razorpay_order_id);
    throw new HttpError(409, "This order is already paid", "ALREADY_PAID");
  }
  return checkoutFor(o, rzpOrder);
}

/** The browser reports a successful payment. Trust it only if Razorpay's signature checks out. */
export async function verifyFromCheckout(userId, orderNo, { razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  const o = await orders.findForUser(userId, orderNo);
  if (!o || !o.razorpay_order_id || o.razorpay_order_id !== razorpayOrderId) throw new HttpError(404, "Order not found");
  if (typeof razorpayPaymentId !== "string" || !/^pay_\w{6,30}$/.test(razorpayPaymentId)) throw new HttpError(400, "Invalid payment details");
  if (!rzp.verifyPaymentSignature({ orderId: razorpayOrderId, paymentId: razorpayPaymentId, signature: razorpaySignature })) {
    throw new HttpError(400, "We could not verify this payment. If money was taken, it will be confirmed or refunded automatically", "BAD_SIGNATURE");
  }
  const result = await orders.markPaid({ razorpayOrderId, razorpayPaymentId, via: "checkout" });
  mailIfAutoConfirmed(result);
  const { autoConfirmed, ...forBrowser } = result || {};
  return result ? forBrowser : result;
}

/** Ask Razorpay whether an order was paid, and record it if so. Returns true when paid. */
export async function reconcile(razorpayOrderId) {
  const rzpOrder = await rzp.fetchOrder(razorpayOrderId);
  if (rzpOrder.status !== "paid") return false;
  const { items = [] } = await rzp.fetchOrderPayments(razorpayOrderId);
  const pay = items.find((p) => p.status === "captured") || items.find((p) => p.status === "authorized");
  mailIfAutoConfirmed(await orders.markPaid({ razorpayOrderId, razorpayPaymentId: pay?.id || "unknown", via: "reconciled" }));
  return true;
}

/** Customer gave up on paying (e.g. went back to change the bag). Release the hold unless Razorpay says it was paid. */
export async function abandon(userId, orderNo) {
  const o = await orders.findForUser(userId, orderNo);
  if (!o) throw new HttpError(404, "Order not found");
  if (o.status !== "awaiting") return { released: false };
  if (o.razorpay_order_id && rzp.isEnabled() && (await reconcile(o.razorpay_order_id))) return { released: false, paid: true };
  return { released: await orders.releaseOrder(o.id, "Customer left the payment, stock released") };
}

/** Release online orders whose payment window ran out, first checking each with Razorpay. */
export async function sweepExpired() {
  const stale = await orders.staleAwaiting(rzp.holdMinutes());
  for (const o of stale) {
    try {
      if (o.razorpay_order_id && rzp.isEnabled() && (await reconcile(o.razorpay_order_id))) continue;
      await orders.releaseOrder(o.id, `Not paid within ${rzp.holdMinutes()} minutes, stock released`);
    } catch (e) {
      console.error(`Payment sweep skipped ${o.order_no}:`, e.message); // try again next round
    }
  }
}
