import "dotenv/config";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { connectDB, closeDB, pool } from "./config/db.js";
import { runMigrations } from "./db/runMigrations.js";
import { errorHandler } from "./utils/errors.js";
import healthRoutes, { health } from "./routes/health.js";
import authRoutes from "./routes/auth.js";
import productRoutes from "./routes/products.js";
import adminRoutes from "./routes/admin.js";
import orderRoutes from "./routes/orders.js";
import sectionRoutes from "./routes/sections.js";
import mediaRoutes from "./routes/media.js";
import heroRoutes from "./routes/hero.js";
import subscribeRoutes from "./routes/subscribe.js";
import settingsRoutes from "./routes/settings.js";
import paymentRoutes from "./routes/payments.js";
import pincodeRoutes from "./routes/pincode.js";
import savedRoutes from "./routes/saved.js";
import reviewRoutes from "./routes/reviews.js";
import shareRoutes from "./routes/share.js";
import { sweepExpired } from "./services/paymentService.js";
import { retryAlerts } from "./services/ownerAlert.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

if (!process.env.JWT_SECRET) {
  console.warn("JWT_SECRET is not set. Login will not work until you set it in .env");
}

app.set("trust proxy", 1);
app.use(
  helmet({
    // Razorpay Checkout loads its script and opens frames/popups (cards, netbanking, UPI) from its own domains.
    contentSecurityPolicy: {
      directives: {
        // wasm-unsafe-eval: the admin panel's background tool (client/src/admin/backdrop.worker.js) is WebAssembly.
        "script-src": ["'self'", "'wasm-unsafe-eval'", "https://checkout.razorpay.com"],
        "frame-src": ["'self'", "https://api.razorpay.com", "https://checkout.razorpay.com"],
        "connect-src": ["'self'", "https://api.razorpay.com", "https://lumberjack.razorpay.com"],
      },
    },
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  })
);
app.use(
  cors({
    origin: (process.env.CORS_ORIGIN || "http://localhost:3000").split(",").map((s) => s.trim()),
    credentials: true, // the refresh token travels in a cookie
  })
);
// Before express.json(): the Razorpay webhook needs the raw body to check its signature.
app.use("/api/payments", paymentRoutes);
app.use(express.json({ limit: "1mb" }));

app.use("/api", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/sections", sectionRoutes);
app.use("/api/media", mediaRoutes);
app.use("/api/hero", heroRoutes);
app.use("/api/subscribe", subscribeRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/pincode", pincodeRoutes);
app.use("/api/saved", savedRoutes);
app.use("/api/reviews", reviewRoutes);

// Shared perfume links (/p/<slug>): a preview page for link robots, a redirect into the store for people.
app.use("/p", shareRoutes);

// Optionally serve the built React app (single-deployment mode)
if (process.env.SERVE_CLIENT === "true") {
  const dist = path.resolve(__dirname, "../../client/dist");
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, "index.html")));
  }
}

app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

app.use(errorHandler);

const PORT = process.env.PORT || 5001;
const DB_RETRY_MS = 30_000;

/** Connect, update the tables, then start the payment sweep. Returns false if the database can't be reached. */
async function startDatabase() {
  if (!(await connectDB())) return false;
  // Create/update tables on every start (no-op when already up to date).
  // Set AUTO_MIGRATE=false to turn this off.
  if (process.env.AUTO_MIGRATE !== "false") {
    try {
      await runMigrations();
      health.tables = true;
    } catch (err) {
      health.tables = false; // GET /api/hello then answers 503, so a monitor notices
      console.error("Auto-migration failed:", err.message);
    }
  }
  // Release online orders that were never paid (their stock is held meanwhile).
  // Then tell the owner about any order whose alert could not be sent at the time.
  const sweep = () => sweepExpired().catch((err) => console.error("Payment sweep failed:", err.message))
    .then(retryAlerts).catch((err) => console.error("Order alert sweep failed:", err.message));
  setInterval(sweep, 5 * 60_000).unref();
  sweep();
  return true;
}

/** The database was down at start: keep trying until it answers, so no restart is needed. */
function retryDatabase() {
  setTimeout(async () => {
    if (!(await startDatabase())) retryDatabase();
  }, DB_RETRY_MS).unref();
}

async function boot() {
  const ready = await startDatabase();
  const server = app.listen(PORT, () => console.log(`API running on port ${PORT}`));
  if (!ready && pool) retryDatabase(); // no pool = DATABASE_URL is not set, so there is nothing to retry
  const shutdown = () => server.close(async () => { await closeDB(); process.exit(0); });
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

boot();
