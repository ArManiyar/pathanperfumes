import { randomBytes, randomUUID } from "crypto";
import { query, withTransaction } from "../config/db.js";
import { HttpError } from "../utils/errors.js";
import { applyCoupon, previewCoupon } from "./adminRepo.js";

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

/** Cash on delivery only for now. Everything below happens in one transaction: if anything fails, nothing is saved. */
export const placeOrder = ({ user, items, address, couponCode }) =>
  withTransaction(async (db) => {
    const p = await priceCart(db, items, couponCode, true);
    const id = randomUUID();
    let orderNo;
    for (let attempt = 0; ; attempt++) {
      orderNo = newOrderNo();
      try {
        await query(
          `INSERT INTO orders (id, order_no, user_id, customer_name, customer_phone, customer_email, ship_line1, ship_city, ship_state, ship_pincode,
             status, payment_method, payment_status, subtotal, shipping_fee, coupon_code, discount, total)
           VALUES (?,?,?,?,?,?,?,?,?,?, 'pending', 'cod', 'unpaid', ?,?,?,?,?)`,
          [id, orderNo, user.id, address.name, address.phone, user.email || null, address.line1, address.city, address.state, address.pincode,
           p.subtotal, p.shipping, p.couponCode, p.discount, p.total], db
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
      [randomUUID(), id, null, "pending", "Order placed by customer (cash on delivery)"], db);
    return { orderNo, status: "pending", paymentMethod: "cod", subtotal: p.subtotal, discount: p.discount, shipping: p.shipping, total: p.total };
  });
