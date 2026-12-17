import { Router } from "express";
import { adminLogin, adminLogout, adminMe, requireAdminAuth, requireAdminPermission } from "./admin-auth.js";
import { isAdminDatabaseConfigured, getAdminDb } from "./admin-db.js";

export const adminRouter = Router();
adminRouter.post("/auth/login", async (req, res, next) => {
  if (!isAdminDatabaseConfigured()) { res.status(503).json({ error: "GM_DATABASE_NOT_CONFIGURED" }); return; }
  try { await adminLogin(req, res); } catch (error) { next(error); }
});
adminRouter.post("/auth/logout", requireAdminAuth, async (req, res, next) => {
  try { await adminLogout(req, res); } catch (error) { next(error); }
});
adminRouter.get("/auth/me", requireAdminAuth, adminMe);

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
