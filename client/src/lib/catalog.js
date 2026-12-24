import { imgUrl } from "./media.js";

export const inr = (n) => "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
// The browser has no process.env: Vite exposes only VITE_* variables, via import.meta.env, fixed at build time.
// Digits only, country code first. Keep it the same as the server's WHATSAPP_NUMBER (used in the emails).
export const WHATSAPP_NUMBER = (import.meta.env.VITE_WHATSAPP_NUMBER || "919538217667").replace(/\D/g, "");
export const askUrl = (text = "Hello Pathan Perfumes, please help me choose a scent. I like ") =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

/** What kind of fragrance a perfume is, from its category. */
export const KIND = { attar: "Attar", men: "Perfume for men", women: "Perfume for women", unisex: "Unisex perfume", "gift-set": "Gift set" };
export const kindOf = (p) => KIND[p.category] || p.brand || "Perfume";

/** A description shorter than this is a placeholder ("a", "test"), not a sentence about the perfume, so the store leaves it out. */
export const DESC_MIN = 12;
/** The description worth showing: not a placeholder and not just the name again. */
const realDescription = (p) => { const d = String(p.description || "").trim(); return d.length >= DESC_MIN && d.toLowerCase() !== String(p.name || "").trim().toLowerCase() ? d : ""; };
const split = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);

/**
 * The drawn bottle that stands in until the owner uploads a photo. Its glass, metal and liquid follow the kind of fragrance,
 * and its proportions vary a little by perfume, so a shelf of stand-ins never looks like one bottle repeated.
 */
const DARK = ["#3A3326", "#1A1712", "#050505"];
const LOOKS = {
  attar: { glass: "amber", metal: "gold", liquid: ["#F0B57A", "#C9783A", "#6A3214"] },
  women: { glass: "clear", metal: "gold", liquid: ["#F8C9D0", "#E88AA0", "#B24E68"] },
  men: { glass: "black", metal: "silver", liquid: DARK },
  "gift-set": { glass: "black", metal: "copper", liquid: DARK },
  unisex: { glass: "black", metal: "gold", liquid: DARK },
};
const SHAPES = [[120, 158], [104, 140], [112, 150], [96, 132], [120, 150]];
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
export function lookOf(p) {
  const base = LOOKS[p.category] || LOOKS.unisex;
  const [w, h] = p.category === "attar" ? [[86, 118], [76, 104], [86, 112]][hash(p.slug || p.id) % 3] : SHAPES[hash(p.slug || p.id) % SHAPES.length];
  return { ...base, w, h };
}
/** The panel colour behind a perfume on the shop's stone wall: by kind for a drawn bottle, always the same stone for a photo. */
export const panelOf = (p) => (p.image ? "stone" : p.category === "attar" ? "clay" : lookOf(p).glass === "clear" ? "shade" : p.category === "gift-set" ? "sand" : "stone");

/** An API perfume in the shape the storefront uses. */
export function toProduct(p) {
  const variants = (p.variants || []).slice().sort((a, b) => a.sizeMl - b.sizeMl);
  const prices = variants.map((v) => v.price);
  return {
    id: p.id, slug: p.slug, name: p.name, brand: p.brand || "", category: p.category || "", description: realDescription(p),
    image: imgUrl(p.image), variants, defaultSizeMl: p.defaultSizeMl ?? null,
    price: prices.length ? Math.min(...prices) : 0,
    notes: { Top: split(p.notes?.top), Heart: split(p.notes?.heart), Base: split(p.notes?.base) },
    rating: p.rating?.count > 0 ? { avg: Number(p.rating.avg), count: Number(p.rating.count) } : null,
  };
}

export const hasNotes = (p) => p.notes.Top.length + p.notes.Heart.length + p.notes.Base.length > 0;
export const soldOut = (p) => p.variants.length > 0 && p.variants.every((v) => v.stock < 1);
export const stockLeft = (p) => p.variants.reduce((n, v) => n + Math.max(0, v.stock), 0);
/** The size picked first: the owner's default if it is in stock, otherwise the smallest one that is. */
export const firstVariant = (p) => p.variants.find((v) => v.sizeMl === p.defaultSizeMl && v.stock > 0) || p.variants.find((v) => v.stock > 0) || p.variants[0] || null;
export const sizesText = (p) => p.variants.map((v) => `${v.sizeMl} ml`).join(" · ");

/** The bag line a size lands in, and how many of it the bag may hold (the stock, never more than 10). */
export const bagKey = (v) => v.id;
export const bagCap = (v) => Math.min(v?.stock ?? 10, 10);

/** The demo shelf, shown only while the API cannot be reached (for example a design preview with no server). Not orderable. */
export const DEMO = [
  { id: "d1", slug: "royal-oud", name: "Royal Oud", brand: "Pathan Perfumes", category: "men", notes: { top: "Saffron, Leather", heart: "Agarwood, Taif rose", base: "Sandalwood, Amber" }, variants: [{ id: "demo-1", sizeMl: 12, price: 2400, stock: 10, demo: true }] },
  { id: "d2", slug: "shamama", name: "Shamama", brand: "Pathan Perfumes", category: "attar", notes: { top: "Saffron, Cardamom", heart: "Rose, Vetiver", base: "Oud, Sandalwood" }, variants: [{ id: "demo-2", sizeMl: 12, price: 890, stock: 10, demo: true }] },
  { id: "d3", slug: "sehar", name: "Sehar", brand: "Pathan Perfumes", category: "women", notes: { top: "Lemon, Neroli", heart: "Orange blossom, Lily", base: "White musk, Cedar" }, variants: [{ id: "demo-3", sizeMl: 100, price: 1950, stock: 10, demo: true }] },
  { id: "d4", slug: "noor", name: "Noor", brand: "Pathan Perfumes", category: "unisex", notes: { top: "Bergamot, Pink pepper", heart: "Rose, Jasmine", base: "Amber, White musk" }, variants: [{ id: "demo-4", sizeMl: 50, price: 1450, stock: 10, demo: true }] },
].map(toProduct);
