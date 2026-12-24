import { randomBytes, randomUUID } from "crypto";
import { query, withTransaction } from "../config/db.js";
import { HttpError } from "../utils/errors.js";
import { applyCoupon, previewCoupon, returnStock, ymd } from "./adminRepo.js";
import * as settings from "./settingsRepo.js";
import { freeShippingMin, shippingFee } from "./settingsRepo.js";
import * as points from "./pointsRepo.js";
import { isEnabled as onlineEnabled } from "../services/razorpay.js";
const r2 = (n) => Math.round(n * 100) / 100;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 characters, no 0/O/1/I
const newOrderNo = () => "PP-" + [...randomBytes(6)].map((b) => CODE_CHARS[b % 32]).join("");

/**
 * Prices a cart from the database (the browser's prices are never trusted) and checks stock.
 * lock=true (placing an order) holds the rows and counts a coupon use; lock=false is a preview.
 * `rules` is the owner's settings, read by the caller. `userId` is the signed-in customer, if any. `usePoints` is true for as many points as
 * the order can take, or the number the customer was shown: they pay the total they saw or are told that it changed.
 */
async function priceCart(db, { items, couponCode, extras = {}, userId, usePoints }, lock, { checkout, points: loyalty }) {
  // The sizes first, always in the same order: two orders for the same bottles then wait for each other instead of colliding.
  if (lock) await query("SELECT id FROM product_variants WHERE id IN (?) ORDER BY id FOR UPDATE", [items.map((i) => i.variantId)], db);
  const rows = await query(
    `SELECT v.id, v.sku, v.size_ml, v.price, v.stock, p.name, p.is_active, p.manual_confirm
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
  // Express and gift wrapping are priced from the owner's settings; asking for one that is switched off is refused.
  const delivery = extras.delivery === "express" ? "express" : "standard";
  if (delivery === "express" && !checkout.express.enabled) throw new HttpError(409, "Express delivery is not available right now. Please choose standard delivery", "EXTRA_UNAVAILABLE");
  if (extras.giftWrap && !checkout.giftWrap.enabled) throw new HttpError(409, "Gift wrapping is not available right now", "EXTRA_UNAVAILABLE");
  const shipping = delivery === "express" ? Number(checkout.express.price) : (subtotal - coupon.discount >= freeShippingMin() ? 0 : shippingFee());
  const giftFee = extras.giftWrap ? Number(checkout.giftWrap.price) : 0;
  // Points come off last and only off the perfumes, after any coupon. Paying with them never costs anyone free delivery.
  // The balance is read here, once the rows above are locked (see balanceOf).
  const due = r2(subtotal - coupon.discount);
  const balance = loyalty.enabled && userId ? await points.balanceOf(userId, db) : 0;
  const usable = points.usableOn(due, balance, loyalty.share);
  const used = usePoints === true ? usable : usePoints || 0;
  if (used > usable) throw new HttpError(409, "The points you can use have changed. Please check the new total, then order again", "POINTS");
  return {
    lines, subtotal, discount: coupon.discount, couponCode: coupon.code, shipping, delivery, giftWrap: Boolean(extras.giftWrap), giftFee,
    points: loyalty.enabled ? { earn: points.earnedOn(due - used, loyalty.earn), used, ...(userId && { balance, usable }) } : null,
    total: r2(due - used + shipping + giftFee),
  };
}

/** `points` is null while the owner has them switched off, and holds the customer's balance only when they are signed in. */
export async function quote(cart) {
  const { lines: _lines, ...priced } = await priceCart(undefined, cart, false, await settings.get());
  return priced;
}

/** A new order confirms itself unless one of its perfumes is marked for the owner to confirm by hand. */
const needsOwner = (db, orderId) =>
  query(
    `SELECT 1 FROM order_items i JOIN product_variants v ON v.id = i.variant_id JOIN products p ON p.id = v.product_id
      WHERE i.order_id = ? AND p.manual_confirm = 1 LIMIT 1`, [orderId], db
  ).then((r) => r.length > 0);
const autoConfirm = async (db, orderId) => {
  await query("UPDATE orders SET status = 'confirmed' WHERE id = ? AND status = 'pending'", [orderId], db);
  await logEvent(db, orderId, "pending", "confirmed", "Confirmed automatically");
};

/**
 * Cash orders cost nothing to place, so one customer may only have a few on the way: otherwise a single account could hold all the
 * stock. Counted by account and by phone number, so a second account with the same number does not get round it.
 */
async function checkOpenCod(db, userId, phone, max) {
  const [{ n }] = await query(
    `SELECT COUNT(*) AS n FROM orders
      WHERE payment_method = 'cod' AND payment_status = 'unpaid' AND status IN ('pending','confirmed','packed','shipped')
        AND (user_id = ? OR customer_phone = ?)`, [userId, phone], db);
  if (Number(n) < max) return;
  throw new HttpError(409, `You already have ${n} cash on delivery ${Number(n) === 1 ? "order" : "orders"} on the way. You can place another once one is delivered${onlineEnabled() ? ", or pay online now" : ""}.`, "COD_LIMIT");
}

/**
 * Place an order. Everything happens in one transaction: if anything fails, nothing is saved.
 * Cash on delivery goes straight to 'pending', then on to 'confirmed' unless a perfume in it needs the owner (see needsOwner) or it is over the owner's limit. Online orders wait in 'awaiting' (stock and coupon held) until
 * markPaid() confirms the payment, or releaseOrder() gives everything back.
 */
export async function placeOrder({ user, items, address, couponCode, paymentMethod = "cod", extras = {}, usePoints = 0 }) {
  // Read before the transaction, never inside it: an order holds one database connection, and asking for a second one while holding
  // it froze the whole site once as many orders came in together as there are connections (DB_POOL_MAX).
  const rules = await settings.get();
  return withTransaction(async (db) => {
    const online = paymentMethod === "online";
    const status = online ? "awaiting" : "pending";
    const cod = online ? null : rules.checkout.cod;
    // Two orders sent at once by the same customer are taken one after the other, so both are counted and points are never spent twice.
    await query("SELECT id FROM users WHERE id = ? FOR UPDATE", [user.id], db);
    const p = await priceCart(db, { items, couponCode, extras, userId: user.id, usePoints }, true, rules);
    const { used = 0, earn = 0 } = p.points || {};
    // Counted only now that the stock is held: MariaDB refuses to lock a row that someone else changed after a plain read like this one.
    if (cod?.maxOpen) await checkOpenCod(db, user.id, address.phone, cod.maxOpen);
    const large = Boolean(cod?.confirmOver) && p.total > cod.confirmOver;
    const giftNote = p.giftWrap && extras.giftNote ? extras.giftNote : null;
    const id = randomUUID();
    let orderNo;
    for (let attempt = 0; ; attempt++) {
      orderNo = newOrderNo();
      try {
        await query(
          `INSERT INTO orders (id, order_no, user_id, customer_name, customer_phone, customer_email, ship_line1, ship_city, ship_state, ship_pincode,
             status, payment_method, payment_status, subtotal, shipping_fee, delivery_speed, gift_wrap, gift_fee, gift_note, coupon_code, discount, points_used, points_earn, total)
           VALUES (?,?,?,?,?,?,?,?,?,?, ?, ?, 'unpaid', ?,?,?,?,?,?,?,?,?,?,?)`,
          [id, orderNo, user.id, address.name, address.phone, user.email || null, address.line1, address.city, address.state, address.pincode,
           status, online ? "online" : "cod", p.subtotal, p.shipping, p.delivery, p.giftWrap ? 1 : 0, p.giftFee, giftNote, p.couponCode, p.discount, used, earn, p.total], db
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
    if (used) await points.take(db, user.id, id, used);
    await query("INSERT INTO order_events (id, order_id, from_status, to_status, note) VALUES (?,?,?,?,?)",
      [randomUUID(), id, null, status, online ? "Order created by customer, waiting for online payment" : "Order placed by customer (cash on delivery)"
        + (large ? `. Over ₹${cod.confirmOver.toLocaleString("en-IN")}, so it waits for you: speak to the customer before confirming` : "")], db);
    const autoConfirmed = !online && !large && !p.lines.some(({ v }) => v.manual_confirm);
    if (autoConfirmed) await autoConfirm(db, id);
    return {
      id, orderNo, status: autoConfirmed ? "confirmed" : status, autoConfirmed, paymentMethod: online ? "online" : "cod", subtotal: p.subtotal, discount: p.discount, couponCode: p.couponCode,
      shipping: p.shipping, delivery: p.delivery, giftWrap: p.giftWrap, giftFee: p.giftFee, points: { used, earn }, total: p.total,
    };
  });
}

// ---------- online payment ----------
const logEvent = (db, orderId, from, to, note) =>
  query("INSERT INTO order_events (id, order_id, from_status, to_status, note) VALUES (?,?,?,?,?)", [randomUUID(), orderId, from, to, note], db);

export const attachRazorpayOrder = (id, razorpayOrderId) =>
  query("UPDATE orders SET razorpay_order_id = ? WHERE id = ? AND status = 'awaiting'", [razorpayOrderId, id]);

/** An order's id from its order number (for the confirmation email after an automatic confirm). */
export const idByOrderNo = (orderNo) => query("SELECT id FROM orders WHERE order_no = ?", [orderNo]).then((r) => r[0]?.id ?? null);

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
    const autoConfirmed = !late && !(await needsOwner(db, o.id));
    if (autoConfirmed) await autoConfirm(db, o.id);
    return { orderNo: o.order_no, status: autoConfirmed ? "confirmed" : to, paymentStatus: "paid", late, autoConfirmed };
  });

/** Cancel an unpaid online order and give back its stock, points and coupon use. Does nothing unless it is still awaiting payment. */
export const releaseOrder = (id, note) =>
  withTransaction(async (db) => {
    const [o] = await query("SELECT id, user_id, status, coupon_code, points_used, points_earn FROM orders WHERE id = ? FOR UPDATE", [id], db);
    if (!o || o.status !== "awaiting") return false;
    await points.follow(db, o, "cancelled");
    await query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [id], db);
    await returnStock(db, id);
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
    `SELECT id, order_no, status, payment_method, payment_status, subtotal, shipping_fee, delivery_speed, gift_wrap, gift_fee, gift_note, coupon_code, discount, points_used, points_earn, total,
            ship_line1, ship_city, ship_state, ship_pincode, courier, tracking_no, expected_delivery, created_at, updated_at
       FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
    [userId, limit]
  );
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);
  const [items, events] = await Promise.all([
    query(
      `SELECT i.order_id, i.variant_id, i.product_name, p.brand, i.size_ml, i.unit_price, i.qty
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
    subtotal: Number(o.subtotal), shippingFee: Number(o.shipping_fee), delivery: o.delivery_speed || "standard",
    giftWrap: Boolean(o.gift_wrap), giftFee: Number(o.gift_fee ?? 0), giftNote: o.gift_note ?? null, couponCode: o.coupon_code ?? null, discount: Number(o.discount ?? 0), points: { used: o.points_used, earn: o.points_earn }, total: Number(o.total),
    address: { line1: o.ship_line1, city: o.ship_city, state: o.ship_state, pincode: o.ship_pincode },
    courier: o.courier ?? null, trackingNo: o.tracking_no ?? null, expectedDelivery: ymd(o.expected_delivery),
    items: items.filter((i) => i.order_id === o.id).map((i) => ({ variantId: i.variant_id, name: i.product_name, brand: i.brand || null, sizeMl: i.size_ml, unitPrice: Number(i.unit_price), qty: i.qty })),
    events: events.filter((e) => e.order_id === o.id).map((e) => ({
      status: e.to_status, at: e.created_at, ...(["cancelled", "returned"].includes(e.to_status) && e.note && { note: e.note }),
    })),
  }));
}
