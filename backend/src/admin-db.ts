import mysql from "mysql2/promise";

let pool: mysql.Pool | null = null;

export function isAdminDatabaseConfigured(): boolean {
  return Boolean(process.env.ADMIN_DATABASE_URL);
}

export function getAdminDb(): mysql.Pool {
  if (pool) return pool;
  const raw = process.env.ADMIN_DATABASE_URL;
  if (!raw) throw new Error("ADMIN_DATABASE_URL is not configured.");
  const url = new URL(raw);
  if (url.protocol !== "mysql:" || !url.hostname) throw new Error("ADMIN_DATABASE_URL must be a valid mysql:// URL.");
  const database = decodeURIComponent(url.pathname.startsWith("/") ? url.pathname.slice(1) : url.pathname);
  if (!database) throw new Error("ADMIN_DATABASE_URL must include a database name.");

  // mysql2 >= 3.26 requires an explicitly trusted key (or TLS) for RSA password
  // exchange. Prefer a pinned server key over allowing unauthenticated key retrieval.
  const serverPublicKey = process.env.ADMIN_DATABASE_SERVER_PUBLIC_KEY
    ?.replace(/\\n/g, "\n")
    .trim();

  pool = mysql.createPool({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
    ...(serverPublicKey ? { serverPublicKey } : {}),
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
    enableKeepAlive: true,
    multipleStatements: false,
    charset: "utf8mb4",
  });
  return pool;
}
