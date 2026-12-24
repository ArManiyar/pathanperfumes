/** How the storefront looks and moves, as set in the admin panel's "Store design" tab. */
export const DEFAULT_SETTINGS = {
  motion: "full", // "full" | "gentle" | "off"
  hover: true,
  sections: { trust: true, notes: true, house: true, newsletter: true },
  popup: null,
  announce: null,
  checkout: { standard: { fee: 99, freeOver: 999, days: "3–5 working days" }, express: null, giftWrap: null },
  points: null, // loyalty points, once the owner switches them on: { earn, share }
  sale: null,
  business: null,
  legalReady: false,
  phoneSignup: false, // the server says whether a code can reach a phone; email until it does
};

const KEY = "pp_design";

/** The last settings this browser saw, so a returning visitor does not see sections appear and vanish while the page loads. */
export function cachedSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === "object") return { ...DEFAULT_SETTINGS, ...s, sections: { ...DEFAULT_SETTINGS.sections, ...s.sections }, popup: null, announce: null, sale: null, checkout: DEFAULT_SETTINGS.checkout };
  } catch { /* storage unavailable */ }
  return DEFAULT_SETTINGS;
}

export function rememberSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify({ motion: s.motion, hover: s.hover, sections: s.sections, points: s.points })); } catch { /* storage unavailable */ }
}

/** The stylesheet reads these two attributes. Leaving the store (the admin panel) removes them. */
export function applySettings(s) {
  const root = document.documentElement;
  if (!s) { delete root.dataset.motion; delete root.dataset.hover; return; }
  root.dataset.motion = s.motion;
  root.dataset.hover = s.hover ? "on" : "off";
}

const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
/** "full", "gentle" or "off": what the owner chose, lowered to "gentle" when the visitor's device asks for less motion. */
export function motionLevel() {
  const m = document.documentElement.dataset.motion || "full";
  return m === "full" && reduced() ? "gentle" : m;
}
