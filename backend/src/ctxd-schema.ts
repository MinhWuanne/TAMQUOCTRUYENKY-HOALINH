export const CTXD_REQUIRED_SCHEMA: Record<string, string[]> = {
  player: ["player_id", "player_name", "player_lv", "status", "vip_lv", "force_id", "unique_id"],
  turntable_info: ["player_id", "total_times", "has_times"],
  player_month_card: ["vid", "player_id", "card_id", "last_active_date", "last_receive_date"],
  player_chariot: ["bag_vid", "unique_id", "star_lv", "improvement_lv", "att_aptitude", "def_aptitude", "hp_aptitude"],
  server_config: ["id", "time"],
};

export const CTXD_REQUIRED_TYPES: Record<string, Record<string, string>> = {
  player: { player_id: "int", player_name: "varchar", player_lv: "int", status: "int", vip_lv: "int", force_id: "int", unique_id: "varchar" },
  turntable_info: { player_id: "int", total_times: "int", has_times: "int" },
  player_month_card: { vid: "int", player_id: "int", card_id: "int", last_active_date: "datetime", last_receive_date: "datetime" },
  player_chariot: { bag_vid: "int", unique_id: "varchar", star_lv: "int", improvement_lv: "int", att_aptitude: "int", def_aptitude: "int", hp_aptitude: "int" },
  server_config: { id: "int", time: "int" },
};

const REQUIRED_KEYS: Record<string, { column: string; key: "PRI" | "UNI" }[]> = {
  player: [{ column: "player_id", key: "PRI" }],
  turntable_info: [{ column: "player_id", key: "UNI" }],
  player_month_card: [{ column: "vid", key: "PRI" }],
  player_chariot: [{ column: "bag_vid", key: "PRI" }],
  server_config: [{ column: "id", key: "PRI" }],
};

export type CtxdSchemaColumn = { TABLE_NAME: string; COLUMN_NAME: string; DATA_TYPE?: string; COLUMN_KEY?: string };

export function inspectCtxdSchema(columns: CtxdSchemaColumn[]) {
  const available = new Map(columns.map((column) => [`${column.TABLE_NAME}.${column.COLUMN_NAME}`, column]));
  const tables = Object.entries(CTXD_REQUIRED_SCHEMA).map(([name, requiredColumns]) => {
    const missingColumns = requiredColumns.filter((column) => !available.has(`${name}.${column}`));
    const typeMismatches = Object.entries(CTXD_REQUIRED_TYPES[name] ?? {}).flatMap(([column, expected]) => {
      const actual = available.get(`${name}.${column}`)?.DATA_TYPE?.toLowerCase();
      return actual && actual !== expected ? [`${column}: cần ${expected}, hiện tại ${actual}`] : [];
    });
    const missingKeys = (REQUIRED_KEYS[name] ?? []).flatMap(({ column, key }) => {
      const actual = available.get(`${name}.${column}`)?.COLUMN_KEY;
      return actual && actual !== key ? [`${column}: cần key ${key}, hiện tại ${actual}`] : [];
    });
    const issues = [...missingColumns.map((column) => `Thiếu cột ${column}`), ...typeMismatches, ...missingKeys];
    return { name, requiredColumns, missingColumns, typeMismatches, missingKeys, issues, status: issues.length === 0 ? "ok" : missingColumns.length ? "missing" : "incompatible" };
  });
  const missing = tables.flatMap((table) => table.issues.map((issue) => `${table.name}: ${issue}`));
  return { compatible: missing.length === 0, tables, missing };
}
