// Dummy content. Replace with real data / images later.
// Each product's `art` picks its stand-in bottle until a photo is uploaded (see components/ProductArt.jsx).
export const DUMMY_PRODUCTS = [
  { id: "d1", slug: "rose-aurelia", name: "Rose Aurelia", brand: "Maison Pathan", price: 3499,
    art: { shape: "square" } },
  { id: "d2", slug: "black-vanilla", name: "Black Vanilla", brand: "Noir Atelier", price: 3999,
    art: { shape: "dark" } },
  { id: "d3", slug: "blanche-musk", name: "Blanche Musk", brand: "Studio Blanc", price: 3699,
    art: { shape: "round" } },
  { id: "d4", slug: "oud-honour", name: "Oud Honour", brand: "Al Sultan", price: 4799,
    art: { shape: "tall" } },
];

export const NAV = [
  { label: "Shop", href: "#shop" },
  { label: "Notes", href: "#notes", section: "notes" },
  { label: "The House", href: "#about", section: "house" },
  { label: "Contact", href: "#contact" },
];
/** The menu without links to sections the owner has switched off in Store design. */
export const navFor = (shown = {}) => NAV.filter((n) => !n.section || shown[n.section] !== false);

// "Three moments" section. Edit the wording here; nothing else needs to change.
export const NOTES = {
  title: ["Three moments.", "One lasting impression."],
  moments: [
    { title: "First light", notes: "Bergamot · Black tea", text: "A luminous opening, crisp and quietly addictive." },
    { title: "The heart", notes: "Smoked rose · Orris", text: "Petals warmed by incense, softening slowly on skin." },
    { title: "After dark", notes: "Amber · Sandalwood", text: "A sensual, mineral warmth that stays close for hours." },
  ],
};

// "The house" section.
export const HOUSE = {
  title: ["Luxury,", "without", "the excess."],
  text: "Every fragrance in our collection is chosen for the way it wears: from responsibly sourced naturals and exceptional modern molecules, kept in glass and made to remain.",
  specs: [
    ["Collection", "Eau de parfum & attar"],
    ["Wear", "8-10 hours"],
    ["Selection", "Curated, 100% authentic"],
  ],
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
