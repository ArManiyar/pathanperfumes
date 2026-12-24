import { createHash } from "crypto";
import { query } from "../config/db.js";
import { HttpError } from "../utils/errors.js";
import { isSafeLink } from "../utils/validate.js";

export const MOTIONS = ["full", "gentle", "off"];
export const SECTIONS = ["trust", "notes", "house", "newsletter"];

export const DEFAULTS = Object.freeze({
  motion: "full",
  hover: true,
  sections: { trust: true, notes: true, house: true, newsletter: true },
  popup: { enabled: false, lead: "", title: "", text: "", image: "", code: "", ctaLabel: "", ctaLink: "", delay: 6 },
  // The thin bar above the header.
  announce: { enabled: false, text: "", link: "" },
  // Paid extras at checkout. Prices are in rupees and are charged by the server, never taken from the browser.
  checkout: {
    giftWrap: { enabled: false, price: 99 },
    express: { enabled: false, price: 149, days: "1–2 working days" },
    standardDays: "3–5 working days",
    // Cash on delivery: how many unpaid cash orders one customer may have on the way, and the total above which a cash order
    // waits for the owner instead of confirming itself. 0 switches either one off. Not sent to the storefront.
    cod: { maxOpen: 3, confirmOver: 5000 },
  },
  // Loyalty points: how many a customer earns for every ₹100 paid for perfumes, and the largest share (%) of an order's perfumes that
  // points may pay for. One point is always worth ₹1 (see pointsRepo). Off until the owner decides, because points are money owed.
  points: { enabled: false, earn: 5, share: 50 },
  // Emails to the owner about new orders. An empty address means the business email. Not sent to the storefront.
  alerts: { enabled: true, email: "" },
  // "Sale starts in" slide in the hero carousel, counting down to startsAt (an ISO date-time in India time).
  sale: { enabled: false, name: "", line: "", startsAt: "", productId: "" },
  // Who runs the store and its rules, filled into the privacy, terms and returns pages. All of it is public.
  business: {
    legalName: "", address: "", gstin: "", email: "", phone: "", hours: "",
    returnDays: 14, returnCondition: "", nonReturnable: "", returnShipping: "",
    refundMethod: "", refundDays: 7, damageReportDays: 2, deliveryAreas: "", minAge: 18, updatedOn: "",
  },
});

/** Text fields of the business block and their longest length. */
const BUSINESS_TEXT = {
  legalName: [160, "The registered business name"], address: [400, "The registered address"], gstin: [20, "The GSTIN"],
  email: [254, "The business email"], phone: [30, "The business phone"], hours: [80, "The reply hours"], returnCondition: [400, "The return condition"],
  nonReturnable: [300, "The items that cannot be returned"], returnShipping: [300, "Who arranges return delivery"],
  refundMethod: [80, "The refund method"], deliveryAreas: [200, "Where you deliver"], updatedOn: [10, "The last updated date"],
};
/** Number fields and their limits. */
const BUSINESS_NUM = {
  returnDays: [0, 90, "The return window"], refundDays: [1, 60, "The refund time"],
  damageReportDays: [1, 30, "The time to report damage"], minAge: [13, 21, "The minimum age"],
};

/** Stored data merged over the defaults, so a setting added later never comes back missing. */
const merge = (d = {}) => ({
  motion: MOTIONS.includes(d.motion) ? d.motion : DEFAULTS.motion,
  hover: typeof d.hover === "boolean" ? d.hover : DEFAULTS.hover,
  sections: { ...DEFAULTS.sections, ...(d.sections || {}) },
  popup: { ...DEFAULTS.popup, ...(d.popup || {}) },
  announce: { ...DEFAULTS.announce, ...(d.announce || {}) },
  checkout: {
    giftWrap: { ...DEFAULTS.checkout.giftWrap, ...(d.checkout?.giftWrap || {}) },
    express: { ...DEFAULTS.checkout.express, ...(d.checkout?.express || {}) },
    standardDays: typeof d.checkout?.standardDays === "string" ? d.checkout.standardDays : DEFAULTS.checkout.standardDays,
    cod: { ...DEFAULTS.checkout.cod, ...(d.checkout?.cod || {}) },
  },
  points: { ...DEFAULTS.points, ...(d.points || {}) },
  alerts: { ...DEFAULTS.alerts, ...(d.alerts || {}) },
  sale: { ...DEFAULTS.sale, ...(d.sale || {}) },
  business: { ...DEFAULTS.business, ...(d.business || {}) },
});

/** Standard delivery is priced from the server's environment (see orderRepo), so the storefront is told the same numbers. */
export const freeShippingMin = () => Number(process.env.FREE_SHIPPING_MIN) || 999;
export const shippingFee = () => (process.env.SHIPPING_FEE !== undefined ? Number(process.env.SHIPPING_FEE) : 99);

/** Changes whenever the popup's words or picture change, so visitors who closed the old popup see the new one once. */
const versionOf = (p) => createHash("sha1").update(JSON.stringify([p.lead, p.title, p.text, p.image, p.code, p.ctaLabel, p.ctaLink])).digest("hex").slice(0, 12);

export async function get() {
  const [r] = await query("SELECT data, updated_at FROM store_settings WHERE id = 1");
  const data = r ? (typeof r.data === "string" ? JSON.parse(r.data) : r.data) : {};
  return { ...merge(data), updatedAt: r?.updated_at ?? null };
}

/** What every visitor gets. A switched-off or empty popup is sent as null. */
export async function storefront() {
  const s = await get();
  const p = s.popup;
  const a = s.announce, c = s.checkout, sale = s.sale;
  const saleOn = sale.enabled && sale.name && sale.startsAt && new Date(sale.startsAt) > new Date();
  return {
    motion: s.motion, hover: s.hover, sections: s.sections,
    popup: p.enabled && p.title ? { ...p, enabled: undefined, version: versionOf(p) } : null,
    announce: a.enabled && a.text ? { text: a.text, link: a.link } : null,
    checkout: {
      standard: { fee: shippingFee(), freeOver: freeShippingMin(), days: c.standardDays },
      express: c.express.enabled ? { price: c.express.price, days: c.express.days } : null,
      giftWrap: c.giftWrap.enabled ? { price: c.giftWrap.price } : null,
    },
    points: s.points.enabled ? { earn: s.points.earn, share: s.points.share } : null,
    sale: saleOn ? { name: sale.name, line: sale.line, startsAt: sale.startsAt, productId: sale.productId || null } : null,
    business: s.business,
    legalReady: Boolean(s.business.legalName && s.business.address && s.business.email),
  };
}

// ----- checking what the admin sends -----
const text = (v, field, max) => {
  if (v === undefined) return undefined;
  if (typeof v !== "string") throw new HttpError(400, `${field} must be text`);
  const t = v.trim();
  if (t.length > max) throw new HttpError(400, `${field} is too long (${max} characters at most)`);
  return t;
};
const bool = (v, field) => {
  if (v === undefined) return undefined;
  if (typeof v !== "boolean") throw new HttpError(400, `${field} must be on or off`);
  return v;
};
const rupees = (v, field) => {
  if (v === undefined) return undefined;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 5000) throw new HttpError(400, `${field} must be whole rupees, 0 to 5000`);
  return n;
};
const whole = (v, field, max, min = 0) => {
  if (v === undefined) return undefined;
  const n = Number(v);
  if (v === "" || !Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${field} must be a whole number, ${min} to ${max.toLocaleString("en-IN")}`);
  return n;
};
export const isEmail = (v) => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(v);
const defined = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/** b may hold any part of the settings; only what it holds changes. */
export async function update(b = {}) {
  const cur = await get();
  if (b.motion !== undefined && !MOTIONS.includes(b.motion)) throw new HttpError(400, "Choose full, gentle or off for motion");
  const sections = { ...cur.sections };
  for (const k of SECTIONS) { const v = bool(b.sections?.[k], `The ${k} section`); if (v !== undefined) sections[k] = v; }

  const p = b.popup || {};
  const popup = { ...cur.popup, ...defined({
    enabled: bool(p.enabled, "The popup"),
    lead: text(p.lead, "The small line", 60), title: text(p.title, "The headline", 80), text: text(p.text, "The message", 240),
    image: text(p.image, "The photo", 1000), code: text(p.code, "The coupon code", 30)?.toUpperCase(),
    ctaLabel: text(p.ctaLabel, "The button text", 40), ctaLink: text(p.ctaLink, "The button link", 300),
  }) };
  if (p.delay !== undefined) {
    const d = Number(p.delay);
    if (!Number.isInteger(d) || d < 0 || d > 120) throw new HttpError(400, "The delay must be a whole number of seconds, 0 to 120");
    popup.delay = d;
  }
  if (popup.ctaLink && !isSafeLink(popup.ctaLink)) throw new HttpError(400, "The button link must start with #, / or https://");
  if (popup.image && !/^(\/api\/media\/|https?:\/\/)/i.test(popup.image)) throw new HttpError(400, "Choose a photo from the library or use an https:// link");
  if (popup.enabled && !popup.title) throw new HttpError(400, "Enter a headline before switching the popup on");

  const an = b.announce || {};
  const announce = { ...cur.announce, ...defined({
    enabled: bool(an.enabled, "The announcement bar"), text: text(an.text, "The announcement", 140), link: text(an.link, "The announcement link", 300),
  }) };
  if (announce.link && !isSafeLink(announce.link)) throw new HttpError(400, "The announcement link must start with #, / or https://");
  if (announce.enabled && !announce.text) throw new HttpError(400, "Write the announcement before switching the bar on");

  const ck = b.checkout || {};
  const checkout = {
    giftWrap: { ...cur.checkout.giftWrap, ...defined({ enabled: bool(ck.giftWrap?.enabled, "Gift wrapping"), price: rupees(ck.giftWrap?.price, "The gift wrapping price") }) },
    express: { ...cur.checkout.express, ...defined({
      enabled: bool(ck.express?.enabled, "Express delivery"), price: rupees(ck.express?.price, "The express delivery price"), days: text(ck.express?.days, "The express delivery time", 40),
    }) },
    standardDays: text(ck.standardDays, "The standard delivery time", 40) ?? cur.checkout.standardDays,
    cod: { ...cur.checkout.cod, ...defined({
      maxOpen: whole(ck.cod?.maxOpen, "The number of open cash orders", 50), confirmOver: whole(ck.cod?.confirmOver, "The amount above which you confirm cash orders", 1000000),
    }) },
  };

  // The share stops at 90%, so points alone never pay for an order: something is always left to pay on delivery or online.
  const pt = b.points || {};
  const points = { ...cur.points, ...defined({
    enabled: bool(pt.enabled, "Loyalty points"), earn: whole(pt.earn, "The points for every ₹100", 50, 1), share: whole(pt.share, "The share of an order points can pay for", 90, 5),
  }) };

  const al = b.alerts || {};
  const alerts = { ...cur.alerts, ...defined({ enabled: bool(al.enabled, "New order alerts"), email: text(al.email, "The alert address", 254) }) };
  if (alerts.email && !isEmail(alerts.email)) throw new HttpError(400, "Enter one valid email address for the new order alerts");

  const sl = b.sale || {};
  const sale = { ...cur.sale, ...defined({
    enabled: bool(sl.enabled, "The sale countdown"), name: text(sl.name, "The sale name", 60), line: text(sl.line, "The sale's discount line", 80),
    startsAt: text(sl.startsAt, "The sale start", 40), productId: text(sl.productId, "The sale perfume", 36),
  }) };
  if (sale.startsAt && Number.isNaN(new Date(sale.startsAt).getTime())) throw new HttpError(400, "Choose when the sale starts");
  if (sale.enabled && (!sale.name || !sale.startsAt)) throw new HttpError(400, "Give the sale a name and a start time before switching the countdown on");

  const bz = b.business || {};
  const business = { ...cur.business };
  for (const [k, [max, label]] of Object.entries(BUSINESS_TEXT)) { const v = text(bz[k], label, max); if (v !== undefined) business[k] = v; }
  for (const [k, [lo, hi, label]] of Object.entries(BUSINESS_NUM)) {
    if (bz[k] === undefined) continue;
    const n = Number(bz[k]);
    if (!Number.isInteger(n) || n < lo || n > hi) throw new HttpError(400, `${label} must be a whole number, ${lo} to ${hi}`);
    business[k] = n;
  }
  if (business.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(business.email)) throw new HttpError(400, "Enter a valid business email");
  if (business.updatedOn && !/^\d{4}-\d{2}-\d{2}$/.test(business.updatedOn)) throw new HttpError(400, "Choose the date the policies were last updated");

  const next = { motion: b.motion ?? cur.motion, hover: bool(b.hover, "Hover effects") ?? cur.hover, sections, popup, announce, checkout, points, alerts, sale, business };
  await query("INSERT INTO store_settings (id, data) VALUES (1, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)", [JSON.stringify(next)]);
  return get();
}
