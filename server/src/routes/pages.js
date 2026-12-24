import { Router } from "express";
import { perfumePage, sitemap } from "../services/perfumePage.js";
import { asyncHandler } from "../utils/errors.js";

// What client/public/perfume.php asks for on static hosting. Always 200 here: the page's own status (404 for a perfume that is gone)
// travels inside, so anything else means the API itself is in trouble.
const router = Router();

export const askedSize = (req) => Number(req.query.size) || null;
export const originOf = (req) => `${req.protocol}://${req.get("host")}`;

router.get("/perfume/:slug", asyncHandler(async (req, res) => {
  res.set("Cache-Control", "no-cache").json(await perfumePage(req.params.slug, { size: askedSize(req), origin: originOf(req) }));
}));

router.get("/sitemap.xml", asyncHandler(async (_req, res) => {
  res.set("Cache-Control", "no-cache").type("application/xml").send(await sitemap());
}));

export default router;
