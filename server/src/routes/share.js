import { Router } from "express";
import { perfumeUrl } from "../services/perfumePage.js";
import { storeUrl } from "../services/emailContext.js";
import { askedSize } from "./pages.js";

/** GET /p/:slug?size=50, the link customers shared before each perfume had its own page. Sends everyone, robots included, to that page. */
const router = Router();

router.get("/:slug", (req, res) => {
  const slug = String(req.params.slug).toLowerCase();
  if (!/^[a-z0-9-]{1,191}$/.test(slug)) return res.redirect(302, `${storeUrl()}/#shop`);
  res.redirect(301, perfumeUrl(slug, askedSize(req)));
});

export default router;
