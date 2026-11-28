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

export const NAV_LEFT = ["Shop", "Brands", "About"];
export const NAV_RIGHT = ["Journal", "Contact"];

export const TRUST = [
  { icon: "truck", title: "Free shipping", sub: "on orders over ₹999" },
  { icon: "shield", title: "100% authentic", sub: "products" },
  { icon: "gem", title: "Premium quality", sub: "fragrances" },
  { icon: "refresh", title: "Easy returns", sub: "within 14 days" },
];

export const FREE_SHIPPING_MIN = 999;
export const WHATSAPP_NUMBER = "919538517667";
export const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
