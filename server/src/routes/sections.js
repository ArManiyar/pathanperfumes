import { Router } from "express";
import * as sections from "../repositories/sectionRepo.js";
import { asyncHandler } from "../utils/errors.js";

const router = Router();

// GET /api/sections  (public) -> { sections: [{ id, slug, name, products: [...] }] } in display order
router.get("/", asyncHandler(async (_req, res) => {
  res.set("Cache-Control", "no-cache");
  res.json({ sections: await sections.storefront() });
}));

export default router;
