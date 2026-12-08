import "dotenv/config";
import { closeDB, pool, query } from "../config/db.js";
import * as users from "../repositories/userRepo.js";
import * as products from "../repositories/productRepo.js";
import { hashPassword } from "../utils/password.js";
import { parseProduct } from "../utils/validate.js";

if (!pool) { console.error("DATABASE_URL is not set."); process.exit(1); }

const sample = [
  { name: "Royal Oud", brand: "Pathan Atelier", category: "attar", description: "A deep, woody oud with a warm amber finish.",
    notes: { top: "Saffron", heart: "Oud", base: "Amber, Musk" },
    variants: [{ sizeMl: 12, price: 899, stock: 25, sku: "ROY-OUD-12" }, { sizeMl: 50, price: 2499, stock: 10, sku: "ROY-OUD-50" }] },
  { name: "Midnight Rose", brand: "Pathan Atelier", category: "women", description: "Dark rose with a soft vanilla trail.",
    notes: { top: "Bergamot", heart: "Damask Rose", base: "Vanilla, Sandalwood" },
    variants: [{ sizeMl: 50, price: 1999, stock: 15, sku: "MID-ROS-50" }, { sizeMl: 100, price: 3299, stock: 8, sku: "MID-ROS-100" }] },
  { name: "Rose Aurelia", brand: "Maison Pathan", category: "women", description: "Golden rose petals over soft musk.",
    notes: { top: "Pink Pepper", heart: "Rose", base: "Musk" },
    variants: [{ sizeMl: 50, price: 3499, stock: 20, sku: "ROS-AUR-50" }] },
  { name: "Black Vanilla", brand: "Noir Atelier", category: "unisex", description: "Dark vanilla bean, tobacco leaf and smoke.",
    notes: { top: "Tobacco Leaf", heart: "Vanilla", base: "Tonka, Smoke" },
    variants: [{ sizeMl: 50, price: 3999, stock: 18, sku: "BLK-VAN-50" }] },
  { name: "Blanche Musk", brand: "Studio Blanc", category: "unisex", description: "Clean white musk with a hint of cotton flower.",
    notes: { top: "Cotton Flower", heart: "White Musk", base: "Cedar" },
    variants: [{ sizeMl: 50, price: 3699, stock: 22, sku: "BLA-MUS-50" }] },
  { name: "Oud Honour", brand: "Al Sultan", category: "men", description: "Resinous oud lifted with amber and spice.",
    notes: { top: "Cardamom", heart: "Oud", base: "Amber, Labdanum" },
    variants: [{ sizeMl: 50, price: 4799, stock: 12, sku: "OUD-HON-50" }] },
];

try {
  const email = (process.env.ADMIN_EMAIL || "").toLowerCase();
  if (email && process.env.ADMIN_PASSWORD) {
    if (await users.findByContact("email", email)) console.log("Admin already exists");
    else {
      await users.create({ name: "Admin", channel: "email", destination: email, passwordHash: await hashPassword(process.env.ADMIN_PASSWORD), role: "admin", verified: true });
      console.log("Admin created:", email);
    }
  }
  const [best] = await query("SELECT id FROM sections WHERE slug = 'best-sellers'"); // created by migration 005
  for (const p of sample) {
    const parsed = parseProduct(p);
    if (best) parsed.fields.section_id = best.id;
    await products.seedProduct(parsed);
  }
  console.log("Sample products ready");
} catch (err) {
  console.error("Seed failed:", err.message);
  process.exitCode = 1;
} finally {
  await closeDB();
}
