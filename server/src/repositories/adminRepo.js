import { randomUUID } from "crypto";
import { query, withTransaction } from "../config/db.js";
import { HttpError } from "../utils/errors.js";
import { counts as waitingCounts } from "./stockAlertRepo.js";
import * as points from "./pointsRepo.js";

export const STATUSES = ["awaiting", "pending", "confirmed", "packed", "shipped", "delivered", "cancelled", "returned"];
// The only moves an admin may make. Cancelled and returned are final.
export const NEXT = {
  awaiting: ["cancelled"], // online order not paid yet; it moves to pending by itself once paid
  pending: ["confirmed", "cancelled"],
  confirmed: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};
const LOW_STOCK = 5;
/** A DATE column as "YYYY-MM-DD" (the pool reads dates in UTC, so midnight UTC is the stored day). */
export const ymd = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : d || null);
const likeEscape = (s) => s.replace(/[\\%_]/g, "\\$&");

const toOrder = (o) => ({
  id: o.id, orderNo: o.order_no, status: o.status, nextStatuses: NEXT[o.status] || [],
  customer: { name: o.customer_name, phone: o.customer_phone, email: o.customer_email },
  address: { line1: o.ship_line1, city: o.ship_city, state: o.ship_state, pincode: o.ship_pincode },
  payment: { method: o.payment_method, status: o.payment_status, razorpayOrderId: o.razorpay_order_id ?? null, razorpayPaymentId: o.razorpay_payment_id ?? null, paidAt: o.paid_at ?? null },
  subtotal: o.subtotal, shippingFee: o.shipping_fee, delivery: o.delivery_speed || "standard",
  giftWrap: Boolean(o.gift_wrap), giftFee: o.gift_fee ?? 0, giftNote: o.gift_note ?? null, couponCode: o.coupon_code ?? null, discount: o.discount ?? 0,
  points: { used: o.points_used ?? 0, earn: o.points_earn ?? 0 }, total: o.total,
  courier: o.courier, trackingNo: o.tracking_no, expectedDelivery: ymd(o.expected_delivery), createdAt: o.created_at, updatedAt: o.updated_at,
  ...(o.summary !== undefined && { summary: o.summary }),
});

const logEvent = (db, orderId, from, to, note, adminId) =>
  query(
    "INSERT INTO order_events (id, order_id, from_status, to_status, note, admin_id) VALUES (?, ?, ?, ?, ?, ?)",
    [randomUUID(), orderId, from, to, note || null, adminId], db
  );

export async function listOrders({ status, q, page, limit }) {
  const where = ["1=1"], params = [];
  if (status) { where.push("o.status = ?"); params.push(status); }
  for (const w of (q || "").split(/\s+/).filter(Boolean).slice(0, 4)) {
    const like = `%${likeEscape(w)}%`;
    where.push("(o.order_no LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ? OR o.tracking_no LIKE ?)");
    params.push(like, like, like, like);
  }
  const clause = where.join(" AND ");
  const [rows, [{ total }]] = await Promise.all([
    query(
      `SELECT o.*, (SELECT GROUP_CONCAT(CONCAT(i.product_name, ' ', i.size_ml, 'ml x ', i.qty) SEPARATOR ', ')
                      FROM order_items i WHERE i.order_id = o.id) AS summary
         FROM orders o WHERE ${clause} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    ),
    query(`SELECT COUNT(*) AS total FROM orders o WHERE ${clause}`, params),
  ]);
  return { items: rows.map(toOrder), total: Number(total), page, pages: Math.max(Math.ceil(Number(total) / limit), 1) };
}

export async function getOrder(id, db) {
  const [o] = await query("SELECT * FROM orders WHERE id = ?", [id], db);
  if (!o) return null;
  // Each line with its perfume's photo and today's stock, so packing can check the shelf before confirming.
  const items = await query(
    `SELECT i.product_name, i.size_ml, i.sku, i.unit_price, i.qty, v.stock, p.image, p.slug, p.manual_confirm
       FROM order_items i
       LEFT JOIN product_variants v ON v.id = i.variant_id
       LEFT JOIN products p ON p.id = v.product_id
      WHERE i.order_id = ?`, [id], db
  );
  // The same customer's other orders: by account, or by phone number once the account is gone.
  const who = o.user_id ? ["(user_id = ? OR customer_phone = ?)", [o.user_id, o.customer_phone]] : ["customer_phone = ?", [o.customer_phone]];
  const [[agg], recent] = await Promise.all([
    query(
      `SELECT COUNT(*) AS n, MIN(created_at) AS first,
              COALESCE(SUM(CASE WHEN status NOT IN ('awaiting','cancelled','returned') THEN total ELSE 0 END), 0) AS spent
         FROM orders WHERE ${who[0]}`, who[1], db
    ),
    query(
      `SELECT id, order_no, status, total, created_at FROM orders
        WHERE id <> ? AND ${who[0]} ORDER BY created_at DESC LIMIT 5`, [id, ...who[1]], db
    ),
  ]);
  const events = await query(
    `SELECT e.from_status, e.to_status, e.note, e.created_at, u.name AS admin_name
       FROM order_events e LEFT JOIN users u ON u.id = e.admin_id
      WHERE e.order_id = ? ORDER BY e.created_at DESC, e.id`, [id], db
  );
  return {
    ...toOrder(o),
    items: items.map((i) => ({ name: i.product_name, sizeMl: i.size_ml, sku: i.sku, unitPrice: i.unit_price, qty: i.qty,
      stockNow: i.stock ?? null, image: i.image || "", slug: i.slug ?? null, manualConfirm: Boolean(i.manual_confirm) })),
    hasAccount: Boolean(o.user_id),
    customerHistory: {
      orders: Number(agg.n), spent: Number(agg.spent), firstOrderAt: agg.first,
      recent: recent.map((r) => ({ id: r.id, orderNo: r.order_no, status: r.status, total: r.total, createdAt: r.created_at })),
    },
    events: events.map((e) => ({ from: e.from_status, to: e.to_status, note: e.note, at: e.created_at, by: e.admin_name })),
  };
}

/** Put an order's bottles back on the shelf, size by size in the same order a new order takes them, so the two never block each other. */
export async function returnStock(db, orderId) {
  const items = await query("SELECT variant_id, qty FROM order_items WHERE order_id = ? AND variant_id IS NOT NULL ORDER BY variant_id FOR UPDATE", [orderId], db);
  for (const i of items) await query("UPDATE product_variants SET stock = stock + ? WHERE id = ?", [i.qty, i.variant_id], db);
}

/** Move an order one step along NEXT. Cancelling puts the stock back, and the customer's points follow. Everything happens in one transaction. */
export const changeStatus = (id, adminId, { to, note, courier, trackingNo, expectedDelivery }) =>
  withTransaction(async (db) => {
    const [o] = await query("SELECT * FROM orders WHERE id = ? FOR UPDATE", [id], db);
    if (!o) throw new HttpError(404, "Order not found");
    if (!NEXT[o.status].includes(to)) throw new HttpError(409, `An order that is ${o.status} cannot become ${to}`);
    if (to === "shipped" && !(courier && trackingNo && expectedDelivery)) throw new HttpError(400, "Courier, tracking number and expected delivery date are required to ship");
    if ((to === "cancelled" || to === "returned") && !note) throw new HttpError(400, "Add a reason");

    const sets = ["status = ?"], vals = [to];
    if (to === "shipped") { sets.push("courier = ?", "tracking_no = ?", "expected_delivery = ?"); vals.push(courier, trackingNo, expectedDelivery); }
    // Cash on delivery is collected by the courier, so delivery means the money is in.
    if (to === "delivered" && o.payment_method === "cod" && o.payment_status === "unpaid") sets.push("payment_status = 'paid'");
    await query(`UPDATE orders SET ${sets.join(", ")} WHERE id = ?`, [...vals, id], db);

    await points.follow(db, o, to);
    if (to === "cancelled") await returnStock(db, id);
    await logEvent(db, id, o.status, to, note, adminId);
    return getOrder(id, db);
  });

export const setPayment = (id, adminId, to) =>
  withTransaction(async (db) => {
    const [o] = await query("SELECT id, status, payment_status FROM orders WHERE id = ? FOR UPDATE", [id], db);
    if (!o) throw new HttpError(404, "Order not found");
    const closed = ["cancelled", "returned"].includes(o.status);
    const ok = (to === "paid" && o.payment_status === "unpaid" && !closed && o.status !== "awaiting") || (to === "refunded" && o.payment_status === "paid" && closed);
    if (!ok) throw new HttpError(409, "That payment change is not allowed for this order");
    await query("UPDATE orders SET payment_status = ? WHERE id = ?", [to, id], db);
    await logEvent(db, id, o.status, o.status, `Payment marked ${to}`, adminId);
    return getOrder(id, db);
  });

export async function stats() {
  const [byStatus, [rev], low] = await Promise.all([
    query("SELECT status, COUNT(*) AS n FROM orders GROUP BY status"),
    query(`SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders FROM orders
            WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY AND status NOT IN ('awaiting', 'cancelled', 'returned')`),
    query("SELECT COUNT(*) AS n FROM product_variants WHERE stock <= ?", [LOW_STOCK]),
  ]);
  return {
    byStatus: Object.fromEntries(STATUSES.map((s) => [s, Number(byStatus.find((r) => r.status === s)?.n || 0)])),
    revenue30d: Number(rev.revenue), orders30d: Number(rev.orders), lowStock: Number(low[0].n), lowStockLimit: LOW_STOCK,
  };
}

export const listStock = async () =>
  (await query(
    `SELECT v.id, v.sku, v.size_ml, v.stock, p.name, p.is_active
       FROM product_variants v JOIN products p ON p.id = v.product_id ORDER BY v.stock, p.name, v.size_ml`
  )).map((r) => ({ id: r.id, sku: r.sku, sizeMl: r.size_ml, stock: r.stock, name: r.name, isActive: Boolean(r.is_active) }));

export const setStock = async (variantId, stock) =>
  (await query("UPDATE product_variants SET stock = ? WHERE id = ?", [stock, variantId])).affectedRows > 0;

// ---------- coupons ----------
const couponState = (c, now = new Date()) =>
  !c.is_active ? "off"
  : c.expires_at && c.expires_at < now ? "expired"
  : c.starts_at && c.starts_at > now ? "scheduled"
  : c.usage_limit !== null && c.used_count >= c.usage_limit ? "exhausted"
  : "active";

const toCoupon = (c) => ({
  id: c.id, code: c.code, description: c.description, type: c.type, value: c.value, maxDiscount: c.max_discount,
  minOrder: c.min_order, usageLimit: c.usage_limit, usedCount: c.used_count, startsAt: c.starts_at, expiresAt: c.expires_at,
  isActive: Boolean(c.is_active), state: couponState(c), createdAt: c.created_at,
});

export const listCoupons = async () =>
  (await query("SELECT * FROM coupons ORDER BY created_at DESC")).map(toCoupon);

export async function createCoupon(c) {
  const id = randomUUID();
  try {
    await query(
      `INSERT INTO coupons (id, code, description, type, value, max_discount, min_order, usage_limit, starts_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, c.code, c.description, c.type, c.value, c.maxDiscount, c.minOrder, c.usageLimit, c.startsAt, c.expiresAt]
    );
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") throw new HttpError(409, "That coupon code already exists");
    throw err;
  }
  return toCoupon((await query("SELECT * FROM coupons WHERE id = ?", [id]))[0]);
}

export const setCouponActive = async (id, active) => {
  const r = await query("UPDATE coupons SET is_active = ? WHERE id = ?", [active ? 1 : 0, id]);
  if (!r.affectedRows) return null;
  return toCoupon((await query("SELECT * FROM coupons WHERE id = ?", [id]))[0]);
};

/** Used coupons stay (orders refer to their code); turn them off instead. */
export async function deleteCoupon(id) {
  const [c] = await query("SELECT used_count FROM coupons WHERE id = ?", [id]);
  if (!c) return false;
  if (c.used_count > 0) throw new HttpError(409, "This coupon has been used. Turn it off instead of deleting it");
  await query("DELETE FROM coupons WHERE id = ?", [id]);
  return true;
}

function evaluateCoupon(c, subtotal) {
  const state = c && couponState(c);
  const bad = (m) => new HttpError(400, m, "COUPON");
  if (!c || state === "off") throw bad("This coupon code is not valid");
  if (state === "expired") throw bad("This coupon has expired");
  if (state === "scheduled") throw bad("This coupon is not active yet");
  if (state === "exhausted") throw bad("This coupon has been fully used");
  if (subtotal < c.min_order) throw bad(`Add items worth ₹${c.min_order} or more to use this coupon`);
  let discount = c.type === "percent" ? (subtotal * c.value) / 100 : c.value;
  if (c.type === "percent" && c.max_discount) discount = Math.min(discount, c.max_discount);
  return { id: c.id, code: c.code, discount: Math.round(Math.min(discount, subtotal) * 100) / 100 };
}
const normCode = (code) => String(code).trim().toUpperCase();

/** Cart preview: checks the code and returns the discount without counting a use. */
export async function previewCoupon(code, subtotal, db) {
  const [c] = await query("SELECT * FROM coupons WHERE code = ?", [normCode(code)], db);
  const { code: c2, discount } = evaluateCoupon(c, subtotal);
  return { code: c2, discount };
}

/** Checkout: call inside the order transaction. Locks the coupon, counts one use, returns { code, discount }. */
export async function applyCoupon(db, code, subtotal) {
  const [c] = await query("SELECT * FROM coupons WHERE code = ? FOR UPDATE", [normCode(code)], db);
  const r = evaluateCoupon(c, subtotal);
  await query("UPDATE coupons SET used_count = used_count + 1 WHERE id = ?", [r.id], db);
  return { code: r.code, discount: r.discount };
}

// ---------- products and stock ----------
const OPEN = "('awaiting','pending','confirmed','packed','shipped')";

async function loadProducts(where, params, db) {
  const rows = await query(
    `SELECT id, slug, name, brand, description, category, image, notes_top, notes_heart, notes_base, section_id, is_active, manual_confirm, default_size_ml
       FROM products WHERE ${where} ORDER BY created_at DESC, name`, params, db);
  const vs = rows.length
    ? await query("SELECT id, product_id, size_ml, price, stock, sku FROM product_variants WHERE product_id IN (?) ORDER BY size_ml", [rows.map((r) => r.id)], db)
    : [];
  return rows.map((r) => ({
    id: r.id, slug: r.slug, name: r.name, brand: r.brand, description: r.description, category: r.category, image: r.image,
    notes: { top: r.notes_top, heart: r.notes_heart, base: r.notes_base }, sectionId: r.section_id ?? null, isActive: Boolean(r.is_active),
    manualConfirm: Boolean(r.manual_confirm), defaultSizeMl: r.default_size_ml ?? null,
    variants: vs.filter((v) => v.product_id === r.id).map((v) => ({ id: v.id, sizeMl: v.size_ml, price: v.price, stock: v.stock, sku: v.sku })),
  }));
}
/** Each size also says how many people asked for an email when it is back (`waiting`). */
export async function listProducts() {
  const [items, waits] = await Promise.all([loadProducts("1=1", []), waitingCounts()]);
  const n = new Map(waits.map((w) => [`${w.productId} ${w.sizeMl}`, w.n]));
  return items.map((p) => ({ ...p, variants: p.variants.map((v) => ({ ...v, waiting: n.get(`${p.id} ${v.sizeMl}`) || 0 })) }));
}

/** Open orders (not yet delivered or closed) that still contain these variants. */
async function openOrdersWith(db, variantSql, params) {
  const [r] = await query(
    `SELECT COUNT(DISTINCT o.id) AS n FROM orders o JOIN order_items i ON i.order_id = o.id
      WHERE o.status IN ${OPEN} AND i.variant_id IN (${variantSql})`, params, db);
  return Number(r.n);
}
const blockedBy = (n, what) =>
  new HttpError(409, `${n} open order${n > 1 ? "s" : ""} still include ${what}. Finish or cancel ${n > 1 ? "them" : "it"} first, or hide it from the store instead`);

/**
 * Create (id = null) or edit a perfume. Sizes that carry an id are updated in place, so past orders and customers' carts
 * keep pointing at the same size. Sizes left out of the list are deleted. variants = undefined leaves sizes untouched.
 */
async function save(db, id, { fields, variants }) {
  let pid = id;
  if (fields.section_id && !(await query("SELECT 1 FROM sections WHERE id = ?", [fields.section_id], db)).length) {
    throw new HttpError(400, "That section no longer exists. Reload the page and pick another");
  }
  const cols = Object.keys(fields);
  const val = (c) => (typeof fields[c] === "boolean" ? Number(fields[c]) : fields[c]);
  if (id) {
    const [found] = await query("SELECT id FROM products WHERE id = ? FOR UPDATE", [id], db);
    if (!found) throw new HttpError(404, "Product not found");
    if (cols.length) {
      await query(`UPDATE products SET ${cols.map((c) => `\`${c}\` = ?`).join(", ")}, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ?`,
        [...cols.map(val), id], db);
    }
  } else {
    pid = randomUUID();
    const row = { brand: "", description: "", category: "unisex", notes_top: "", notes_heart: "", notes_base: "", image: "", is_active: 1, ...fields, id: pid };
    const keys = Object.keys(row);
    await query(`INSERT INTO products (${keys.map((c) => `\`${c}\``).join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`,
      keys.map((c) => (typeof row[c] === "boolean" ? Number(row[c]) : row[c])), db);
  }
  if (variants) {
    const existing = id ? (await query("SELECT id FROM product_variants WHERE product_id = ?", [pid], db)).map((e) => e.id) : [];
    const keep = new Set(variants.filter((v) => v.id).map((v) => v.id));
    if ([...keep].some((k) => !existing.includes(k))) throw new HttpError(400, "One of the sizes does not belong to this product");
    const removed = existing.filter((e) => !keep.has(e));
    if (removed.length) {
      const n = await openOrdersWith(db, "?", [removed]);
      if (n) throw blockedBy(n, "a size you removed");
      await query("DELETE FROM product_variants WHERE id IN (?)", [removed], db);
    }
    for (const v of variants) {
      if (v.id) await query("UPDATE product_variants SET size_ml = ?, price = ?, stock = ?, sku = ? WHERE id = ?", [v.sizeMl, v.price, v.stock, v.sku, v.id], db);
      else await query("INSERT INTO product_variants (id, product_id, size_ml, price, stock, sku) VALUES (?, ?, ?, ?, ?, ?)", [randomUUID(), pid, v.sizeMl, v.price, v.stock, v.sku], db);
    }
  }
  return (await loadProducts("id = ?", [pid], db))[0];
}

export async function saveProduct(id, data) {
  try { return await withTransaction((db) => save(db, id, data)); }
  catch (e) {
    if (e.code === "ER_DUP_ENTRY") throw new HttpError(409, "A perfume with that name, or one of those SKUs or sizes, already exists");
    throw e;
  }
}

/** Past orders keep their own copy of name, size and price, so they are unaffected. */
export const deleteProduct = (id) =>
  withTransaction(async (db) => {
    const [found] = await query("SELECT id FROM products WHERE id = ? FOR UPDATE", [id], db);
    if (!found) return false;
    const n = await openOrdersWith(db, "SELECT id FROM product_variants WHERE product_id = ?", [id]);
    if (n) throw blockedBy(n, "this perfume");
    await query("DELETE FROM products WHERE id = ?", [id], db);
    return true;
  });

/** Add (or take away) bottles. Done in one statement so it cannot clash with a customer ordering at the same moment. */
export async function addStock(variantId, delta) {
  const r = await query("UPDATE product_variants SET stock = stock + ? WHERE id = ? AND stock + ? >= 0", [delta, variantId, delta]);
  const [v] = await query("SELECT id, stock FROM product_variants WHERE id = ?", [variantId]);
  if (!v) throw new HttpError(404, "Size not found");
  if (!r.affectedRows) throw new HttpError(409, `Only ${v.stock} in stock, so you cannot take away ${-delta}`);
  return { id: v.id, stock: v.stock };
}

// ---------- sales report: money taken in and coupon discounts given, per week, month or year ----------
const IST_MS = 5.5 * 3600_000; // the shop keeps India time: a day starts at midnight there, not in UTC
const istParts = (d) => { const t = new Date(d.getTime() + IST_MS); return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate(), dow: (t.getUTCDay() + 6) % 7 }; };
/** A moment from a calendar day in India: midnight there, as a real UTC instant. */
const istMidnight = (y, m, d) => new Date(Date.UTC(y, m, d) - IST_MS);
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const SALES_RANGES = ["week", "month", "year"];

/**
 * The periods to show, oldest first, each with its start and end instant: the last 12 weeks (Monday to Sunday),
 * the last 12 months, or every year since the first order (at most 8). The last one is the period still running.
 */
async function salesPeriods(range, now) {
  const t = istParts(now);
  if (range === "week") {
    const monday = Date.UTC(t.y, t.m, t.d - t.dow);
    return Array.from({ length: 12 }, (_, i) => {
      const s = new Date(monday - (11 - i) * 7 * 86400_000), e = new Date(s.getTime() + 7 * 86400_000);
      const end = new Date(e.getTime() - 86400_000);
      return { key: s.toISOString().slice(0, 10), label: `${s.getUTCDate()} ${MON[s.getUTCMonth()]}`,
        long: `${s.getUTCDate()} ${MON[s.getUTCMonth()]} – ${end.getUTCDate()} ${MON[end.getUTCMonth()]} ${end.getUTCFullYear()}`,
        start: new Date(s.getTime() - IST_MS), end: new Date(e.getTime() - IST_MS) };
    });
  }
  if (range === "month") {
    return Array.from({ length: 12 }, (_, i) => {
      const s = new Date(Date.UTC(t.y, t.m - 11 + i, 1)), y = s.getUTCFullYear(), m = s.getUTCMonth();
      return { key: `${y}-${String(m + 1).padStart(2, "0")}`, label: m === 0 || i === 0 ? `${MON[m]} ${String(y).slice(2)}` : MON[m],
        long: `${MON[m]} ${y}`, start: istMidnight(y, m, 1), end: istMidnight(y, m + 1, 1) };
    });
  }
  const [first] = await query("SELECT MIN(created_at) AS at FROM orders");
  const from = Math.max(first?.at ? istParts(new Date(first.at)).y : t.y, t.y - 7);
  return Array.from({ length: t.y - from + 1 }, (_, i) => {
    const y = from + i;
    return { key: String(y), label: String(y), long: String(y), start: istMidnight(y, 0, 1), end: istMidnight(y + 1, 0, 1) };
  });
}

/** Orders that went through: placed and not cancelled, returned, or still waiting for an online payment. */
export async function salesReport(range = "month", now = new Date()) {
  const periods = await salesPeriods(range, now);
  const rows = await query(
    `SELECT created_at, total, discount, coupon_code FROM orders
      WHERE created_at >= ? AND created_at < ? AND status NOT IN ('awaiting', 'cancelled', 'returned')`,
    [periods[0].start, periods[periods.length - 1].end]);
  // Returns count on the day the order was marked returned, not the day it was placed.
  const back = await query(
    `SELECT e.created_at AS at, e.note, o.id, o.order_no, o.total, o.payment_status
       FROM order_events e JOIN orders o ON o.id = e.order_id
      WHERE e.to_status = 'returned' AND (e.from_status IS NULL OR e.from_status <> 'returned') AND o.status = 'returned'
        AND e.created_at >= ? AND e.created_at < ?
      ORDER BY e.created_at DESC`,
    [periods[0].start, periods[periods.length - 1].end]);
  const buckets = periods.map((p) => ({ key: p.key, label: p.label, long: p.long, current: now >= p.start && now < p.end, sales: 0, orders: 0, discount: 0, offerOrders: 0, returned: 0, returns: 0 }));
  const codes = new Map();
  for (const r of rows) {
    const at = new Date(r.created_at);
    const i = periods.findIndex((p) => at >= p.start && at < p.end);
    if (i < 0) continue;
    const b = buckets[i], total = Number(r.total), off = Number(r.discount);
    b.sales += total; b.orders += 1;
    if (off > 0) {
      b.discount += off; b.offerOrders += 1;
      const code = r.coupon_code || "Other";
      const c = codes.get(code) || { code, uses: 0, discount: 0, sales: 0 };
      c.uses += 1; c.discount += off; c.sales += total; codes.set(code, c);
    }
  }
  const returns = [];
  for (const r of back) {
    const at = new Date(r.at);
    const i = periods.findIndex((p) => at >= p.start && at < p.end);
    if (i < 0) continue;
    buckets[i].returned += Number(r.total); buckets[i].returns += 1;
    returns.push({ id: r.id, orderNo: r.order_no, at, total: Number(r.total), reason: r.note || "", refunded: r.payment_status === "refunded" });
  }
  const round = (n) => Math.round(n * 100) / 100;
  for (const b of buckets) { b.sales = round(b.sales); b.discount = round(b.discount); b.returned = round(b.returned); }
  return { range, buckets, returns, coupons: [...codes.values()].map((c) => ({ ...c, discount: round(c.discount), sales: round(c.sales) })).sort((a, b) => b.discount - a.discount) };
}
