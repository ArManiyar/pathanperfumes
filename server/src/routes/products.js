import { Router } from "express";
import Product from "../models/Product.js";
import { asyncHandler, protect, adminOnly } from "../middleware/auth.js";

const router = Router();

const slugify = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// GET /api/products?q=oud&category=attar&page=1&limit=12
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { q, category } = req.query;
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 12, 50);

    const filter = { isActive: true };
    if (category) filter.category = String(category);
    if (q) filter.$text = { $search: String(q) };

    const [items, total] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Product.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  })
);

router.get(
  "/:slug",
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ slug: req.params.slug, isActive: true });
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(product);
  })
);

// Admin only
router.post(
  "/",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    if (!body.name) return res.status(400).json({ error: "Name is required" });
    const product = await Product.create({ ...body, slug: body.slug || slugify(body.name) });
    res.status(201).json(product);
  })
);

router.put(
  "/:id",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(product);
  })
);

router.delete(
  "/:id",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json({ deleted: true });
  })
);

export default router;
