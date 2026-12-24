import { Router } from "express";
import * as points from "../repositories/pointsRepo.js";
import * as settings from "../repositories/settingsRepo.js";
import { asyncHandler, protect } from "../middleware/auth.js";

const router = Router();

// GET /api/points -> the signed-in customer's points and how they changed. { on: false } while the owner has points switched off.
router.get("/", protect, asyncHandler(async (req, res) => {
  const { points: rules } = await settings.get();
  res.set("Cache-Control", "no-store");
  if (!rules.enabled) return res.json({ on: false });
  res.json({ on: true, earn: rules.earn, share: rules.share, ...(await points.forUser(req.user.id)) });
}));

export default router;
