import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    // In development, forward /api calls (and shared perfume links, /p/<slug>) to the Express server
    proxy: { "/api": process.env.API_PROXY || "http://localhost:5001", "/p/": process.env.API_PROXY || "http://localhost:5001" },
  },
});
