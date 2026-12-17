import "dotenv/config";
import { randomBytes, randomUUID, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { getAdminDb } from "../src/admin-db.js";

const scrypt = promisify(scryptCallback);
const email = process.env.GM_BOOTSTRAP_EMAIL?.trim().toLowerCase() ?? "";
const password = process.env.GM_BOOTSTRAP_PASSWORD ?? "";
const displayName = process.env.GM_BOOTSTRAP_NAME?.trim() || "System Administrator";

if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 190 || password.length < 12 || password.length > 128 || displayName.length > 100) {
  throw new Error("Set GM_BOOTSTRAP_EMAIL and a GM_BOOTSTRAP_PASSWORD of 12-128 characters and GM_BOOTSTRAP_NAME of at most 100 characters before running this one-time command.");
}
const salt = randomBytes(16);
const derived = await scrypt(password, salt, 64) as Buffer;
const passwordHash = `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
const db = getAdminDb();
try {
  await db.execute(
    "INSERT INTO gm_admin_users (id, email, display_name, password_hash, role, status) VALUES (?, ?, ?, ?, 'SUPER_ADMIN', 'ACTIVE')",
    [randomUUID(), email, displayName, passwordHash],
  );
  process.stdout.write(`Created initial GM administrator: ${email}\n`);
} finally {
  await db.end();
}
