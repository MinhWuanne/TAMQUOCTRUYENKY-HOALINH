import "dotenv/config";
import type { RowDataPacket } from "mysql2";
import { closeCtxdReadOnlyPools, getCtxdReadOnlyDb, listCtxdServers } from "./ctxd-readonly-db.js";
import { CTXD_REQUIRED_SCHEMA, inspectCtxdSchema } from "./ctxd-schema.js";

type SchemaColumnRow = RowDataPacket & { TABLE_NAME: string; COLUMN_NAME: string; DATA_TYPE: string; COLUMN_KEY: string };

async function main(): Promise<void> {
  const servers = listCtxdServers();
  if (servers.length === 0) {
    console.error("No CTXD read-only servers are configured.");
    process.exitCode = 1;
    return;
  }
  let failed = false;
  for (const server of servers) {
    try {
      const db = getCtxdReadOnlyDb(server.id);
      await db.query("SELECT 1");
      const tableNames = Object.keys(CTXD_REQUIRED_SCHEMA);
      const placeholders = tableNames.map(() => "?").join(",");
      const [columns] = await db.execute<SchemaColumnRow[]>(
        `SELECT c.TABLE_NAME, c.COLUMN_NAME, c.DATA_TYPE, c.COLUMN_KEY FROM information_schema.COLUMNS c WHERE c.TABLE_SCHEMA = DATABASE() AND c.TABLE_NAME IN (${placeholders})`,
        tableNames,
      );
      const check = inspectCtxdSchema(columns);
      const [clockRows] = await db.query<Array<RowDataPacket & { session_time_zone: string; global_time_zone: string; database_now: string; utc_now: string }>>("SELECT @@session.time_zone AS session_time_zone, @@global.time_zone AS global_time_zone, CAST(NOW() AS CHAR) AS database_now, CAST(UTC_TIMESTAMP() AS CHAR) AS utc_now");
      const clock = clockRows[0];
      console.log(`[${server.id}] ${server.label} (serverId=${server.serverId ?? "unset"}) DB=CONNECTED schema=${check.compatible ? "COMPATIBLE" : "INCOMPATIBLE"}`);
      if (clock) console.log(`  CLOCK sessionTZ=${clock.session_time_zone} globalTZ=${clock.global_time_zone} NOW=${clock.database_now} UTC=${clock.utc_now}`);
      for (const missing of check.missing) console.log(`  MISSING ${missing}`);
      if (!check.compatible) failed = true;
    } catch (error) {
      failed = true;
      const message = error instanceof Error ? error.message : "Unknown connection error";
      const safeMessage = message.replace(/mysql:\/\/[^\\s]+/gi, "mysql://[REDACTED]");
      console.error(`[${server.id}] ${server.label} FAILED: ${safeMessage}`);
    }
  }
  process.exitCode = failed ? 1 : 0;
}

try {
  await main();
} finally {
  await closeCtxdReadOnlyPools();
}
