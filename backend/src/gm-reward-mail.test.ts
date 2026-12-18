import assert from "node:assert/strict";
import { test } from "node:test";
import { buildGmRewardAttachment } from "./gm-reward-mail.js";

test("builds original GM attachment expressions for heroes and items", () => {
  assert.equal(buildGmRewardAttachment("hero,686,", 1), "hero,686,1");
  assert.equal(buildGmRewardAttachment("item,6053,", 5), "item,6053,5");
});

test("builds original GM expressions for technology points and currencies", () => {
  assert.equal(buildGmRewardAttachment("tech,", 100), "tech,100");
  assert.equal(buildGmRewardAttachment("diamond", 500), "diamond,500");
  assert.equal(buildGmRewardAttachment("gold", 250), "gold,250");
});

test("rejects malformed or non-allowlisted item expressions", () => {
  assert.throws(() => buildGmRewardAttachment("item,21,", 1), /danh sách GM gốc/);
  assert.throws(() => buildGmRewardAttachment("diamond1", 1), /danh sách GM gốc/);
  assert.throws(() => buildGmRewardAttachment("hero,686,", 0), /1 đến 9.999/);
  assert.throws(() => buildGmRewardAttachment("hero,686,", 10000), /1 đến 9.999/);
  assert.throws(() => buildGmRewardAttachment("hero,686,", 1.5), /1 đến 9.999/);
});
