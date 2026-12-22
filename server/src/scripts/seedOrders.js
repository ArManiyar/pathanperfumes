// Demo data so the admin panel has something to show. Safe to re-run: does nothing if orders exist.
import "dotenv/config";
import { randomUUID } from "crypto";
import { closeDB, pool, query, withTransaction } from "../config/db.js";

if (!pool) { console.error("DATABASE_URL is not set."); process.exit(1); }
const people = [
  ["Aarav Khan", "+919845012345", "12 MG Road", "Vijayapura", "Karnataka", "586101"],
  ["Sana Shaikh", "+919880011223", "4 Gandhi Chowk", "Hubballi", "Karnataka", "580020"],
  ["Imran Pathan", "+919900445566", "88 Camp Area", "Pune", "Maharashtra", "411001"],
  ["Meera Nair", "+919745123456", "21 Marine Drive", "Kochi", "Kerala", "682031"],
  ["Rohan Mehta", "+919822334455", "7 Linking Road", "Mumbai", "Maharashtra", "400050"],
  ["Zoya Ansari", "+919811556677", "35 Park Street", "Hyderabad", "Telangana", "500081"],
];
const flow = ["pending", "pending", "confirmed", "packed", "shipped", "delivered", "delivered", "cancelled"];

try {
  if (Number((await query("SELECT COUNT(*) AS n FROM orders"))[0].n) > 0) console.log("Orders already exist");
  else {
    const variants = await query("SELECT v.id, v.sku, v.size_ml, v.price, p.name FROM product_variants v JOIN products p ON p.id = v.product_id");
    if (!variants.length) throw new Error("Run `npm run seed` first (no products found)");
    for (let i = 0; i < flow.length; i++) {
      const [name, phone, line1, city, state, pin] = people[i % people.length];
      const lines = [0, 1].slice(0, 1 + (i % 2)).map((k) => ({ v: variants[(i + k * 2) % variants.length], qty: 1 + ((i + k) % 2) }));
      const subtotal = lines.reduce((s, l) => s + l.v.price * l.qty, 0);
      const fee = subtotal >= 999 ? 0 : 99, status = flow[i], shipped = ["shipped", "delivered"].includes(status);
      const online = i % 3 !== 0;
      await withTransaction(async (db) => {
        const id = randomUUID(), placed = new Date(Date.now() - (flow.length - i) * 7 * 3600 * 1000);
        await query(
          `INSERT INTO orders (id, order_no, customer_name, customer_phone, ship_line1, ship_city, ship_state, ship_pincode, status,
             payment_method, payment_status, subtotal, shipping_fee, total, courier, tracking_no, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [id, `PP-${1001 + i}`, name, phone, line1, city, state, pin, status, online ? "online" : "cod",
           status === "delivered" || (online && status !== "cancelled") ? "paid" : "unpaid", subtotal, fee, subtotal + fee,
           shipped ? "Delhivery" : null, shipped ? `DLV${70000 + i}` : null, placed], db);
        for (const { v, qty } of lines) {
          await query("INSERT INTO order_items (id, order_id, variant_id, product_name, size_ml, sku, unit_price, qty) VALUES (?,?,?,?,?,?,?,?)",
            [randomUUID(), id, v.id, v.name, v.size_ml, v.sku, v.price, qty], db);
          if (status !== "cancelled") await query("UPDATE product_variants SET stock = GREATEST(stock - ?, 0) WHERE id = ?", [qty, v.id], db);
        }
        await query("INSERT INTO order_events (id, order_id, from_status, to_status, note, created_at) VALUES (?,?,?,?,?,?)",
          [randomUUID(), id, null, "pending", "Order placed", placed], db);
      });
    }
    console.log(`Created ${flow.length} sample orders`);
  }
} catch (err) { console.error("Seed failed:", err.message); process.exitCode = 1; }
finally { await closeDB(); }
