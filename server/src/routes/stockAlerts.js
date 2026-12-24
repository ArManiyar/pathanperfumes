import { Router } from "express";
import { asyncHandler, HttpError } from "../utils/errors.js";
import { stockAlertLimiter } from "../middleware/rateLimit.js";
import { parseIdentifier } from "../utils/validate.js";
import { emailWorks } from "../services/notify.js";
import * as alerts from "../repositories/stockAlertRepo.js";

const router = Router();

// POST /api/stock-alerts  (public) { productId, sizeMl, email } -> { ok: true }. One email when that size is back.
// The answer is the same for a repeat request, so it never reveals who is waiting.
router.post("/", stockAlertLimiter, asyncHandler(async (req, res) => {
  const { productId, email } = req.body || {};
  const sizeMl = Number(req.body?.sizeMl);
  const id = parseIdentifier(email, "email");
  if (id.channel !== "email") throw new HttpError(400, "Enter a valid email address");
  if (typeof productId !== "string" || !Number.isInteger(sizeMl)) throw new HttpError(400, "Choose a perfume and a size");
  if (!emailWorks()) throw new HttpError(503, "We cannot send emails right now. Please ask us on WhatsApp instead", "DELIVERY_NOT_CONFIGURED");
  const size = await alerts.findSize(productId, sizeMl);
  if (!size) throw new HttpError(404, "This size is no longer sold");
  if (size.stock > 0) throw new HttpError(409, "Good news: this size is back in stock. Reload the page to order it", "IN_STOCK");
  await alerts.add({ productId, sizeMl, email: id.value });
  res.json({ ok: true });
}));

export default router;
