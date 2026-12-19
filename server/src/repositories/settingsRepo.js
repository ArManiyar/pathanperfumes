import { createHash } from "crypto";
import { query } from "../config/db.js";
import { HttpError } from "../utils/errors.js";

export const MOTIONS = ["full", "gentle", "off"];
export const SECTIONS = ["trust", "notes", "house", "newsletter"];

export const DEFAULTS = Object.freeze({
  motion: "full",
  hover: true,
  sections: { trust: true, notes: true, house: true, newsletter: true },
  popup: { enabled: false, lead: "", title: "", text: "", image: "", code: "", ctaLabel: "", ctaLink: "", delay: 6 },
});

/** Stored data merged over the defaults, so a setting added later never comes back missing. */
const merge = (d = {}) => ({
  motion: MOTIONS.includes(d.motion) ? d.motion : DEFAULTS.motion,
  hover: typeof d.hover === "boolean" ? d.hover : DEFAULTS.hover,
  sections: { ...DEFAULTS.sections, ...(d.sections || {}) },
  popup: { ...DEFAULTS.popup, ...(d.popup || {}) },
});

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
  return {
    motion: s.motion, hover: s.hover, sections: s.sections,
    popup: p.enabled && p.title ? { ...p, enabled: undefined, version: versionOf(p) } : null,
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
  if (popup.ctaLink && !/^(#|\/|https?:\/\/)/i.test(popup.ctaLink)) throw new HttpError(400, "The button link must start with #, / or https://");
  if (popup.image && !/^(\/api\/media\/|https?:\/\/)/i.test(popup.image)) throw new HttpError(400, "Choose a photo from the library or use an https:// link");
  if (popup.enabled && !popup.title) throw new HttpError(400, "Enter a headline before switching the popup on");

  const next = { motion: b.motion ?? cur.motion, hover: bool(b.hover, "Hover effects") ?? cur.hover, sections, popup };
  await query("INSERT INTO store_settings (id, data) VALUES (1, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)", [JSON.stringify(next)]);
  return get();
}
