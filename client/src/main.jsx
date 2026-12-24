import { introDone } from "./intro.js"; // first, so the intro can be skipped before the store renders
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import Broken from "./components/Broken.jsx";
import { AuthProvider } from "./auth/AuthContext.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Broken>
      <AuthProvider>
        <App />
      </AuthProvider>
    </Broken>
  </React.StrictMode>
);

// The splash in index.html stays until the logo intro is over, the first frame of the store has painted and the fonts are in;
// then it fades and the page's own entrance animations start underneath it.
const splash = document.getElementById("splash");
if (splash) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const painted = new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  introDone.then(() => Promise.race([Promise.all([painted, document.fonts?.ready]), wait(3000)])).then(() => {
    document.documentElement.classList.remove("is-splash");
    splash.classList.add("is-out");
    splash.addEventListener("transitionend", (e) => { if (e.target === splash) splash.remove(); });
    setTimeout(() => splash.remove(), 1000); // in case transitionend never fires
  });
}
