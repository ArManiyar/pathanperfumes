import { Router } from "express";
import { asyncHandler, protect } from "../middleware/auth.js";
import { orderLimiter } from "../middleware/rateLimit.js";
import { HttpError } from "../utils/errors.js";
import { normalizePhone } from "../utils/contact.js";
import * as orders from "../repositories/orderRepo.js";

const router = Router();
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

const couponOf = (v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 20) : undefined);

// Price a cart (and an optional coupon) without saving anything. Works signed out.
router.post("/quote", asyncHandler(async (req, res) => {
  res.json(await orders.quote(parseItems(req.body?.items), couponOf(req.body?.couponCode)));
}));

// Place a cash-on-delivery order. Customers must be signed in.
router.post("/", protect, asyncHandler(async (req, res) => {
  const order = await orders.placeOrder({
    user: req.user, items: parseItems(req.body?.items), address: parseAddress(req.body?.address), couponCode: couponOf(req.body?.couponCode),
  });
  res.status(201).json(order);
}));

export default router;
