import { Router } from "express";
import { adminLogin, adminLogout, adminMe, requireAdminAuth, requireAdminPermission } from "./admin-auth.js";
import { isAdminDatabaseConfigured, getAdminDb } from "./admin-db.js";
import type { RowDataPacket } from "mysql2";

function requireSameOrigin(req: import("express").Request, res: import("express").Response, next: import("express").NextFunction): void {
  const origin = req.get("origin");
  if (!origin) { next(); return; }
  const expected = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
  if (origin !== expected) { res.status(403).json({ error: "ADMIN_ORIGIN_REJECTED" }); return; }
  next();
}

type AuditRow = RowDataPacket & { id: string; action: string; display_name: string | null; email: string | null; ip_address: string | null; created_at: Date };

export const adminRouter = Router();
adminRouter.post("/auth/login", requireSameOrigin, async (req, res, next) => {
  if (!isAdminDatabaseConfigured()) { res.status(503).json({ error: "GM_DATABASE_NOT_CONFIGURED" }); return; }
  try { await adminLogin(req, res); } catch (error) { next(error); }
});
adminRouter.post("/auth/logout", requireSameOrigin, requireAdminAuth, async (req, res, next) => {
  try { await adminLogout(req, res); } catch (error) { next(error); }
});
adminRouter.get("/auth/me", (req, res, next) => {
  if (!isAdminDatabaseConfigured()) { res.status(503).json({ error: "GM_DATABASE_NOT_CONFIGURED" }); return; }
  next();
}, requireAdminAuth, adminMe);

adminRouter.get("/health", requireAdminAuth, requireAdminPermission("dashboard.read"), async (_req, res, next) => {
  try {
    await getAdminDb().query("SELECT 1");
    res.json({ status: "ok", service: "gm-admin-api", gmDatabase: "connected", gameDatabase: "not_configured" });
  } catch (error) { next(error); }
});

// Deliberately unavailable until the original CTXD player schema is mapped and verified.
adminRouter.get("/players", requireAdminAuth, requireAdminPermission("players.read"), (_req, res) => {
  res.status(501).json({
    error: "CTXD_PLAYER_ADAPTER_NOT_CONFIGURED",
    message: "Chưa kết nối bộ đọc dữ liệu player của CTXD. API này không đọc nhầm schema prototype.",
  });
});


adminRouter.get("/audit", requireAdminAuth, requireAdminPermission("audit.read"), async (_req, res, next) => {
  try {
    const [rows] = await getAdminDb().execute<AuditRow[]>(
      `SELECT e.id, e.action, e.ip_address, e.created_at, a.display_name, a.email
       FROM gm_admin_audit_events e
       LEFT JOIN gm_admin_users a ON a.id = e.admin_user_id
       ORDER BY e.created_at DESC
       LIMIT 100`,
    );
    res.json({ events: rows.map((row) => ({
      id: row.id,
      action: row.action,
      displayName: row.display_name,
      email: row.email,
      ipAddress: row.ip_address,
      createdAt: row.created_at.toISOString(),
    })) });
  } catch (error) { next(error); }
});
