import { Router } from "express";
import { asyncHandler, HttpError } from "../utils/errors.js";
import { subscribeLimiter } from "../middleware/rateLimit.js";
import { parseIdentifier } from "../utils/validate.js";
import * as subscribers from "../repositories/subscriberRepo.js";

const router = Router();

// POST /api/subscribe  (public) { email } -> { ok: true }. The answer is the same for a repeat sign-up, so it never reveals who is on the list.
router.post("/", subscribeLimiter, asyncHandler(async (req, res) => {
  const id = parseIdentifier(req.body?.email, "email");
  if (id.channel !== "email") throw new HttpError(400, "Enter a valid email address");
  await subscribers.add(id.value);
  res.json({ ok: true });
}));

export default router;
