import { Router } from "express";
import * as settings from "../repositories/settingsRepo.js";
import { asyncHandler } from "../utils/errors.js";

const router = Router();

// GET /api/settings  (public) -> how the store should look and move, and the offer popup if one is on.
router.get("/", asyncHandler(async (_req, res) => {
  res.set("Cache-Control", "no-cache");
  res.json(await settings.storefront());
}));

export default router;
