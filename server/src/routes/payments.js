import express, { Router } from "express";
import { asyncHandler } from "../utils/errors.js";
import { verifyWebhookSignature } from "../services/razorpay.js";
import * as orders from "../repositories/orderRepo.js";
import { mailIfAutoConfirmed } from "../services/orderMail.js";

const router = Router();

/**
 * Razorpay webhook (Dashboard > Webhooks): URL https://<api>/api/payments/razorpay/webhook,
 * secret = RAZORPAY_WEBHOOK_SECRET, events: payment.captured and order.paid.
 * Confirms payments even when the customer closes the tab before the browser reports back.
 * Needs the raw body for the signature, so this router is mounted before express.json().
 */
router.post("/razorpay/webhook", express.raw({ type: "*/*", limit: "256kb" }), asyncHandler(async (req, res) => {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from("");
  if (!verifyWebhookSignature(raw, req.get("x-razorpay-signature"))) return res.status(400).json({ error: "Bad signature" });
  let event;
  try { event = JSON.parse(raw.toString("utf8")); } catch { return res.status(400).json({ error: "Bad body" }); }

  const payment = event?.payload?.payment?.entity;
  if ((event.event === "payment.captured" || event.event === "order.paid") && payment?.order_id && payment?.id) {
    const r = await orders.markPaid({ razorpayOrderId: payment.order_id, razorpayPaymentId: payment.id, via: "webhook" });
    if (!r) console.warn("Razorpay webhook for an unknown order", payment.order_id);
    mailIfAutoConfirmed(r);
  }
  res.json({ ok: true }); // anything other than 2xx makes Razorpay retry
}));

export default router;
