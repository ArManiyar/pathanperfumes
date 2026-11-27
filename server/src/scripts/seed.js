import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/User.js";
import Product from "../models/Product.js";

const products = [
  {
    name: "Royal Oud", slug: "royal-oud", category: "attar",
    description: "A deep, woody oud with a warm amber finish.",
    notes: { top: "Saffron", heart: "Oud", base: "Amber, Musk" },
    variants: [
      { sizeMl: 12, price: 899, stock: 25, sku: "ROY-OUD-12" },
      { sizeMl: 50, price: 2499, stock: 10, sku: "ROY-OUD-50" },
    ],
  },
  {
    name: "Midnight Rose", slug: "midnight-rose", category: "women",
    description: "Dark rose with a soft vanilla trail.",
    notes: { top: "Bergamot", heart: "Damask Rose", base: "Vanilla, Sandalwood" },
    variants: [
      { sizeMl: 50, price: 1999, stock: 15, sku: "MID-ROS-50" },
      { sizeMl: 100, price: 3299, stock: 8, sku: "MID-ROS-100" },
    ],
  },
];

await mongoose.connect(process.env.MONGODB_URI);

const email = (process.env.ADMIN_EMAIL || "").toLowerCase();
if (email && process.env.ADMIN_PASSWORD) {
  if (!(await User.findOne({ email }))) {
    await User.create({ name: "Admin", email, password: process.env.ADMIN_PASSWORD, role: "admin" });
    console.log("Admin created:", email);
  } else {
    console.log("Admin already exists");
  }
}

for (const p of products) {
  await Product.updateOne({ slug: p.slug }, { $setOnInsert: p }, { upsert: true });
}
console.log("Sample products ready");

await mongoose.disconnect();
