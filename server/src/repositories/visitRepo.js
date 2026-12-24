import { query } from "../config/db.js";

/** The steps towards an order, in order. A visit keeps the furthest one it reached. */
export const STEPS = ["visit", "perfume", "bag", "checkout", "details", "pay", "order"];
/** Visits are kept a little over a year, so a month can be compared with the same month last year. */
const KEEP_DAYS = 400;
const IST_MS = 5.5 * 3600_000; // the shop's day starts at midnight in India

export async function record({ id, step, source, device, onPerfume, productId }) {
  await query(
    `INSERT INTO visits (id, step, source, device, on_perfume, started_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))
     ON DUPLICATE KEY UPDATE step = GREATEST(step, VALUES(step))`,
    [id, STEPS.indexOf(step), source, device, onPerfume ? 1 : 0]);
  // From the products table, so an id that is not a perfume is simply left out.
  if (productId) {
    await query(
      `INSERT INTO visit_perfumes (visit_id, product_id, added) SELECT ?, p.id, ? FROM products p WHERE p.id = ?
       ON DUPLICATE KEY UPDATE added = GREATEST(added, VALUES(added))`,
      [id, step === "bag" ? 1 : 0, productId]);
  }
}

/** The last `days` days, today included. */
export async function report(days, now = new Date()) {
  const today = Math.floor((now.getTime() + IST_MS) / 86400_000);
  const from = new Date((today - days + 1) * 86400_000 - IST_MS);
  const last = STEPS.length - 1;
  const [byStep, sources, devices, [entry], perfumes, [first]] = await Promise.all([
    query("SELECT step, COUNT(*) AS n FROM visits WHERE started_at >= ? GROUP BY step", [from]),
    query("SELECT source AS k, COUNT(*) AS n, SUM(step >= ?) AS orders FROM visits WHERE started_at >= ? GROUP BY source ORDER BY n DESC, source", [last, from]),
    query("SELECT device AS k, COUNT(*) AS n, SUM(step >= ?) AS orders FROM visits WHERE started_at >= ? GROUP BY device ORDER BY n DESC, device", [last, from]),
    query("SELECT COALESCE(SUM(on_perfume), 0) AS n FROM visits WHERE started_at >= ?", [from]),
    query(
      `SELECT p.id, p.name, p.slug, p.is_active, COUNT(*) AS looked, SUM(vp.added) AS added
         FROM visit_perfumes vp JOIN visits v ON v.id = vp.visit_id JOIN products p ON p.id = vp.product_id
        WHERE v.started_at >= ? GROUP BY p.id, p.name, p.slug, p.is_active ORDER BY looked DESC, p.name LIMIT 10`, [from]),
    query("SELECT MIN(started_at) AS at FROM visits"),
  ]);
  const at = new Map(byStep.map((r) => [Number(r.step), Number(r.n)]));
  const group = (rows) => rows.map((r) => ({ key: r.k, visits: Number(r.n), orders: Number(r.orders) }));
  return {
    days, since: first?.at ?? null, onPerfume: Number(entry.n),
    // Everyone who got to a step or past it: adding straight from the shelf counts as having looked at that perfume.
    steps: STEPS.map((key, i) => ({ key, n: [...at].reduce((sum, [s, n]) => sum + (s >= i ? n : 0), 0) })),
    sources: group(sources), devices: group(devices),
    perfumes: perfumes.map((p) => ({ id: p.id, name: p.name, slug: p.slug, live: Boolean(p.is_active), looked: Number(p.looked), added: Number(p.added) })),
  };
}

export const forgetOld = () => query("DELETE FROM visits WHERE started_at < UTC_TIMESTAMP(3) - INTERVAL ? DAY LIMIT 5000", [KEEP_DAYS]);
