import { Router } from "express";
import * as hero from "../repositories/heroRepo.js";
import { asyncHandler } from "../utils/errors.js";

const router = Router();

// GET /api/hero  (public) -> { slides: [...] } the live carousel slides, in order. Empty = the site shows its default banner.
router.get("/", asyncHandler(async (_req, res) => {
  res.set("Cache-Control", "no-cache");
  res.json({ slides: await hero.storefront() });
}));

export default router;
