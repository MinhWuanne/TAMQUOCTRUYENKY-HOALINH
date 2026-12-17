export const CTXD_REQUIRED_SCHEMA: Record<string, string[]> = {
  player: ["player_id", "player_name", "player_lv", "status", "vip_lv", "force_id", "unique_id"],
  turntable_info: ["player_id", "total_times", "has_times"],
  player_month_card: ["vid", "player_id", "card_id", "last_active_date", "last_receive_date"],
  player_chariot: ["bag_vid", "unique_id", "star_lv", "improvement_lv", "att_aptitude", "def_aptitude", "hp_aptitude"],
  server_config: ["id", "time"],
};

export type CtxdSchemaColumn = { TABLE_NAME: string; COLUMN_NAME: string };

export function inspectCtxdSchema(columns: CtxdSchemaColumn[]) {
  const available = new Set(columns.map((column) => `${column.TABLE_NAME}.${column.COLUMN_NAME}`));
  const tables = Object.entries(CTXD_REQUIRED_SCHEMA).map(([name, requiredColumns]) => {
    const missingColumns = requiredColumns.filter((column) => !available.has(`${name}.${column}`));
    return { name, requiredColumns, missingColumns, status: missingColumns.length === 0 ? "ok" : "missing" };
  });
  const missing = tables.flatMap((table) => table.missingColumns.map((column) => `${table.name}.${column}`));
  return { compatible: missing.length === 0, tables, missing };
}
