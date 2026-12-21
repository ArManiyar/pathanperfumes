import { randomBytes, randomUUID } from "crypto";
import { query, withTransaction } from "../config/db.js";
import { HttpError } from "../utils/errors.js";
import { applyCoupon, previewCoupon, ymd } from "./adminRepo.js";

const freeShippingMin = () => Number(process.env.FREE_SHIPPING_MIN) || 999;
const shippingFee = () => (process.env.SHIPPING_FEE !== undefined ? Number(process.env.SHIPPING_FEE) : 99);
const r2 = (n) => Math.round(n * 100) / 100;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 characters, no 0/O/1/I
const newOrderNo = () => "PP-" + [...randomBytes(6)].map((b) => CODE_CHARS[b % 32]).join("");

/**
 * Prices a cart from the database (the browser's prices are never trusted) and checks stock.
 * lock=true (placing an order) holds the rows and counts a coupon use; lock=false is a preview.
 */
async function priceCart(db, items, couponCode, lock) {
  const rows = await query(
    `SELECT v.id, v.sku, v.size_ml, v.price, v.stock, p.name, p.is_active
       FROM product_variants v JOIN products p ON p.id = v.product_id
      WHERE v.id IN (?) ORDER BY v.id ${lock ? "FOR UPDATE" : ""}`,
    [items.map((i) => i.variantId)], db
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  let subtotal = 0;
  const lines = items.map(({ variantId, qty }) => {
    const v = byId.get(variantId);
    if (!v || !v.is_active) throw new HttpError(409, "An item in your cart is no longer available. Please remove it", "ITEM_UNAVAILABLE");
    if (v.stock < qty) {
      throw new HttpError(409, v.stock > 0 ? `Only ${v.stock} left of ${v.name} (${v.size_ml} ml)` : `${v.name} (${v.size_ml} ml) is out of stock`, "OUT_OF_STOCK");
    }
    subtotal += v.price * qty;
    return { v, qty };
  });
  subtotal = r2(subtotal);
  let coupon = { code: null, discount: 0 };
  if (couponCode) coupon = lock ? await applyCoupon(db, couponCode, subtotal) : await previewCoupon(couponCode, subtotal, db);
  const shipping = subtotal - coupon.discount >= freeShippingMin() ? 0 : shippingFee();
  return { lines, subtotal, discount: coupon.discount, couponCode: coupon.code, shipping, total: r2(subtotal - coupon.discount + shipping) };
}

export async function quote(items, couponCode) {
  const { subtotal, discount, couponCode: code, shipping, total } = await priceCart(undefined, items, couponCode, false);
  return { subtotal, discount, couponCode: code, shipping, total };
}

/**
 * Place an order. Everything happens in one transaction: if anything fails, nothing is saved.
 * Cash on delivery goes straight to 'pending'. Online orders wait in 'awaiting' (stock and coupon held) until
 * markPaid() confirms the payment, or releaseOrder() gives everything back.
 */
export const placeOrder = ({ user, items, address, couponCode, paymentMethod = "cod" }) =>
  withTransaction(async (db) => {
    const online = paymentMethod === "online";
    const status = online ? "awaiting" : "pending";
    const p = await priceCart(db, items, couponCode, true);
    const id = randomUUID();
    let orderNo;
    for (let attempt = 0; ; attempt++) {
      orderNo = newOrderNo();
      try {
        await query(
          `INSERT INTO orders (id, order_no, user_id, customer_name, customer_phone, customer_email, ship_line1, ship_city, ship_state, ship_pincode,
             status, payment_method, payment_status, subtotal, shipping_fee, coupon_code, discount, total)
           VALUES (?,?,?,?,?,?,?,?,?,?, ?, ?, 'unpaid', ?,?,?,?,?)`,
          [id, orderNo, user.id, address.name, address.phone, user.email || null, address.line1, address.city, address.state, address.pincode,
           status, online ? "online" : "cod", p.subtotal, p.shipping, p.couponCode, p.discount, p.total], db
        );
        break;
      } catch (e) {
        if (e.code === "ER_DUP_ENTRY" && attempt < 4) continue; // order number clash: pick another
        throw e;
      }
    }
    for (const { v, qty } of p.lines) {
      await query("INSERT INTO order_items (id, order_id, variant_id, product_name, size_ml, sku, unit_price, qty) VALUES (?,?,?,?,?,?,?,?)",
        [randomUUID(), id, v.id, v.name, v.size_ml, v.sku, v.price, qty], db);
      await query("UPDATE product_variants SET stock = stock - ? WHERE id = ?", [qty, v.id], db);
    }
    await query("INSERT INTO order_events (id, order_id, from_status, to_status, note) VALUES (?,?,?,?,?)",
      [randomUUID(), id, null, status, online ? "Order created by customer, waiting for online payment" : "Order placed by customer (cash on delivery)"], db);
    return { id, orderNo, status, paymentMethod: online ? "online" : "cod", subtotal: p.subtotal, discount: p.discount, shipping: p.shipping, total: p.total };
  });

// ---------- online payment ----------
const logEvent = (db, orderId, from, to, note) =>
  query("INSERT INTO order_events (id, order_id, from_status, to_status, note) VALUES (?,?,?,?,?)", [randomUUID(), orderId, from, to, note], db);

export const attachRazorpayOrder = (id, razorpayOrderId) =>
  query("UPDATE orders SET razorpay_order_id = ? WHERE id = ? AND status = 'awaiting'", [razorpayOrderId, id]);

/** A customer's own order, by order number. */
export async function findForUser(userId, orderNo) {
  const [o] = await query(
    "SELECT id, order_no, status, payment_method, payment_status, total, razorpay_order_id, created_at FROM orders WHERE order_no = ? AND user_id = ?",
    [orderNo, userId]
  );
  return o || null;
}

/**
 * Record a confirmed payment. Safe to call more than once (browser and webhook may both report it).
 * If the order had already been released (customer paid after the hold ran out), the money is recorded
 * and the history tells the admin to refund it.
 */
export const markPaid = ({ razorpayOrderId, razorpayPaymentId, via }) =>
  withTransaction(async (db) => {
    const [o] = await query("SELECT id, order_no, status, payment_status, razorpay_payment_id FROM orders WHERE razorpay_order_id = ? FOR UPDATE", [razorpayOrderId], db);
    if (!o) return null;
    if (o.payment_status !== "unpaid") return { orderNo: o.order_no, status: o.status, paymentStatus: o.payment_status, already: true };
    const late = o.status !== "awaiting";
    const to = late ? o.status : "pending";
    await query("UPDATE orders SET status = ?, payment_status = 'paid', razorpay_payment_id = ?, paid_at = UTC_TIMESTAMP(3) WHERE id = ?",
      [to, razorpayPaymentId, o.id], db);
    await logEvent(db, o.id, o.status, to, late
      ? `Payment ${razorpayPaymentId} received after the order was ${o.status}. Refund it from the Razorpay dashboard, then record the refund here`
      : `Paid online, Razorpay payment ${razorpayPaymentId} (${via})`);
    return { orderNo: o.order_no, status: to, paymentStatus: "paid", late };
  });

/** Cancel an unpaid online order and give back its stock and coupon use. Does nothing unless it is still awaiting payment. */
export const releaseOrder = (id, note) =>
  withTransaction(async (db) => {
    const [o] = await query("SELECT id, status, coupon_code FROM orders WHERE id = ? FOR UPDATE", [id], db);
    if (!o || o.status !== "awaiting") return false;
    await query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [id], db);
    await query("UPDATE product_variants v JOIN order_items i ON i.variant_id = v.id SET v.stock = v.stock + i.qty WHERE i.order_id = ?", [id], db);
    if (o.coupon_code) await query("UPDATE coupons SET used_count = GREATEST(used_count - 1, 0) WHERE code = ?", [o.coupon_code], db);
    await logEvent(db, id, "awaiting", "cancelled", note);
    return true;
  });

/** Online orders still awaiting payment after `minutes`. */
export const staleAwaiting = (minutes) =>
  query("SELECT id, order_no, razorpay_order_id FROM orders WHERE status = 'awaiting' AND created_at < UTC_TIMESTAMP(3) - INTERVAL ? MINUTE LIMIT 50", [minutes]);

/**
 * A customer's own orders, newest first, with their lines and the steps each one has passed through.
 * Only what the customer should see: no admin names, and notes only where they explain a cancellation or return.
 */
export async function listForUser(userId, limit = 50) {
  const orders = await query(
    `SELECT id, order_no, status, payment_method, payment_status, subtotal, shipping_fee, coupon_code, discount, total,
            ship_line1, ship_city, ship_state, ship_pincode, courier, tracking_no, expected_delivery, created_at, updated_at
       FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
    [userId, limit]
  );
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);
  const [items, events] = await Promise.all([
    query(
      `SELECT i.order_id, i.product_name, p.brand, i.size_ml, i.unit_price, i.qty
         FROM order_items i LEFT JOIN product_variants v ON v.id = i.variant_id LEFT JOIN products p ON p.id = v.product_id
        WHERE i.order_id IN (?) ORDER BY i.id`, [ids]
    ),
    query(
      `SELECT order_id, to_status, note, created_at FROM order_events
        WHERE order_id IN (?) AND (from_status IS NULL OR from_status <> to_status) ORDER BY created_at, id`, [ids]
    ),
  ]);
  return orders.map((o) => ({
    orderNo: o.order_no, status: o.status, createdAt: o.created_at, updatedAt: o.updated_at,
    payment: { method: o.payment_method, status: o.payment_status },
    subtotal: Number(o.subtotal), shippingFee: Number(o.shipping_fee), couponCode: o.coupon_code ?? null, discount: Number(o.discount ?? 0), total: Number(o.total),
    address: { line1: o.ship_line1, city: o.ship_city, state: o.ship_state, pincode: o.ship_pincode },
    courier: o.courier ?? null, trackingNo: o.tracking_no ?? null, expectedDelivery: ymd(o.expected_delivery),
    items: items.filter((i) => i.order_id === o.id).map((i) => ({ name: i.product_name, brand: i.brand || null, sizeMl: i.size_ml, unitPrice: Number(i.unit_price), qty: i.qty })),
    events: events.filter((e) => e.order_id === o.id).map((e) => ({
      status: e.to_status, at: e.created_at, ...(["cancelled", "returned"].includes(e.to_status) && e.note && { note: e.note }),
    })),
  }));
}
