import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Request, Response, NextFunction } from "express";
import type { RowDataPacket } from "mysql2";
import { db } from "./db.js";

const scrypt = promisify(scryptCallback);
const COOKIE_NAME = "hl_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

type AccountRow = RowDataPacket & {
  id: string;
  email: string;
  password_hash: string;
  status: "ACTIVE" | "LOCKED";
};

export type AuthenticatedAccount = { id: string; email: string };

declare global {
  namespace Express {
    interface Request {
      account?: AuthenticatedAccount;
    }
  }
}

function parseCookies(header = ""): Record<string, string> {
  return Object.fromEntries(header.split(";").map((part) => {
    const index = part.indexOf("=");
    if (index < 0) return ["", ""];
    return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
  }).filter(([key]) => key));
}

function cookieOptions(maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function setSessionCookie(res: Response, token: string): void {
  res.append("Set-Cookie", `${COOKIE_NAME}=${encodeURIComponent(token)}; ${cookieOptions(SESSION_TTL_SECONDS)}`);
}

export function clearSessionCookie(res: Response): void {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.append("Set-Cookie", `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64) as Buffer;
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, saltHex, hashHex] = encoded.split("$");
  if (algorithm !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length) as Buffer;
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

async function createSession(accountId: string, res: Response): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  await db.execute(
    "INSERT INTO auth_sessions (id, account_id, token_hash, expires_at) VALUES (UUID(), ?, ?, ?)",
    [accountId, hashToken(token), expiresAt],
  );
  setSessionCookie(res, token);
}

export async function register(req: Request, res: Response): Promise<void> {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 190) {
    res.status(400).json({ error: "INVALID_EMAIL", message: "Email không hợp lệ." }); return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: "INVALID_PASSWORD", message: "Mật khẩu phải có từ 8 đến 128 ký tự." }); return;
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const accountId = randomBytes(16).toString("hex");
    const passwordHash = await hashPassword(password);
    await connection.execute(
      "INSERT INTO accounts (id, email, password_hash, status) VALUES (?, ?, ?, 'ACTIVE')",
      [accountId, email, passwordHash],
    );
    await connection.execute(
      "INSERT INTO audit_events (id, account_id, event_type, payload) VALUES (UUID(), ?, 'ACCOUNT_REGISTERED', JSON_OBJECT('email', ?))",
      [accountId, email],
    );
    await connection.commit();
    await createSession(accountId, res);
    res.status(201).json({ account: { id: accountId, email } });
  } catch (error) {
    await connection.rollback();
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ER_DUP_ENTRY") {
      res.status(409).json({ error: "EMAIL_ALREADY_EXISTS", message: "Email này đã được đăng ký." }); return;
    }
    throw error;
  } finally {
    connection.release();
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const [rows] = await db.execute<AccountRow[]>(
    "SELECT id, email, password_hash, status FROM accounts WHERE email = ? LIMIT 1",
    [email],
  );
  const account = rows[0];
  if (!account || account.status !== "ACTIVE" || !(await verifyPassword(password, account.password_hash))) {
    res.status(401).json({ error: "INVALID_CREDENTIALS", message: "Email hoặc mật khẩu không chính xác." }); return;
  }
  await createSession(account.id, res);
  res.json({ account: { id: account.id, email: account.email } });
}

export async function logout(req: Request, res: Response): Promise<void> {
  const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
  if (token) await db.execute("DELETE FROM auth_sessions WHERE token_hash = ?", [hashToken(token)]);
  clearSessionCookie(res);
  res.json({ success: true });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
    if (!token) { res.status(401).json({ error: "UNAUTHENTICATED" }); return; }
    const [rows] = await db.execute<(RowDataPacket & { id: string; email: string; status: string })[]>(
      `SELECT a.id, a.email, a.status
       FROM auth_sessions s JOIN accounts a ON a.id = s.account_id
       WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP(3) LIMIT 1`,
      [hashToken(token)],
    );
    const account = rows[0];
    if (!account || account.status !== "ACTIVE") { clearSessionCookie(res); res.status(401).json({ error: "UNAUTHENTICATED" }); return; }
    req.account = { id: account.id, email: account.email };
    next();
  } catch (error) {
    next(error);
  }
}

export async function me(req: Request, res: Response): Promise<void> {
  res.json({ account: req.account });
}
