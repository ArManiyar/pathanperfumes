import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Header from "./components/Header.jsx";
import { Hero, Notes, TrustStrip, Shop, House, Newsletter, Footer } from "./components/Sections.jsx";
import AuthModal from "./auth/AuthModal.jsx";
import CartDrawer from "./cart/CartDrawer.jsx";
import { BagContext, bagCap, bagKey } from "./cart/BagContext.js";
import { useAuth } from "./auth/AuthContext.jsx";

// Admin code is only downloaded when someone opens /#admin
const AdminPanel = lazy(() => import("./admin/AdminPanel.jsx"));
import { DUMMY_PRODUCTS } from "./data/dummy.js";
import Maintenance from "./Maintenance";
import { imgUrl } from "./lib/media.js";
import { OfferPopupGate } from "./components/OfferPopup.jsx";
import { useReveal } from "./components/motion.js";
import { DEFAULT_SETTINGS, applySettings, cachedSettings, rememberSettings } from "./lib/storeSettings.js";

const API = import.meta.env.VITE_API_URL || "";
const CART_KEY = "pp_cart";
const readCart = () => { try { const c = JSON.parse(localStorage.getItem(CART_KEY)); return Array.isArray(c) ? c : []; } catch { return []; } };

// Turn an API product into the shape the cards expect.
// A perfume with an uploaded photo shows it. Until one is uploaded, an illustrated bottle stands in (matched by slug, else reused by position).
const fromApi = (p, i) => {
  const base = DUMMY_PRODUCTS.find((d) => d.slug === p.slug) || DUMMY_PRODUCTS[i % DUMMY_PRODUCTS.length];
  const prices = (p.variants || []).map((v) => v.price);
  return {
    id: p.id, slug: p.slug, name: p.name, variants: p.variants || [], brand: p.brand || p.category || base.brand, category: p.category || "",
    image: imgUrl(p.image),
    price: prices.length ? Math.min(...prices) : base.price,
    art: base.art, description: p.description || "", notes: [p.notes?.top, p.notes?.heart, p.notes?.base].filter(Boolean).join(", "),
  };
};

// Shown only while the API cannot be reached (for example on a design preview with no server).
const DEMO_SECTIONS = [{ id: "demo", slug: "best-sellers", name: "Best Sellers", products: DUMMY_PRODUCTS }];

export default function App() {
  const [sections, setSections] = useState(DEMO_SECTIONS);
  const [heroSlides, setHeroSlides] = useState([]);
  const [ready, setReady] = useState(false); // until the shop has answered, the stand-in names and prices stay hidden
  const [cart, setCart] = useState(readCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [design, setDesign] = useState(cachedSettings); // motion, hover, which sections show, and the offer popup
  useEffect(() => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage unavailable */ } }, [cart]);
  const { user, checked, open: openAuth, panel } = useAuth();
  const [route, setRoute] = useState(window.location.hash);
  useEffect(() => {
    const onHash = () => setRoute(window.location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const maintenance = import.meta.env.VITE_MAINTENANCE_MODE === "true";
  // /#orders (the link in order emails) opens My orders once the saved session is confirmed, or sign-in without one.
  useEffect(() => {
    if (route !== "#orders" || !checked) return;
    openAuth("orders");
    history.replaceState(null, "", window.location.pathname + window.location.search);
    setRoute("");
  }, [route, checked]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load the sections and their perfumes. Runs again when the admin panel is closed, so edits show up straight away.
  const inAdmin = route === "#admin";
  const isAdmin = user?.role === "admin";
  // Only admins can stay on /#admin; everyone else lands on the store. The API checks the role again on every admin request.
  useEffect(() => {
    if (!inAdmin) return;
    if (isAdmin) window.scrollTo(0, 0);
    else if (checked && !user && maintenance) openAuth("signin"); // the store is hidden, so this is the only way for the owner to sign in
    else if (checked) { window.history.replaceState(null, "", window.location.pathname + window.location.search); setRoute(""); }
  }, [inAdmin, isAdmin, checked, user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (inAdmin) return;
    const get = (path) => fetch(`${API}${path}`, { signal: AbortSignal.timeout?.(8000) });
    const shop = get("/api/sections")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        let n = 0;
        setSections(d.sections.map((s) => ({ ...s, products: s.products.map((p) => fromApi(p, n++)) })));
      })
      .catch(() => {}); // API offline: keep the demo products
    const hero = get("/api/hero")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setHeroSlides(Array.isArray(d.slides) ? d.slides : []))
      .catch(() => {}); // API offline: no slides, so the perfumes are shown
    get("/api/settings")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { const s = { ...DEFAULT_SETTINGS, ...d, sections: { ...DEFAULT_SETTINGS.sections, ...d.sections } }; setDesign(s); rememberSettings(s); })
      .catch(() => {}); // API offline: keep the last settings this browser saw
    Promise.all([shop, hero]).then(() => setReady(true));
  }, [inAdmin]);

  // Links in emails point at one collection (/#shop-attar). It only exists once the shop has answered, so go to it then.
  useEffect(() => {
    if (ready && /^#shop-[\w-]+$/.test(window.location.hash)) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [ready]);

  // The admin panel keeps its own calm look, so the store's motion and hover settings apply only on the store.
  useEffect(() => { applySettings(inAdmin ? null : design); }, [inAdmin, design]);
  // Look again for pieces to reveal whenever different perfumes or sections are on the page.
  const shelfKey = sections.map((s) => `${s.id}:${s.products.map((p) => p.id).join(",")}`).join("|");
  useReveal(inAdmin || !ready ? "" : `${shelfKey}#${design.motion}#${Object.values(design.sections).join()}`);

  // v is the chosen size from the API; null only for the offline demo products (they can be viewed in the cart but not ordered).
  const addToCart = (p, v) => {
    const key = bagKey(p, v);
    const cap = bagCap(v);
    setCart((c) => c.some((i) => i.key === key)
      ? c.map((i) => (i.key === key ? { ...i, qty: Math.min(i.qty + 1, cap) } : i))
      : [...c, { key, variantId: v?.id || null, productId: p.id, name: p.name, brand: p.brand, sizeMl: v?.sizeMl || null,
                 price: v ? v.price : p.price, stock: v ? v.stock : null, qty: 1, art: p.art, image: p.image, category: p.category || "" }]);
  };
  const cartCount = cart.reduce((n, i) => n + i.qty, 0);
  const setQty = useCallback((key, qty) =>
    setCart((c) => (qty < 1 ? c.filter((i) => i.key !== key) : c.map((i) => (i.key === key ? { ...i, qty: Math.min(qty, i.stock ?? 10, 10) } : i)))), []);
  const bag = useMemo(() => ({ qtyOf: (key) => cart.find((i) => i.key === key)?.qty || 0, setQty }), [cart, setQty]);

  if (inAdmin) {
    if (isAdmin) return <Suspense fallback={null}><AdminPanel user={user} /></Suspense>;
    if (maintenance && checked && !user) return <><Maintenance /><AuthModal /></>;
    return null; // still confirming the session, or about to go back to the store (see the effect above)
  }

  if (maintenance) {
    return <Maintenance />;
  }

    return (
      <BagContext.Provider value={bag}>
        <Header cartCount={cartCount} onCart={() => setCartOpen(true)} shown={design.sections} />
        <main aria-busy={!ready}>
          <Hero slides={heroSlides} sections={sections} onAdd={addToCart} />
          {design.sections.trust && <TrustStrip />}
          <Shop sections={sections} onAdd={addToCart} />
          {design.sections.notes && <Notes />}
          {design.sections.house && <House />}
          {design.sections.newsletter && <Newsletter />}
        </main>
        <Footer shown={design.sections} />
        <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} setCart={setCart} />
        <AuthModal />
        <OfferPopupGate popup={design.popup} ready={ready} blocked={cartOpen || Boolean(panel)} />
      </BagContext.Provider>
    );
}
