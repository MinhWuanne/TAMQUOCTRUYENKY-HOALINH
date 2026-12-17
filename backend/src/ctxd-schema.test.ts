import assert from "node:assert/strict";
import { test } from "node:test";
import { CTXD_REQUIRED_SCHEMA, CTXD_REQUIRED_TYPES, inspectCtxdSchema } from "./ctxd-schema.js";

const requiredKeys: Record<string, Record<string, string>> = {
  player: { player_id: "PRI" },
  turntable_info: { player_id: "UNI" },
  player_month_card: { vid: "PRI" },
  player_chariot: { bag_vid: "PRI" },
  server_config: { id: "PRI" },
};

function completeSchema() {
  return Object.entries(CTXD_REQUIRED_SCHEMA).flatMap(([TABLE_NAME, names]) =>
    names.map((COLUMN_NAME) => ({
      TABLE_NAME,
      COLUMN_NAME,
      DATA_TYPE: CTXD_REQUIRED_TYPES[TABLE_NAME]?.[COLUMN_NAME] ?? "int",
      COLUMN_KEY: requiredKeys[TABLE_NAME]?.[COLUMN_NAME] ?? "",
    })),
  );
}

test("packaged CTXD schema requirements pass when columns, types and keys match", () => {
  const result = inspectCtxdSchema(completeSchema());
  assert.equal(result.compatible, true);
  assert.deepEqual(result.missing, []);
  assert.equal(result.tables.length, 5);
});

test("schema preflight identifies missing table columns", () => {
  const columns = completeSchema().filter((column) => column.COLUMN_NAME !== "vip_lv");
  const result = inspectCtxdSchema(columns);
  assert.equal(result.compatible, false);
  assert.deepEqual(result.missing, ["player: Thiếu cột vip_lv"]);
  assert.equal(result.tables.find((table) => table.name === "player")?.status, "missing");
});

test("schema preflight identifies incompatible column types", () => {
  const columns = completeSchema().map((column) => column.TABLE_NAME === "player" && column.COLUMN_NAME === "vip_lv" ? { ...column, DATA_TYPE: "varchar" } : column);
  const result = inspectCtxdSchema(columns);
  assert.equal(result.compatible, false);
  assert.ok(result.missing.some((issue) => issue.includes("vip_lv: cần int, hiện tại varchar")));
});

test("schema preflight verifies the roulette player_id unique constraint", () => {
  const columns = completeSchema().map((column) => column.TABLE_NAME === "turntable_info" && column.COLUMN_NAME === "player_id" ? { ...column, COLUMN_KEY: "MUL" } : column);
  const result = inspectCtxdSchema(columns);
  assert.equal(result.compatible, false);
  assert.ok(result.missing.some((issue) => issue.includes("player_id: cần key UNI, hiện tại MUL")));
});
