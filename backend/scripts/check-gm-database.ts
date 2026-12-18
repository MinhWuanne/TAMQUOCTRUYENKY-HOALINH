import "dotenv/config";
import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import { getAdminDb } from "../src/admin-db.js";

type DatabaseRow = RowDataPacket & { database_name: string | null };
type TableRow = RowDataPacket & { TABLE_NAME: string; ENGINE: string | null };
type ColumnRow = RowDataPacket & { TABLE_NAME: string; COLUMN_NAME: string };

const requiredColumns: Record<string, string[]> = {
  gm_admin_users: ["id", "email", "display_name", "password_hash", "role", "status", "created_at", "updated_at"],
  gm_admin_sessions: ["id", "admin_user_id", "token_hash", "expires_at", "created_at"],
  gm_admin_audit_events: ["id", "admin_user_id", "action", "ip_address", "user_agent", "created_at"],
  gm_reward_mail_deliveries: ["request_id", "admin_user_id", "server_id", "player_id", "player_name", "item_code", "quantity", "attachment", "status", "mail_vid", "created_at", "sent_at"],
};

let db: Pool | undefined;
let failed = false;

try {
  db = getAdminDb();
  const [databaseRows] = await db.query<DatabaseRow[]>("SELECT DATABASE() AS database_name");
  const actualDatabase = databaseRows[0]?.database_name ?? "";
  const expectedDatabase = process.env.GM_EXPECTED_DATABASE_NAME?.trim() || "ctxd_gm_admin";
  console.log(`GM database: ${actualDatabase || "(none)"}`);
  if (actualDatabase !== expectedDatabase) {
    console.error(`FAIL: expected dedicated GM database "${expectedDatabase}". No migration was run.`);
    failed = true;
  }

  const tableNames = Object.keys(requiredColumns);
  const placeholders = tableNames.map(() => "?").join(", ");
  const [tables] = await db.execute<TableRow[]>(
    `SELECT TABLE_NAME, ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${placeholders})`,
    tableNames,
  );
  const [columns] = await db.execute<ColumnRow[]>(
    `SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${placeholders})`,
    tableNames,
  );

  const tableMap = new Map(tables.map((table) => [table.TABLE_NAME, table]));
  const columnSet = new Set(columns.map((column) => `${column.TABLE_NAME}.${column.COLUMN_NAME}`));
  for (const [tableName, expected] of Object.entries(requiredColumns)) {
    const table = tableMap.get(tableName);
    if (!table) {
      console.error(`MISSING TABLE: ${tableName}`);
      failed = true;
      continue;
    }
    if (table.ENGINE?.toUpperCase() !== "INNODB") {
      console.error(`INVALID ENGINE: ${tableName} uses ${table.ENGINE ?? "unknown"}, expected InnoDB`);
      failed = true;
    }
    const missing = expected.filter((column) => !columnSet.has(`${tableName}.${column}`));
    if (missing.length) {
      console.error(`MISSING COLUMNS: ${tableName}: ${missing.join(", ")}`);
      failed = true;
    } else {
      console.log(`OK: ${tableName} (${expected.length} required columns, InnoDB)`);
    }
  }

  if (failed) {
    console.error("GM database preflight: FAILED. Apply the GM migration only to the dedicated GM database, then rerun this check.");
    process.exitCode = 1;
  } else {
    console.log("GM database preflight: PASSED. Required tables and columns are present.");
    console.log("Note: this check does not inspect effective MySQL grants; have a DBA verify the app account is restricted to this GM schema.");
  }
} catch (error) {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "UNKNOWN";
  console.error(`GM database preflight failed (${code}). Check ADMIN_DATABASE_URL and database availability; the connection URL is not displayed.`);
  process.exitCode = 1;
} finally {
  if (db) await db.end();
}
