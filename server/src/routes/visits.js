import express, { Router } from "express";
import * as visits from "../repositories/visitRepo.js";
import { visitLimiter } from "../middleware/rateLimit.js";

/**
 * POST /api/visits  { id, step, source, device, onPerfume, productId? }
 * How far a visit got (client/src/lib/visits.js). Kept without a name, account, address or IP, so there is nothing personal in it.
 * It arrives as plain text because that is what a browser can still send while a page is closing, and it always answers 204:
 * counting must never get in a customer's way.
 */
const router = Router();
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ROBOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|facebookexternalhit|whatsapp|monitor|curl|wget|python|axios|node/i;

router.post("/", visitLimiter, express.text({ type: "*/*", limit: "2kb" }), (req, res) => {
  res.status(204).end();
  if (ROBOT.test(req.get("user-agent") || "robot")) return;
  let b;
  try { b = typeof req.body === "string" ? JSON.parse(req.body) : req.body; } catch { return; }
  if (!b || !UUID.test(b.id) || !visits.STEPS.includes(b.step)) return;
  visits.record({
    id: b.id.toLowerCase(), step: b.step, onPerfume: b.onPerfume === true,
    source: /^[a-z0-9_-]{1,40}$/.test(b.source) ? b.source : "direct",
    device: b.device === "computer" ? "computer" : "phone",
    productId: UUID.test(b.productId) ? b.productId : null,
  }).catch((e) => console.error("Visit not counted:", e.message));
});

export default router;
