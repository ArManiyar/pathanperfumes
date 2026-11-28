import { Router } from "express";
import { pool } from "../config/db.js";

const router = Router();

router.get("/hello", async (req, res) => {
  let database = "not configured";
  if (pool) {
    try { await pool.query("SELECT 1"); database = "connected"; } catch { database = "not connected"; }
  }
  res.json({ message: "Hello from Pathan Perfumes", status: "ok", database });
});

export default router;
