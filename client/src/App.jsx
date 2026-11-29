import { useEffect, useState } from "react";
import Header from "./components/Header.jsx";
import { Hero, TrustStrip, BestSellers, Story, Newsletter, Footer } from "./components/Sections.jsx";
import AuthModal from "./auth/AuthModal.jsx";
import { DUMMY_PRODUCTS, FREE_SHIPPING_MIN } from "./data/dummy.js";
import Maintenance from "./Maintenance";

const API = import.meta.env.VITE_API_URL || "";

// Turn an API product into the shape the cards expect.
// Bottle art is dummy until real photos exist: match by slug, else reuse by position.
const fromApi = (p, i) => {
  const base = DUMMY_PRODUCTS.find((d) => d.slug === p.slug) || DUMMY_PRODUCTS[i % DUMMY_PRODUCTS.length];
  const prices = (p.variants || []).map((v) => v.price);
  const [w1, w2 = ""] = p.name.toUpperCase().split(" ");
  return {
    id: p.id, slug: p.slug, name: p.name, brand: p.brand || p.category || base.brand,
    rating: base.rating, reviews: base.reviews,
    price: prices.length ? Math.min(...prices) : base.price,
    art: { ...base.art, label: [(p.brand || base.brand).toUpperCase().slice(0, 12), w1, w2] },
  };
};

export default function App() {
  const [products, setProducts] = useState(DUMMY_PRODUCTS);
  const [cart, setCart] = useState([]);
  const maintenance = import.meta.env.VITE_MAINTENANCE_MODE === "true";

  useEffect(() => {
    fetch(`${API}/api/products?limit=4`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => d.items?.length && setProducts(d.items.map(fromApi)))
      .catch(() => {}); // API offline: keep dummy products
  }, []);

  const addToCart = (p) => setCart((c) => [...c, p]);

  if (maintenance) {
    return <Maintenance />;
  }

  return (
    <>
      <Header cartCount={cart.length} shippingMin={FREE_SHIPPING_MIN} />
      <main>
        <Hero />
        <TrustStrip />
        <BestSellers products={products} onAdd={addToCart} />
        <Story />
        <Newsletter />
      </main>
      <Footer />
      <AuthModal />
    </>
  );
}
