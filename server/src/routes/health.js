import { Router } from "express";
import { pool } from "../config/db.js";

const router = Router();

/** Set by index.js once the tables have been checked at start: true, or false if updating them failed. */
export const health = { tables: null };

/** Does the database answer within 4 seconds? A monitor should hear "no", not wait for a connection that never comes. */
async function databaseAnswers() {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("too slow")), 4000); });
  const asked = pool.query("SELECT 1");
  asked.catch(() => {}); // it may still fail after we stopped waiting
  try { await Promise.race([asked, late]); return true; } catch { return false; } finally { clearTimeout(timer); }
}

// For an uptime monitor: 200 when the store can take orders, 503 when it cannot.
router.get("/hello", async (_req, res) => {
  const database = !pool ? "not configured" : (await databaseAnswers()) ? "connected" : "not connected";
  const tables = health.tables === false ? "update failed" : undefined;
  const ok = database === "connected" && !tables;
  res.status(ok ? 200 : 503).set("Cache-Control", "no-store").json({ message: "Hello from Pathan Perfumes", status: ok ? "ok" : "down", database, tables });
});

export default router;
