import * as products from "../repositories/productRepo.js";
import * as reviews from "../repositories/reviewRepo.js";
import { storeUrl } from "./emailContext.js";

/**
 * A perfume's own page, /perfume/<slug>, as search engines and link previews read it: its title, price, photo and Google's product
 * facts in the head, and its words in the body. The store (client/src/pages/Perfume.jsx) then draws the real page over the body,
 * starting from the perfume in #perfume-data so nobody waits for a second request.
 *
 * The built client/dist/index.html is the shell. It has two places to fill, marked <!--page:head--> and <!--page:body-->:
 * fillShell() does it here when this server also serves the store (SERVE_CLIENT), and client/public/perfume.php does the same
 * on static hosting, asking GET /api/pages/perfume/<slug>.
 */
const SLUG = /^[a-z0-9-]{1,191}$/;
const NAME = "Pathan Perfumes";
const KIND = { attar: "Attar", men: "Perfume for men", women: "Perfume for women", unisex: "Unisex perfume", "gift-set": "Gift set" };
const DESC_MIN = 12; // shorter is a placeholder, not a description (same rule as client/src/lib/catalog.js)

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const inr = (n) => "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
/** JSON inside a <script>: a "<" in a name or description must not be able to end it. */
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");
const split = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);
const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}` : a[0] || "");

export const perfumeUrl = (slug, size) => `${storeUrl()}/perfume/${slug}${size ? `?size=${size}` : ""}`;

/** Google's product facts. Several sizes are one ProductGroup, each size with its own price, stock and address. */
function productFacts(p, { image, about, rating, items }) {
  const offer = (v) => ({
    "@type": "Offer", url: perfumeUrl(p.slug, p.variants.length > 1 ? v.sizeMl : null), priceCurrency: "INR", price: Number(v.price),
    availability: `https://schema.org/${v.stock > 0 ? "InStock" : "OutOfStock"}`, itemCondition: "https://schema.org/NewCondition",
    seller: { "@type": "Organization", name: NAME },
  });
  const one = (v) => ({ sku: v.sku, size: `${v.sizeMl} ml`, offers: offer(v) });
  const shared = {
    name: p.name, description: about, url: perfumeUrl(p.slug), ...(image && { image: [image] }), ...(p.brand && { brand: { "@type": "Brand", name: p.brand } }),
    ...(rating.count > 0 && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: rating.avg, reviewCount: rating.count },
      review: items.slice(0, 5).map((r) => ({
        "@type": "Review", author: { "@type": "Person", name: r.author }, datePublished: new Date(r.createdAt).toISOString().slice(0, 10),
        reviewRating: { "@type": "Rating", ratingValue: r.rating }, ...(r.body && { reviewBody: r.body }),
      })),
    }),
  };
  const product = p.variants.length > 1
    ? { "@type": "ProductGroup", ...shared, productGroupID: p.id, variesBy: ["https://schema.org/size"],
      hasVariant: p.variants.map((v) => ({ "@type": "Product", name: `${p.name} ${v.sizeMl} ml`, description: about, ...(image && { image: [image] }), ...one(v) })) }
    : { "@type": "Product", ...shared, ...(p.variants[0] && one(p.variants[0])) };
  const crumbs = { "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: NAME, item: `${storeUrl()}/` }, { "@type": "ListItem", position: 2, name: p.name }] };
  return { "@context": "https://schema.org", "@graph": [product, crumbs] };
}

/** `origin` is where photos are served from when API_URL is not set. Returns { status, head, body }. */
export async function perfumePage(rawSlug, { size, origin }) {
  const slug = String(rawSlug || "").toLowerCase();
  const p = SLUG.test(slug) ? await products.findBySlug(slug) : null;
  if (!p) {
    return {
      status: 404,
      head: `<title>Perfume not found | ${NAME}</title>\n<meta name="robots" content="noindex">`,
      body: `<main><h1>We do not have that perfume</h1><p>It may have sold through or been renamed. <a href="/#shop">See all perfumes</a></p></main>`,
    };
  }
  const [{ rating, items }, others] = await Promise.all([reviews.listApproved(p.id, 5), products.neighbours(p, 6)]);

  const api = (process.env.API_URL || origin || storeUrl()).trim().replace(/\/+$/, "");
  // The perfume's own photo when there is one. Never a drawing of a stand-in bottle passed off as the product.
  const image = !p.image ? "" : /^https?:\/\//i.test(p.image) ? p.image : `${api}${p.image}`;
  const by = p.brand && p.brand !== NAME ? ` by ${p.brand}` : "";
  const kind = KIND[p.category] || "Perfume";
  const notes = [["Top", split(p.notes.top)], ["Heart", split(p.notes.heart)], ["Base", split(p.notes.base)]].filter(([, n]) => n.length);
  const key = notes.map(([, n]) => n[0].toLowerCase());
  const sizes = p.variants.map((v) => `${v.sizeMl} ml ${v.stock > 0 ? inr(v.price) : "sold out"}`);
  const given = (p.description || "").trim();
  const text = given.length >= DESC_MIN && given.toLowerCase() !== p.name.toLowerCase() ? given : "";

  const title = `${p.name}${by}: ${list(["price", p.variants.length > 1 && "sizes", notes.length && "notes"].filter(Boolean))} | ${NAME}`;
  const facts = [`${kind}: ${sizes.join(", ")}`, key.length && `Smells of ${list(key)}`, "Cash on delivery"].filter(Boolean).join(". ") + ".";
  const about = text || `${p.name}${by}. ${facts}`;
  const v = (size && p.variants.find((x) => x.sizeMl === size)) || p.variants.find((x) => x.sizeMl === p.defaultSizeMl && x.stock > 0) || p.variants.find((x) => x.stock > 0) || p.variants[0];
  const shareLine = v ? `${v.sizeMl} ml · ${v.stock > 0 ? inr(v.price) : "Sold out"}` : kind;

  const head = `<title>${esc(title)}</title>
<meta name="description" content="${esc(clip(facts, 200))}">
<link rel="canonical" href="${esc(perfumeUrl(p.slug))}">
<meta property="og:type" content="product">
<meta property="og:site_name" content="${NAME}">
<meta property="og:locale" content="en_IN">
<meta property="og:title" content="${esc(`${p.name}${by}`)}">
<meta property="og:description" content="${esc(clip([shareLine, text || kind].join(". "), 200))}">
<meta property="og:url" content="${esc(perfumeUrl(p.slug, v && p.variants.length > 1 && size === v.sizeMl ? size : null))}">
<meta property="og:image" content="${esc(image || `${storeUrl()}/art/share.jpg`)}">
<meta property="og:image:alt" content="${esc(image ? p.name : NAME)}">
${image ? "" : `<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n`}${v && v.stock > 0 ? `<meta property="product:price:amount" content="${esc(v.price)}">\n<meta property="product:price:currency" content="INR">\n` : ""}<meta name="twitter:card" content="summary_large_image">
${image ? `<link rel="preload" as="image" href="${esc(image)}" fetchpriority="high">\n` : ""}<script type="application/ld+json">${json(productFacts(p, { image, about, rating, items }))}</script>
<script type="application/json" id="perfume-data">${json({ ...p, rating: rating.count ? rating : null })}</script>`;

  const body = `<main>
<p><a href="/">${NAME}</a> / <a href="/#shop">All perfumes</a></p>
<h1>${esc(p.name)}</h1>
<p>${esc(kind)}${p.brand ? ` by ${esc(p.brand)}` : ""}</p>
${image ? `<img src="${esc(image)}" alt="${esc(`${p.name}${by}`)}" width="400" height="500">` : ""}
${text ? `<p>${esc(text)}</p>` : ""}
<h2>Sizes and prices</h2><ul>${p.variants.map((x) => `<li>${x.sizeMl} ml: ${inr(x.price)}${x.stock > 0 ? "" : " (sold out)"}</li>`).join("")}</ul>
${notes.length ? `<h2>What it smells of</h2><ul>${notes.map(([t, n]) => `<li>${t}: ${esc(n.join(", "))}</li>`).join("")}</ul>` : ""}
${rating.count ? `<h2>What customers say</h2><p>${rating.avg} out of 5 from ${rating.count} ${rating.count === 1 ? "review" : "reviews"}</p><ul>${items.filter((r) => r.body).map((r) => `<li>${esc(r.body)} (${esc(r.author)})</li>`).join("")}</ul>` : ""}
${others.length ? `<h2>More perfumes</h2><ul>${others.map((o) => `<li><a href="/perfume/${esc(o.slug)}">${esc(o.name)}</a></li>`).join("")}</ul>` : ""}
</main>`;
  return { status: 200, head, body };
}

/** Puts a page into the built index.html, between its markers. */
export const fillShell = (shell, { head, body }) =>
  shell.replace(/<!--page:head-->[\s\S]*?<!--\/page:head-->/, () => head).replace("<!--page:body-->", () => body);
/** True when the client was built with VITE_MAINTENANCE_MODE=true: the store is closed, so there is nothing to find yet. */
export const isClosed = (shell) => /<meta name="pp-closed" content="true"/.test(shell);

/** Every address worth finding: the home page and each perfume on sale. */
export async function sitemap() {
  const rows = await products.addresses();
  const url = (loc, at) => `  <url><loc>${esc(loc)}</loc>${at ? `<lastmod>${new Date(at).toISOString().slice(0, 10)}</lastmod>` : ""}</url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[url(`${storeUrl()}/`), ...rows.map((r) => url(perfumeUrl(r.slug), r.updated_at))].join("\n")}
</urlset>
`;
}
