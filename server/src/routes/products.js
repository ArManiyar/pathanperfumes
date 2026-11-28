import { Router } from "express";
import * as products from "../repositories/productRepo.js";
import { asyncHandler, protect, adminOnly } from "../middleware/auth.js";
import { parseProduct } from "../utils/validate.js";
import { HttpError } from "../utils/errors.js";

const router = Router();

// GET /api/products?q=oud&category=attar&page=1&limit=12
router.get("/", asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 12, 1), 50);
  const q = req.query.q ? String(req.query.q).slice(0, 100) : undefined;
  const category = req.query.category ? String(req.query.category) : undefined;
  res.json(await products.list({ q, category, page, limit }));
}));

router.get("/:slug", asyncHandler(async (req, res) => {
  const product = await products.findBySlug(req.params.slug);
  if (!product) throw new HttpError(404, "Product not found");
  res.json(product);
}));

// Admin only
router.post("/", protect, adminOnly, asyncHandler(async (req, res) => {
  res.status(201).json(await products.create(parseProduct(req.body)));
}));

router.put("/:id", protect, adminOnly, asyncHandler(async (req, res) => {
  const product = await products.update(req.params.id, parseProduct(req.body, { partial: true }));
  if (!product) throw new HttpError(404, "Product not found");
  res.json(product);
}));

router.delete("/:id", protect, adminOnly, asyncHandler(async (req, res) => {
  if (!(await products.remove(req.params.id))) throw new HttpError(404, "Product not found");
  res.json({ deleted: true });
}));

export default router;
