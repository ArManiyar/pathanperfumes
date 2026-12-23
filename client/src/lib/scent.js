import { inr, soldOut } from "./catalog.js";

/**
 * "Find your scent": three answers matched against what the shop really stores (kind, notes, price).
 * Nothing here is invented about a perfume: a smell counts only when one of its listed notes names it.
 */

export const WHO = [
  { id: "him", label: "For him", hint: "Men’s and unisex perfumes, and attars", kinds: ["men", "unisex", "attar"], say: "for him" },
  { id: "her", label: "For her", hint: "Women’s and unisex perfumes, and attars", kinds: ["women", "unisex", "attar"], say: "for her" },
  { id: "any", label: "For anyone", hint: "The whole collection", kinds: null, say: "for anyone" },
];

/** Each smell and the note words that belong to it. Matched as whole words, so "rose" finds "Damask Rose" but not "Rosewood". */
export const SMELLS = [
  { id: "fresh", label: "Fresh and clean", hint: "Citrus, mint, sea air, like fresh laundry", say: "fresh and clean", key: ["bergamot", "lemon", "lime", "citrus", "neroli"],
    words: ["bergamot", "lemon", "lime", "citrus", "orange", "mandarin", "grapefruit", "yuzu", "neroli", "petitgrain", "mint", "peppermint", "aquatic", "marine", "ocean", "sea", "sea salt", "ozone", "green", "green tea", "tea", "cucumber", "lavender", "apple", "pear", "basil", "rosemary", "ginger", "cotton", "aldehydes", "verbena", "lemongrass"] },
  { id: "floral", label: "Floral", hint: "Rose, jasmine, soft and pretty", say: "floral", key: ["rose", "roses", "jasmine", "mogra", "tuberose"],
    words: ["rose", "roses", "jasmine", "mogra", "motia", "tuberose", "rajnigandha", "lily", "lotus", "peony", "violet", "iris", "orris", "orange blossom", "gardenia", "ylang", "ylang-ylang", "magnolia", "freesia", "lilac", "kewda", "kewra", "gulab", "champa", "frangipani", "heliotrope", "geranium", "cotton flower", "white flowers", "floral", "blossom", "honeysuckle", "osmanthus", "mimosa"] },
  { id: "sweet", label: "Sweet and warm", hint: "Vanilla, amber, honey, cosy", say: "sweet and warm", key: ["vanilla", "amber", "tonka", "tonka bean", "honey"],
    words: ["vanilla", "tonka", "tonka bean", "caramel", "honey", "amber", "benzoin", "praline", "chocolate", "cocoa", "coffee", "sugar", "toffee", "cinnamon", "musk", "white musk", "coconut", "almond", "labdanum", "cardamom", "clove", "nutmeg", "date", "dates", "fig", "plum", "cherry", "raspberry", "strawberry", "peach", "rum", "milk"] },
  { id: "woody", label: "Woody and oud", hint: "Oud, sandalwood, saffron, deep and smoky", say: "woody and oud", key: ["oud", "oudh", "aoud", "agarwood", "bakhoor"],
    words: ["oud", "oudh", "aoud", "agarwood", "saffron", "sandalwood", "chandan", "cedar", "cedarwood", "vetiver", "khus", "patchouli", "leather", "tobacco", "tobacco leaf", "guaiac", "guaiac wood", "oakmoss", "moss", "frankincense", "incense", "smoke", "smoky", "birch", "cypress", "pine", "myrrh", "ambergris", "ambroxan", "mitti", "cashmeran", "wood", "woods", "woody", "rosewood", "teak", "bakhoor"] },
];

/**
 * Budget choices worked out from the shop's own in-stock prices: the cheapest third, the middle and the top, with edges
 * rounded to the nearest ₹500 so they read naturally. Two bands when prices cluster; "Any budget" always.
 */
export function budgetsFor(products) {
  const prices = products.filter((p) => !soldOut(p) && p.variants.length).map(inStockPrice).sort((a, b) => a - b);
  const any = { id: "any", label: "Any budget", min: 0, max: Infinity, say: "" };
  if (prices.length < 3) return [any];
  const edge = (f) => Math.max(500, Math.round(prices[Math.floor(prices.length * f)] / 500) * 500);
  const cuts = [...new Set([edge(1 / 3), edge(2 / 3)])];
  const bands = cuts.length === 1
    ? [{ id: "low", min: 0, max: cuts[0] }, { id: "high", min: cuts[0], max: Infinity }]
    : [{ id: "low", min: 0, max: cuts[0] }, { id: "mid", min: cuts[0], max: cuts[1] }, { id: "high", min: cuts[1], max: Infinity }];
  return [...bands
    .filter((b) => prices.some((x) => x >= b.min && x < b.max))
    .map((b) => {
      const label = b.min === 0 ? `Under ${inr(b.max)}` : b.max === Infinity ? `${inr(b.min)} and up` : `${inr(b.min)}–${inr(b.max)}`;
      return { ...b, label, say: b.min === 0 ? `under ${inr(b.max)}` : b.max === Infinity ? `${inr(b.min)} and up` : `between ${inr(b.min)} and ${inr(b.max)}` };
    }), any];
}

const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordsRx = (list) => new RegExp(`(^|[^a-z])(${list.map(esc).join("|")})([^a-z]|$)`);
const RX = Object.fromEntries(SMELLS.map((s) => [s.id, wordsRx(s.words)]));
const KEY = Object.fromEntries(SMELLS.map((s) => [s.id, wordsRx(s.key)]));

/** The perfume's notes that belong to a smell, top first, without repeats. */
export function notesFor(p, smellId) {
  const rx = RX[smellId]; if (!rx) return [];
  const all = [...p.notes.Top, ...p.notes.Heart, ...p.notes.Base];
  return [...new Set(all.filter((n) => rx.test(fold(n))))];
}

/** The lowest price of a size that is in stock. */
const inStockPrice = (p) => Math.min(...p.variants.filter((v) => v.stock > 0).map((v) => v.price));

/** Enough perfumes in stock for three questions to be worth asking. */
export const finderWorks = (products, demo) => !demo && products.filter((p) => !soldOut(p) && p.variants.length).length >= 4;

/**
 * Up to four perfumes for the answers, in stock only. Those that match all three come first. Among them a defining note
 * (oud, rose, vanilla, bergamot…) counts double a supporting one (cedar, musk…); then the smell in the perfume's own name;
 * then a perfume made for the person asked about over a unisex one; then price. When fewer than three match fully, the
 * closest fill in, each saying what it misses. `exact` is how many match all three.
 */
export function pickFor(products, { who, smell, budget }, budgets = budgetsFor(products)) {
  const w = WHO.find((x) => x.id === who), b = budgets.find((x) => x.id === budget);
  const live = products.filter((p) => !soldOut(p) && p.variants.length);
  const forWho = w?.kinds ? live.filter((p) => w.kinds.includes(p.category)) : live;
  const pool = forWho.length ? forWho : live;
  const own = { him: "men", her: "women" }[who];
  const rows = pool.map((p) => {
    const price = inStockPrice(p);
    const notes = notesFor(p, smell);
    const weight = notes.reduce((n, x) => n + (KEY[smell]?.test(fold(x)) ? 2 : 1), 0);
    const named = Boolean(RX[smell]?.test(fold(p.name)));
    const misses = [];
    if (!notes.length) misses.push("smell");
    if (b && price >= b.max) misses.push("over");
    if (b && price < b.min) misses.push("under");
    return { p, price, notes, misses, weight, named, mine: own && p.category === own };
  });
  rows.sort((x, y) => x.misses.length - y.misses.length
    || (x.misses.includes("smell") ? 1 : 0) - (y.misses.includes("smell") ? 1 : 0)
    || y.weight - x.weight
    || Number(y.named) - Number(x.named)
    || Number(y.mine) - Number(x.mine)
    || x.price - y.price);
  const exact = rows.filter((r) => !r.misses.length).length;
  return { rows: rows.slice(0, exact >= 3 ? Math.min(exact, 4) : 3), exact, widened: !forWho.length && Boolean(w?.kinds) };
}

/** The WhatsApp message carrying the answers. */
export function askText({ who, smell, budget }, budgets = []) {
  const s = SMELLS.find((x) => x.id === smell), w = WHO.find((x) => x.id === who), b = budgets.find((x) => x.id === budget);
  const bits = [s ? `something ${s.say}` : "a perfume", w?.say, b?.say].filter(Boolean).join(", ");
  return `Hello Pathan Perfumes, I’m looking for ${bits}. What would you suggest?`;
}
