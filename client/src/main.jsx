import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { AuthProvider } from "./auth/AuthContext.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);

// The brand splash in index.html stays until its mark has drawn, the first frame of the store has painted and the fonts are in;
// then it fades and the page's own entrance animations start underneath it.
const splash = document.getElementById("splash");
if (splash) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const painted = new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const ready = Promise.all([wait(reduced ? 400 : 1700), painted, document.fonts?.ready]);
  Promise.race([ready, wait(5000)]).then(() => {
    document.documentElement.classList.remove("is-splash");
    splash.classList.add("is-out");
    splash.addEventListener("transitionend", () => splash.remove(), { once: true });
    setTimeout(() => splash.remove(), 1000); // in case transitionend never fires
  });
}
