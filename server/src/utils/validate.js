import { HttpError } from "./errors.js";

export const CATEGORIES = ["men", "women", "unisex", "attar", "gift-set"];

export const slugify = (s) =>
  String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const str = (v, field, { max = 2000, required = false } = {}) => {
  if (v === undefined || v === null) {
    if (required) throw new HttpError(400, `${field} is required`);
    return undefined;
  }
  if (typeof v !== "string") throw new HttpError(400, `${field} must be text`);
  const t = v.trim();
  if (required && !t) throw new HttpError(400, `${field} is required`);
  if (t.length > max) throw new HttpError(400, `${field} is too long`);
  return t;
};

const num = (v, field, { min = 0, integer = false } = {}) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || (integer && !Number.isInteger(n))) {
    throw new HttpError(400, `${field} must be a ${integer ? "whole " : ""}number of at least ${min}`);
  }
  return n;
};

function parseVariants(list) {
  if (!Array.isArray(list)) throw new HttpError(400, "variants must be a list");
  const seen = new Set();
  return list.map((v, i) => {
    const out = {
      sizeMl: num(v?.sizeMl, `variants[${i}].sizeMl`, { min: 1, integer: true }),
      price: num(v?.price, `variants[${i}].price`),
      stock: num(v?.stock ?? 0, `variants[${i}].stock`, { integer: true }),
      sku: str(v?.sku, `variants[${i}].sku`, { max: 64, required: true }),
    };
    if (seen.has(out.sizeMl)) throw new HttpError(400, "Each size can only appear once per product");
    seen.add(out.sizeMl);
    return out;
  });
}

/** Validate a product body. partial=true (updates) only checks the fields that are present. */
export function parseProduct(body = {}, { partial = false } = {}) {
  const out = {};
  const name = str(body.name, "name", { max: 160, required: !partial });
  if (name !== undefined) out.name = name;
  if (body.slug !== undefined || !partial) {
    const slug = slugify(body.slug || out.name || "");
    if (!slug) throw new HttpError(400, "A valid slug could not be created");
    out.slug = slug;
  }
  for (const [key, max] of [["brand", 120], ["description", 4000], ["image", 1000]]) {
    const v = str(body[key], key, { max });
    if (v !== undefined) out[key] = v;
  }
  if (body.category !== undefined) {
    if (!CATEGORIES.includes(body.category)) throw new HttpError(400, `category must be one of: ${CATEGORIES.join(", ")}`);
    out.category = body.category;
  }
  if (body.notes !== undefined) {
    for (const part of ["top", "heart", "base"]) {
      const v = str(body.notes?.[part], `notes.${part}`, { max: 300 });
      if (v !== undefined) out[`notes_${part}`] = v;
    }
  }
  if (body.isActive !== undefined) out.is_active = Boolean(body.isActive);
  const variants = body.variants !== undefined ? parseVariants(body.variants) : undefined;
  return { fields: out, variants };
}

export function parseCredentials({ name, email, password, phone } = {}, { register = false } = {}) {
  const cleanEmail = str(email, "email", { max: 254, required: true }).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) throw new HttpError(400, "Enter a valid email address");
  if (typeof password !== "string" || (register && password.length < 8) || password.length > 200) {
    throw new HttpError(400, register ? "Password must be at least 8 characters" : "Password is required");
  }
  if (!register) return { email: cleanEmail, password };
  return { name: str(name, "name", { max: 120, required: true }), email: cleanEmail, password, phone: str(phone, "phone", { max: 30 }) };
}
