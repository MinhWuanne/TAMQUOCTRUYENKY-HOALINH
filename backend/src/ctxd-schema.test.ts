import assert from "node:assert/strict";
import { test } from "node:test";
import { CTXD_REQUIRED_SCHEMA, inspectCtxdSchema } from "./ctxd-schema.js";

test("packaged CTXD schema requirements pass when every required column is present", () => {
  const columns = Object.entries(CTXD_REQUIRED_SCHEMA).flatMap(([TABLE_NAME, names]) => names.map((COLUMN_NAME) => ({ TABLE_NAME, COLUMN_NAME })));
  const result = inspectCtxdSchema(columns);
  assert.equal(result.compatible, true);
  assert.deepEqual(result.missing, []);
  assert.equal(result.tables.length, 5);
});

test("schema preflight identifies missing table columns", () => {
  const columns = Object.entries(CTXD_REQUIRED_SCHEMA).flatMap(([TABLE_NAME, names]) => names.filter((name) => name !== "vip_lv").map((COLUMN_NAME) => ({ TABLE_NAME, COLUMN_NAME })));
  const result = inspectCtxdSchema(columns);
  assert.equal(result.compatible, false);
  assert.deepEqual(result.missing, ["player.vip_lv"]);
  assert.equal(result.tables.find((table) => table.name === "player")?.status, "missing");
});
