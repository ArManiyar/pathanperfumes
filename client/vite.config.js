import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Two facts written into the built index.html for whatever serves it (public/perfume.php, or the Express server): where the API is,
 * and whether the store is closed for maintenance, when perfume pages must not be offered to search engines.
 */
const siteFacts = () => {
  let env = {};
  return {
    name: "site-facts",
    configResolved: (c) => { env = c.env; },
    transformIndexHtml: () => [
      { tag: "meta", attrs: { name: "pp-api", content: env.VITE_API_URL || "" }, injectTo: "head" },
      { tag: "meta", attrs: { name: "pp-closed", content: String(env.VITE_MAINTENANCE_MODE === "true") }, injectTo: "head" },
    ],
  };
};

export default defineConfig({
  plugins: [react(), siteFacts()],
  // Only the admin's photo worker uses this, so Vite would find it on the first upload and reload the page, losing the form.
  optimizeDeps: { include: ["onnxruntime-web/wasm"] },
  server: {
    port: 3000,
    // In development, forward /api calls (and older shared links, /p/<slug>) to the Express server
    proxy: { "/api": process.env.API_PROXY || "http://localhost:5001", "/p/": process.env.API_PROXY || "http://localhost:5001" },
  },
});
