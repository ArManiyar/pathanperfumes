import { Router } from "express";
import * as reviews from "../repositories/reviewRepo.js";
import { asyncHandler, protect } from "../middleware/auth.js";
import { HttpError } from "../utils/errors.js";
import { reviewLimiter } from "../middleware/rateLimit.js";

// Reviews of perfumes. Anyone can read approved ones; only a customer whose order was delivered can write one.
const router = Router();

const UUID = /^[0-9a-f-]{36}$/i;
const idOf = (v) => {
  if (typeof v !== "string" || !UUID.test(v)) throw new HttpError(400, "Unknown perfume");
  return v;
};

// GET /api/reviews/product/:id  (public) -> { rating: { avg, count }, items: [{ rating, body, author, createdAt }] }
router.get("/product/:id", asyncHandler(async (req, res) => {
  res.set("Cache-Control", "no-cache").json(await reviews.listApproved(idOf(req.params.id)));
}));

// GET /api/reviews/eligible -> perfumes from the customer's delivered orders not yet reviewed, and the ids already reviewed.
router.get("/eligible", protect, asyncHandler(async (req, res) => {
  const [items, reviewed] = await Promise.all([reviews.eligible(req.user.id), reviews.reviewedIds(req.user.id)]);
  res.set("Cache-Control", "no-store").json({ items: items.map(({ orderId, ...e }) => e), reviewed });
}));

// POST /api/reviews { productId, rating: 1-5, body } -> waits for the owner's approval
router.post("/", reviewLimiter, protect, asyncHandler(async (req, res) => {
  const productId = idOf(req.body?.productId);
  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, "Choose from 1 to 5 stars");
  const raw = req.body?.body ?? "";
  if (typeof raw !== "string") throw new HttpError(400, "The review must be text");
  const body = raw.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (body.length > 1000) throw new HttpError(400, "Please keep the review under 1000 characters");

  const match = (await reviews.eligible(req.user.id)).find((e) => e.productId === productId);
  if (!match) {
    if ((await reviews.reviewedIds(req.user.id)).includes(productId)) throw new HttpError(409, "You have already reviewed this perfume");
    throw new HttpError(403, "You can review a perfume once an order with it has been delivered to you");
  }
  try {
    await reviews.create({ productId, userId: req.user.id, orderId: match.orderId, rating, body });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") throw new HttpError(409, "You have already reviewed this perfume");
    throw err;
  }
  res.status(201).json({ ok: true, status: "pending" });
}));

export default router;
