import mysql from "mysql2/promise";
import { getCtxdServer } from "./ctxd-readonly-db.js";

const pools = new Map<string, mysql.Pool>();

function configuredWriteUrl(serverId: string): string | null {
  const server = getCtxdServer(serverId);
  if (!server) return null;
  const suffix = server.id.toUpperCase().replace(/-/g, "_");
  const value = server.id === "default"
    ? process.env.CTXD_GM_WRITE_DATABASE_URL?.trim()
    : process.env[\`CTXD_GM_WRITE_DATABASE_URL_\${suffix}\`]?.trim();
  return value || null;
}

export function isCtxdMailWriteDatabaseConfigured(serverId: string): boolean {
  return configuredWriteUrl(serverId) !== null;
}

export function getCtxdMailWriteDb(serverId: string): mysql.Pool {
  const server = getCtxdServer(serverId);
  if (!server) throw new Error("CTXD server is not configured.");
  const existing = pools.get(server.id);
  if (existing) return existing;
  const configuredUrl = configuredWriteUrl(server.id);
  if (!configuredUrl) throw new Error("CTXD GM mail writer is not configured for this server.");
  const url = new URL(configuredUrl);
  if (url.protocol !== "mysql:") throw new Error("CTXD GM mail writer URLs must use mysql://.");
  const database = decodeURIComponent(url.pathname.replace(/^\\//, ""));
  if (!database) throw new Error("CTXD GM mail writer URL must include a database name.");
  const pool = mysql.createPool({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
    waitForConnections: true,
    connectionLimit: 2,
    queueLimit: 4,
    connectTimeout: 5000,
    enableKeepAlive: true,
    multipleStatements: false,
    charset: "utf8",
    dateStrings: true,
  });
  pools.set(server.id, pool);
  return pool;
}

export async function closeCtxdMailWritePools(): Promise<void> {
  await Promise.all([...pools.values()].map((pool) => pool.end()));
  pools.clear();
}
