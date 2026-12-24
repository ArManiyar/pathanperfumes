const API = import.meta.env.VITE_API_URL || "";

/**
 * Counts how far a visit gets on the way to an order, for Admin > Visitors: came in, looked at a perfume, bag, checkout, signed in,
 * pressed Place order, ordered. It is the store's own count, not a tracker: a random number kept in this tab until it closes, with no
 * cookie and nothing about the person, their account or their order.
 */
const KEY = "pp_visit";
const STAFF = "pp_staff";
const IDLE = 30 * 60_000; // back after half an hour is a new visit

const store = (kind) => { try { return window[kind]; } catch { return null; } };
const uuid = () => crypto.randomUUID?.() || "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));

const SITES = [["google", /(^|\.)google\./], ["bing", /(^|\.)bing\.com$/], ["duckduckgo", /duckduckgo\.com$/], ["instagram", /(^|\.)instagram\.com$/], ["facebook", /(^|\.)(facebook\.com|fb\.me)$/],
  ["whatsapp", /(^|\.)(whatsapp\.com|wa\.me)$/], ["youtube", /(^|\.)(youtube\.com|youtu\.be)$/]];
/** Where the visit came from: a ?utm_source= the owner put on a link, else the site that linked here, by name for the ones that matter. */
function sourceOf() {
  const utm = (new URLSearchParams(window.location.search).get("utm_source") || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  if (utm) return utm;
  let host = "";
  try { host = new URL(document.referrer).hostname; } catch { /* typed in, or an app that does not say */ }
  if (!host || host === window.location.hostname) return "direct";
  if (document.referrer.startsWith("android-app://")) return "direct";
  return SITES.find(([, re]) => re.test(host))?.[0] || "website";
}

let visit = null;
function current() {
  const box = store("sessionStorage");
  if (!visit) { try { visit = JSON.parse(box?.getItem(KEY)); } catch { /* start a new one */ } }
  if (!visit?.id || Date.now() - visit.at > IDLE) {
    visit = { id: uuid(), sent: [], source: sourceOf(), onPerfume: /^\/perfume\//.test(window.location.pathname) };
  }
  visit.at = Date.now();
  try { box?.setItem(KEY, JSON.stringify(visit)); } catch { /* counted for as long as this page is open */ }
  return visit;
}

/** The owner's own browsing is not a customer's: once an admin has signed in on a browser, it is not counted. */
export const markStaff = () => { try { store("localStorage")?.setItem(STAFF, "1"); } catch { /* storage unavailable */ } };
const skip = () => navigator.webdriver || store("localStorage")?.getItem(STAFF) === "1";

/** Marks a step of this visit, once. `productId` says which perfume was looked at or added. Never throws and never waits. */
export function reached(step, productId = null) {
  try {
    if (skip()) return;
    const v = current(), key = `${step}${productId || ""}`;
    if (v.sent.includes(key)) return;
    v.sent.push(key);
    store("sessionStorage")?.setItem(KEY, JSON.stringify(v));
    const body = JSON.stringify({ id: v.id, step, source: v.source, onPerfume: v.onPerfume, device: matchMedia("(max-width: 860px)").matches ? "phone" : "computer", productId: productId || undefined });
    if (!navigator.sendBeacon?.(`${API}/api/visits`, body)) fetch(`${API}/api/visits`, { method: "POST", body, keepalive: true }).catch(() => {});
  } catch { /* counting never gets in the way */ }
}
