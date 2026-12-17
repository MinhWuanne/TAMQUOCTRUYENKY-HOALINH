import mysql from "mysql2/promise";

let pool: mysql.Pool | null = null;

export function isPrototypeDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function getPool(): mysql.Pool {
  if (pool) return pool;
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL is not configured. Prototype/player API routes require it; the standalone GM console does not.");
  const url = new URL(raw);
  if (url.protocol !== "mysql:" || !url.hostname) throw new Error("DATABASE_URL must be a valid mysql:// URL.");
  const database = decodeURIComponent(url.pathname.startsWith("/") ? url.pathname.slice(1) : url.pathname);
  if (!database) throw new Error("DATABASE_URL must include a database name.");
  pool = mysql.createPool({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    multipleStatements: false,
    charset: "utf8mb4",
  });
  return pool;
}

// Keep prototype API imports lazy so the independently configured GM console can boot
// without a player-prototype DATABASE_URL or prototype database being online.
export const db = new Proxy({} as mysql.Pool, {
  get(_target, property) {
    const current = getPool();
    const value = Reflect.get(current, property, current) as unknown;
    return typeof value === "function" ? value.bind(current) : value;
  },
});

export async function verifyDatabaseConnection(): Promise<void> {
  await getPool().query("SELECT 1");
}
