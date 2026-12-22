// Wording for the home page's own sections. Edit here; nothing else needs to change.

// "Three moments": how a fragrance opens, settles and stays.
export const NOTES = {
  title: ["Three moments.", "One lasting impression."],
  moments: [
    { tier: "Top", title: "First light", notes: "Bergamot, black tea", text: "A luminous opening, crisp and quietly addictive." },
    { tier: "Heart", title: "The heart", notes: "Smoked rose, orris", text: "Petals warmed by incense, softening slowly on skin." },
    { tier: "Base", title: "After dark", notes: "Amber, sandalwood", text: "A sensual, mineral warmth that stays close for hours." },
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
  { icon: "truck", title: "Free delivery", sub: `on orders over ₹${Number(freeOver).toLocaleString("en-IN")}` },
  { icon: "shield", title: "100% authentic", sub: "products" },
  { icon: "gem", title: "Premium quality", sub: "fragrances" },
  { icon: "refresh", title: "Easy returns", sub: "within 14 days" },
];
