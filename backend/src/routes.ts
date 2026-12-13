import { Router } from "express";
import { randomUUID } from "node:crypto";
import { login, logout, me, register, requireAuth } from "./auth.js";
import { db } from "./db.js";
import type { RowDataPacket } from "mysql2";

type ServerRow = RowDataPacket & {
  id: string;
  code: string;
  name: string;
  status: "OPEN" | "MAINTENANCE" | "CLOSED";
};

type CharacterRow = RowDataPacket & {
  id: string;
  server_id: string;
  display_name: string;
  nation: "WEI" | "SHU" | "WU";
};

export const apiRouter = Router();

apiRouter.post("/auth/register", register);
apiRouter.post("/auth/login", login);
apiRouter.post("/auth/logout", logout);
apiRouter.get("/auth/me", requireAuth, me);

apiRouter.get("/servers", async (_req, res) => {
  const [rows] = await db.query<ServerRow[]>(
    "SELECT id, code, name, status FROM game_servers WHERE status <> 'CLOSED' ORDER BY sort_order ASC, created_at ASC",
  );
  res.json({ servers: rows });
});

apiRouter.get("/characters", requireAuth, async (req, res) => {
  const serverCode = typeof req.query.serverCode === "string" ? req.query.serverCode : "";
  if (!serverCode) {
    res.status(400).json({ error: "SERVER_REQUIRED", message: "Vui lòng chọn máy chủ." });
    return;
  }

  const [rows] = await db.execute<CharacterRow[]>(
    `SELECT c.id, c.server_id, c.display_name, c.nation
     FROM player_characters c
     INNER JOIN game_servers s ON s.id = c.server_id
     WHERE c.account_id = ? AND s.code = ? LIMIT 1`,
    [req.account!.id, serverCode],
  );
  res.json({
    character: rows[0] ? {
      id: rows[0].id,
      serverId: rows[0].server_id,
      displayName: rows[0].display_name,
      nation: rows[0].nation,
    } : null,
  });
});

apiRouter.post("/characters", requireAuth, async (req, res) => {
  const serverCode = typeof req.body?.serverCode === "string" ? req.body.serverCode : "";
  const nation = req.body?.nation;
  const displayName = typeof req.body?.displayName === "string" ? req.body.displayName.trim().normalize("NFKC") : "";

  if (!serverCode) {
    res.status(400).json({ error: "SERVER_REQUIRED", message: "Vui lòng chọn máy chủ." });
    return;
  }
  if (!["WEI", "SHU", "WU"].includes(nation)) {
    res.status(400).json({ error: "INVALID_NATION", message: "Quốc gia không hợp lệ." });
    return;
  }
  if (!/^[\p{L}\p{N}_ ]{3,16}$/u.test(displayName)) {
    res.status(400).json({ error: "INVALID_CHARACTER_NAME", message: "Tên nhân vật dài 3–16 ký tự, chỉ gồm chữ, số, khoảng trắng hoặc dấu gạch dưới." });
    return;
  }

  const normalizedName = displayName.toLocaleLowerCase("vi-VN").replace(/\s+/g, " ");
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [serverRows] = await connection.execute<ServerRow[]>(
      "SELECT id, code, name, status FROM game_servers WHERE code = ? LIMIT 1 FOR UPDATE",
      [serverCode],
    );
    const server = serverRows[0];
    if (!server || server.status !== "OPEN") {
      await connection.rollback();
      res.status(404).json({ error: "SERVER_NOT_AVAILABLE", message: "Máy chủ không tồn tại hoặc hiện không mở." });
      return;
    }

    const [existingRows] = await connection.execute<CharacterRow[]>(
      "SELECT id, server_id, display_name, nation FROM player_characters WHERE account_id = ? AND server_id = ? LIMIT 1",
      [req.account!.id, server.id],
    );
    if (existingRows[0]) {
      await connection.rollback();
      res.status(409).json({ error: "CHARACTER_ALREADY_EXISTS", message: "Tài khoản đã có nhân vật trên máy chủ này." });
      return;
    }

    const characterId = randomUUID();
    await connection.execute(
      "INSERT INTO player_characters (id, account_id, server_id, display_name, normalized_name, nation) VALUES (?, ?, ?, ?, ?, ?)",
      [characterId, req.account!.id, server.id, displayName, normalizedName, nation],
    );
    await connection.execute(
      "INSERT INTO audit_events (id, account_id, event_type, payload) VALUES (UUID(), ?, 'CHARACTER_CREATED', JSON_OBJECT('characterId', ?, 'serverCode', ?, 'nation', ?, 'displayName', ?))",
      [req.account!.id, characterId, serverCode, nation, displayName],
    );
    await connection.commit();

    res.status(201).json({
      character: {
        id: characterId,
        serverId: server.id,
        serverCode: server.code,
        serverName: server.name,
        displayName,
        nation,
      },
    });
  } catch (error) {
    await connection.rollback();
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ER_DUP_ENTRY") {
      const duplicate = "message" in error && typeof error.message === "string" && error.message.includes("uq_character_server_name");
      res.status(409).json({
        error: duplicate ? "CHARACTER_NAME_TAKEN" : "CHARACTER_ALREADY_EXISTS",
        message: duplicate ? "Tên nhân vật đã được sử dụng trên máy chủ này." : "Tài khoản đã có nhân vật trên máy chủ này.",
      });
      return;
    }
    throw error;
  } finally {
    connection.release();
  }
});


type CharacterProfileRow = RowDataPacket & {
  id: string;
  server_id: string;
  server_code: string;
  server_name: string;
  display_name: string;
  nation: "WEI" | "SHU" | "WU";
  level: number;
  experience: number;
  created_at: Date | string;
};

type InventoryRow = RowDataPacket & {
  code: string;
  name: string;
  quantity: number;
};

apiRouter.get("/characters/profile", requireAuth, async (req, res) => {
  const serverCode = typeof req.query.serverCode === "string" ? req.query.serverCode : "";
  if (!serverCode) {
    res.status(400).json({ error: "SERVER_REQUIRED", message: "Vui lòng chọn máy chủ." });
    return;
  }

  const [rows] = await db.execute<CharacterProfileRow[]>(
    `SELECT c.id, c.server_id, s.code AS server_code, s.name AS server_name,
            c.display_name, c.nation, c.level, c.experience, c.created_at
     FROM player_characters c
     INNER JOIN game_servers s ON s.id = c.server_id
     WHERE c.account_id = ? AND s.code = ? LIMIT 1`,
    [req.account!.id, serverCode],
  );
  const character = rows[0];
  if (!character) {
    res.status(404).json({ error: "CHARACTER_NOT_FOUND", message: "Không tìm thấy nhân vật trên máy chủ này." });
    return;
  }

  const [items] = await db.execute<InventoryRow[]>(
    `SELECT i.code, i.name, ci.quantity
     FROM character_inventory ci
     INNER JOIN game_items i ON i.id = ci.item_id
     WHERE ci.character_id = ? AND ci.quantity > 0
     ORDER BY i.name ASC`,
    [character.id],
  );

  res.json({
    character: {
      id: character.id,
      serverId: character.server_id,
      serverCode: character.server_code,
      serverName: character.server_name,
      displayName: character.display_name,
      nation: character.nation,
      level: character.level,
      experience: character.experience,
      createdAt: new Date(character.created_at).toISOString(),
      inventory: items.map((item) => ({ code: item.code, name: item.name, quantity: item.quantity })),
    },
  });
});

apiRouter.post("/characters/rename", requireAuth, async (req, res) => {
  const serverCode = typeof req.body?.serverCode === "string" ? req.body.serverCode : "";
  const displayName = typeof req.body?.displayName === "string" ? req.body.displayName.trim().normalize("NFKC") : "";
  if (!serverCode) {
    res.status(400).json({ error: "SERVER_REQUIRED", message: "Vui lòng chọn máy chủ." });
    return;
  }
  if (!/^[\\p{L}\\p{N}_ ]{3,16}$/u.test(displayName)) {
    res.status(400).json({ error: "INVALID_CHARACTER_NAME", message: "Tên nhân vật dài 3–16 ký tự, chỉ gồm chữ, số, khoảng trắng hoặc dấu gạch dưới." });
    return;
  }

  const normalizedName = displayName.toLocaleLowerCase("vi-VN").replace(/\\s+/g, " ");
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [characters] = await connection.execute<CharacterRow[]>(
      `SELECT c.id, c.server_id, c.display_name, c.nation
       FROM player_characters c
       INNER JOIN game_servers s ON s.id = c.server_id
       WHERE c.account_id = ? AND s.code = ? LIMIT 1 FOR UPDATE`,
      [req.account!.id, serverCode],
    );
    const character = characters[0];
    if (!character) {
      await connection.rollback();
      res.status(404).json({ error: "CHARACTER_NOT_FOUND", message: "Không tìm thấy nhân vật trên máy chủ này." });
      return;
    }
    if (character.display_name === displayName) {
      await connection.rollback();
      res.status(400).json({ error: "NAME_UNCHANGED", message: "Tên mới phải khác tên hiện tại." });
      return;
    }

    const [catalogRows] = await connection.execute<(RowDataPacket & { item_id: string })[]>(
      "SELECT id AS item_id FROM game_items WHERE code = 'RENAME_SCROLL' LIMIT 1",
    );
    const renameItemId = catalogRows[0]?.item_id;
    const [inventoryRows] = renameItemId
      ? await connection.execute<(RowDataPacket & { quantity: number })[]>(
          "SELECT quantity FROM character_inventory WHERE character_id = ? AND item_id = ? FOR UPDATE",
          [character.id, renameItemId],
        )
      : [[] as (RowDataPacket & { quantity: number })[]];
    if (!renameItemId || !inventoryRows[0] || inventoryRows[0].quantity < 1) {
      await connection.rollback();
      res.status(409).json({ error: "RENAME_ITEM_REQUIRED", message: "Bạn cần có Lệnh Đổi Tên để đổi tên nhân vật." });
      return;
    }

    await connection.execute(
      "UPDATE character_inventory SET quantity = quantity - 1 WHERE character_id = ? AND item_id = ? AND quantity > 0",
      [character.id, renameItemId],
    );
    await connection.execute(
      "UPDATE player_characters SET display_name = ?, normalized_name = ? WHERE id = ?",
      [displayName, normalizedName, character.id],
    );
    await connection.execute(
      "INSERT INTO audit_events (id, account_id, event_type, payload) VALUES (UUID(), ?, 'CHARACTER_RENAMED', JSON_OBJECT('characterId', ?, 'oldName', ?, 'newName', ?))",
      [req.account!.id, character.id, character.display_name, displayName],
    );
    await connection.commit();
    res.json({ success: true, character: { id: character.id, displayName, nation: character.nation }, consumedItem: "RENAME_SCROLL" });
  } catch (error) {
    await connection.rollback();
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ER_DUP_ENTRY") {
      res.status(409).json({ error: "CHARACTER_NAME_TAKEN", message: "Tên nhân vật đã được sử dụng trên máy chủ này." });
      return;
    }
    throw error;
  } finally {
    connection.release();
  }
});
