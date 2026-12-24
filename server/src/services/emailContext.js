import { query } from "../config/db.js";
import * as settings from "../repositories/settingsRepo.js";

/** The facts every customer email shares: where the store is, how to reach it, and its collections. */

const firstOrigin = () => (process.env.CORS_ORIGIN || "http://localhost:3000").split(",")[0];
const clean = (url) => url.trim().replace(/\/+$/, "");
export const storeUrl = () => clean(process.env.STORE_URL || firstOrigin());

/** Product photos are served by the API. Set API_URL when it has its own address (https://api.pathanperfumes.com). */
export function photoUrl(image) {
  if (!image) return "";
  if (/^https?:\/\//i.test(image)) return image;
  const base = clean(process.env.API_URL || storeUrl());
  // An inbox cannot open a photo on someone's own computer, so in development the plain tile is shown instead.
  if (/^https?:\/\/(localhost|127\.|\[::1\])/i.test(base)) return "";
  return image.startsWith("/") ? base + image : "";
}

/** The first few collections that have something to sell. An email never fails for want of them. */
async function collections() {
  try {
    const rows = await query(
      `SELECT s.slug, s.name FROM sections s
        WHERE EXISTS (SELECT 1 FROM products p WHERE p.section_id = s.id AND p.is_active = 1)
        ORDER BY s.sort_order, s.name LIMIT 3`
    );
    return rows.map((s) => ({ name: s.name, url: `${storeUrl()}/#shop-${s.slug}` }));
  } catch {
    return [];
  }
}

/** The owner's return rules, so the emails promise exactly what the returns page does, and whether loyalty points are on. Defaults if settings can't be read. */
async function storeRules() {
  try {
    const { business: b, points } = await settings.get();
    return { points: points.enabled, returns: { returnDays: Number(b.returnDays) || 0, damageReportDays: Number(b.damageReportDays) || 0, returnsPage: Boolean(b.legalName && b.address && b.email) } };
  } catch {
    return { points: false, returns: { returnDays: 0, damageReportDays: 0, returnsPage: false } };
  }
}

export async function emailContext() {
  return {
    ...(await storeRules()),
    storeUrl: storeUrl(),
    whatsapp: (process.env.WHATSAPP_NUMBER || "919538217667").replace(/\D/g, ""), // same number as client/src/data/dummy.js
    address: (process.env.BUSINESS_ADDRESS || "").trim(), // printed at the foot of every email once set
    collections: await collections(),
  };
}
