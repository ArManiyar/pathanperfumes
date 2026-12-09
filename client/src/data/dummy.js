// Dummy content. Replace with real data / images later.
// Each product's `art` controls which SVG bottle is drawn (see components/Art.jsx).
export const DUMMY_PRODUCTS = [
  { id: "d1", slug: "rose-aurelia", name: "Rose Aurelia", brand: "Maison Pathan", rating: 4.8, reviews: 124, price: 3499,
    art: { shape: "square", liquid: "#d9a85a", cap: "#c9ccd0", label: ["MAISON", "ROSE", "AURELIA"] } },
  { id: "d2", slug: "black-vanilla", name: "Black Vanilla", brand: "Noir Atelier", rating: 4.9, reviews: 98, price: 3999,
    art: { shape: "dark", liquid: "#1a1412", cap: "#17110f", label: ["NOIR", "BLACK", "VANILLA"] } },
  { id: "d3", slug: "blanche-musk", name: "Blanche Musk", brand: "Studio Blanc", rating: 4.8, reviews: 76, price: 3699,
    art: { shape: "round", liquid: "#f1ece4", cap: "#1b1514", label: ["STUDIO", "BLANCHE", "MUSK"] } },
  { id: "d4", slug: "oud-honour", name: "Oud Honour", brand: "Al Sultan", rating: 4.9, reviews: 62, price: 4799,
    art: { shape: "tall", liquid: "#c98f3d", cap: "#c7a25e", label: ["AL SULTAN", "OUD", "HONOUR"] } },
];

export const NAV = [
  { label: "Shop", href: "#shop" },
  { label: "Notes", href: "#notes" },
  { label: "The House", href: "#about" },
  { label: "Contact", href: "#contact" },
];

// "Three moments" section. Edit the wording here; nothing else needs to change.
export const NOTES = {
  eyebrow: "The composition",
  title: ["Three moments.", "One lasting impression."],
  moments: [
    { title: "First light", notes: "Bergamot · Black tea", text: "A luminous opening, crisp and quietly addictive." },
    { title: "The heart", notes: "Smoked rose · Orris", text: "Petals warmed by incense, softening slowly on skin." },
    { title: "After dark", notes: "Amber · Sandalwood", text: "A sensual, mineral warmth that stays close for hours." },
  ],
};

// "The house" section.
export const HOUSE = {
  eyebrow: "Made with intention",
  title: ["Luxury,", "without", "the excess."],
  text: "Every fragrance in our collection is chosen for the way it wears: from responsibly sourced naturals and exceptional modern molecules, kept in glass and made to remain.",
  specs: [
    ["Collection", "Eau de parfum & attar"],
    ["Wear", "8-10 hours"],
    ["Selection", "Curated, 100% authentic"],
  ],
  caption: "The atelier",
};

export const TRUST = [
  { icon: "truck", title: "Free shipping", sub: "on orders over ₹999" },
  { icon: "shield", title: "100% authentic", sub: "products" },
  { icon: "gem", title: "Premium quality", sub: "fragrances" },
  { icon: "refresh", title: "Easy returns", sub: "within 14 days" },
];

export const FREE_SHIPPING_MIN = 999;
export const WHATSAPP_NUMBER = "919538517667";
export const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
