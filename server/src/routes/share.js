import { Router } from "express";
import * as products from "../repositories/productRepo.js";
import { storeUrl } from "../services/emailContext.js";
import { asyncHandler } from "../utils/errors.js";

/**
 * GET /p/:slug?size=50  — the link customers share.
 * The store is static files and opens a perfume from #perfume-<slug>, but link previews never see what follows "#".
 * So preview robots (WhatsApp, Facebook, Telegram, X, Google…) get a small page naming the perfume, its photo, size and
 * price; people are sent straight on to the store, on the same perfume and size.
 */
const router = Router();

const ROBOT = /whatsapp|facebookexternalhit|facebot|meta-externalagent|twitterbot|telegrambot|slackbot|linkedinbot|discordbot|skypeuripreview|pinterest|googlebot|bingbot|applebot|redditbot|embedly|iframely|snapchat|viber|signal/i;
const SLUG = /^[a-z0-9-]{1,191}$/;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const inr = (n) => "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
const KIND = { attar: "Attar", men: "Perfume for men", women: "Perfume for women", unisex: "Unisex perfume", "gift-set": "Gift set" };
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

router.get("/:slug", asyncHandler(async (req, res) => {
  const site = storeUrl();
  const slug = String(req.params.slug).toLowerCase();
  const p = SLUG.test(slug) ? await products.findBySlug(slug) : null;
  res.set("Cache-Control", "public, max-age=300");
  if (!p) return res.redirect(302, `${site}/#shop`);

  const ml = Number(req.query.size) || null;
  const v = (ml && p.variants.find((x) => x.sizeMl === ml)) || p.variants.find((x) => x.sizeMl === p.defaultSizeMl && x.stock > 0) || p.variants.find((x) => x.stock > 0) || p.variants[0] || null;
  const target = `${site}/#perfume-${p.slug}${ml && v?.sizeMl === ml ? `?size=${ml}` : ""}`;
  if (!ROBOT.test(req.get("user-agent") || "")) return res.redirect(302, target);

  const self = `${req.protocol}://${req.get("host")}`;
  const api = (process.env.API_URL || self).trim().replace(/\/+$/, "");
  // The perfume's own photo when there is one. Never a drawing of a stand-in bottle passed off as the product.
  const image = !p.image ? `${site}/art/share.jpg` : /^https?:\/\//i.test(p.image) ? p.image : `${api}${p.image}`;
  const title = p.brand ? `${p.name} by ${p.brand}` : p.name;
  const facts = [KIND[p.category] || "Perfume", v && `${v.sizeMl} ml`, v && v.stock > 0 ? inr(v.price) : v && "Sold out"].filter(Boolean).join(" · ");
  const about = (p.description || "").trim();
  const description = clip(about.length >= 12 && about.toLowerCase() !== p.name.toLowerCase() ? `${facts}. ${about}` : facts, 200);
  const url = `${self}${req.originalUrl.split("#")[0]}`;

  res.type("html").send(`<!DOCTYPE html>
<html lang="en-IN"><head><meta charset="utf-8">
<title>${esc(title)} · Pathan Perfumes</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(target)}">
<meta property="og:type" content="product">
<meta property="og:site_name" content="Pathan Perfumes">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:alt" content="${esc(p.image ? title : "Pathan Perfumes")}">
${p.image ? "" : `<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n`}${v && v.stock > 0 ? `<meta property="product:price:amount" content="${esc(v.price)}">\n<meta property="product:price:currency" content="INR">\n` : ""}<meta name="twitter:card" content="summary_large_image">
</head><body><p><a href="${esc(target)}">${esc(title)}</a>: ${esc(facts)}</p></body></html>`);
}));

export default router;
