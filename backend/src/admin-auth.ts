import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Request, Response, NextFunction } from "express";
import type { RowDataPacket } from "mysql2";
import { getAdminDb } from "./admin-db.js";

const scrypt = promisify(scryptCallback);
const COOKIE_NAME = "gm_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8;

export type AdminRole = "SUPER_ADMIN" | "ADMIN" | "OPERATOR" | "VIEWER";
export type AdminPermission =
  | "dashboard.read" | "items.read" | "players.read" | "players.write"
  | "vip.read" | "vip.write" | "month.read" | "month.write"
  | "roulette.read" | "roulette.write" | "chariot.read" | "chariot.write"
  | "servers.read" | "servers.write" | "audit.read" | "admins.manage" | "rewards.read" | "rewards.send";

export type AuthenticatedAdmin = { id: string; email: string; displayName: string; role: AdminRole };
type AdminRow = RowDataPacket & { id: string; email: string; display_name: string; password_hash: string; role: AdminRole; status: "ACTIVE" | "DISABLED" };
type SessionAdminRow = RowDataPacket & { id: string; email: string; display_name: string; role: AdminRole; status: string };

declare global {
  namespace Express {
    interface Request { admin?: AuthenticatedAdmin }
  }
}

export const rolePermissions: Record<AdminRole, readonly AdminPermission[]> = {
  SUPER_ADMIN: ["dashboard.read","items.read","players.read","players.write","vip.read","vip.write","month.read","month.write","roulette.read","roulette.write","chariot.read","chariot.write","servers.read","servers.write","audit.read","admins.manage","rewards.read","rewards.send"],
  ADMIN: ["dashboard.read","items.read","players.read","players.write","vip.read","vip.write","month.read","month.write","roulette.read","roulette.write","chariot.read","chariot.write","servers.read","servers.write","audit.read","rewards.read","rewards.send"],
  OPERATOR: ["dashboard.read","items.read","players.read","vip.read","month.read","roulette.read","chariot.read","servers.read","audit.read"],
  VIEWER: ["dashboard.read","items.read","players.read","vip.read","month.read","roulette.read","chariot.read","servers.read"],
};

function cookies(header = ""): Record<string,string> {
  const parsed: Record<string, string> = {};
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 1) continue;
    const key = part.slice(0, index).trim();
    const raw = part.slice(index + 1).trim();
    try { parsed[key] = decodeURIComponent(raw); } catch { /* Ignore malformed cookie values. */ }
  }
  return parsed;
}

export function isValidAdminPasswordHash(encoded: string): boolean {
  const parts = encoded.split("$");
  return parts.length === 3 && parts[0] === "scrypt" &&
    /^[0-9a-f]{32}$/i.test(parts[1] ?? "") &&
    /^[0-9a-f]{128}$/i.test(parts[2] ?? "");
}
function tokenHash(token: string): string { return createHash("sha256").update(token).digest("hex"); }
function cookie(token: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
function clearCookie(res: Response): void {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.append("Set-Cookie", `${COOKIE_NAME}=; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=0${secure}`);
}
export async function hashAdminPassword(password: string): Promise<string> {
  if (password.length < 12 || password.length > 128) throw new Error("GM password must be 12-128 characters.");
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64) as Buffer;
  return "scrypt$" + salt.toString("hex") + "$" + derived.toString("hex");
}

export async function verifyAdminPassword(password: string, encoded: string): Promise<boolean> {
  if (!isValidAdminPasswordHash(encoded)) return false;
  const [, saltHex, hashHex] = encoded.split("$");
  const expected = Buffer.from(hashHex!, "hex");
  const actual = await scrypt(password, Buffer.from(saltHex!, "hex"), expected.length) as Buffer;
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export async function recordAdminAudit(adminId: string | null, action: string, req: Request): Promise<void> {
  await getAdminDb().execute(
    "INSERT INTO gm_admin_audit_events (id, admin_user_id, action, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)",
    [randomUUID(), adminId, action, req.ip ?? null, req.get("user-agent")?.slice(0, 500) ?? null],
  );
}

export async function adminLogin(req: Request, res: Response): Promise<void> {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 190 || password.length > 128) {
    await recordAdminAudit(null, "ADMIN_LOGIN_FAILED", req);
    res.status(400).json({ error: "INVALID_CREDENTIALS", message: "Thông tin đăng nhập không hợp lệ." }); return;
  }
  const [rows] = await getAdminDb().execute<AdminRow[]>(
    "SELECT id, email, display_name, password_hash, role, status FROM gm_admin_users WHERE email = ? LIMIT 1", [email],
  );
  const admin = rows[0];
  if (!admin || admin.status !== "ACTIVE" || !(await verifyAdminPassword(password, admin.password_hash))) {
    await recordAdminAudit(null, "ADMIN_LOGIN_FAILED", req);
    res.status(401).json({ error: "INVALID_CREDENTIALS", message: "Email hoặc mật khẩu không chính xác." }); return;
  }
  // Opportunistically prune expired sessions during successful login.
  await getAdminDb().execute("DELETE FROM gm_admin_sessions WHERE expires_at <= UTC_TIMESTAMP(3)");
  const token = randomBytes(32).toString("base64url");
  await getAdminDb().execute(
    "INSERT INTO gm_admin_sessions (id, admin_user_id, token_hash, expires_at) VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 8 HOUR))",
    [randomUUID(), admin.id, tokenHash(token)],
  );
  res.append("Set-Cookie", cookie(token, SESSION_TTL_SECONDS));
  await recordAdminAudit(admin.id, "ADMIN_LOGIN", req);
  res.json({ admin: { id: admin.id, email: admin.email, displayName: admin.display_name, role: admin.role }, permissions: rolePermissions[admin.role] });
}

export async function adminLogout(req: Request, res: Response): Promise<void> {
  const token = cookies(req.headers.cookie)[COOKIE_NAME];
  if (token) await getAdminDb().execute("DELETE FROM gm_admin_sessions WHERE token_hash = ?", [tokenHash(token)]);
  if (req.admin) await recordAdminAudit(req.admin.id, "ADMIN_LOGOUT", req);
  clearCookie(res);
  res.json({ success: true });
}

export async function requireAdminAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = cookies(req.headers.cookie)[COOKIE_NAME];
    if (!token) { res.status(401).json({ error: "ADMIN_UNAUTHENTICATED" }); return; }
    const [rows] = await getAdminDb().execute<SessionAdminRow[]>(
      `SELECT a.id, a.email, a.display_name, a.role, a.status
       FROM gm_admin_sessions s JOIN gm_admin_users a ON a.id = s.admin_user_id
       WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP(3) LIMIT 1`, [tokenHash(token)],
    );
    const admin = rows[0];
    if (!admin || admin.status !== "ACTIVE") { clearCookie(res); res.status(401).json({ error: "ADMIN_UNAUTHENTICATED" }); return; }
    req.admin = { id: admin.id, email: admin.email, displayName: admin.display_name, role: admin.role };
    next();
  } catch (error) { next(error); }
}

export function requireAdminPermission(permission: AdminPermission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.admin) { res.status(401).json({ error: "ADMIN_UNAUTHENTICATED" }); return; }
    if (!rolePermissions[req.admin.role]?.includes(permission)) {
      res.status(403).json({ error: "ADMIN_FORBIDDEN", message: "Tài khoản không có quyền thực hiện thao tác này." }); return;
    }
    next();
  };
}

export function adminMe(req: Request, res: Response): void {
  if (!req.admin) { res.status(401).json({ error: "ADMIN_UNAUTHENTICATED" }); return; }
  res.json({ admin: req.admin, permissions: rolePermissions[req.admin.role] });
}


export function isAllowedAdminOrigin(origin: string | undefined, expected: string): boolean {
  return typeof origin === "string" && origin.length > 0 && origin === expected;
}
