import assert from "node:assert/strict";
import { test } from "node:test";
import { getGmItemCatalog, getGmItemCatalogDiagnostics, searchGmItemCatalog } from "./gm-item-catalog.js";

test("original GM catalog preserves hero and item IDs from item.txt", () => {
  const items = getGmItemCatalog();
  assert.ok(items.length > 40);
  assert.deepEqual(items.find((item) => item.code === "hero,686,"), {
    code: "hero,686,", category: "hero", id: 686, name: "赵子龙（蓝金）", displayName: "Triệu Tử Long (Lam Kim)", translationStatus: "verified", line: 13,
  });
  assert.equal(items.find((item) => item.code === "item,105,")?.id, 105);
  assert.equal(items.find((item) => item.code === "tech,")?.category, "resource");
});

test("original PHP-incompatible source line is excluded rather than guessed", () => {
  const items = getGmItemCatalog();
  assert.equal(items.some((item) => item.code === "item,21,"), false);
  assert.equal(getGmItemCatalogDiagnostics().ignoredLines, 1);
});

test("catalog search matches Vietnamese display names as well as original name, code and ID", () => {
  assert.equal(searchGmItemCatalog("686").length, 1);
  assert.equal(searchGmItemCatalog("赵子龙", "hero").length, 1);\n  assert.equal(searchGmItemCatalog("Triệu Tử Long", "hero").length, 1);\n  assert.equal(getGmItemCatalog().find((item) => item.code === "item,21,")?.displayName, undefined);
  assert.equal(searchGmItemCatalog("", "item").every((item) => item.category === "item"), true);
  assert.equal(searchGmItemCatalog("not-a-real-entry").length, 0);
});
