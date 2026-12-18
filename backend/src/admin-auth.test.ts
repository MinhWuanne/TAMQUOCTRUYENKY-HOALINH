import assert from "node:assert/strict";
import { test } from "node:test";
import { hashAdminPassword, verifyAdminPassword, isValidAdminPasswordHash, isAllowedAdminOrigin } from "./admin-auth.js";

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


test("GM password verification rejects malformed or oversized stored hashes", async () => {
  assert.equal(isValidAdminPasswordHash("scrypt$00$00"), false);
  assert.equal(isValidAdminPasswordHash("scrypt$" + "a".repeat(32) + "$" + "b".repeat(128)), true);
  assert.equal(await verifyAdminPassword("Correct-Horse-Battery-42", "scrypt$" + "a".repeat(32) + "$" + "b".repeat(10_000)), false);
});


test("GM role permission matrix keeps viewer read-only and reserves account management", async () => {
  const { rolePermissions } = await import("./admin-auth.js");
  assert.ok(rolePermissions.VIEWER.includes("players.read"));
  assert.ok(rolePermissions.VIEWER.includes("items.read"));
  assert.equal(rolePermissions.VIEWER.some((permission) => permission.endsWith(".write")), false);
  assert.equal(rolePermissions.VIEWER.includes("admins.manage"), false);
  assert.ok(rolePermissions.OPERATOR.includes("audit.read"));
  assert.equal(rolePermissions.ADMIN.includes("admins.manage"), false);
  assert.ok(rolePermissions.SUPER_ADMIN.includes("admins.manage"));
  assert.ok(rolePermissions.ADMIN.includes("rewards.send"));
  assert.equal(rolePermissions.OPERATOR.includes("rewards.send"), false);
  assert.equal(rolePermissions.VIEWER.includes("rewards.send"), false);
});


test("GM unsafe requests accept only the exact configured origin", () => {
  const expected = "https://gm.example.test";
  assert.equal(isAllowedAdminOrigin(expected, expected), true);
  assert.equal(isAllowedAdminOrigin(undefined, expected), false);
  assert.equal(isAllowedAdminOrigin("", expected), false);
  assert.equal(isAllowedAdminOrigin("https://evil.example.test", expected), false);
  assert.equal(isAllowedAdminOrigin("https://gm.example.test.attacker.invalid", expected), false);
  assert.equal(isAllowedAdminOrigin("https://gm.example.test/", expected), false);
});
