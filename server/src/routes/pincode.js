import { Router } from "express";
import { asyncHandler } from "../middleware/auth.js";
import { pincodeLimiter } from "../middleware/rateLimit.js";
import { HttpError } from "../utils/errors.js";

/**
 * City and state for an Indian pincode, so checkout can fill them in.
 * Looks it up with India Post's public API (api.postalpincode.in) and remembers answers, since they rarely change.
 */
const router = Router();
router.use(pincodeLimiter);

const SOURCE = process.env.PINCODE_API_URL || "https://api.postalpincode.in/pincode/";
const cache = new Map(); // pincode -> { city, state } | null (not found)
const CACHE_MAX = 5000;

async function lookup(pincode) {
  if (cache.has(pincode)) return cache.get(pincode);
  let data;
  try {
    const res = await fetch(SOURCE + pincode, { signal: AbortSignal.timeout(6000), headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`answered ${res.status}`);
    data = await res.json();
  } catch (err) {
    console.error("Pincode lookup failed:", err.message);
    throw new HttpError(503, "Could not look up this pincode right now. Please enter your city and state", "PINCODE_UNAVAILABLE");
  }
  const offices = Array.isArray(data) && data[0]?.Status === "Success" ? data[0].PostOffice || [] : [];
  const first = offices.find((o) => o?.District && o?.State);
  const found = first ? { city: first.District, state: first.State } : null;
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(pincode, found);
  return found;
}

router.get("/:pincode", asyncHandler(async (req, res) => {
  const { pincode } = req.params;
  if (!/^[1-9]\d{5}$/.test(pincode)) throw new HttpError(400, "Enter a valid 6-digit pincode");
  const found = await lookup(pincode);
  if (!found) throw new HttpError(404, "We could not find this pincode. Please check it, or enter your city and state", "PINCODE_NOT_FOUND");
  res.set("Cache-Control", "public, max-age=86400").json({ pincode, ...found });
}));

export default router;
