import { randomUUID } from "crypto";
import { summaries as reviewSummaries } from "./reviewRepo.js";
import { query, withTransaction } from "../config/db.js";
import { HttpError } from "../utils/errors.js";
import { slugify } from "../utils/validate.js";
import { listAllActive } from "./productRepo.js";

const toSection = (s) => ({ id: s.id, slug: s.slug, name: s.name, sortOrder: s.sort_order, productCount: Number(s.product_count ?? 0) });
const dupName = () => new HttpError(409, "A section with that name already exists");

export const list = async () =>
  (await query(
    `SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.section_id = s.id) AS product_count
       FROM sections s ORDER BY s.sort_order, s.name`
  )).map(toSection);

const one = async (id, db) => {
  const [s] = await query(
    `SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.section_id = s.id) AS product_count FROM sections s WHERE s.id = ?`, [id], db);
  return s ? toSection(s) : null;
};

/** New sections go to the bottom of the page. The slug is made from the name and never changes after that. */
export async function create(name) {
  try {
    return await withTransaction(async (db) => {
      const base = slugify(name) || "section";
      let slug = base, n = 2;
      while ((await query("SELECT 1 FROM sections WHERE slug = ?", [slug], db)).length) slug = `${base}-${n++}`;
      const [{ next }] = await query("SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM sections", [], db);
      const id = randomUUID();
      await query("INSERT INTO sections (id, slug, name, sort_order) VALUES (?, ?, ?, ?)", [id, slug, name, next], db);
      return one(id, db);
    });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") throw dupName();
    throw e;
  }
}

export async function rename(id, name) {
  if (!(await one(id))) return null;
  try { await query("UPDATE sections SET name = ? WHERE id = ?", [name, id]); }
  catch (e) { if (e.code === "ER_DUP_ENTRY") throw dupName(); throw e; }
  return one(id);
}

/** ids = every section id, in the order the admin wants them on the page. */
export const reorder = (ids) =>
  withTransaction(async (db) => {
    const existing = (await query("SELECT id FROM sections", [], db)).map((r) => r.id);
    if (ids.length !== existing.length || new Set(ids).size !== ids.length || ids.some((i) => !existing.includes(i))) {
      throw new HttpError(409, "The list of sections changed. Reload the page and try again");
    }
    for (let i = 0; i < ids.length; i++) await query("UPDATE sections SET sort_order = ? WHERE id = ?", [i, ids[i]], db);
  });

/** Perfumes in the section are kept; they simply stop belonging to it. */
export const remove = async (id) => (await query("DELETE FROM sections WHERE id = ?", [id])).affectedRows > 0;

/**
 * What the storefront shows: every section that has at least one live perfume, in order,
 * then any live perfumes with no section, so nothing an admin adds can go missing.
 */
export async function storefront() {
  const [sections, all, ratings] = await Promise.all([
    query("SELECT id, slug, name FROM sections ORDER BY sort_order, name"),
    listAllActive(),
    reviewSummaries(),
  ]);
  const products = all.map((p) => ({ ...p, rating: ratings.get(p.id) || null }));
  const out = sections
    .map((s) => ({ id: s.id, slug: s.slug, name: s.name, products: products.filter((p) => p.sectionId === s.id) }))
    .filter((s) => s.products.length);
  const loose = products.filter((p) => !p.sectionId);
  if (loose.length) out.push({ id: "more", slug: "more", name: out.length ? "More Perfumes" : "Our Collection", products: loose });
  return out;
}
