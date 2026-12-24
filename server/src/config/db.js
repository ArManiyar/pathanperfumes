import mysql from "mysql2/promise";

/**
 * Parse DATABASE_URL (mysql://user:password@host:3306/database) into mysql2 options.
 * Special characters in the password must be URL-encoded (e.g. @ becomes %40).
 */
export function parseDatabaseUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    throw new Error("DATABASE_URL is not a valid URL (expected mysql://user:password@host:3306/database)");
  }
  if (!["mysql:", "mysql2:"].includes(u.protocol)) {
    throw new Error("DATABASE_URL must start with mysql://");
  }
  return {
    host: u.hostname,
    port: Number(u.port) || 3306,
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.replace(/^\//, "")),
  };
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "db", "mysql"]);

/** TLS is automatic for remote hosts and off for localhost. Force with DATABASE_SSL=true|false. */
function sslOptions(host) {
  const enabled = process.env.DATABASE_SSL ? process.env.DATABASE_SSL === "true" : !LOCAL_HOSTS.has(host);
  if (!enabled) return undefined;
  const ssl = { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false" };
  if (process.env.DATABASE_SSL_CA) ssl.ca = process.env.DATABASE_SSL_CA.replace(/\\n/g, "\n"); // PEM text
  return ssl;
}

const url = process.env.DATABASE_URL;
const base = url
  ? {
      ...parseDatabaseUrl(url),
      charset: "utf8mb4",
      timezone: "Z",          // JS <-> MySQL date conversion in UTC
      decimalNumbers: true,   // DECIMAL (prices) come back as JS numbers, not strings
      ssl: undefined,
    }
  : null;
if (base) base.ssl = sslOptions(base.host);
// MySQL 8's caching_sha2_password needs the server's RSA key for a full login without TLS
// (e.g. the first login after the local Docker DB restarts). Fetching it is only safe
// when the connection never leaves this machine, so allow it for loopback hosts only.
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
if (base && !base.ssl && LOOPBACK_HOSTS.has(base.host)) base.allowPublicKeyRetrieval = true;

export const pool = base
  ? mysql.createPool({
      ...base,
      waitForConnections: true,
      connectionLimit: Number(process.env.DB_POOL_MAX) || 10,
      queueLimit: 0,
      connectTimeout: 8_000,
      enableKeepAlive: true,
    })
  : null;

// Make every pooled connection use UTC so DATETIME values are stored consistently.
pool?.pool.on("connection", (conn) => conn.query("SET time_zone = '+00:00'"));

const notConfigured = () =>
  Object.assign(new Error("Database is not configured (set DATABASE_URL)"), { status: 503 });

/**
 * Run one statement. Returns the rows for SELECT, or the result header
 * ({ affectedRows, insertId, ... }) for INSERT/UPDATE/DELETE.
 * Pass a transaction connection as `db` to run inside a transaction.
 * Use `?` placeholders; `IN (?)` accepts an array.
 */
export async function query(sql, params = [], db = pool) {
  if (!db) throw notConfigured();
  const [result] = await db.query(sql, params);
  return result;
}

/** Two requests got in each other's way (a deadlock, or MariaDB noticing that a row changed meanwhile). The database has undone all of this one. */
const CLASH = new Set(["ER_LOCK_DEADLOCK", "ER_CHECKREAD"]);
const TRIES = 6;

/**
 * Run several statements atomically. `fn` receives a connection to pass to query(..., db).
 * After a clash it runs again from the start, so `fn` must do nothing but talk to the database.
 */
export async function withTransaction(fn) {
  if (!pool) throw notConfigured();
  for (let attempt = 1; ; attempt++) {
    try {
      return await runOnce(fn);
    } catch (err) {
      if (!CLASH.has(err.code) || attempt === TRIES) throw err;
      await new Promise((r) => setTimeout(r, Math.random() * 30 * attempt)); // apart from each other, and holding no connection
    }
  }
}

async function runOnce(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

/** A dedicated connection that may run several statements at once (used only by migrations). */
export async function createMigrationConnection() {
  if (!base) throw notConfigured();
  const conn = await mysql.createConnection({ ...base, multipleStatements: true });
  await conn.query("SET time_zone = '+00:00'");
  return conn;
}

export async function connectDB() {
  if (!pool) {
    console.warn("DATABASE_URL is not set. Starting without a database.");
    return false;
  }
  try {
    await pool.query("SELECT 1");
    console.log("MySQL connected");
    return true;
  } catch (err) {
    console.error("MySQL connection failed:", err.message);
    return false;
  }
}

export const closeDB = () => pool?.end();
