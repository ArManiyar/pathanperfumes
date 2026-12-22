import { randomUUID } from "crypto";
import { query, withTransaction } from "../config/db.js";
import { HttpError } from "../utils/errors.js";
import { listAllActive } from "./productRepo.js";

export const KINDS = ["offer", "premium", "custom"];

const toSlide = (r) => ({
  id: r.id, kind: r.kind, eyebrow: r.eyebrow, title: r.title, subtitle: r.subtitle, badge: r.badge, image: r.image,
  productId: r.product_id ?? null, productName: r.product_name ?? null,
  ctaLabel: r.cta_label, ctaLink: r.cta_link, startsAt: r.starts_at, endsAt: r.ends_at,
  isActive: Boolean(r.is_active), sortOrder: r.sort_order,
});

/** Where the slide is on the site right now: live, off (switched off), scheduled (not started) or expired. */
const stateOf = (s, now = new Date()) =>
  !s.isActive ? "off" : s.endsAt && new Date(s.endsAt) < now ? "expired" : s.startsAt && new Date(s.startsAt) > now ? "scheduled" : "live";

const SELECT = `SELECT h.*, p.name AS product_name FROM hero_slides h LEFT JOIN products p ON p.id = h.product_id`;

export const list = async () =>
  (await query(`${SELECT} ORDER BY h.sort_order, h.created_at`)).map((r) => {
    const s = toSlide(r);
    return { ...s, state: stateOf(s) };
  });

const one = async (id, db) => {
  const [r] = await query(`${SELECT} WHERE h.id = ?`, [id], db);
  if (!r) return null;
  const s = toSlide(r);
  return { ...s, state: stateOf(s) };
};

async function checkProduct(productId, db) {
  if (!productId) return;
  const [p] = await query("SELECT id FROM products WHERE id = ?", [productId], db);
  if (!p) throw new HttpError(400, "That perfume no longer exists. Pick another one");
}

const MAX_SLIDES = 12;

/** New slides go to the end of the carousel. */
export async function create(f) {
  return withTransaction(async (db) => {
    const [{ n }] = await query("SELECT COUNT(*) AS n FROM hero_slides", [], db);
    if (n >= MAX_SLIDES) throw new HttpError(409, `You can have up to ${MAX_SLIDES} slides. Delete one first`);
    await checkProduct(f.productId, db);
    const [{ next }] = await query("SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM hero_slides", [], db);
    const id = randomUUID();
    await query(
      `INSERT INTO hero_slides (id, kind, eyebrow, title, subtitle, badge, image, product_id, cta_label, cta_link, starts_at, ends_at, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, f.kind, f.eyebrow, f.title, f.subtitle, f.badge, f.image, f.productId, f.ctaLabel, f.ctaLink, f.startsAt, f.endsAt, f.isActive ? 1 : 0, next], db);
    return one(id, db);
  });
}

const COLS = { kind: "kind", eyebrow: "eyebrow", title: "title", subtitle: "subtitle", badge: "badge", image: "image", productId: "product_id",
  ctaLabel: "cta_label", ctaLink: "cta_link", startsAt: "starts_at", endsAt: "ends_at", isActive: "is_active" };

/** f holds only the fields to change (camelCase). */
export async function update(id, f) {
  return withTransaction(async (db) => {
    if (!(await one(id, db))) return null;
    if (f.productId !== undefined) await checkProduct(f.productId, db);
    const sets = [], vals = [];
    for (const [k, col] of Object.entries(COLS)) {
      if (f[k] === undefined) continue;
      sets.push(`${col} = ?`); vals.push(k === "isActive" ? (f[k] ? 1 : 0) : f[k]);
    }
    if (sets.length) await query(`UPDATE hero_slides SET ${sets.join(", ")} WHERE id = ?`, [...vals, id], db);
    return one(id, db);
  });
}

export const remove = async (id) => (await query("DELETE FROM hero_slides WHERE id = ?", [id])).affectedRows > 0;

/** ids = every slide id, in the order the admin wants them. */
export const reorder = (ids) =>
  withTransaction(async (db) => {
    const existing = (await query("SELECT id FROM hero_slides", [], db)).map((r) => r.id);
    if (ids.length !== existing.length || new Set(ids).size !== ids.length || ids.some((i) => !existing.includes(i))) {
      throw new HttpError(409, "The list of slides changed. Reload the page and try again");
    }
    for (let i = 0; i < ids.length; i++) await query("UPDATE hero_slides SET sort_order = ? WHERE id = ?", [i, ids[i]], db);
  });

/**
 * What the storefront shows: switched-on slides whose dates include now, in order.
 * A slide linked to a perfume carries that perfume's live name, slug, photo and lowest price.
 * If the linked perfume is hidden from the store, its slide is skipped (it would link to nothing).
 */
export async function storefront() {
  const rows = await query(
    `SELECT * FROM hero_slides
      WHERE is_active = 1 AND (starts_at IS NULL OR starts_at <= NOW(3)) AND (ends_at IS NULL OR ends_at > NOW(3))
      ORDER BY sort_order, created_at`);
  if (!rows.length) return [];
  const products = new Map((await listAllActive()).map((p) => [p.id, p]));
  const out = [];
  for (const r of rows) {
    let product = null;
    if (r.product_id) {
      const p = products.get(r.product_id);
      if (!p) continue;
      const prices = p.variants.map((v) => v.price);
      product = { slug: p.slug, name: p.name, image: p.image, price: prices.length ? Math.min(...prices) : null };
    }
    out.push({
      id: r.id, kind: r.kind, eyebrow: r.eyebrow, title: r.title, subtitle: r.subtitle, badge: r.badge,
      image: r.image || product?.image || "", ctaLabel: r.cta_label, ctaLink: r.cta_link, product,
    });
  }
  return out;
}
