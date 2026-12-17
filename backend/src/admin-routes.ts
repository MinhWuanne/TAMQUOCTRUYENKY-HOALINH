import { Router } from "express";
import { adminLogin, adminLogout, adminMe, requireAdminAuth, requireAdminPermission } from "./admin-auth.js";
import { isAdminDatabaseConfigured, getAdminDb } from "./admin-db.js";
import type { RowDataPacket } from "mysql2";
import { getCtxdReadOnlyDb, getCtxdServerLabel, isCtxdReadOnlyDatabaseConfigured } from "./ctxd-readonly-db.js";

function requireSameOrigin(req: import("express").Request, res: import("express").Response, next: import("express").NextFunction): void {
  const origin = req.get("origin");
  if (!origin) { next(); return; }
  const expected = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
  if (origin !== expected) { res.status(403).json({ error: "ADMIN_ORIGIN_REJECTED" }); return; }
  next();
}

type AuditRow = RowDataPacket & { id: string; action: string; display_name: string | null; email: string | null; ip_address: string | null; created_at: Date };
type CountRow = RowDataPacket & { total: number };
type PlayerRow = RowDataPacket & { player_id: number; player_name: string; player_lv: number; status: number; vip_lv: number; force_id: number };
type RouletteRow = RowDataPacket & { player_id: number; player_name: string; total_times: number; has_times: number };
type ServerConfigRow = RowDataPacket & { time: number | null };
type MonthRow = RowDataPacket & { player_id: number; player_name: string; player_lv: number; card_id: number | null; last_active_date: string | null; last_receive_date: string | null; remaining_days: number | null; card_record_count: number };
type ChariotRow = RowDataPacket & { bag_vid: number; player_name: string; star_lv: number; improvement_lv: number; att_aptitude: number; def_aptitude: number; hp_aptitude: number };

function pagination(req: import("express").Request): { page: number; limit: number; offset: number } | null {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 5);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000 ||
      !Number.isSafeInteger(limit) || limit < 1 || limit > 100) return null;
  return { page, limit, offset: (page - 1) * limit };
}

function searchText(req: import("express").Request): string | null {
  const value = req.query.q;
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > 80) return null;
  return value.trim();
}

function requireCtxdReadOnly(res: import("express").Response): boolean {
  if (!isCtxdReadOnlyDatabaseConfigured()) {
    res.status(503).json({
      error: "CTXD_READONLY_DATABASE_NOT_CONFIGURED",
      message: "Chưa cấu hình tài khoản MySQL chỉ đọc cho database CTXD.",
    });
    return false;
  }
  return true;
}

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
    let ctxdReadOnly = "not_configured";
    if (isCtxdReadOnlyDatabaseConfigured()) {
      try { await getCtxdReadOnlyDb().query("SELECT 1"); ctxdReadOnly = "connected"; }
      catch { ctxdReadOnly = "disconnected"; }
    }
    res.json({ status: "ok", service: "gm-admin-api", gmDatabase: "connected", ctxdReadOnlyDatabase: ctxdReadOnly, ctxdServerLabel: isCtxdReadOnlyDatabaseConfigured() ? getCtxdServerLabel() : null });
  } catch (error) { next(error); }
});

// These adapters issue SELECT statements only and use a separately provisioned CTXD read-only DB account.

adminRouter.get("/overview", requireAdminAuth, requireAdminPermission("dashboard.read"), async (_req, res, next) => {
  if (!requireCtxdReadOnly(res)) return;
  try {
    const [rows] = await getCtxdReadOnlyDb().execute<(CountRow & { locked_accounts: number; vip5_plus: number })[]>(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(status = 1), 0) AS locked_accounts,
              COALESCE(SUM(vip_lv >= 5), 0) AS vip5_plus
       FROM player`,
    );
    const row = rows[0];
    res.json({
      source: "CTXD_READ_ONLY",
      serverLabel: getCtxdServerLabel(),
      totalPlayers: Number(row?.total ?? 0),
      lockedAccounts: Number(row?.locked_accounts ?? 0),
      vip5Plus: Number(row?.vip5_plus ?? 0),
    });
  } catch (error) { next(error); }
});

adminRouter.get("/players", requireAdminAuth, requireAdminPermission("players.read"), async (req, res, next) => {
  const paging = pagination(req);
  const search = searchText(req);
  if (!paging || search === null) { res.status(400).json({ error: "INVALID_QUERY", message: "Tham số phân trang hoặc tìm kiếm không hợp lệ." }); return; }
  if (!requireCtxdReadOnly(res)) return;
  try {
    const where = search ? "WHERE player_name LIKE ? OR CAST(player_id AS CHAR) LIKE ?" : "";
    const params: Array<string | number> = search ? [`%${search}%`, `%${search}%`] : [];
    const [countRows] = await getCtxdReadOnlyDb().execute<CountRow[]>(`SELECT COUNT(*) AS total FROM player ${where}`, params);
    const [rows] = await getCtxdReadOnlyDb().execute<PlayerRow[]>(
      `SELECT player_id, player_name, player_lv, status, vip_lv, force_id
       FROM player ${where}
       ORDER BY player_id DESC LIMIT ? OFFSET ?`,
      [...params, paging.limit, paging.offset],
    );
    const serverLabel = getCtxdServerLabel();
    res.json({
      source: "CTXD_READ_ONLY",
      serverLabel,
      page: paging.page,
      pageSize: paging.limit,
      total: Number(countRows[0]?.total ?? 0),
      items: rows.map((row) => ({
        id: row.player_id,
        name: row.player_name,
        server: serverLabel,
        level: row.player_lv,
        vip: row.vip_lv,
        nation: row.force_id === 1 ? "Ngụy" : row.force_id === 2 ? "Thục" : row.force_id === 3 ? "Ngô" : "Chưa phân quốc",
        status: row.status === 1 ? "Bị khóa" : row.status === 0 ? "Đang mở" : "Không xác định",
      })),
    });
  } catch (error) { next(error); }
});

adminRouter.get("/roulette", requireAdminAuth, requireAdminPermission("roulette.read"), async (req, res, next) => {
  const paging = pagination(req);
  const search = searchText(req);
  if (!paging || search === null) { res.status(400).json({ error: "INVALID_QUERY", message: "Tham số phân trang hoặc tìm kiếm không hợp lệ." }); return; }
  if (!requireCtxdReadOnly(res)) return;
  try {
    const where = search ? "WHERE p.player_name LIKE ? OR CAST(p.player_id AS CHAR) LIKE ?" : "";
    const params: Array<string | number> = search ? [`%${search}%`, `%${search}%`] : [];
    const [countRows] = await getCtxdReadOnlyDb().execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM turntable_info t INNER JOIN player p ON p.player_id = t.player_id ${where}`,
      params,
    );
    const [rows] = await getCtxdReadOnlyDb().execute<RouletteRow[]>(
      `SELECT p.player_id, p.player_name, t.total_times, t.has_times
       FROM turntable_info t INNER JOIN player p ON p.player_id = t.player_id
       ${where}
       ORDER BY p.player_id DESC LIMIT ? OFFSET ?`,
      [...params, paging.limit, paging.offset],
    );
    const serverLabel = getCtxdServerLabel();
    res.json({
      source: "CTXD_READ_ONLY",
      serverLabel,
      page: paging.page,
      pageSize: paging.limit,
      total: Number(countRows[0]?.total ?? 0),
      items: rows.map((row) => ({
        id: row.player_id,
        name: row.player_name,
        server: serverLabel,
        total: row.total_times,
        available: row.has_times,
      })),
    });
  } catch (error) { next(error); }
});



adminRouter.get("/vip", requireAdminAuth, requireAdminPermission("vip.read"), async (req, res, next) => {
  const paging = pagination(req);
  const search = searchText(req);
  if (!paging || search === null) { res.status(400).json({ error: "INVALID_QUERY", message: "Tham số phân trang hoặc tìm kiếm không hợp lệ." }); return; }
  if (!requireCtxdReadOnly(res)) return;
  try {
    const where = search ? "WHERE player_name LIKE ? OR CAST(player_id AS CHAR) LIKE ?" : "";
    const params: Array<string | number> = search ? [`%${search}%`, `%${search}%`] : [];
    const [countRows] = await getCtxdReadOnlyDb().execute<CountRow[]>(`SELECT COUNT(*) AS total FROM player ${where}`, params);
    const [rows] = await getCtxdReadOnlyDb().execute<PlayerRow[]>(
      `SELECT player_id, player_name, player_lv, status, vip_lv, force_id
       FROM player ${where}
       ORDER BY player_id DESC LIMIT ? OFFSET ?`,
      [...params, paging.limit, paging.offset],
    );
    const serverLabel = getCtxdServerLabel();
    res.json({
      source: "CTXD_READ_ONLY", serverLabel, page: paging.page, pageSize: paging.limit,
      total: Number(countRows[0]?.total ?? 0),
      items: rows.map((row) => ({
        id: row.player_id, name: row.player_name, server: serverLabel, level: row.player_lv, vip: row.vip_lv,
        nation: row.force_id === 1 ? "Ngụy" : row.force_id === 2 ? "Thục" : row.force_id === 3 ? "Ngô" : "Chưa phân quốc",
      })),
    });
  } catch (error) { next(error); }
});

adminRouter.get("/month", requireAdminAuth, requireAdminPermission("month.read"), async (req, res, next) => {
  const paging = pagination(req);
  const search = searchText(req);
  if (!paging || search === null) { res.status(400).json({ error: "INVALID_QUERY", message: "Tham số phân trang hoặc tìm kiếm không hợp lệ." }); return; }
  if (!requireCtxdReadOnly(res)) return;
  try {
    const where = search ? "WHERE p.player_name LIKE ? OR CAST(p.player_id AS CHAR) LIKE ?" : "";
    const params: Array<string | number> = search ? [`%${search}%`, `%${search}%`] : [];
    const [countRows] = await getCtxdReadOnlyDb().execute<CountRow[]>(`SELECT COUNT(*) AS total FROM player p ${where}`, params);
    const [rows] = await getCtxdReadOnlyDb().execute<MonthRow[]>(`SELECT p.player_id, p.player_name, p.player_lv, pmc.card_id, pmc.last_active_date, pmc.last_receive_date, CASE WHEN pmc.card_id = 1 THEN 7 - DATEDIFF(CURDATE(), DATE(pmc.last_active_date)) WHEN pmc.card_id = 2 THEN 30 - DATEDIFF(CURDATE(), DATE(pmc.last_active_date)) ELSE NULL END AS remaining_days, (SELECT COUNT(*) FROM player_month_card all_cards WHERE all_cards.player_id = p.player_id) AS card_record_count FROM player p LEFT JOIN player_month_card pmc ON pmc.vid = (SELECT MIN(first_card.vid) FROM player_month_card first_card WHERE first_card.player_id = p.player_id) ${where} ORDER BY p.player_id DESC LIMIT ? OFFSET ?`, [...params, paging.limit, paging.offset]);
    const serverLabel = getCtxdServerLabel();
    res.json({ source: "CTXD_READ_ONLY", serverLabel, page: paging.page, pageSize: paging.limit, total: Number(countRows[0]?.total ?? 0), items: rows.map((row) => ({ id: row.player_id, name: row.player_name, server: serverLabel, level: row.player_lv, card: row.card_id === 1 ? "7 ngày" : row.card_id === 2 ? "30 ngày" : row.card_id === null ? "Chưa kích hoạt" : `Loại thẻ ${row.card_id}`, activated: row.last_active_date ?? "—", lastReceived: row.last_receive_date ?? "—", remainingDays: row.remaining_days === null ? "—" : Number(row.remaining_days), state: row.card_id === null ? "Chưa kích hoạt" : row.remaining_days === null ? "Không xác định" : Number(row.remaining_days) > 0 ? "Còn hạn" : "Hết hạn", cardRecords: Number(row.card_record_count) })) });
  } catch (error) { next(error); }
});
adminRouter.get("/chariot", requireAdminAuth, requireAdminPermission("chariot.read"), async (req, res, next) => {
  const paging = pagination(req);
  const search = searchText(req);
  if (!paging || search === null) { res.status(400).json({ error: "INVALID_QUERY", message: "Tham số phân trang hoặc tìm kiếm không hợp lệ." }); return; }
  if (!requireCtxdReadOnly(res)) return;
  try {
    const where = search ? "WHERE c.improvement_lv = 50 AND (p.player_name LIKE ? OR CAST(c.bag_vid AS CHAR) LIKE ?)" : "WHERE c.improvement_lv = 50";
    const params: Array<string | number> = search ? [`%${search}%`, `%${search}%`] : [];
    const join = "FROM player_chariot c INNER JOIN player p ON p.unique_id = c.unique_id";
    const [countRows] = await getCtxdReadOnlyDb().execute<CountRow[]>(`SELECT COUNT(*) AS total ${join} ${where}`, params);
    const [rows] = await getCtxdReadOnlyDb().execute<ChariotRow[]>(`SELECT c.bag_vid, p.player_name, c.star_lv, c.improvement_lv, c.att_aptitude, c.def_aptitude, c.hp_aptitude ${join} ${where} ORDER BY c.bag_vid DESC LIMIT ? OFFSET ?`, [...params, paging.limit, paging.offset]);
    const serverLabel = getCtxdServerLabel();
    res.json({ source: "CTXD_READ_ONLY", serverLabel, page: paging.page, pageSize: paging.limit, total: Number(countRows[0]?.total ?? 0), items: rows.map((row) => ({ id: row.bag_vid, name: row.player_name, server: serverLabel, stars: row.star_lv, level: row.improvement_lv, attack: row.att_aptitude, defense: row.def_aptitude, hp: row.hp_aptitude })) });
  } catch (error) { next(error); }
});
adminRouter.get("/server-config", requireAdminAuth, requireAdminPermission("servers.read"), async (_req, res, next) => {
  if (!requireCtxdReadOnly(res)) return;
  try {
    const [rows] = await getCtxdReadOnlyDb().execute<ServerConfigRow[]>(
      "SELECT time FROM server_config WHERE id = 1 LIMIT 1",
    );
    res.json({
      source: "CTXD_READ_ONLY",
      serverLabel: getCtxdServerLabel(),
      openTimeUnix: rows[0]?.time === null || rows[0]?.time === undefined ? null : Number(rows[0].time),
    });
  } catch (error) { next(error); }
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
