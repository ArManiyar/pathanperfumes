import { Router } from "express";
import { asyncHandler, protect } from "../middleware/auth.js";
import { HttpError } from "../utils/errors.js";
import * as saved from "../repositories/savedRepo.js";

// "Saved for later": the hearts on the shop's perfumes, kept on the signed-in customer's account.
const router = Router();
router.use(protect);

const UUID = /^[0-9a-f-]{36}$/i;
const idOf = (v) => {
  if (typeof v !== "string" || !UUID.test(v)) throw new HttpError(400, "Unknown perfume");
  return v;
};

router.get("/", asyncHandler(async (req, res) => {
  res.set("Cache-Control", "no-store").json({ ids: await saved.list(req.user.id) });
}));

// Add one or more ({ ids: [...] }); answers with the whole list.
router.post("/", asyncHandler(async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  if (ids.length > 100) throw new HttpError(400, "Too many perfumes at once");
  await saved.add(req.user.id, [...new Set(ids.map(idOf))]);
  res.json({ ids: await saved.list(req.user.id) });
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  await saved.remove(req.user.id, idOf(req.params.id));
  res.json({ ids: await saved.list(req.user.id) });
}));

export default router;
