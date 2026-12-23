// Wording for the home page's own sections. Edit here; nothing else needs to change.

// "Perfume, attar or oud?": a short, factual guide to the three kinds of fragrance the store sells.
export const NOTES = {
  title: ["The difference between", "perfume, attar and oud"],
  moments: [
    { tier: "Sprayed on", title: "Perfume", text: "Opens bright and fills the room for the first hour, then settles." },
    { tier: "Dabbed on", title: "Attar", text: "An oil, dabbed on wrists and neck. No alcohol; it sits close and stays on skin." },
    { tier: "The wood itself", title: "Oud", text: "The resin of agarwood: deep, smoky and warm. Found in attars and in the base of many perfumes." },
  ],
};

// "The house".
export const HOUSE = {
  title: ["Luxury,", "without the excess."],
  text: "Every fragrance in our collection is chosen for the way it wears: from responsibly sourced naturals and exceptional modern molecules, kept in glass and made to remain.",
  specs: [
    ["Collection", "Eau de parfum & attar"],
    ["Wear", "8-10 hours"],
    ["Selection", "Curated, 100% authentic"],
  ],
};

/** The promises strip. The free-delivery amount comes from the server's settings. */
export const trust = (freeOver) => [
  { icon: "truck", title: "Free delivery", sub: `on orders of ₹${Number(freeOver).toLocaleString("en-IN")} or more` },
  { icon: "cash", title: "Cash on delivery", sub: "pay when it arrives" },
  { icon: "shield", title: "100% authentic", sub: "products" },
  { icon: "clock", title: "8–10 hours", sub: "of wear" },
  { icon: "refresh", title: "Easy returns", sub: "within 14 days" },
];
