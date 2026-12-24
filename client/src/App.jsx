import { lazy, Suspense, useEffect } from "react";
import { useAuth } from "./auth/AuthContext.jsx";
import { StoreProvider, useStore } from "./store/Store.jsx";
import { applySettings } from "./lib/storeSettings.js";
import { go, goToPage, plainClick, returnToPlace, useAddress } from "./lib/address.js";
import { markStaff, reached } from "./lib/visits.js";
import Maintenance from "./Maintenance.jsx";
import { Header, Announcement, MobileTabs, Footer } from "./components/Chrome.jsx";
import OrderStrip from "./components/OrderStrip.jsx";
import Home from "./pages/Home.jsx";
import Checkout from "./pages/Checkout.jsx";
import OrderPlaced from "./pages/OrderPlaced.jsx";
import PerfumePage from "./pages/Perfume.jsx";
import { SignIn, SignUp, Verify, Forgot } from "./pages/Auth.jsx";
import Account from "./pages/Account.jsx";
import Legal, { LEGAL_PAGES } from "./pages/Legal.jsx";
import ProductDialog from "./components/ProductDialog.jsx";
import BagDialog from "./components/BagDialog.jsx";
import ScentFinder from "./components/ScentFinder.jsx";
import Toast from "./components/Toast.jsx";
import { OfferPopupGate } from "./components/OfferPopup.jsx";

// Admin code is only downloaded when someone opens /#admin
const AdminPanel = lazy(() => import("./admin/AdminPanel.jsx"));

/** A perfume has a real address, /perfume/<slug> (lib/address.js). Every other page is a hash route. Anything else (#shop, #shop-attar, #notes, #about, #contact) is a place on the home page. */
const PAGES = ["checkout", "order", "signin", "signup", "verify", "forgot", "account", "orders", "saved", "points", "admin", ...Object.keys(LEGAL_PAGES)];
const pageOf = (hash) => { const h = hash.replace(/^#/, ""); return PAGES.includes(h) ? h : "home"; };
const TITLES = { home: "Pathan Perfumes | Perfume, attar and oud", checkout: "Checkout", order: "Order placed", signin: "Sign in", signup: "Create account",
  verify: "Enter your code", forgot: "Reset password", account: "Your account", orders: "Your orders", saved: "Saved perfumes", points: "Your points", ...LEGAL_PAGES };

export default function App() {
  const { hash, perfume, inWindow } = useAddress();
  const page = perfume && !inWindow ? "perfume" : pageOf(hash);
  const { user, checked, open } = useAuth();
  const maintenance = import.meta.env.VITE_MAINTENANCE_MODE === "true";
  const isAdmin = user?.role === "admin";
  useEffect(() => { if (isAdmin) markStaff(); }, [isAdmin]);

  // Only admins can stay on /#admin. While the store is hidden for maintenance, it is also the owner's way in.
  useEffect(() => {
    if (page !== "admin" || !checked || isAdmin) return;
    if (!user) open("signin", "#admin");
    else go(`/${window.location.search}`, { replace: true });
  }, [page, checked, isAdmin, user]); // eslint-disable-line react-hooks/exhaustive-deps

  if (page === "admin") {
    if (isAdmin) return <Suspense fallback={null}><AdminPanel user={user} /></Suspense>;
    return null; // still confirming the session, or on the way to sign in
  }
  if (maintenance && !["signin", "verify", "forgot"].includes(page)) return <Maintenance />;

  return (
    <StoreProvider inAdmin={false}>
      <Storefront page={page} hash={hash} perfume={perfume} maintenance={maintenance} />
    </StoreProvider>
  );
}

function Storefront({ page, hash, perfume, maintenance }) {
  const { settings, ready, bagOpen, finderOpen, productId } = useStore();

  useEffect(() => { applySettings(settings); return () => applySettings(null); }, [settings]);
  useEffect(() => { if (!maintenance) reached("visit"); }, [maintenance]);
  useEffect(() => {
    document.body.dataset.view = page;
    if (page === "perfume") return; // names itself, sets its own ground and keeps its scroll place on Back
    document.title = page === "home" ? TITLES.home : `${TITLES[page]} · Pathan Perfumes`;
    if (page !== "home") { document.body.classList.remove("dark"); window.scrollTo(0, 0); }
  }, [page]);
  // Links between perfumes' pages stay in the app.
  useEffect(() => {
    const on = (e) => {
      const a = e.target.closest?.('a[href^="/perfume/"]');
      if (!a || a.target || !plainClick(e)) return;
      e.preventDefault();
      goToPage(a.getAttribute("href"));
    };
    document.addEventListener("click", on);
    return () => document.removeEventListener("click", on);
  }, []);
  // A place on the home page (#shop, #notes, …): go there once it exists. #shop-<slug> and #shop?… are handled by the shop, which also sets those filters.
  useEffect(() => {
    if (page !== "home" || !hash || hash === "#" || hash.startsWith("#shop-") || hash.startsWith("#shop?")) return;
    const el = document.getElementById(hash.slice(1));
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  }, [page, hash, ready]);

  // Last, so it has the final word over the scrolling above.
  useEffect(() => { if (ready) requestAnimationFrame(returnToPlace); }, [page, ready, productId, bagOpen, finderOpen]);

  if (maintenance) {
    return <main className="auth-only">{page === "verify" ? <Verify /> : page === "forgot" ? <Forgot /> : <SignIn />}</main>;
  }

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => {
        // The hash is the router here, so move focus instead of letting "#main" replace the page.
        e.preventDefault();
        const m = document.getElementById("main");
        m?.focus({ preventScroll: true });
        m?.scrollIntoView();
      }}>Skip to content</a>
      <Announcement />
      <Header page={page} />
      <OrderStrip />
      <main id="main" tabIndex={-1} aria-busy={!ready}>
        {page === "home" && <Home hash={hash} />}
        {page === "perfume" && <PerfumePage slug={perfume.slug} size={perfume.size} />}
        {page === "checkout" && <Checkout />}
        {page === "order" && <OrderPlaced />}
        {page === "signin" && <SignIn />}
        {page === "signup" && <SignUp />}
        {page === "verify" && <Verify />}
        {page === "forgot" && <Forgot />}
        {["account", "orders", "saved", "points"].includes(page) && <Account back={`#${page}`} openTab={page === "account" ? "orders" : page} />}
        {LEGAL_PAGES[page] && <Legal page={page} />}
      </main>
      <Footer />
      <MobileTabs page={page} />
      <ProductDialog />
      <BagDialog />
      <ScentFinder />
      <Toast />
      <OfferPopupGate popup={settings.popup} ready={ready && page === "home"} blocked={bagOpen || finderOpen || Boolean(productId) || page !== "home"} />
    </>
  );
}
