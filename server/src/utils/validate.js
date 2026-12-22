import { HttpError } from "./errors.js";
import { isEmail, normalizePhone } from "./contact.js";

/**
 * A link the owner may put on a button or the announcement bar: a part of the store (#shop), a page of this site (/path)
 * or a full https:// address. "//host" and "/\host" are refused: browsers read both as a link to another site.
 */
export const isSafeLink = (link) => /^(#|\/(?![/\\])|https?:\/\/)/i.test(link);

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

// ---------- accounts ----------

export const CHANNELS = ["email", "sms"];

/** One text box for "email or mobile": anything with an @ is an email, otherwise a phone number. */
export function parseIdentifier(value, field = "identifier") {
  const t = str(value, field, { max: 254, required: true }).trim();
  if (t.includes("@")) {
    const email = t.toLowerCase();
    if (!isEmail(email)) throw new HttpError(400, "Enter a valid email address");
    return { channel: "email", value: email };
  }
  const phone = normalizePhone(t);
  if (!phone) throw new HttpError(400, "Enter a valid mobile number, e.g. 9876543210 or +919876543210");
  return { channel: "sms", value: phone };
}

// bcrypt only uses the first 72 bytes of a password, so longer ones are refused rather than silently cut.
const checkPasswordRules = (password) => {
  if (typeof password !== "string" || password.length < 8) throw new HttpError(400, "Password must be at least 8 characters");
  if (Buffer.byteLength(password) > 72) throw new HttpError(400, "Password is too long (72 characters at most)");
};

/** Sign-up: the person picks how to verify (email or SMS) and gives that contact. */
export function parseRegister({ name, password, channel, email, phone } = {}) {
  if (!CHANNELS.includes(channel)) throw new HttpError(400, "Choose email or mobile verification");
  checkPasswordRules(password);
  const out = { name: str(name, "name", { max: 120, required: true }), password, channel };
  if (channel === "email") {
    const id = parseIdentifier(email, "email");
    if (id.channel !== "email") throw new HttpError(400, "Enter a valid email address");
    out.destination = id.value;
  } else {
    const id = parseIdentifier(phone, "phone");
    if (id.channel !== "sms") throw new HttpError(400, "Enter a valid mobile number");
    out.destination = id.value;
  }
  return out;
}

/** A new password chosen on the forgot-password screen (same rules as sign-up). */
export const parseNewPassword = (password) => { checkPasswordRules(password); return password; };

export function parseLogin({ identifier, password } = {}) {
  if (typeof password !== "string" || !password || password.length > 200) throw new HttpError(400, "Password is required");
  return { ...parseIdentifier(identifier), password };
}

export const parseCode = (code) => {
  const c = String(code ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) throw new HttpError(400, "Enter the 6-digit code");
  return c;
};
