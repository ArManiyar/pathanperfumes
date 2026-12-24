import { Router } from "express";
import { asyncHandler, protect } from "../middleware/auth.js";
import { orderLimiter } from "../middleware/rateLimit.js";
import { HttpError } from "../utils/errors.js";
import { normalizePhone } from "../utils/contact.js";
import * as orders from "../repositories/orderRepo.js";
import * as payments from "../services/paymentService.js";
import { isEnabled as onlineEnabled } from "../services/razorpay.js";
import { mailNewOrder } from "../services/orderMail.js";

const router = Router();

// The signed-in customer's orders and where each one has got to ("My orders"). Read-only, so it sits before the order limiter.
router.get("/mine", protect, asyncHandler(async (req, res) => {
  res.set("Cache-Control", "no-store").json({ items: await orders.listForUser(req.user.id) });
}));

router.use(orderLimiter);

function parseItems(list) {
  if (!Array.isArray(list) || !list.length) throw new HttpError(400, "Your cart is empty");
  if (list.length > 20) throw new HttpError(400, "Too many items in one order");
  const merged = new Map(); // the same bottle added twice becomes one line
  for (const i of list) {
    const qty = Number(i?.qty);
    if (typeof i?.variantId !== "string" || !Number.isInteger(qty) || qty < 1 || qty > 10) throw new HttpError(400, "Each item needs a size and a quantity from 1 to 10");
    merged.set(i.variantId, Math.min((merged.get(i.variantId) || 0) + qty, 10));
  }
  return [...merged].map(([variantId, qty]) => ({ variantId, qty }));
}

const text = (v, label, min, max) => {
  const t = typeof v === "string" ? v.trim() : "";
  if (t.length < min) throw new HttpError(400, `Enter ${label}`);
  if (t.length > max) throw new HttpError(400, `${label} is too long`);
  return t;
};

function parseAddress(a = {}) {
  const phone = normalizePhone(a.phone);
  if (!phone) throw new HttpError(400, "Enter a valid mobile number, e.g. 9876543210");
  const pincode = String(a.pincode ?? "").trim();
  if (!/^[1-9]\d{5}$/.test(pincode)) throw new HttpError(400, "Enter a valid 6-digit pincode");
  return {
    name: text(a.name, "your full name", 2, 120), phone, pincode,
    line1: text(a.line1, "your address", 5, 300), city: text(a.city, "your city", 2, 100), state: text(a.state, "your state", 2, 100),
  };
}

/** Express delivery and gift wrapping. Their prices come from the store settings, never from the browser. */
function parseExtras(b = {}) {
  const delivery = b.delivery ?? "standard";
  if (!["standard", "express"].includes(delivery)) throw new HttpError(400, "Choose standard or express delivery");
  const giftNote = typeof b.giftNote === "string" ? b.giftNote.trim().slice(0, 200) : "";
  return { delivery, giftWrap: b.giftWrap === true, giftNote };
}

/** The points to use: in a preview `true` for as many as possible, in an order the number that was shown. */
function pointsOf(v) {
  if (v === undefined || v === null || v === false) return 0;
  if (!Number.isInteger(v) || v < 0 || v > 10_000_000) throw new HttpError(400, "Choose how many points to use");
  return v;
}

const couponOf = (v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 20) : undefined);

const paymentMethods = () => (onlineEnabled() ? ["cod", "online"] : ["cod"]);
const orderNoOf = (v) => {
  if (typeof v !== "string" || !/^PP-[A-Z0-9]{4,12}$/.test(v)) throw new HttpError(404, "Order not found");
  return v;
};

// Price a cart (and an optional coupon) without saving anything. Works signed out; signed in, it also says what the customer's points can do.
const knowCustomer = (req, res, next) => (req.headers.authorization ? protect(req, res, next) : next());
router.post("/quote", knowCustomer, asyncHandler(async (req, res) => {
  const priced = await orders.quote({
    items: parseItems(req.body?.items), couponCode: couponOf(req.body?.couponCode), extras: parseExtras(req.body),
    userId: req.user?.id, usePoints: req.body?.usePoints === true,
  });
  res.set("Cache-Control", "no-store").json({ ...priced, paymentMethods: paymentMethods() });
}));

// Place an order: cash on delivery, or online through Razorpay. Customers must be signed in.
router.post("/", protect, asyncHandler(async (req, res) => {
  const paymentMethod = req.body?.paymentMethod ?? "cod";
  if (!paymentMethods().includes(paymentMethod)) {
    throw new HttpError(400, paymentMethod === "online" ? "Online payment is not available right now. Please choose cash on delivery" : "Choose a payment method");
  }
  const { id, autoConfirmed: _auto, ...order } = await orders.placeOrder({
    user: req.user, items: parseItems(req.body?.items), address: parseAddress(req.body?.address), couponCode: couponOf(req.body?.couponCode), paymentMethod,
    extras: parseExtras(req.body), usePoints: pointsOf(req.body?.usePoints),
  });
  if (paymentMethod === "online") order.razorpay = await payments.startPayment({ id, ...order });
  res.status(201).json(order);
  if (paymentMethod === "cod") mailNewOrder(order); // an online order is announced once it is paid
}));

// Razorpay Checkout finished: check the signature and mark the order paid.
router.post("/:orderNo/verify", protect, asyncHandler(async (req, res) => {
  const result = await payments.verifyFromCheckout(req.user.id, orderNoOf(req.params.orderNo), req.body || {});
  res.json(result);
}));

// Open Razorpay Checkout again for an order still waiting for payment.
router.post("/:orderNo/pay", protect, asyncHandler(async (req, res) => {
  res.json(await payments.resumePayment(req.user.id, orderNoOf(req.params.orderNo)));
}));

// Customer gave up on paying: release the stock now instead of waiting for the timeout.
router.post("/:orderNo/abandon", protect, asyncHandler(async (req, res) => {
  res.json(await payments.abandon(req.user.id, orderNoOf(req.params.orderNo)));
}));

export default router;
