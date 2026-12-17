import assert from "node:assert/strict";
import { test } from "node:test";
import { hashAdminPassword, verifyAdminPassword } from "./admin-auth.js";

test("GM password hashes use the login-compatible scrypt format", async () => {
  const password = "Correct-Horse-Battery-42";
  const encoded = await hashAdminPassword(password);
  assert.match(encoded, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.equal(await verifyAdminPassword(password, encoded), true);
  assert.equal(await verifyAdminPassword("Different-Password-42", encoded), false);
});

test("GM password hashing enforces the minimum length", async () => {
  await assert.rejects(hashAdminPassword("too-short"), /12-128 characters/);
});
