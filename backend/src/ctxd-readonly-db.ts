import mysql from "mysql2/promise";

export type CtxdServer = { id: string; label: string; serverId: string | null };
type CtxdServerConfig = CtxdServer & { databaseUrl: string };
const pools = new Map<string, mysql.Pool>();

function configuredServers(): CtxdServerConfig[] {
  const idsRaw = process.env.CTXD_READONLY_SERVERS?.trim();
  if (idsRaw) {
    const ids = idsRaw.split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
    if (ids.length === 0 || ids.length > 20 || new Set(ids).size !== ids.length) throw new Error("CTXD_READONLY_SERVERS must contain 1-20 unique server keys.");
    return ids.map((id) => {
      if (!/^[a-z0-9_-]{1,24}$/.test(id)) throw new Error("Invalid CTXD server key.");
      const suffix = id.toUpperCase().replace(/-/g, "_");
      const databaseUrl = process.env[`CTXD_READONLY_DATABASE_URL_${suffix}`]?.trim();
      if (!databaseUrl) throw new Error(`Missing CTXD_READONLY_DATABASE_URL_${suffix}.`);
      const labelValue = process.env[`CTXD_SERVER_LABEL_${suffix}`]?.trim();
      const serverIdValue = process.env[`CTXD_SERVER_ID_${suffix}`]?.trim();
      return {
        id,
        label: labelValue && labelValue.length <= 40 ? labelValue : id.toUpperCase(),
        serverId: serverIdValue && serverIdValue.length <= 24 ? serverIdValue : null,
        databaseUrl,
      };
    });
  }
  const databaseUrl = process.env.CTXD_READONLY_DATABASE_URL?.trim();
  if (!databaseUrl) return [];
  const labelValue = process.env.CTXD_SERVER_LABEL?.trim();
  return [{ id: "default", label: labelValue && labelValue.length <= 40 ? labelValue : "CTXD", serverId: null, databaseUrl }];
}

export function listCtxdServers(): CtxdServer[] {
  return configuredServers().map(({ id, label, serverId }) => ({ id, label, serverId }));
}

export function getCtxdServer(id?: string): CtxdServer | null {
  const servers = configuredServers();
  if (id) {
    const match = servers.find((server) => server.id === id.toLowerCase());
    return match ? { id: match.id, label: match.label, serverId: match.serverId } : null;
  }
  if (servers.length !== 1) return null;
  const only = servers[0]!;
  return { id: only.id, label: only.label, serverId: only.serverId };
}

export function isCtxdReadOnlyDatabaseConfigured(): boolean {
  return configuredServers().length > 0;
}

export function getCtxdReadOnlyDb(id?: string): mysql.Pool {
  const server = getCtxdServer(id);
  if (!server) throw new Error(id ? "CTXD server is not configured." : "A server key is required when multiple CTXD databases are configured.");
  const existing = pools.get(server.id);
  if (existing) return existing;
  const config = configuredServers().find((entry) => entry.id === server.id);
  if (!config) throw new Error("CTXD server configuration disappeared.");
  const url = new URL(config.databaseUrl);
  if (url.protocol !== "mysql:") throw new Error("CTXD read-only database URLs must use mysql://.");
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (!database) throw new Error("CTXD read-only database URL must include a database name.");
  const pool = mysql.createPool({
    host: url.hostname, port: Number(url.port || 3306),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password), database,
    waitForConnections: true, connectionLimit: 3, queueLimit: 5, connectTimeout: 5000,
    enableKeepAlive: true, multipleStatements: false, charset: "utf8mb4", dateStrings: true,
  });
  pools.set(server.id, pool);
  return pool;
}

export function getCtxdServerLabel(id?: string): string {
  return getCtxdServer(id)?.label ?? "CTXD";
}

export async function closeCtxdReadOnlyPools(): Promise<void> {
  await Promise.all([...pools.values()].map((pool) => pool.end()));
  pools.clear();
}
