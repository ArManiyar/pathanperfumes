import { randomUUID } from "crypto";
import { query, withTransaction } from "../config/db.js";

const COLUMNS = `p.id, p.slug, p.name, p.brand, p.description, p.category, p.image,
  p.notes_top, p.notes_heart, p.notes_base, p.default_size_ml, p.section_id, p.is_active, p.created_at, p.updated_at`;

// Shape a row the way the React app expects: notes nested, variants attached, camelCase keys.
const toProduct = (r, variants = []) => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  brand: r.brand,
  description: r.description,
  category: r.category,
  image: r.image,
  defaultSizeMl: r.default_size_ml ?? null,
  sectionId: r.section_id ?? null,
  isActive: Boolean(r.is_active),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  notes: { top: r.notes_top, heart: r.notes_heart, base: r.notes_base },
  variants,
});

const toVariant = (v) => ({ id: v.id, sizeMl: v.size_ml, price: v.price, stock: v.stock, sku: v.sku });

/** Fetch variants for many products in one query and group them by product. */
async function variantsByProduct(productIds, db) {
  const map = new Map(productIds.map((id) => [id, []]));
  if (!productIds.length) return map;
  const rows = await query(
    `SELECT id, product_id, size_ml, price, stock, sku
       FROM product_variants WHERE product_id IN (?) ORDER BY size_ml`,
    [productIds],
    db
  );
  for (const v of rows) map.get(v.product_id).push(toVariant(v));
  return map;
}

async function hydrate(rows, db) {
  const variants = await variantsByProduct(rows.map((r) => r.id), db);
  return rows.map((r) => toProduct(r, variants.get(r.id)));
}

// Escape LIKE wildcards so a shopper typing "50%" or "a_b" searches for those characters.
const likeEscape = (s) => s.replace(/[\\%_]/g, "\\$&");

export async function list({ q, category, page, limit }) {
  const where = ["p.is_active = 1"];
  const params = [];
  if (category) { where.push("p.category = ?"); params.push(category); }
  // Every word must appear in the name, brand or description (up to 5 words).
  for (const word of (q || "").split(/\s+/).filter(Boolean).slice(0, 5)) {
    const like = `%${likeEscape(word)}%`;
    where.push("(p.name LIKE ? OR p.brand LIKE ? OR p.description LIKE ?)");
    params.push(like, like, like);
  }
  const clause = where.join(" AND ");

  const [rows, [{ total }]] = await Promise.all([
    query(
      `SELECT ${COLUMNS} FROM products p WHERE ${clause}
        ORDER BY p.created_at DESC, p.id LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    ),
    query(`SELECT COUNT(*) AS total FROM products p WHERE ${clause}`, params),
  ]);
  return { items: await hydrate(rows), total: Number(total), page, pages: Math.ceil(Number(total) / limit) };
}

/** Other live perfumes to link to from a perfume's page: its own section first, then its kind, newest first. */
export const neighbours = (p, limit) =>
  query(
    `SELECT slug, name FROM products WHERE is_active = 1 AND id <> ?
      ORDER BY (section_id IS NOT NULL AND section_id = ?) DESC, (category = ?) DESC, created_at DESC, id LIMIT ?`,
    [p.id, p.sectionId || "", p.category, limit]);

/** The address of every live perfume and when it last changed, for the sitemap. */
export const addresses = () => query("SELECT slug, updated_at FROM products WHERE is_active = 1 ORDER BY created_at DESC, id LIMIT 5000");

/** Every live perfume (used to build the homepage sections). */
export async function listAllActive() {
  const rows = await query(`SELECT ${COLUMNS} FROM products p WHERE p.is_active = 1 ORDER BY p.created_at DESC, p.id LIMIT 1000`);
  return hydrate(rows);
}

async function findOne(whereSql, value, db) {
  const rows = await query(`SELECT ${COLUMNS} FROM products p WHERE ${whereSql}`, [value], db);
  return rows.length ? (await hydrate(rows, db))[0] : null;
}

export const findBySlug = (slug) => findOne("p.slug = ? AND p.is_active = 1", slug);
export const findById = (id, db) => findOne("p.id = ?", id, db);

const insertVariants = (db, productId, variants) =>
  variants.length
    ? query(
        "INSERT INTO product_variants (id, product_id, size_ml, price, stock, sku) VALUES ?",
        [variants.map((v) => [randomUUID(), productId, v.sizeMl, v.price, v.stock, v.sku])],
        db
      )
    : null;

// Column names below come from parseProduct()'s fixed list, never from raw request keys.
const insertProduct = async (db, fields) => {
  const row = {
    brand: "", description: "", category: "unisex",
    notes_top: "", notes_heart: "", notes_base: "", image: "", is_active: 1,
    ...fields,
    id: randomUUID(),
  };
  const cols = Object.keys(row);
  await query(
    `INSERT INTO products (${cols.map((c) => `\`${c}\``).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`,
    cols.map((c) => (typeof row[c] === "boolean" ? Number(row[c]) : row[c])),
    db
  );
  return row.id;
};

export const create = ({ fields, variants = [] }) =>
  withTransaction(async (db) => {
    const id = await insertProduct(db, fields);
    await insertVariants(db, id, variants);
    return findById(id, db);
  });

/** Partial update. If `variants` is provided it replaces the product's variant list. */
export const update = (id, { fields, variants }) =>
  withTransaction(async (db) => {
    // Lock the row so two admins can't replace the variant list at the same time.
    const found = await query("SELECT id FROM products WHERE id = ? FOR UPDATE", [id], db);
    if (!found.length) return null;

    const cols = Object.keys(fields);
    if (cols.length || variants) {
      const sets = [...cols.map((c) => `\`${c}\` = ?`), "updated_at = CURRENT_TIMESTAMP(3)"].join(", ");
      await query(
        `UPDATE products SET ${sets} WHERE id = ?`,
        [...cols.map((c) => (typeof fields[c] === "boolean" ? Number(fields[c]) : fields[c])), id],
        db
      );
    }
    if (variants) {
      await query("DELETE FROM product_variants WHERE product_id = ?", [id], db);
      await insertVariants(db, id, variants);
    }
    return findById(id, db);
  });

export const remove = async (id) => (await query("DELETE FROM products WHERE id = ?", [id])).affectedRows > 0;

/** Used by the seed script: insert if the slug is new, otherwise leave it untouched. */
export const seedProduct = ({ fields, variants }) =>
  withTransaction(async (db) => {
    const exists = await query("SELECT 1 FROM products WHERE slug = ?", [fields.slug], db);
    if (exists.length) return false;
    const id = await insertProduct(db, fields);
    await insertVariants(db, id, variants);
    return true;
  });
