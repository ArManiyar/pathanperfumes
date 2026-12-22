import { Router } from "express";
import * as media from "../repositories/mediaRepo.js";
import { asyncHandler, HttpError } from "../utils/errors.js";

const router = Router();

// GET /api/media/:id  (public: these are the product photos shown on the website)
router.get("/:id", asyncHandler(async (req, res) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) throw new HttpError(404, "Not found");
  const m = await media.get(req.params.id);
  if (!m) throw new HttpError(404, "Not found");
  res.set({
    "Content-Type": m.mime,
    // A photo never changes once uploaded (a new upload gets a new id), so browsers can keep it for a year.
    "Cache-Control": "public, max-age=31536000, immutable",
    // helmet's default is same-origin, which would stop the website (a different address from the API) showing the photo.
    "Cross-Origin-Resource-Policy": "cross-origin",
  });
  res.send(m.data);
}));

export default router;
