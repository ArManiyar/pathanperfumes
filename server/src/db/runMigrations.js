import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createMigrationConnection } from "../config/db.js";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "migrations");
const LOCK = "pathanperfumes_migrate";

/**
 * Apply every .sql file in ./migrations that is not yet recorded in schema_migrations.
 * Safe to run on every start: finished migrations are skipped, and a MySQL lock stops
 * two processes from migrating at the same time. Does NOT close the main pool.
 */
export async function runMigrations() {
  const conn = await createMigrationConnection();
  try {
    const [[{ got }]] = await conn.query("SELECT GET_LOCK(?, 30) AS got", [LOCK]);
    if (got !== 1) throw new Error("Another migration is running. Try again in a minute.");

    await conn.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         name       VARCHAR(255) NOT NULL PRIMARY KEY,
         applied_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
       ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );
    const [applied] = await conn.query("SELECT name FROM schema_migrations");
    const done = new Set(applied.map((r) => r.name));
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

    for (const file of files) {
      if (done.has(file)) continue;
      console.log("Applying migration", file);
      // MySQL commits DDL immediately, so it is recorded only after the whole file succeeds.
      await conn.query(fs.readFileSync(path.join(dir, file), "utf8"));
      await conn.query("INSERT INTO schema_migrations (name) VALUES (?)", [file]);
    }
    console.log("Database is up to date");
  } finally {
    await conn.query("SELECT RELEASE_LOCK(?)", [LOCK]).catch(() => {});
    await conn.end().catch(() => {});
  }
}
