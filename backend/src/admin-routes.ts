import { Router } from "express";
import { adminLogin, adminLogout, adminMe, hashAdminPassword, isAllowedAdminOrigin, recordAdminAudit, requireAdminAuth, requireAdminPermission } from "./admin-auth.js";
import { isAdminDatabaseConfigured, getAdminDb } from "./admin-db.js";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import { randomUUID } from "node:crypto";
import { getCtxdReadOnlyDb, getCtxdServer, isCtxdReadOnlyDatabaseConfigured, listCtxdServers } from "./ctxd-readonly-db.js";
import { getCtxdMailWriteDb, isCtxdMailWriteDatabaseConfigured } from "./ctxd-mail-write-db.js";
import { buildGmRewardAttachment } from "./gm-reward-mail.js";
import { CTXD_REQUIRED_SCHEMA, inspectCtxdSchema } from "./ctxd-schema.js";
import { getGmItemCatalog, getGmItemCatalogDiagnostics, searchGmItemCatalog, type GmItemCategory } from "./gm-item-catalog.js";

function requireSameOrigin(req: import("express").Request, res: import("express").Response, next: import("express").NextFunction): void {
  const origin = req.get("origin");
  const expected = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
  if (!isAllowedAdminOrigin(origin, expected)) { res.status(403).json({ error: "ADMIN_ORIGIN_REJECTED" }); return; }
  next();
}

type AuditRow = RowDataPacket & { id: string; action: string; display_name: string | null; email: string | null; ip_address: string | null; created_at: Date };
type CountRow = RowDataPacket & { total: number };
type SchemaColumnRow = RowDataPacket & { TABLE_NAME: string; COLUMN_NAME: string; DATA_TYPE: string; COLUMN_KEY: string };
type ManagedAdminRow = RowDataPacket & { id: string; email: string; display_name: string; role: string; status: "ACTIVE" | "DISABLED"; created_at: Date; updated_at: Date };
type ManagedAdminStateRow = RowDataPacket & { id: string; role: string; status: "ACTIVE" | "DISABLED" };
type PlayerRow = RowDataPacket & { player_id: number; player_name: string; player_lv: number; status: number; vip_lv: number; force_id: number };
type RouletteRow = RowDataPacket & { player_id: number; player_name: string; total_times: number; has_times: number };
type ServerConfigRow = RowDataPacket & { time: number | null };
type MonthRow = RowDataPacket & { player_id: number; player_name: string; player_lv: number; card_id: number | null; last_active_date: string | null; last_receive_date: string | null; remaining_days: number | null; card_record_count: number };
type ChariotRow = RowDataPacket & { bag_vid: number; player_name: string; star_lv: number; improvement_lv: number; att_aptitude: number; def_aptitude: number; hp_aptitude: number };

async function auditOnConnection(connection: PoolConnection, adminId: string, action: string, req: import("express").Request): Promise<void> {
  await connection.execute(
    "INSERT INTO gm_admin_audit_events (id, admin_user_id, action, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)",
    [randomUUID(), adminId, action, req.ip ?? null, req.get("user-agent")?.slice(0, 500) ?? null],
  );
}

function pagination(req: import("express").Request, defaultLimit = 5): { page: number; limit: number; offset: number } | null {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? defaultLimit);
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

function requireCtxdReadOnly(req: import("express").Request, res: import("express").Response): { id: string; label: string; serverId: string | null; db: ReturnType<typeof getCtxdReadOnlyDb> } | null {
  if (!isCtxdReadOnlyDatabaseConfigured()) {
    res.status(503).json({ error: "CTXD_READONLY_DATABASE_NOT_CONFIGURED", message: "Chưa cấu hình tài khoản MySQL chỉ đọc cho database CTXD." });
    return null;
  }
  const requested = typeof req.query.server === "string" ? req.query.server.trim().toLowerCase() : undefined;
  const server = getCtxdServer(requested);
  if (!server) {
    res.status(400).json({ error: "CTXD_SERVER_REQUIRED", message: requested ? "Máy chủ không nằm trong danh sách cấu hình." : "Cần chọn một máy chủ CTXD trước khi truy vấn." });
    return null;
  }
  return { ...server, db: getCtxdReadOnlyDb(server.id) };
}

export const adminRouter = Router();

// Enforce CSRF/origin validation centrally for every unsafe method, including future routes.
adminRouter.use((req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return requireSameOrigin(req, res, next);
  next();
});
adminRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Vary", "Origin");
  next();
});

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
    const configured = listCtxdServers();
    const ctxdServers: Array<{ id: string; label: string; serverId: string | null; status: string }> = [];
    for (const server of configured) {
      let status = "disconnected";
      try { await getCtxdReadOnlyDb(server.id).query("SELECT 1"); status = "connected"; } catch { status = "disconnected"; }
      ctxdServers.push({ ...server, status });
    }
    const connectedCount = ctxdServers.filter((server) => server.status === "connected").length;
    const ctxdReadOnlyDatabase = configured.length === 0 ? "not_configured" : connectedCount === configured.length ? "connected" : connectedCount > 0 ? "partial" : "disconnected";
    res.json({
      status: "ok", service: "gm-admin-api", gmDatabase: "connected", ctxdReadOnlyDatabase,
      ctxdServerLabel: configured.length === 1 ? configured[0]!.label : null, ctxdServers,
    });
  } catch (error) { next(error); }
});

adminRouter.get("/server-catalog", requireAdminAuth, requireAdminPermission("dashboard.read"), (_req, res) => {
  res.json({ servers: listCtxdServers() });
});


// Original GM item allowlist, parsed from package/qqsg/127.0.0.1/gm/item.txt.
// This is a static catalog only; it does not grant items or write to the game database.
adminRouter.get("/catalog/items", requireAdminAuth, requireAdminPermission("items.read"), (req, res) => {
  const paging = pagination(req, 25);
  const search = searchText(req);
  const categoryValue = req.query.category;
  const categories: GmItemCategory[] = ["hero", "item", "currency", "resource", "other"];
  const category = categoryValue === undefined || categoryValue === "all" ? "all" : categoryValue;
  if (!paging || search === null || (category !== "all" && (typeof category !== "string" || !categories.includes(category as GmItemCategory)))) {
    res.status(400).json({ error: "INVALID_QUERY", message: "Tham số tìm kiếm, phân loại hoặc phân trang không hợp lệ." }); return;
  }
  const all = getGmItemCatalog();
  const filtered = searchGmItemCatalog(search, category as GmItemCategory | "all");
  const categoryCounts = Object.fromEntries(categories.map((key) => [key, all.filter((item) => item.category === key).length]));
  res.json({
    source: "ORIGINAL_GM_ITEM_TXT",
    sourcePath: "package/qqsg/127.0.0.1/gm/item.txt",
    page: paging.page,
    pageSize: paging.limit,
    total: filtered.length,
    categoryCounts,
    ignoredSourceLines: getGmItemCatalogDiagnostics().ignoredLines,
    items: filtered.slice(paging.offset, paging.offset + paging.limit),
  });
});


type RewardLedgerRow = RowDataPacket & {
  request_id: string; server_id: string; player_id: number; player_name: string | null;
  item_code: string; quantity: number; attachment: string; status: "PROCESSING" | "SENT";
  mail_vid: number | null; created_at: Date; sent_at: Date | null;
};
type RewardPlayerRow = RowDataPacket & { player_id: number; player_name: string };
type ExistingMailRow = RowDataPacket & { vid: number; to_id: number; attachment: string };

adminRouter.get("/rewards/mail/history", requireAdminAuth, requireAdminPermission("rewards.read"), async (req, res, next) => {
  const paging = pagination(req, 20);
  const serverId = typeof req.query.server === "string" ? req.query.server.trim().toLowerCase() : "";
  if (!paging || !serverId || !getCtxdServer(serverId)) {
    res.status(400).json({ error: "INVALID_QUERY", message: "Cần chọn máy chủ hợp lệ và tham số phân trang." }); return;
  }
  try {
    const [countRows] = await getAdminDb().execute<CountRow[]>(
      "SELECT COUNT(*) AS total FROM gm_reward_mail_deliveries WHERE server_id = ?", [serverId],
    );
    const [rows] = await getAdminDb().execute<RewardLedgerRow[]>(
      "SELECT request_id, server_id, player_id, player_name, item_code, quantity, attachment, status, mail_vid, created_at, sent_at FROM gm_reward_mail_deliveries WHERE server_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?",
      [serverId, paging.limit, paging.offset],
    );
    res.json({
      page: paging.page, pageSize: paging.limit, total: Number(countRows[0]?.total ?? 0),
      deliveries: rows.map((row) => ({
        requestId: row.request_id, serverId: row.server_id, playerId: row.player_id,
        playerName: row.player_name, itemCode: row.item_code, quantity: row.quantity,
        attachment: row.attachment, status: row.status, mailVid: row.mail_vid,
        createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
        sentAt: row.sent_at instanceof Date ? row.sent_at.toISOString() : row.sent_at ? String(row.sent_at) : null,
      })),
    });
  } catch (error) { next(error); }
});

adminRouter.post("/rewards/mail", requireAdminAuth, requireAdminPermission("rewards.send"), async (req, res, next) => {
  const serverId = typeof req.body?.server === "string" ? req.body.server.trim().toLowerCase() : "";
  const playerId = Number(req.body?.playerId);
  const itemCode = typeof req.body?.itemCode === "string" ? req.body.itemCode : "";
  const quantity = Number(req.body?.quantity);
  const requestId = typeof req.body?.requestId === "string" ? req.body.requestId.toLowerCase() : "";
  const adminId = req.admin?.id;
  if (!adminId || !/^[a-z0-9_-]{1,24}$/.test(serverId) ||
      !Number.isSafeInteger(playerId) || playerId < 1 ||
      !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 9999 ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(requestId)) {
    res.status(400).json({ error: "INVALID_REWARD_INPUT", message: "Máy chủ, Player ID, số lượng hoặc mã yêu cầu không hợp lệ. Số lượng giới hạn 1–9.999." }); return;
  }
  const server = getCtxdServer(serverId);
  if (!server) { res.status(400).json({ error: "CTXD_SERVER_REQUIRED", message: "Máy chủ không nằm trong danh sách cấu hình." }); return; }
  if (!isCtxdMailWriteDatabaseConfigured(server.id)) {
    res.status(503).json({ error: "CTXD_MAIL_WRITER_NOT_CONFIGURED", message: "Chưa cấu hình tài khoản MySQL riêng có quyền gửi thư cho máy chủ này." }); return;
  }
  let attachment: string;
  try { attachment = buildGmRewardAttachment(itemCode, quantity); }
  catch (error) {
    res.status(400).json({ error: "INVALID_REWARD_ITEM", message: error instanceof Error ? error.message : "Mã phần thưởng không hợp lệ." }); return;
  }

  const adminConnection = await getAdminDb().getConnection();
  let gameConnection: PoolConnection | undefined;
  let adminTransaction = false;
  let gameTransaction = false;
  try {
    gameConnection = await getCtxdMailWriteDb(server.id).getConnection();
    const gameConn = gameConnection;
    await adminConnection.beginTransaction(); adminTransaction = true;
    await gameConn.beginTransaction(); gameTransaction = true;

    const [playerRows] = await gameConn.execute<RewardPlayerRow[]>(
      "SELECT player_id, player_name FROM player WHERE player_id = ? LIMIT 1", [playerId],
    );
    const player = playerRows[0];
    if (!player) {
      await gameConn.rollback(); gameTransaction = false;
      await adminConnection.rollback(); adminTransaction = false;
      res.status(404).json({ error: "PLAYER_NOT_FOUND", message: "Không tìm thấy nhân vật trên máy chủ đã chọn." }); return;
    }

    try {
      await adminConnection.execute(
        "INSERT INTO gm_reward_mail_deliveries (request_id, admin_user_id, server_id, player_id, player_name, item_code, quantity, attachment, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PROCESSING')",
        [requestId, adminId, server.id, player.player_id, player.player_name, itemCode, quantity, attachment],
      );
    } catch (error) {
      if ((error as { code?: string }).code !== "ER_DUP_ENTRY") throw error;
    }

    const [ledgerRows] = await adminConnection.execute<RewardLedgerRow[]>(
      "SELECT request_id, server_id, player_id, player_name, item_code, quantity, attachment, status, mail_vid, created_at, sent_at FROM gm_reward_mail_deliveries WHERE request_id = ? FOR UPDATE",
      [requestId],
    );
    const ledger = ledgerRows[0];
    if (!ledger || ledger.server_id !== server.id || Number(ledger.player_id) !== player.player_id ||
        ledger.item_code !== itemCode || Number(ledger.quantity) !== quantity || ledger.attachment !== attachment) {
      await gameConn.rollback(); gameTransaction = false;
      await adminConnection.rollback(); adminTransaction = false;
      res.status(409).json({ error: "IDEMPOTENCY_KEY_CONFLICT", message: "Mã yêu cầu đã được dùng cho một nội dung gửi khác." }); return;
    }
    if (ledger.status === "SENT" && ledger.mail_vid !== null) {
      await gameConn.rollback(); gameTransaction = false;
      await adminConnection.commit(); adminTransaction = false;
      res.json({ success: true, alreadySent: true, mailVid: ledger.mail_vid, playerId: player.player_id, playerName: player.player_name, attachment, serverLabel: server.label });
      return;
    }

    const [existingRows] = await gameConn.execute<ExistingMailRow[]>(
      "SELECT vid, to_id, attachment FROM mail WHERE to_id = ? AND guid = ? LIMIT 1",
      [player.player_id, requestId],
    );
    const existingMail = existingRows[0];
    if (existingMail && (Number(existingMail.to_id) !== player.player_id || existingMail.attachment !== attachment)) {
      await gameConn.rollback(); gameTransaction = false;
      await adminConnection.rollback(); adminTransaction = false;
      res.status(409).json({ error: "MAIL_GUID_CONFLICT", message: "Mã yêu cầu đã tồn tại trong hộp thư với nội dung khác." }); return;
    }

    let mailVid: number;
    if (existingMail) {
      mailVid = Number(existingMail.vid);
    } else {
      const [insertResult] = await gameConn.execute<ResultSetHeader>(
        "INSERT INTO mail (mail_time, expire_time, type, from_id, from_name, to_id, title, content, attachment, has_read, has_deleted, attachment_attribute, start_time, guid, item) VALUES (NOW(), DATE_ADD(NOW(), INTERVAL 80 HOUR), 1, 0, 'T_COMM_10005', ?, '', '', ?, 0, 0, 'GM2', NOW(), ?, ?)",
        [player.player_id, attachment, requestId, attachment],
      );
      mailVid = Number(insertResult.insertId);
    }
    await gameConn.commit(); gameTransaction = false;

    await adminConnection.execute(
      "UPDATE gm_reward_mail_deliveries SET player_name = ?, status = 'SENT', mail_vid = ?, sent_at = CURRENT_TIMESTAMP(3) WHERE request_id = ?",
      [player.player_name, mailVid, requestId],
    );
    await auditOnConnection(adminConnection, adminId, "reward.mail.send", req);
    await adminConnection.commit(); adminTransaction = false;

    res.status(201).json({
      success: true, alreadySent: false, mailVid, playerId: player.player_id,
      playerName: player.player_name, attachment, serverLabel: server.label,
      expiryHours: 80, deliveryMode: "LEGACY_GM_MAIL_TABLE",
    });
  } catch (error) {
    if (gameTransaction && gameConnection) await gameConnection.rollback().catch(() => undefined);
    if (adminTransaction) await adminConnection.rollback().catch(() => undefined);
    next(error);
  } finally {
    gameConnection?.release();
    adminConnection.release();
  }
});

// These adapters issue SELECT statements only and use a separately provisioned CTXD read-only DB account.

adminRouter.get("/overview", requireAdminAuth, requireAdminPermission("dashboard.read"), async (req, res, next) => {
  const ctxd = requireCtxdReadOnly(req, res); if (!ctxd) return;
  try {
    const [rows] = await ctxd.db.execute<(CountRow & { locked_accounts: number; vip5_plus: number })[]>(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(status = 1), 0) AS locked_accounts,
              COALESCE(SUM(vip_lv >= 5), 0) AS vip5_plus
       FROM player`,
    );
    const row = rows[0];
    res.json({
      source: "CTXD_READ_ONLY",
      serverLabel: ctxd.label,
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
  const ctxd = requireCtxdReadOnly(req, res); if (!ctxd) return;
  try {
    const where = search ? "WHERE player_name LIKE ? OR CAST(player_id AS CHAR) LIKE ?" : "";
    const params: Array<string | number> = search ? [`%${search}%`, `%${search}%`] : [];
    const [countRows] = await ctxd.db.execute<CountRow[]>(`SELECT COUNT(*) AS total FROM player ${where}`, params);
    const [rows] = await ctxd.db.execute<PlayerRow[]>(
      `SELECT player_id, player_name, player_lv, status, vip_lv, force_id
       FROM player ${where}
       ORDER BY player_id DESC LIMIT ? OFFSET ?`,
      [...params, paging.limit, paging.offset],
    );
    const serverLabel = ctxd.label;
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
  const ctxd = requireCtxdReadOnly(req, res); if (!ctxd) return;
  try {
    const where = search ? "WHERE p.player_name LIKE ? OR CAST(p.player_id AS CHAR) LIKE ?" : "";
    const params: Array<string | number> = search ? [`%${search}%`, `%${search}%`] : [];
    const [countRows] = await ctxd.db.execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM turntable_info t INNER JOIN player p ON p.player_id = t.player_id ${where}`,
      params,
    );
    const [rows] = await ctxd.db.execute<RouletteRow[]>(
      `SELECT p.player_id, p.player_name, t.total_times, t.has_times
       FROM turntable_info t INNER JOIN player p ON p.player_id = t.player_id
       ${where}
       ORDER BY p.player_id DESC LIMIT ? OFFSET ?`,
      [...params, paging.limit, paging.offset],
    );
    const serverLabel = ctxd.label;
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
  const ctxd = requireCtxdReadOnly(req, res); if (!ctxd) return;
  try {
    const where = search ? "WHERE player_name LIKE ? OR CAST(player_id AS CHAR) LIKE ?" : "";
    const params: Array<string | number> = search ? [`%${search}%`, `%${search}%`] : [];
    const [countRows] = await ctxd.db.execute<CountRow[]>(`SELECT COUNT(*) AS total FROM player ${where}`, params);
    const [rows] = await ctxd.db.execute<PlayerRow[]>(
      `SELECT player_id, player_name, player_lv, status, vip_lv, force_id
       FROM player ${where}
       ORDER BY player_id DESC LIMIT ? OFFSET ?`,
      [...params, paging.limit, paging.offset],
    );
    const serverLabel = ctxd.label;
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
  const ctxd = requireCtxdReadOnly(req, res); if (!ctxd) return;
  try {
    const where = search ? "WHERE p.player_name LIKE ? OR CAST(p.player_id AS CHAR) LIKE ?" : "";
    const params: Array<string | number> = search ? [`%${search}%`, `%${search}%`] : [];
    const [countRows] = await ctxd.db.execute<CountRow[]>(`SELECT COUNT(*) AS total FROM player p ${where}`, params);
    const [rows] = await ctxd.db.execute<MonthRow[]>(`SELECT p.player_id, p.player_name, p.player_lv, pmc.card_id, pmc.last_active_date, pmc.last_receive_date, CASE WHEN pmc.card_id = 1 THEN 7 - FLOOR(TIMESTAMPDIFF(SECOND, DATE(pmc.last_active_date), NOW()) / 86400) WHEN pmc.card_id = 2 THEN 30 - FLOOR(TIMESTAMPDIFF(SECOND, DATE(pmc.last_active_date), NOW()) / 86400) ELSE NULL END AS remaining_days, (SELECT COUNT(*) FROM player_month_card all_cards WHERE all_cards.player_id = p.player_id) AS card_record_count FROM player p LEFT JOIN player_month_card pmc ON pmc.vid = (SELECT MIN(first_card.vid) FROM player_month_card first_card WHERE first_card.player_id = p.player_id) ${where} ORDER BY p.player_id DESC LIMIT ? OFFSET ?`, [...params, paging.limit, paging.offset]);
    const serverLabel = ctxd.label;
    res.json({ source: "CTXD_READ_ONLY", serverLabel, page: paging.page, pageSize: paging.limit, total: Number(countRows[0]?.total ?? 0), items: rows.map((row) => { const recordCount = Number(row.card_record_count); const duplicate = recordCount > 1; const remaining = row.remaining_days === null ? null : Number(row.remaining_days); return { id: row.player_id, name: row.player_name, server: serverLabel, level: row.player_lv, card: duplicate ? `Nhiều bản ghi (${recordCount})` : row.card_id === 1 ? "7 ngày" : row.card_id === 2 ? "30 ngày" : row.card_id === null ? "Chưa kích hoạt" : `Loại thẻ ${row.card_id}`, activated: duplicate ? "Cần đối chiếu" : row.last_active_date ?? "—", lastReceived: duplicate ? "Cần đối chiếu" : row.last_receive_date ?? "—", remainingDays: duplicate || remaining === null ? "—" : remaining, state: duplicate ? "Cần đối chiếu" : row.card_id === null ? "Chưa kích hoạt" : remaining === null ? "Không xác định" : remaining > 0 ? "Còn hạn" : "Hết hạn", cardRecords: recordCount }; }) });
  } catch (error) { next(error); }
});
adminRouter.get("/chariot", requireAdminAuth, requireAdminPermission("chariot.read"), async (req, res, next) => {
  const paging = pagination(req);
  const search = searchText(req);
  if (!paging || search === null) { res.status(400).json({ error: "INVALID_QUERY", message: "Tham số phân trang hoặc tìm kiếm không hợp lệ." }); return; }
  const ctxd = requireCtxdReadOnly(req, res); if (!ctxd) return;
  try {
    const where = search ? "WHERE c.improvement_lv = 50 AND (p.player_name LIKE ? OR CAST(c.bag_vid AS CHAR) LIKE ?)" : "WHERE c.improvement_lv = 50";
    const params: Array<string | number> = search ? [`%${search}%`, `%${search}%`] : [];
    const join = "FROM player_chariot c INNER JOIN player p ON p.unique_id = c.unique_id";
    const [countRows] = await ctxd.db.execute<CountRow[]>(`SELECT COUNT(*) AS total ${join} ${where}`, params);
    const [rows] = await ctxd.db.execute<ChariotRow[]>(`SELECT c.bag_vid, p.player_name, c.star_lv, c.improvement_lv, c.att_aptitude, c.def_aptitude, c.hp_aptitude ${join} ${where} ORDER BY c.bag_vid DESC LIMIT ? OFFSET ?`, [...params, paging.limit, paging.offset]);
    const serverLabel = ctxd.label;
    res.json({ source: "CTXD_READ_ONLY", serverLabel, page: paging.page, pageSize: paging.limit, total: Number(countRows[0]?.total ?? 0), items: rows.map((row) => ({ id: row.bag_vid, name: row.player_name, server: serverLabel, stars: row.star_lv, level: row.improvement_lv, attack: row.att_aptitude, defense: row.def_aptitude, hp: row.hp_aptitude })) });
  } catch (error) { next(error); }
});
adminRouter.get("/schema-check", requireAdminAuth, requireAdminPermission("dashboard.read"), async (req, res, next) => {
  const ctxd = requireCtxdReadOnly(req, res); if (!ctxd) return;
  try {
    const tableNames = Object.keys(CTXD_REQUIRED_SCHEMA);
    const placeholders = tableNames.map(() => "?").join(",");
    const [columns] = await ctxd.db.execute<SchemaColumnRow[]>(`SELECT c.TABLE_NAME, c.COLUMN_NAME, c.DATA_TYPE, c.COLUMN_KEY FROM information_schema.COLUMNS c WHERE c.TABLE_SCHEMA = DATABASE() AND c.TABLE_NAME IN (${placeholders})`, tableNames);
    const check = inspectCtxdSchema(columns);
    const [clockRows] = await ctxd.db.query<Array<RowDataPacket & { session_time_zone: string; global_time_zone: string; database_now: string; utc_now: string }>>("SELECT @@session.time_zone AS session_time_zone, @@global.time_zone AS global_time_zone, CAST(NOW() AS CHAR) AS database_now, CAST(UTC_TIMESTAMP() AS CHAR) AS utc_now");
    const clock = clockRows[0];
    res.json({ source: "CTXD_READ_ONLY_SCHEMA", serverKey: ctxd.id, serverLabel: ctxd.label, serverId: ctxd.serverId, databaseClock: clock ? { sessionTimeZone: clock.session_time_zone, globalTimeZone: clock.global_time_zone, databaseNow: clock.database_now, utcNow: clock.utc_now } : null, ...check, snapshot: "packaged s1.sql", checkedAt: new Date().toISOString() });
  } catch (error) { next(error); }
});
adminRouter.get("/admins", requireAdminAuth, requireAdminPermission("admins.manage"), async (_req, res, next) => {
  try {
    const [rows] = await getAdminDb().execute<ManagedAdminRow[]>("SELECT id, email, display_name, role, status, created_at, updated_at FROM gm_admin_users ORDER BY created_at DESC");
    res.json({ admins: rows.map((row) => ({ id: row.id, email: row.email, displayName: row.display_name, role: row.role, status: row.status, createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at), updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at) })) });
  } catch (error) { next(error); }
});

adminRouter.post("/admins", requireSameOrigin, requireAdminAuth, requireAdminPermission("admins.manage"), async (req, res, next) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const displayName = typeof req.body?.displayName === "string" ? req.body.displayName.trim() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const role = req.body?.role;
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 190 || displayName.length < 2 || displayName.length > 100 || password.length < 12 || password.length > 128 || !["ADMIN", "OPERATOR", "VIEWER"].includes(role)) {
    res.status(400).json({ error: "INVALID_ADMIN_INPUT", message: "Email, tên, vai trò hoặc mật khẩu không hợp lệ. Mật khẩu cần 12–128 ký tự." }); return;
  }
  const connection = await getAdminDb().getConnection();
  try {
    const id = randomUUID(); const passwordHash = await hashAdminPassword(password);
    await connection.beginTransaction();
    await connection.execute("INSERT INTO gm_admin_users (id, email, display_name, password_hash, role, status) VALUES (?, ?, ?, ?, ?, 'ACTIVE')", [id, email, displayName, passwordHash, role]);
    await auditOnConnection(connection, req.admin!.id, `ADMIN_CREATED:${id}`, req);
    await connection.commit();
    res.status(201).json({ success: true, id });
  } catch (error) {
    await connection.rollback();
    if ((error as { code?: string }).code === "ER_DUP_ENTRY") { res.status(409).json({ error: "ADMIN_EMAIL_EXISTS", message: "Email quản trị này đã tồn tại." }); return; }
    next(error);
  } finally { connection.release(); }
});

adminRouter.patch("/admins/:id/status", requireSameOrigin, requireAdminAuth, requireAdminPermission("admins.manage"), async (req, res, next) => {
  const id = req.params.id; const status = req.body?.status;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["ACTIVE", "DISABLED"].includes(status)) { res.status(400).json({ error: "INVALID_ADMIN_INPUT", message: "ID hoặc trạng thái tài khoản không hợp lệ." }); return; }
  if (id === req.admin!.id) { res.status(400).json({ error: "SELF_STATUS_CHANGE", message: "Không thể tự khóa tài khoản đang sử dụng." }); return; }
  const connection = await getAdminDb().getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<ManagedAdminStateRow[]>("SELECT id, role, status FROM gm_admin_users WHERE id = ? FOR UPDATE", [id]);
    const target = rows[0];
    if (!target) { await connection.rollback(); res.status(404).json({ error: "ADMIN_NOT_FOUND" }); return; }
    if (target.role === "SUPER_ADMIN" && status === "DISABLED" && target.status === "ACTIVE") {
      const [activeSuperAdmins] = await connection.execute<Array<RowDataPacket & { id: string }>>("SELECT id FROM gm_admin_users WHERE role = 'SUPER_ADMIN' AND status = 'ACTIVE' FOR UPDATE");
      if (activeSuperAdmins.length <= 1) { await connection.rollback(); res.status(409).json({ error: "LAST_SUPER_ADMIN", message: "Không thể khóa SUPER_ADMIN hoạt động cuối cùng." }); return; }
    }
    await connection.execute("UPDATE gm_admin_users SET status = ? WHERE id = ?", [status, id]);
    if (status === "DISABLED") await connection.execute("DELETE FROM gm_admin_sessions WHERE admin_user_id = ?", [id]);
    await auditOnConnection(connection, req.admin!.id, `ADMIN_STATUS_CHANGED:${id}:${status}`, req);
    await connection.commit();
    res.json({ success: true });
  } catch (error) { await connection.rollback(); next(error); }
  finally { connection.release(); }
});

adminRouter.patch("/admins/:id/role", requireSameOrigin, requireAdminAuth, requireAdminPermission("admins.manage"), async (req, res, next) => {
  const id = req.params.id; const role = req.body?.role;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["ADMIN", "OPERATOR", "VIEWER"].includes(role)) { res.status(400).json({ error: "INVALID_ADMIN_INPUT", message: "ID hoặc vai trò tài khoản không hợp lệ." }); return; }
  if (id === req.admin!.id) { res.status(400).json({ error: "SELF_ROLE_CHANGE", message: "Không thể tự thay đổi vai trò đang sử dụng." }); return; }
  const connection = await getAdminDb().getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<ManagedAdminStateRow[]>("SELECT id, role, status FROM gm_admin_users WHERE id = ? FOR UPDATE", [id]);
    if (!rows[0]) { await connection.rollback(); res.status(404).json({ error: "ADMIN_NOT_FOUND" }); return; }
    if (rows[0].role === "SUPER_ADMIN") { await connection.rollback(); res.status(409).json({ error: "SUPER_ADMIN_ROLE_LOCKED", message: "Vai trò SUPER_ADMIN chỉ được quản lý ngoài giao diện thông thường." }); return; }
    await connection.execute("UPDATE gm_admin_users SET role = ? WHERE id = ?", [role, id]);
    await auditOnConnection(connection, req.admin!.id, `ADMIN_ROLE_CHANGED:${id}:${role}`, req);
    await connection.commit();
    res.json({ success: true });
  } catch (error) { await connection.rollback(); next(error); }
  finally { connection.release(); }
});

adminRouter.post("/admins/:id/reset-password", requireSameOrigin, requireAdminAuth, requireAdminPermission("admins.manage"), async (req, res, next) => {
  const id = req.params.id; const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!/^[0-9a-f-]{36}$/i.test(id) || password.length < 12 || password.length > 128) { res.status(400).json({ error: "INVALID_ADMIN_INPUT", message: "ID hoặc mật khẩu không hợp lệ; mật khẩu cần 12–128 ký tự." }); return; }
  if (id === req.admin!.id) { res.status(400).json({ error: "SELF_PASSWORD_RESET", message: "Không thể đặt lại mật khẩu của chính phiên đang sử dụng." }); return; }
  try {
    const passwordHash = await hashAdminPassword(password);
    const connection = await getAdminDb().getConnection();
    try {
      await connection.beginTransaction();
      const [existing] = await connection.execute<ManagedAdminStateRow[]>("SELECT id, role, status FROM gm_admin_users WHERE id = ? FOR UPDATE", [id]);
      if (!existing[0]) { await connection.rollback(); res.status(404).json({ error: "ADMIN_NOT_FOUND" }); return; }
      await connection.execute("UPDATE gm_admin_users SET password_hash = ? WHERE id = ?", [passwordHash, id]);
      await connection.execute("DELETE FROM gm_admin_sessions WHERE admin_user_id = ?", [id]);
      await auditOnConnection(connection, req.admin!.id, `ADMIN_PASSWORD_RESET:${id}`, req);
      await connection.commit();
    } catch (error) { await connection.rollback(); throw error; }
    finally { connection.release(); }
    res.json({ success: true });
  } catch (error) { next(error); }
});
adminRouter.get("/audit", requireAdminAuth, requireAdminPermission("audit.read"), async (req, res, next) => {
  const paging = pagination(req, 20); const search = searchText(req);
  if (!paging || search === null) { res.status(400).json({ error: "INVALID_QUERY", message: "Tham số phân trang hoặc tìm kiếm không hợp lệ." }); return; }
  try {
    const where = search ? "WHERE e.action LIKE ? OR a.display_name LIKE ? OR a.email LIKE ? OR e.ip_address LIKE ?" : "";
    const params: string[] = search ? [`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`] : [];
    const join = "FROM gm_admin_audit_events e LEFT JOIN gm_admin_users a ON a.id = e.admin_user_id";
    const [countRows] = await getAdminDb().execute<CountRow[]>(`SELECT COUNT(*) AS total ${join} ${where}`, params);
    const [rows] = await getAdminDb().execute<AuditRow[]>(`SELECT e.id, e.action, e.ip_address, e.created_at, a.display_name, a.email ${join} ${where} ORDER BY e.created_at DESC LIMIT ? OFFSET ?`, [...params, paging.limit, paging.offset]);
    res.json({ page: paging.page, pageSize: paging.limit, total: Number(countRows[0]?.total ?? 0), events: rows.map((row) => ({ id: row.id, action: row.action, displayName: row.display_name, email: row.email, ipAddress: row.ip_address, createdAt: row.created_at.toISOString() })) });
  } catch (error) { next(error); }
});
