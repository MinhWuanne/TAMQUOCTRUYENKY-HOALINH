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
  pool = mysql.createPool({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
    enableKeepAlive: true,
  });
  return pool;
}
