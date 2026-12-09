import { lazy, Suspense, useEffect, useState } from "react";
import Header from "./components/Header.jsx";
import { Hero, Notes, TrustStrip, Shop, House, Newsletter, Footer } from "./components/Sections.jsx";
import AuthModal from "./auth/AuthModal.jsx";
import CartDrawer from "./cart/CartDrawer.jsx";
import { useAuth } from "./auth/AuthContext.jsx";

// Admin code is only downloaded when someone opens /#admin
const AdminPanel = lazy(() => import("./admin/AdminPanel.jsx"));
import { DUMMY_PRODUCTS, FREE_SHIPPING_MIN } from "./data/dummy.js";
import Maintenance from "./Maintenance";
import Intro from "./components/Intro.jsx";
import { imgUrl } from "./lib/media.js";

const API = import.meta.env.VITE_API_URL || "";
const CART_KEY = "pp_cart";
const readCart = () => { try { const c = JSON.parse(localStorage.getItem(CART_KEY)); return Array.isArray(c) ? c : []; } catch { return []; } };

// Turn an API product into the shape the cards expect.
// A perfume with an uploaded photo shows it. Until one is uploaded, a drawn bottle stands in (matched by slug, else reused by position).
const fromApi = (p, i) => {
  const base = DUMMY_PRODUCTS.find((d) => d.slug === p.slug) || DUMMY_PRODUCTS[i % DUMMY_PRODUCTS.length];
  const prices = (p.variants || []).map((v) => v.price);
  const [w1, w2 = ""] = p.name.toUpperCase().split(" ");
  return {
    id: p.id, slug: p.slug, name: p.name, variants: p.variants || [], brand: p.brand || p.category || base.brand,
    image: imgUrl(p.image), // no rating/reviews: the store has no review system yet, so none are shown for real perfumes
    price: prices.length ? Math.min(...prices) : base.price,
    art: { ...base.art, label: [(p.brand || base.brand).toUpperCase().slice(0, 12), w1, w2] },
  };
};

// Shown only while the API cannot be reached (for example on a design preview with no server).
const DEMO_SECTIONS = [{ id: "demo", slug: "best-sellers", name: "Best Sellers", products: DUMMY_PRODUCTS }];

export default function App() {
  const [sections, setSections] = useState(DEMO_SECTIONS);
  const [heroSlides, setHeroSlides] = useState([]);
  const [cart, setCart] = useState(readCart);
  const [cartOpen, setCartOpen] = useState(false);
  useEffect(() => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage unavailable */ } }, [cart]);
  const { user, open: openAuth } = useAuth();
  const [route, setRoute] = useState(window.location.hash);
  useEffect(() => {
    const onHash = () => setRoute(window.location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const maintenance = import.meta.env.VITE_MAINTENANCE_MODE === "true";

  // Load the sections and their perfumes. Runs again when the admin panel is closed, so edits show up straight away.
  const inAdmin = route === "#admin";
  useEffect(() => {
    if (inAdmin) return;
    fetch(`${API}/api/sections`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        let n = 0;
        setSections(d.sections.map((s) => ({ ...s, products: s.products.map((p) => fromApi(p, n++)) })));
      })
      .catch(() => {}); // API offline: keep the demo products
    fetch(`${API}/api/hero`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setHeroSlides(Array.isArray(d.slides) ? d.slides : []))
      .catch(() => {}); // API offline: the default banner stays
  }, [inAdmin]);

  // v is the chosen size from the API; null only for the offline demo products (they can be viewed in the cart but not ordered).
  const addToCart = (p, v) => {
    const key = v ? v.id : `demo:${p.id}`;
    const cap = Math.min(v ? v.stock : 10, 10);
    setCart((c) => c.some((i) => i.key === key)
      ? c.map((i) => (i.key === key ? { ...i, qty: Math.min(i.qty + 1, cap) } : i))
      : [...c, { key, variantId: v?.id || null, productId: p.id, name: p.name, brand: p.brand, sizeMl: v?.sizeMl || null,
                 price: v ? v.price : p.price, stock: v ? v.stock : null, qty: 1, art: p.art, image: p.image }]);
  };
  const cartCount = cart.reduce((n, i) => n + i.qty, 0);

  if (route === "#admin") {
    if (user?.role === "admin") return <Suspense fallback={null}><AdminPanel user={user} /></Suspense>;
    return (
      <main className="wrap" style={{ padding: "80px 0", textAlign: "center" }}>
        <h1>Store admin</h1>
        <p style={{ margin: "12px 0 24px" }}>{user ? "This account is not an admin." : "Sign in with an admin account to continue."}</p>
        {!user && <button className="btn btn-dark" onClick={() => openAuth("signin")}>Sign in</button>} <a className="btn btn-outline" href="#">Back to store</a>
        <AuthModal />
      </main>
    );
  }

  if (maintenance) {
    return <Maintenance />;
  }

    return (
      <>
        <Intro />
        <Header cartCount={cartCount} shippingMin={FREE_SHIPPING_MIN} onCart={() => setCartOpen(true)} />
        <main>
          <Hero slides={heroSlides} featured={sections[0]?.products[0]?.price} />
          <TrustStrip />
          <Notes />
          <Shop sections={sections} onAdd={addToCart} />
          <House />
          <Newsletter />
        </main>
        <Footer />
        <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} setCart={setCart} />
        <AuthModal />
      </>
    );
}
