import mysql from "mysql2/promise";

let pool: mysql.Pool | null = null;

export function isCtxdReadOnlyDatabaseConfigured(): boolean {
  return Boolean(process.env.CTXD_READONLY_DATABASE_URL);
}

export function getCtxdReadOnlyDb(): mysql.Pool {
  if (pool) return pool;
  const raw = process.env.CTXD_READONLY_DATABASE_URL;
  if (!raw) throw new Error("CTXD_READONLY_DATABASE_URL is not configured.");
  const url = new URL(raw);
  if (url.protocol !== "mysql:") throw new Error("CTXD_READONLY_DATABASE_URL must use mysql://.");
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (!database) throw new Error("CTXD_READONLY_DATABASE_URL must include a database name.");
  pool = mysql.createPool({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
    waitForConnections: true,
    connectionLimit: 3,
    queueLimit: 5,
    connectTimeout: 5000,
    enableKeepAlive: true,
    multipleStatements: false,
    charset: "utf8mb4",
    dateStrings: true,
  });
  return pool;
}

export function getCtxdServerLabel(): string {
  const label = process.env.CTXD_SERVER_LABEL?.trim();
  return label && label.length <= 40 ? label : "CTXD";
}
