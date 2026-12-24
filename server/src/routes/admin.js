import express, { Router } from "express";
import * as repo from "../repositories/adminRepo.js";
import * as sections from "../repositories/sectionRepo.js";
import * as media from "../repositories/mediaRepo.js";
import * as hero from "../repositories/heroRepo.js";
import * as subscribers from "../repositories/subscriberRepo.js";
import * as settings from "../repositories/settingsRepo.js";
import * as reviews from "../repositories/reviewRepo.js";
import * as visits from "../repositories/visitRepo.js";
import * as points from "../repositories/pointsRepo.js";
import { asyncHandler, protect, adminOnly } from "../middleware/auth.js";
import { HttpError } from "../utils/errors.js";
import { parseProduct, isSafeLink } from "../utils/validate.js";
import { sendStatusEmail } from "../services/orderMail.js";
import { sendTestAlert } from "../services/ownerAlert.js";

const router = Router();
router.use(protect, adminOnly); // every route below is admin-only

const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** An expected delivery day: "YYYY-MM-DD", from today (India time) up to 60 days ahead. Empty when not given. */
function deliveryDate(v) {
  if (v === undefined || v === null || v === "") return "";
  const m = typeof v === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  const day = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (!day || day.toISOString().slice(0, 10) !== v) throw new HttpError(400, "Enter the expected delivery date");
  const today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10); // the shop's day, in India
  const latest = new Date(Date.parse(today) + 60 * 86400_000).toISOString().slice(0, 10);
  if (v < today) throw new HttpError(400, "The expected delivery date cannot be in the past");
  if (v > latest) throw new HttpError(400, "The expected delivery date must be within 60 days");
  return v;
}

router.get("/stats", asyncHandler(async (_req, res) => {
  const [s, r] = await Promise.all([repo.stats(), reviews.counts()]);
  res.json({ ...s, reviewsPending: r.pending });
}));

// Sales and coupon discounts per week, month or year, for the Sales page's chart.
// What customers hold in loyalty points, for the card in Store design.
router.get("/points", asyncHandler(async (_req, res) => { res.json(await points.summary()); }));

// How far visits got in the last 7, 30 or 90 days, where they came from and what they looked at.
router.get("/visits", asyncHandler(async (req, res) => {
  const days = Number(req.query.days);
  res.json(await visits.report([7, 30, 90].includes(days) ? days : 30));
}));

router.get("/sales", asyncHandler(async (req, res) => {
  const range = repo.SALES_RANGES.includes(req.query.range) ? req.query.range : "month";
  res.json(await repo.salesReport(range));
}));

// ---------- reviews: new ones wait here until approved ----------
router.get("/reviews", asyncHandler(async (req, res) => {
  const status = reviews.REVIEW_STATUSES.includes(req.query.status) ? req.query.status : "pending";
  const [items, counts] = await Promise.all([reviews.adminList(status), reviews.counts()]);
  res.json({ items, counts });
}));
router.patch("/reviews/:id", asyncHandler(async (req, res) => {
  const status = req.body?.status;
  if (!["approved", "hidden"].includes(status)) throw new HttpError(400, "Approve or hide the review");
  if (!(await reviews.setStatus(req.params.id, status))) throw new HttpError(404, "Review not found");
  res.json({ id: req.params.id, status });
}));

router.get("/orders", asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 15, 1), 50);
  const status = repo.STATUSES.includes(req.query.status) ? req.query.status : undefined;
  const q = req.query.q ? String(req.query.q).slice(0, 100) : undefined;
  res.json(await repo.listOrders({ status, q, page, limit }));
}));

router.get("/orders/:id", asyncHandler(async (req, res) => {
  const order = await repo.getOrder(req.params.id);
  if (!order) throw new HttpError(404, "Order not found");
  res.json(order);
}));

router.patch("/orders/:id/status", asyncHandler(async (req, res) => {
  const { to } = req.body || {};
  if (!repo.STATUSES.includes(to)) throw new HttpError(400, "Unknown status");
  const note = text(req.body.note, 500);
  const order = await repo.changeStatus(req.params.id, req.user.id, {
    to, note, courier: text(req.body.courier, 80), trackingNo: text(req.body.trackingNo, 80),
    expectedDelivery: to === "shipped" ? deliveryDate(req.body.expectedDelivery) : "",
  });
  res.json(order);
  // Let the customer know by email; the change is already saved, so a mail problem is only logged.
  sendStatusEmail(order, note).catch((err) => console.error(`Status email for ${order.orderNo} failed:`, err.message));
}));

router.patch("/orders/:id/payment", asyncHandler(async (req, res) => {
  const { to } = req.body || {};
  if (!["paid", "refunded"].includes(to)) throw new HttpError(400, "Payment can be set to paid or refunded");
  res.json(await repo.setPayment(req.params.id, req.user.id, to));
}));

router.get("/stock", asyncHandler(async (_req, res) => res.json({ items: await repo.listStock() })));

router.patch("/variants/:id/stock", asyncHandler(async (req, res) => {
  if (req.body?.delta !== undefined) { // add (or remove) bottles
    const delta = Number(req.body.delta);
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100000) throw new HttpError(400, "Enter a whole number of bottles");
    return res.json(await repo.addStock(req.params.id, delta));
  }
  const stock = Number(req.body?.stock);
  if (!Number.isInteger(stock) || stock < 0) throw new HttpError(400, "Stock must be a whole number, 0 or more");
  if (!(await repo.setStock(req.params.id, stock))) throw new HttpError(404, "Variant not found");
  res.json({ id: req.params.id, stock });
}));

// ----- products and sizes -----
function parseSizes(list) {
  if (!Array.isArray(list) || !list.length) throw new HttpError(400, "Add at least one size");
  if (list.length > 12) throw new HttpError(400, "Too many sizes");
  const sizes = new Set(), skus = new Set();
  return list.map((v, i) => {
    const n = `Size ${i + 1}`;
    const sizeMl = Number(v?.sizeMl), price = Number(v?.price), stock = Number(v?.stock ?? 0), sku = text(v?.sku, 64);
    if (!Number.isInteger(sizeMl) || sizeMl < 1) throw new HttpError(400, `${n}: enter the size in ml`);
    if (!Number.isFinite(price) || price < 0) throw new HttpError(400, `${n}: enter a price`);
    if (!Number.isInteger(stock) || stock < 0) throw new HttpError(400, `${n}: stock must be a whole number, 0 or more`);
    if (!sku) throw new HttpError(400, `${n}: enter a SKU`);
    if (sizes.has(sizeMl)) throw new HttpError(400, "Each size can only appear once");
    if (skus.has(sku)) throw new HttpError(400, "Each SKU can only appear once");
    sizes.add(sizeMl); skus.add(sku);
    return { id: typeof v.id === "string" ? v.id : null, sizeMl, price, stock, sku };
  });
}

function parseProductBody(body = {}, isEdit) {
  const { variants, slug, sectionId, manualConfirm, defaultSizeMl, ...rest } = body; // slug is never changed after creation, so links keep working
  const { fields } = parseProduct(isEdit ? rest : { ...rest, slug }, { partial: isEdit });
  if (manualConfirm !== undefined) {
    if (typeof manualConfirm !== "boolean") throw new HttpError(400, "manualConfirm must be true or false");
    fields.manual_confirm = manualConfirm;
  }
  if (defaultSizeMl !== undefined) {
    // null = no choice: the store opens on the smallest size in stock.
    if (defaultSizeMl !== null && !(Number.isInteger(defaultSizeMl) && defaultSizeMl > 0)) throw new HttpError(400, "The default size is not valid");
    if (defaultSizeMl !== null && Array.isArray(variants) && !variants.some((v) => Number(v?.sizeMl) === defaultSizeMl)) throw new HttpError(400, "The default size must be one of this perfume's sizes");
    fields.default_size_ml = defaultSizeMl;
  }
  if (sectionId !== undefined) {
    if (sectionId !== null && typeof sectionId !== "string") throw new HttpError(400, "Pick a section from the list");
    fields.section_id = sectionId || null; // null/"" = not in any section
  }
  if (!isEdit && !variants) throw new HttpError(400, "Add at least one size");
  return { fields, variants: variants === undefined ? undefined : parseSizes(variants) };
}

router.get("/products", asyncHandler(async (_req, res) => res.json({ items: await repo.listProducts() })));
router.post("/products", asyncHandler(async (req, res) => res.status(201).json(await repo.saveProduct(null, parseProductBody(req.body, false)))));
router.put("/products/:id", asyncHandler(async (req, res) => res.json(await repo.saveProduct(req.params.id, parseProductBody(req.body, true)))));
router.delete("/products/:id", asyncHandler(async (req, res) => {
  if (!(await repo.deleteProduct(req.params.id))) throw new HttpError(404, "Product not found");
  res.json({ deleted: true });
}));

// ----- sections: the groups of perfumes shown on the homepage -----
const sectionName = (v) => {
  const name = text(v, 80);
  if (!name) throw new HttpError(400, "Enter a section name");
  return name;
};

router.get("/sections", asyncHandler(async (_req, res) => res.json({ items: await sections.list() })));
router.post("/sections", asyncHandler(async (req, res) => res.status(201).json(await sections.create(sectionName(req.body?.name)))));
router.put("/sections/order", asyncHandler(async (req, res) => {
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || ids.some((i) => typeof i !== "string")) throw new HttpError(400, "Send the section ids in order");
  await sections.reorder(ids);
  res.json({ items: await sections.list() });
}));
router.patch("/sections/:id", asyncHandler(async (req, res) => {
  const s = await sections.rename(req.params.id, sectionName(req.body?.name));
  if (!s) throw new HttpError(404, "Section not found");
  res.json(s);
}));
router.delete("/sections/:id", asyncHandler(async (req, res) => {
  if (!(await sections.remove(req.params.id))) throw new HttpError(404, "Section not found");
  res.json({ deleted: true });
}));

// ----- hero carousel: the big banner slides at the top of the homepage -----
const heroText = (v, field, max, { required = false } = {}) => {
  if (v === undefined) return undefined;
  if (typeof v !== "string") throw new HttpError(400, `${field} must be text`);
  const t = v.trim();
  if (required && !t) throw new HttpError(400, `Enter ${field.toLowerCase()}`);
  if (t.length > max) throw new HttpError(400, `${field} is too long (${max} characters at most)`);
  return t;
};
const heroDate = (v, field) => {
  if (v === undefined) return undefined;
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `${field} is not a valid date`);
  return d;
};

/** isEdit: only the fields present are checked and returned. */
function parseSlide(b = {}, isEdit) {
  const f = {
    kind: b.kind, eyebrow: heroText(b.eyebrow, "The small heading", 60), title: heroText(b.title, "The headline", 120, { required: !isEdit || b.title !== undefined }),
    subtitle: heroText(b.subtitle, "The description", 200), badge: heroText(b.badge, "The badge", 40),
    image: heroText(b.image, "The photo", 1000), ctaLabel: heroText(b.ctaLabel, "The button text", 40), ctaLink: heroText(b.ctaLink, "The button link", 300),
    startsAt: heroDate(b.startsAt, "Start date"), endsAt: heroDate(b.endsAt, "End date"),
  };
  if (!isEdit && f.title === undefined) throw new HttpError(400, "Enter the headline");
  if (f.kind !== undefined && !hero.KINDS.includes(f.kind)) throw new HttpError(400, "Choose offer, premium or custom");
  if (f.ctaLink && !isSafeLink(f.ctaLink)) throw new HttpError(400, "The button link must start with #, / or https://");
  if (f.image && !/^(\/api\/media\/|https?:\/\/)/i.test(f.image)) throw new HttpError(400, "Choose a photo from the library or use an https:// link");
  if (b.productId !== undefined) {
    if (b.productId !== null && b.productId !== "" && typeof b.productId !== "string") throw new HttpError(400, "Pick a perfume from the list");
    f.productId = b.productId || null;
  }
  if (b.isActive !== undefined) {
    if (typeof b.isActive !== "boolean") throw new HttpError(400, "isActive must be true or false");
    f.isActive = b.isActive;
  }
  if (f.startsAt && f.endsAt && f.endsAt <= f.startsAt) throw new HttpError(400, "The end date must be after the start date");
  if (!isEdit) {
    f.kind ??= "custom"; f.eyebrow ??= ""; f.subtitle ??= ""; f.badge ??= ""; f.image ??= ""; f.ctaLabel ??= ""; f.ctaLink ??= "";
    f.productId ??= null; f.startsAt ??= null; f.endsAt ??= null; f.isActive ??= true;
  }
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined));
}

router.get("/hero-slides", asyncHandler(async (_req, res) => res.json({ items: await hero.list() })));
router.post("/hero-slides", asyncHandler(async (req, res) => res.status(201).json(await hero.create(parseSlide(req.body, false)))));
router.put("/hero-slides/order", asyncHandler(async (req, res) => {
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || ids.some((i) => typeof i !== "string")) throw new HttpError(400, "Send the slide ids in order");
  await hero.reorder(ids);
  res.json({ items: await hero.list() });
}));
router.patch("/hero-slides/:id", asyncHandler(async (req, res) => {
  const s = await hero.update(req.params.id, parseSlide(req.body, true));
  if (!s) throw new HttpError(404, "Slide not found");
  res.json(s);
}));
router.delete("/hero-slides/:id", asyncHandler(async (req, res) => {
  if (!(await hero.remove(req.params.id))) throw new HttpError(404, "Slide not found");
  res.json({ deleted: true });
}));

// ----- store design: motion, hover, homepage sections and the offer popup -----
router.get("/settings", asyncHandler(async (_req, res) => res.json(await settings.get())));
router.put("/settings", asyncHandler(async (req, res) => res.json(await settings.update(req.body || {}))));
// Sends a sample new-order alert to the address in the form (saved or not), so the owner can see that email works.
router.post("/alerts/test", asyncHandler(async (req, res) => {
  const email = text(req.body?.email, 254);
  if (email && !settings.isEmail(email)) throw new HttpError(400, "Enter one valid email address for the new order alerts");
  res.json(await sendTestAlert(email));
}));

// ----- photos: upload once, then pick them for any perfume -----
const MAX_PHOTO = 6 * 1024 * 1024;
router.get("/media", asyncHandler(async (_req, res) => res.json({ items: await media.list() })));
router.post("/media",
  express.raw({ type: ["image/jpeg", "image/png", "image/webp", "image/gif"], limit: MAX_PHOTO }),
  asyncHandler(async (req, res) => {
    const mime = media.sniff(req.body);
    if (!mime) throw new HttpError(400, "Upload a JPG, PNG, WebP or GIF photo");
    const filename = text(String(req.query.name || ""), 200).replace(/[\\/]/g, "") || "photo";
    const replaces = String(req.query.replaces || "");
    if (replaces && !/^[0-9a-f-]{36}$/i.test(replaces)) throw new HttpError(400, "The photo to replace is not valid");
    res.status(201).json(await media.add({ filename, mime, data: req.body, backdrop: req.query.backdrop === "1", replaces: replaces || null }));
  }));
router.delete("/media/:id", asyncHandler(async (req, res) => {
  const r = await media.remove(req.params.id);
  if (!r) throw new HttpError(404, "Photo not found");
  res.json(r);
}));

// ----- coupons -----
const optNum = (v, field, { min = 0, integer = false } = {}) => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || (integer && !Number.isInteger(n))) throw new HttpError(400, `${field} is not valid`);
  return n;
};
const optDate = (v, field) => {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `${field} is not a valid date`);
  return d;
};

router.get("/coupons", asyncHandler(async (_req, res) => res.json({ items: await repo.listCoupons() })));

router.post("/coupons", asyncHandler(async (req, res) => {
  const b = req.body || {};
  const code = text(b.code, 20).toUpperCase();
  if (!/^[A-Z0-9]{3,20}$/.test(code)) throw new HttpError(400, "Code must be 3 to 20 letters or numbers, no spaces");
  if (!["percent", "flat"].includes(b.type)) throw new HttpError(400, "Choose percent or flat");
  const value = optNum(b.value, "Value", { min: 0.01 });
  if (value === null) throw new HttpError(400, "Enter the discount value");
  if (b.type === "percent" && value > 100) throw new HttpError(400, "A percentage cannot be more than 100");
  const startsAt = optDate(b.startsAt, "Start date"), expiresAt = optDate(b.expiresAt, "Expiry date");
  if (startsAt && expiresAt && expiresAt <= startsAt) throw new HttpError(400, "Expiry must be after the start");
  res.status(201).json(await repo.createCoupon({
    code, type: b.type, value, description: text(b.description, 200),
    maxDiscount: b.type === "percent" ? optNum(b.maxDiscount, "Maximum discount", { min: 0.01 }) : null,
    minOrder: optNum(b.minOrder, "Minimum order") ?? 0,
    usageLimit: optNum(b.usageLimit, "Usage limit", { min: 1, integer: true }), startsAt, expiresAt,
  }));
}));

router.patch("/coupons/:id", asyncHandler(async (req, res) => {
  if (typeof req.body?.isActive !== "boolean") throw new HttpError(400, "isActive must be true or false");
  const c = await repo.setCouponActive(req.params.id, req.body.isActive);
  if (!c) throw new HttpError(404, "Coupon not found");
  res.json(c);
}));

router.delete("/coupons/:id", asyncHandler(async (req, res) => {
  if (!(await repo.deleteCoupon(req.params.id))) throw new HttpError(404, "Coupon not found");
  res.json({ deleted: true });
}));

// ----- newsletter subscribers -----
router.get("/subscribers", asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 25, 1), 100);
  res.json(await subscribers.list({ q: text(req.query.q, 100), page, limit }));
}));

// Anyone can type into the sign-up form, so a value a spreadsheet would run as a formula gets a leading apostrophe.
const csvCell = (v) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
const indiaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }); // 2026-12-13

router.get("/subscribers.csv", asyncHandler(async (_req, res) => {
  const rows = (await subscribers.all()).map((s) => [csvCell(s.email), indiaDate.format(s.createdAt)].join(","));
  res.set({ "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store" });
  res.send(["Email,Joined", ...rows].join("\r\n") + "\r\n");
}));

router.delete("/subscribers/:id", asyncHandler(async (req, res) => {
  if (!(await subscribers.remove(req.params.id))) throw new HttpError(404, "Subscriber not found");
  res.json({ deleted: true });
}));

export default router;
