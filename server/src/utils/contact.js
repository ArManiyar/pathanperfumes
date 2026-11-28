// Helpers for the two kinds of contact a customer can sign up with.

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const isEmail = (s) => EMAIL_RE.test(s);

/**
 * Turn what a customer typed into E.164 (+919876543210), or return null if it isn't a phone number.
 * A bare 10-digit Indian mobile (starts 6-9) gets the default country code (DEFAULT_COUNTRY_CODE, 91).
 */
export function normalizePhone(input, defaultCountry = process.env.DEFAULT_COUNTRY_CODE || "91") {
  const raw = String(input ?? "").trim().replace(/[\s().-]/g, "");
  if (raw.startsWith("+")) return /^\+[1-9]\d{7,14}$/.test(raw) ? raw : null;
  const digits = raw.replace(/^00/, "");
  if (defaultCountry === "91") {
    if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
    if (/^0[6-9]\d{9}$/.test(digits)) return `+91${digits.slice(1)}`;
    if (/^91[6-9]\d{9}$/.test(digits)) return `+${digits}`;
    return null;
  }
  if (/^\d{8,14}$/.test(digits)) return `+${defaultCountry}${digits.replace(/^0/, "")}`;
  return null;
}

/** a***@gmail.com */
export function maskEmail(email) {
  const [user, domain] = String(email).split("@");
  return `${user.slice(0, 1)}***@${domain}`;
}

/** +91 ******3210 */
export function maskPhone(phone) {
  const p = String(phone);
  return `${p.slice(0, 3)} ${"*".repeat(Math.max(p.length - 7, 3))}${p.slice(-4)}`;
}

export const maskDestination = (channel, destination) =>
  channel === "email" ? maskEmail(destination) : maskPhone(destination);
