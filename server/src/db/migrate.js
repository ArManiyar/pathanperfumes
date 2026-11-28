import "dotenv/config";
import { pool, closeDB } from "../config/db.js";
import { runMigrations } from "./runMigrations.js";

if (!pool) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

try {
  await runMigrations();
} catch (err) {
  console.error("Migration failed:", err.message);
  process.exitCode = 1;
} finally {
  await closeDB();
}
