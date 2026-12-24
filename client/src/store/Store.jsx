import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext.jsx";
import { authFetch } from "../auth/session.js";
import { DEMO, bagCap, bagKey, toProduct } from "../lib/catalog.js";
import { DEFAULT_SETTINGS, cachedSettings, rememberSettings } from "../lib/storeSettings.js";
import { address, go, goToPage, note, openOver, perfumePath, underneath, useAddress } from "../lib/address.js";
import { reached } from "../lib/visits.js";
import { dropIntoBag } from "../lib/motion.js";

export const API = import.meta.env.VITE_API_URL || "";
const Store = createContext(null);
export const useStore = () => useContext(Store);

const load = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } };
const keep = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage unavailable */ } };
const UUID = /^[0-9a-f-]{36}$/i;

/** The link a customer shares: the perfume's own page, whose preview carries its photo, name and price. */
export const shareUrl = (p, sizeMl) => window.location.origin + perfumePath(p, sizeMl);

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
  /** Adds qty of size v. Returns false (and says why) when it can't. `from` is the button pressed: a drop falls from it into the bag. */
  const add = useCallback((p, v, qty = 1, { quiet = false, from = null } = {}) => {
    if (!v) return false;
    if (v.demo) { toast("The store is offline right now, so this cannot be ordered yet. Please try again shortly."); return false; }
    if (v.stock < 1) { toast(`Sorry, ${p.name} is sold out.`); return false; }
    const key = bagKey(v), cap = bagCap(v), have = qtyOf(key), can = Math.min(qty, cap - have);
    if (can <= 0) { toast(v.stock <= 10 ? `Only ${v.stock} of ${p.name} (${v.sizeMl} ml) in stock.` : "You can order up to 10 of one size."); return false; }
    dropIntoBag(from);
    setCart((c) => (c.some((i) => i.key === key)
      ? c.map((i) => (i.key === key ? { ...i, qty: i.qty + can, price: v.price, stock: v.stock } : i))
      : [...c, { key, variantId: v.id, productId: p.id, slug: p.slug, name: p.name, brand: p.brand, category: p.category, image: p.image, sizeMl: v.sizeMl, price: v.price, stock: v.stock, qty: can }]));
    reached("bag", p.id);
    if (!quiet) toast(`${p.name} added to your bag`, { label: "View bag", run: () => openBagRef.current() });
    return true;
  }, [qtyOf, toast]);
  const setQty = useCallback((key, qty) =>
    setCart((c) => (qty < 1 ? c.filter((i) => i.key !== key) : c.map((i) => (i.key === key ? { ...i, qty: Math.min(qty, bagCap({ stock: i.stock ?? 10 })) } : i)))), []);
  /** Puts back a line removed a moment ago, in its old place (the bag's Undo). */
  const restoreLine = useCallback((item, at) => setCart((c) => (c.some((i) => i.key === item.key) ? c : [...c.slice(0, at), item, ...c.slice(at)])), []);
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
    toast(on ? `${p.name} saved for later` : `${p.name} removed from saved`, on ? { label: "See saved", run: () => { window.location.hash = "shop-saved"; } } : undefined);
    if (user && UUID.test(p.id)) {
      authFetch(on ? "/api/saved" : `/api/saved/${p.id}`, on ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [p.id] }) } : { method: "DELETE" })
        .then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setSaved(d.ids))
        .catch(() => { setSaved((s) => (on ? s.filter((x) => x !== p.id) : [p.id, ...s])); toast("We couldn't save that change. Check your connection and try again."); });
    }
  }, [saved, user, toast]);

  // ---------- dialogs ----------
  // Opened from the home page, a perfume shows in a window over it at the perfume's own address (lib/address.js), so Back closes it.
  // On a perfume's page another perfume opens its page. Elsewhere (your account, saved perfumes) the window is plain state.
  const at = useAddress();
  const [localId, setLocalId] = useState(null);
  const productId = at.inWindow ? products.find((p) => p.slug === at.perfume.slug)?.id || null : localId;

  const openProduct = useCallback((id) => {
    const p = byId(id); if (!p) return;
    const view = document.body.dataset.view;
    if (view === "home" && p.slug) openOver({ ppPerfume: true }, perfumePath(p));
    else if (view === "perfume" && p.slug) goToPage(perfumePath(p));
    else setLocalId(id);
  }, [byId]);
  /** `stay`: the caller is going somewhere itself, so the address is left to it. */
  const closeProduct = useCallback(({ stay = false } = {}) => {
    setLocalId(null);
    if (!stay && address().inWindow) history.back(); // step back to where the visitor was on the shelf
  }, []);
  /** The size picked in the open perfume, kept in the address without adding a Back step. */
  const keepSize = useCallback((p, sizeMl) => { if (address().perfume?.slug === p.slug) note(perfumePath(p, sizeMl)); }, []);
  // The scent finder is a history step like the bag, so Back closes it. Choosing a perfume in it puts the perfume in its place.
  const [finderOpen, setFinderOpen] = useState(false);
  const openFinder = useCallback(() => {
    setToastMsg(null);
    if (history.state?.ppBag) { history.replaceState({ ppFinder: true }, ""); setBagOpen(false); } // from the empty bag: the finder takes its place
    else if (!history.state?.ppFinder) openOver({ ppFinder: true });
    setFinderOpen(true);
  }, []);
  const closeFinder = useCallback(() => { if (history.state?.ppFinder) history.back(); else setFinderOpen(false); }, []);
  /** Opens a perfume from the scent finder or a bag line, in that sheet's place (at the bag's size, when given). */
  const finderPick = useCallback((id, sizeMl = null) => {
    const p = byId(id); if (!p) return;
    setFinderOpen(false); setBagOpen(false);
    const view = document.body.dataset.view;
    if ((history.state?.ppFinder || history.state?.ppBag) && p.slug && view === "home") go(perfumePath(p, sizeMl), { replace: true, state: { ppPerfume: true } });
    else if (p.slug && view === "perfume") goToPage(perfumePath(p, sizeMl));
    else openProduct(id);
  }, [byId, openProduct]);
  useEffect(() => {
    const on = () => { if (!history.state?.ppFinder) setFinderOpen(false); };
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);

  // The bag is a step in the browser's history too, so the phone's Back gesture closes it instead of moving the page behind.
  const [bagOpen, setBagOpen] = useState(false);
  const openBag = useCallback(() => {
    setToastMsg(null);
    if (history.state?.ppFinder) {
      // From the scent finder: the bag takes its place, so Back still goes to where the visitor was before either.
      history.replaceState({ ppBag: true }, "");
      setFinderOpen(false);
    } else if (address().inWindow) {
      // From a perfume opened here: the bag takes its window's place, so Back goes to where the visitor was before either.
      go(underneath(), { replace: true, state: { ppBag: true } });
    } else {
      setLocalId(null);
      if (!history.state?.ppBag) openOver({ ppBag: true });
    }
    setBagOpen(true);
  }, []);
  const openBagRef = useRef(openBag);
  openBagRef.current = openBag;
  const closeBag = useCallback(() => { if (history.state?.ppBag) history.back(); else setBagOpen(false); }, []);
  /** Leaves the bag for another place (#checkout, #shop) in one step, rather than a Back and a new page racing each other. */
  const leaveBag = useCallback((hash) => {
    setBagOpen(false);
    if (history.state?.ppBag) window.location.replace(hash); else window.location.hash = hash;
  }, []);
  useEffect(() => {
    const on = () => { if (!history.state?.ppBag) setBagOpen(false); };
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);

  // A message belongs to the page it was said on: moving to another page clears it.
  useEffect(() => {
    const on = () => setToastMsg(null);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  // The order just placed, for the thank-you page. Kept for this tab only, so a refresh does not lose the order number.
  // Only the order's own facts are saved; the name, address, email and card message stay in memory, off a phone others may pick up.
  const [placed, setPlacedState] = useState(() => { try { return JSON.parse(sessionStorage.getItem("pp_placed")); } catch { return null; } });
  const setPlaced = useCallback((o) => {
    setPlacedState(o);
    try {
      if (o) {
        const { orderNo, total, paid, status, delivery, giftWrap, points } = o;
        sessionStorage.setItem("pp_placed", JSON.stringify({ orderNo, total, paid, status, delivery, giftWrap, points }));
      }
      else sessionStorage.removeItem("pp_placed");
    } catch { /* storage unavailable */ }
  }, []);

  const value = {
    sections, products, byId, demo, heroSlides, settings, ready,
    cart, count, extras, setExtras, qtyOf, add, setQty, restoreLine, clearBag,
    saved, toggleSaved,
    productId, routeSize: at.inWindow ? at.perfume.size : null, openProduct, closeProduct, keepSize,
    bagOpen, openBag, closeBag, leaveBag,
    finderOpen, openFinder, closeFinder, finderPick,
    toast, toastMsg, clearToast: () => setToastMsg(null),
    placed, setPlaced,
  };
  return <Store.Provider value={value}>{children}</Store.Provider>;
}

/**
 * The server's price for the bag: stock, coupon, delivery, gift wrapping and, for a signed-in customer, their points. The browser only
 * shows what it returns. Errors with code COUPON clear the coupon; EXTRA_UNAVAILABLE means the owner switched an extra off mid-visit.
 * Changing `again` asks once more, when something the price depends on changed on the server.
 */
export function useQuote({ cart, coupon, extras, usePoints = false, again = 0, enabled = true }) {
  const { user } = useAuth();
  const [state, setState] = useState({ quote: null, error: "", code: "" });
  const lines = cart.filter((i) => i.variantId).map((i) => ({ variantId: i.variantId, qty: i.qty }));
  const sig = JSON.stringify([lines, coupon, extras.delivery, extras.giftWrap, usePoints, again, user?.id]);
  useEffect(() => {
    if (!enabled || !lines.length) { setState({ quote: null, error: "", code: "" }); return; }
    let live = true;
    authFetch("/api/orders/quote", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: lines, couponCode: coupon || undefined, delivery: extras.delivery, giftWrap: extras.giftWrap, usePoints }),
    })
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || "We couldn't work out your total just now. Your bag is safe; please try again in a moment."), { code: d.code }); return d; })
      .then((q) => live && setState({ quote: q, error: "", code: "" }))
      .catch((e) => live && setState({ quote: null, error: ["Failed to fetch", "Load failed"].includes(e.message) ? "Cannot reach the server. Check your connection and try again." : e.message, code: e.code || "" }));
    return () => { live = false; };
  }, [enabled, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}
