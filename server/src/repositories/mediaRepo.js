import { randomUUID } from "crypto";
import { query, withTransaction } from "../config/db.js";

export const urlFor = (id) => `/api/media/${id}`;

/** Work out the real image type from the first bytes. The browser's claim is never trusted. */
export function sniff(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString("latin1") === "GIF8") return "image/gif";
  if (buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

const toMedia = (m) => ({
  id: m.id, url: urlFor(m.id), filename: m.filename, mime: m.mime, size: m.size_bytes, createdAt: m.created_at, usedBy: Number(m.used_by ?? 0),
});

export async function add({ filename, mime, data }) {
  const id = randomUUID();
  await query("INSERT INTO media (id, filename, mime, size_bytes, data) VALUES (?, ?, ?, ?, ?)", [id, filename, mime, data.length, data]);
  const [m] = await query("SELECT id, filename, mime, size_bytes, created_at, 0 AS used_by FROM media WHERE id = ?", [id]);
  return toMedia(m);
}

export const list = async () =>
  (await query(
    `SELECT m.id, m.filename, m.mime, m.size_bytes, m.created_at,
            (SELECT COUNT(*) FROM products p WHERE p.image = CONCAT('/api/media/', m.id)) AS used_by
       FROM media m ORDER BY m.created_at DESC LIMIT 500`
  )).map(toMedia);

export async function get(id) {
  const [m] = await query("SELECT mime, data FROM media WHERE id = ?", [id]);
  return m || null;
}

/** Deleting a photo clears it from any perfume using it (those fall back to the drawn bottle). */
export const remove = (id) =>
  withTransaction(async (db) => {
    const [found] = await query("SELECT id FROM media WHERE id = ? FOR UPDATE", [id], db);
    if (!found) return null;
    const cleared = await query("UPDATE products SET image = '' WHERE image = ?", [urlFor(id)], db);
    await query("DELETE FROM media WHERE id = ?", [id], db);
    return { deleted: true, clearedFrom: cleared.affectedRows };
  });
