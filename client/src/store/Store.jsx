import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext.jsx";
import { authFetch } from "../auth/session.js";
import { DEMO, bagCap, bagKey, toProduct } from "../lib/catalog.js";
import { DEFAULT_SETTINGS, cachedSettings, rememberSettings } from "../lib/storeSettings.js";

export const API = import.meta.env.VITE_API_URL || "";
const Store = createContext(null);
export const useStore = () => useContext(Store);

const load = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } };
const keep = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage unavailable */ } };
const UUID = /^[0-9a-f-]{36}$/i;

/** Every perfume once, in shop order (a perfume can sit in more than one section). */
const flatten = (sections) => {
  const seen = new Set();
  return sections.flatMap((s) => s.products).filter((p) => !seen.has(p.id) && seen.add(p.id));
};

export function StoreProvider({ inAdmin, children }) {
  const { user } = useAuth();

  // ---------- the shop, the hero slides and the owner's settings ----------
  const [sections, setSections] = useState([{ id: "demo", slug: "collection", name: "The collection", products: DEMO }]);
  const [demo, setDemo] = useState(true);
  const [heroSlides, setHeroSlides] = useState([]);
  const [settings, setSettings] = useState(cachedSettings);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (inAdmin) return; // reloads when the admin panel is closed, so the owner's edits show straight away
    const get = (path) => fetch(`${API}${path}`, { signal: AbortSignal.timeout?.(8000) }).then((r) => (r.ok ? r.json() : Promise.reject()));
    const shop = get("/api/sections").then((d) => {
      setSections(d.sections.map((s) => ({ id: s.id, slug: s.slug, name: s.name, products: s.products.map(toProduct) })));
      setDemo(false);
    }).catch(() => {});
    const hero = get("/api/hero").then((d) => setHeroSlides(Array.isArray(d.slides) ? d.slides : [])).catch(() => {});
    get("/api/settings").then((d) => {
      const s = { ...DEFAULT_SETTINGS, ...d, sections: { ...DEFAULT_SETTINGS.sections, ...d.sections }, checkout: { ...DEFAULT_SETTINGS.checkout, ...d.checkout } };
      setSettings(s); rememberSettings(s);
    }).catch(() => {});
    Promise.all([shop, hero]).then(() => setReady(true));
  }, [inAdmin]);

  const products = useMemo(() => flatten(sections), [sections]);
  const byId = useCallback((id) => products.find((p) => p.id === id), [products]);

  // ---------- toast ----------
  const [toastMsg, setToastMsg] = useState(null);
  const toast = useCallback((text, action) => setToastMsg({ text, action, at: Date.now() }), []);

  // ---------- bag ----------
  const [cart, setCart] = useState(() => { const c = load("pp_cart", []); return Array.isArray(c) ? c.filter((i) => i.variantId) : []; });
  const [extras, setExtras] = useState(() => ({ giftWrap: false, giftNote: "", delivery: "standard", ...load("pp_extras", {}) }));
  useEffect(() => keep("pp_cart", cart), [cart]);
  useEffect(() => keep("pp_extras", extras), [extras]);
  // An extra the owner has switched off since it was chosen falls away, so the price shown is always one the server will charge.
  useEffect(() => {
    if (!ready) return;
    setExtras((x) => ({ ...x, giftWrap: x.giftWrap && Boolean(settings.checkout?.giftWrap), delivery: x.delivery === "express" && !settings.checkout?.express ? "standard" : x.delivery }));
  }, [ready, settings.checkout]);

  const qtyOf = useCallback((key) => cart.find((i) => i.key === key)?.qty || 0, [cart]);
  /** Adds qty of size v. Returns false (and says why) when it can't. */
  const add = useCallback((p, v, qty = 1, { quiet = false } = {}) => {
    if (!v) return false;
    if (v.demo) { toast("The store is offline right now, so this cannot be ordered yet. Please try again shortly."); return false; }
    if (v.stock < 1) { toast(`Sorry, ${p.name} is sold out.`); return false; }
    const key = bagKey(v), cap = bagCap(v), have = qtyOf(key), can = Math.min(qty, cap - have);
    if (can <= 0) { toast(v.stock <= 10 ? `Only ${v.stock} of ${p.name} (${v.sizeMl} ml) in stock.` : "You can order up to 10 of one size."); return false; }
    setCart((c) => (c.some((i) => i.key === key)
      ? c.map((i) => (i.key === key ? { ...i, qty: i.qty + can, price: v.price, stock: v.stock } : i))
      : [...c, { key, variantId: v.id, productId: p.id, slug: p.slug, name: p.name, brand: p.brand, category: p.category, image: p.image, sizeMl: v.sizeMl, price: v.price, stock: v.stock, qty: can }]));
    if (!quiet) toast(`${p.name} added to your bag`, { label: "View bag", run: () => { setProductId(null); setBagOpen(true); } });
    return true;
  }, [qtyOf, toast]);
  const setQty = useCallback((key, qty) =>
    setCart((c) => (qty < 1 ? c.filter((i) => i.key !== key) : c.map((i) => (i.key === key ? { ...i, qty: Math.min(qty, bagCap({ stock: i.stock ?? 10 })) } : i)))), []);
  const clearBag = useCallback(() => { setCart([]); setExtras((x) => ({ ...x, giftWrap: false, giftNote: "" })); }, []);
  const count = cart.reduce((n, i) => n + i.qty, 0);

  // ---------- saved for later: in this browser for guests, on the account once signed in ----------
  const [saved, setSaved] = useState(() => { const s = load("pp_saved", []); return Array.isArray(s) ? s : []; });
  useEffect(() => keep("pp_saved", saved), [saved]);
  const signedIn = useRef(null);
  useEffect(() => {
    if (!user) { if (signedIn.current) setSaved([]); signedIn.current = null; return; } // signing out leaves nothing behind on a shared phone
    if (signedIn.current === user.id) return;
    signedIn.current = user.id;
    const guest = load("pp_saved", []).filter((id) => UUID.test(id));
    authFetch("/api/saved", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: guest }) })
      .then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setSaved(d.ids)).catch(() => {});
  }, [user]);
  const toggleSaved = useCallback((p) => {
    const on = !saved.includes(p.id);
    setSaved((s) => (on ? [p.id, ...s] : s.filter((x) => x !== p.id)));
    toast(on ? `${p.name} saved for later` : `${p.name} removed from saved`);
    if (user && UUID.test(p.id)) {
      authFetch(on ? "/api/saved" : `/api/saved/${p.id}`, on ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [p.id] }) } : { method: "DELETE" })
        .then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setSaved(d.ids))
        .catch(() => { setSaved((s) => (on ? s.filter((x) => x !== p.id) : [p.id, ...s])); toast("We couldn't save that change. Check your connection and try again."); });
    }
  }, [saved, user, toast]);

  // ---------- dialogs ----------
  const [productId, setProductId] = useState(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [placed, setPlaced] = useState(null); // the order just placed, for the thank-you page

  const value = {
    sections, products, byId, demo, heroSlides, settings, ready,
    cart, count, extras, setExtras, qtyOf, add, setQty, clearBag,
    saved, toggleSaved,
    productId, openProduct: setProductId, closeProduct: () => setProductId(null),
    bagOpen, openBag: () => { setProductId(null); setToastMsg(null); setBagOpen(true); }, closeBag: () => setBagOpen(false),
    toast, toastMsg, clearToast: () => setToastMsg(null),
    placed, setPlaced,
  };
  return <Store.Provider value={value}>{children}</Store.Provider>;
}

/**
 * The server's price for the bag: stock, coupon, delivery and gift wrapping. The browser only shows what it returns.
 * Errors with code COUPON clear the coupon; EXTRA_UNAVAILABLE means the owner switched an extra off mid-visit.
 */
export function useQuote({ cart, coupon, extras, enabled = true }) {
  const [state, setState] = useState({ quote: null, error: "", code: "" });
  const lines = cart.filter((i) => i.variantId).map((i) => ({ variantId: i.variantId, qty: i.qty }));
  const sig = JSON.stringify([lines, coupon, extras.delivery, extras.giftWrap]);
  useEffect(() => {
    if (!enabled || !lines.length) { setState({ quote: null, error: "", code: "" }); return; }
    let live = true;
    fetch(`${API}/api/orders/quote`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: lines, couponCode: coupon || undefined, delivery: extras.delivery, giftWrap: extras.giftWrap }),
    })
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || "Something went wrong"), { code: d.code }); return d; })
      .then((q) => live && setState({ quote: q, error: "", code: "" }))
      .catch((e) => live && setState({ quote: null, error: e.message === "Failed to fetch" ? "Cannot reach the server. Check your connection and try again." : e.message, code: e.code || "" }));
    return () => { live = false; };
  }, [enabled, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}
