import { Router } from "express";
import { randomUUID } from "node:crypto";
import { login, logout, me, register, requireAuth } from "./auth.js";
import { db } from "./db.js";
import { armyBattleRouter } from "./army-battles.js";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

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
  nation: "WEI" | "SHU" | "WU" | "QUN";
};

export const apiRouter = Router();
apiRouter.use("/army-battles", armyBattleRouter);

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
  if (!["WEI", "SHU", "WU", "QUN"].includes(nation)) {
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

    // Phase 4.1: grant one nation-aligned starter general to new characters.
    const starterHeroCode = nation === "WEI" ? "STARTER_XIAHOU_DUN" : nation === "SHU" ? "STARTER_ZHAO_YUN" : nation === "WU" ? "STARTER_ZHOU_YU" : null;
    const starterHeroes: (RowDataPacket & { id: string })[] = [];
    if (starterHeroCode) {
      const [rows] = await connection.execute<(RowDataPacket & { id: string })[]>(
        "SELECT id FROM game_heroes WHERE code = ? AND is_active = 1 LIMIT 1",
        [starterHeroCode],
      );
      starterHeroes.push(...rows);
    }
    if (starterHeroes[0]) {
      await connection.execute(
        "INSERT INTO character_heroes (id, character_id, hero_id, level, experience, stars, acquired_source) VALUES (?, ?, ?, 1, 0, 1, 'STARTER')",
        [randomUUID(), characterId, starterHeroes[0].id],
      );
    }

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
  nation: "WEI" | "SHU" | "WU" | "QUN";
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
  if (!/^[\p{L}\p{N}_ ]{3,16}$/u.test(displayName)) {
    res.status(400).json({ error: "INVALID_CHARACTER_NAME", message: "Tên nhân vật dài 3–16 ký tự, chỉ gồm chữ, số, khoảng trắng hoặc dấu gạch dưới." });
    return;
  }

  const normalizedName = displayName.toLocaleLowerCase("vi-VN").replace(/\s+/g, " ");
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
    let renameQuantity = 0;
    if (renameItemId) {
      const [inventoryRows] = await connection.execute<(RowDataPacket & { quantity: number })[]>(
        "SELECT quantity FROM character_inventory WHERE character_id = ? AND item_id = ? FOR UPDATE",
        [character.id, renameItemId],
      );
      renameQuantity = inventoryRows[0]?.quantity ?? 0;
    }
    if (!renameItemId || renameQuantity < 1) {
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


type HeroCatalogRow = RowDataPacket & {
  id: string;
  code: string;
  name: string;
  title: string;
  nation: "WEI" | "SHU" | "WU" | "QUN";
  rarity_code: string;
  role_code: string;
  base_hp: number;
  base_attack: number;
  base_defense: number;
  base_speed: number;
};

type HeroSkillRow = RowDataPacket & {
  hero_id: string;
  code: string;
  name: string;
  description: string;
  skill_type: string;
  unlock_level: number;
  sort_order: number;
};

type OwnedHeroRow = RowDataPacket & {
  instance_id: string;
  hero_id: string;
  code: string;
  name: string;
  title: string;
  nation: "WEI" | "SHU" | "WU" | "QUN";
  rarity_code: string;
  role_code: string;
  base_hp: number;
  base_attack: number;
  base_defense: number;
  base_speed: number;
  level: number;
  experience: number;
  stars: number;
  acquired_source: string;
  acquired_at: Date | string;
};

apiRouter.get("/heroes/catalog", requireAuth, async (req, res) => {
  const nationCode = typeof req.query.nationCode === "string" ? req.query.nationCode : "";
  if (nationCode && !["WEI", "SHU", "WU", "QUN"].includes(nationCode)) {
    res.status(400).json({ error: "INVALID_NATION", message: "Quốc gia không hợp lệ." });
    return;
  }

  const sql = `SELECT id, code, name, title, nation, rarity_code, role_code,
                      base_hp, base_attack, base_defense, base_speed
               FROM game_heroes
               WHERE is_active = 1 ${nationCode ? "AND nation = ?" : ""}
               ORDER BY nation ASC, rarity_sort ASC, name ASC`;
  const [heroes] = nationCode
    ? await db.execute<HeroCatalogRow[]>(sql, [nationCode])
    : await db.query<HeroCatalogRow[]>(sql);

  if (!heroes.length) {
    res.json({ heroes: [] });
    return;
  }

  const placeholders = heroes.map(() => "?").join(", ");
  const [skills] = await db.execute<HeroSkillRow[]>(
    `SELECT hero_id, code, name, description, skill_type, unlock_level, sort_order
     FROM hero_skills WHERE hero_id IN (${placeholders})
     ORDER BY hero_id ASC, sort_order ASC`,
    heroes.map((hero) => hero.id),
  );
  const skillsByHero = new Map<string, HeroSkillRow[]>();
  for (const skill of skills) {
    const currentSkills = skillsByHero.get(skill.hero_id) ?? [];
    currentSkills.push(skill);
    skillsByHero.set(skill.hero_id, currentSkills);
  }

  res.json({
    heroes: heroes.map((hero) => ({
      id: hero.id,
      code: hero.code,
      name: hero.name,
      title: hero.title,
      nation: hero.nation,
      rarity: hero.rarity_code,
      role: hero.role_code,
      baseStats: {
        hp: hero.base_hp,
        attack: hero.base_attack,
        defense: hero.base_defense,
        speed: hero.base_speed,
      },
      skills: (skillsByHero.get(hero.id) ?? []).map((skill) => ({
        code: skill.code,
        name: skill.name,
        description: skill.description,
        type: skill.skill_type,
        unlockLevel: skill.unlock_level,
      })),
    })),
  });
});

apiRouter.get("/heroes/roster", requireAuth, async (req, res) => {
  const serverCode = typeof req.query.serverCode === "string" ? req.query.serverCode : "";
  if (!serverCode) {
    res.status(400).json({ error: "SERVER_REQUIRED", message: "Vui lòng chọn máy chủ." });
    return;
  }

  const [heroes] = await db.execute<OwnedHeroRow[]>(
    `SELECT ch.id AS instance_id, h.id AS hero_id, h.code, h.name, h.title,
            h.nation, h.rarity_code, h.role_code,
            h.base_hp, h.base_attack, h.base_defense, h.base_speed,
            ch.level, ch.experience, ch.stars, ch.acquired_source, ch.acquired_at
     FROM character_heroes ch
     INNER JOIN player_characters c ON c.id = ch.character_id
     INNER JOIN game_servers s ON s.id = c.server_id
     INNER JOIN game_heroes h ON h.id = ch.hero_id
     WHERE c.account_id = ? AND s.code = ?
     ORDER BY ch.level DESC, ch.stars DESC, h.name ASC`,
    [req.account!.id, serverCode],
  );

  res.json({
    heroes: heroes.map((hero) => ({
      instanceId: hero.instance_id,
      heroId: hero.hero_id,
      code: hero.code,
      name: hero.name,
      title: hero.title,
      nation: hero.nation,
      rarity: hero.rarity_code,
      role: hero.role_code,
      level: hero.level,
      experience: hero.experience,
      stars: hero.stars,
      acquiredSource: hero.acquired_source,
      acquiredAt: new Date(hero.acquired_at).toISOString(),
      baseStats: {
        hp: hero.base_hp,
        attack: hero.base_attack,
        defense: hero.base_defense,
        speed: hero.base_speed,
      },
    })),
  });
});


type BattleHeroRow = RowDataPacket & {
  instance_id: string; hero_id: string; hero_name: string; hero_title: string; hero_level: number;
  base_hp: number; base_attack: number; base_defense: number;
};
type BattleSessionRow = RowDataPacket & {
  id: string; character_id: string; hero_instance_id: string; hero_name: string; hero_title: string; enemy_name: string;
  player_hp: number; player_max_hp: number; enemy_hp: number; enemy_max_hp: number;
  hero_level: number; hero_experience: number;
  player_mana: number; player_max_mana: number; active_skill_name: string | null; active_skill_mana_cost: number; active_skill_power_percent: number;
  enemy_attack: number; enemy_defense: number; player_attack: number; player_defense: number;
  turn_no: number; status: "ACTIVE" | "VICTORY" | "DEFEAT"; last_log: string; reward_exp: number; stage_code: string | null; territory_code: string | null;
};

apiRouter.post("/battles/start", requireAuth, async (req, res) => {
  const serverCode = typeof req.body?.serverCode === "string" ? req.body.serverCode : "";
  if (!serverCode) { res.status(400).json({ error: "SERVER_REQUIRED", message: "Vui lòng chọn máy chủ." }); return; }

  const [characters] = await db.execute<(RowDataPacket & { id: string })[]>(
    `SELECT c.id FROM player_characters c INNER JOIN game_servers s ON s.id = c.server_id
     WHERE c.account_id = ? AND s.code = ? LIMIT 1`, [req.account!.id, serverCode]);
  const characterId = characters[0]?.id;
  if (!characterId) { res.status(404).json({ error: "CHARACTER_NOT_FOUND", message: "Không tìm thấy nhân vật." }); return; }

  const stageCode = typeof req.body?.stageCode === "string" ? req.body.stageCode : "CHAPTER_1_STAGE_1";
  const [stageRows] = await db.execute<(RowDataPacket & { code: string; enemy_code: string; enemy_name: string; enemy_hp: number; enemy_attack: number; enemy_defense: number; reward_exp: number; sort_order: number })[]>(
    "SELECT code, enemy_code, enemy_name, enemy_hp, enemy_attack, enemy_defense, reward_exp, sort_order FROM pve_campaign_stages WHERE code = ? AND is_active = 1 LIMIT 1",
    [stageCode],
  );
  const stage = stageRows[0];
  if (!stage) { res.status(404).json({ error: "STAGE_NOT_FOUND", message: "Không tìm thấy ải chiến dịch." }); return; }
  const [previousStages] = await db.execute<(RowDataPacket & { code: string })[]>(
    "SELECT code FROM pve_campaign_stages WHERE is_active = 1 AND sort_order < ? ORDER BY sort_order DESC LIMIT 1",
    [stage.sort_order],
  );
  if (previousStages[0]) {
    const [previousClear] = await db.execute<(RowDataPacket & { stage_code: string })[]>(
      "SELECT stage_code FROM character_campaign_progress WHERE character_id = ? AND stage_code = ? LIMIT 1",
      [characterId, previousStages[0].code],
    );
    if (!previousClear[0]) { res.status(403).json({ error: "STAGE_LOCKED", message: "Hãy hoàn thành ải trước để mở khóa." }); return; }
  }

  const [heroes] = await db.execute<BattleHeroRow[]>(
    `SELECT ch.id AS instance_id, ch.hero_id, h.name AS hero_name, h.title AS hero_title,
            ch.level AS hero_level, h.base_hp, h.base_attack, h.base_defense
     FROM character_heroes ch INNER JOIN game_heroes h ON h.id = ch.hero_id
     WHERE ch.character_id = ? AND h.is_active = 1
     ORDER BY ch.level DESC, ch.stars DESC, ch.acquired_at ASC LIMIT 1`, [characterId]);
  const hero = heroes[0];
  if (!hero) { res.status(409).json({ error: "HERO_REQUIRED", message: "Nhân vật chưa có danh tướng." }); return; }
  const [equippedGear] = await db.execute<(RowDataPacket & { hp_bonus:number; attack_bonus:number; defense_bonus:number; enhancement_level:number })[]>(
    `SELECT ge.hp_bonus, ge.attack_bonus, ge.defense_bonus, ce.enhancement_level
     FROM character_equipment ce INNER JOIN game_equipment ge ON ge.code=ce.equipment_code
     WHERE ce.character_id=? AND ce.equipped_slot IS NOT NULL`,
    [characterId],
  );
  const gearBonus = equippedGear.reduce((total, item) => {
    const multiplier = 1 + item.enhancement_level * 0.1;
    return {
      hp: total.hp + Math.floor(item.hp_bonus * multiplier),
      attack: total.attack + Math.floor(item.attack_bonus * multiplier),
      defense: total.defense + Math.floor(item.defense_bonus * multiplier),
    };
  }, { hp: 0, attack: 0, defense: 0 });

  const [skills] = await db.execute<(RowDataPacket & { id: string; name: string; mana_cost: number; power_percent: number })[]>(
    "SELECT id, name, mana_cost, power_percent FROM hero_skills WHERE hero_id = ? AND skill_type = 'ACTIVE' AND unlock_level <= ? ORDER BY sort_order ASC LIMIT 1",
    [hero.hero_id, hero.hero_level],
  );
  const activeSkill = skills[0] ?? null;

  const battleId = randomUUID();
  const playerMaxHp = Math.max(1, hero.base_hp + (hero.hero_level - 1) * 35 + gearBonus.hp);
  const playerAttack = Math.max(1, hero.base_attack + (hero.hero_level - 1) * 4 + gearBonus.attack);
  const playerDefense = Math.max(0, hero.base_defense + (hero.hero_level - 1) * 2 + gearBonus.defense);
  const enemy = { code: stage.enemy_code, name: stage.enemy_name, hp: stage.enemy_hp, attack: stage.enemy_attack, defense: stage.enemy_defense };
  const openingLog = `${hero.hero_name} xuất trận đối đầu ${enemy.name}!`;

  await db.execute(
    `INSERT INTO pve_battle_sessions
      (id, character_id, hero_instance_id, stage_code, enemy_code, enemy_name, player_hp, player_max_hp,
       enemy_hp, enemy_max_hp, enemy_attack, enemy_defense, player_attack, player_defense,
       active_skill_id, active_skill_name, active_skill_mana_cost, active_skill_power_percent,
       turn_no, status, last_log, reward_exp)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'ACTIVE', ?, 0)`,
    [battleId, characterId, hero.instance_id, stage.code, enemy.code, enemy.name, playerMaxHp, playerMaxHp,
      enemy.hp, enemy.hp, enemy.attack, enemy.defense, playerAttack, playerDefense,
      activeSkill?.id ?? null, activeSkill?.name ?? null, activeSkill?.mana_cost ?? 100, activeSkill?.power_percent ?? 150, openingLog]);

  res.status(201).json({ battle: {
    battleId, status: "ACTIVE", turn: 1,
    hero: { name: hero.hero_name, title: hero.hero_title, level: hero.hero_level, hp: playerMaxHp, maxHp: playerMaxHp },
    mana: { current: 0, max: 100 }, skill: activeSkill ? { name: activeSkill.name, cost: activeSkill.mana_cost, powerPercent: activeSkill.power_percent } : null,
    enemy: { name: enemy.name, hp: enemy.hp, maxHp: enemy.hp },
    lastLog: openingLog, rewardExp: 0,
  }});
});

apiRouter.post("/battles/:battleId/attack", requireAuth, async (req, res) => {
  const battleId = typeof req.params.battleId === "string" ? req.params.battleId : "";
  if (!battleId) { res.status(400).json({ error: "BATTLE_REQUIRED", message: "Thiếu mã trận chiến." }); return; }
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<BattleSessionRow[]>(
      `SELECT b.*, h.name AS hero_name, h.title AS hero_title, ch.level AS hero_level, ch.experience AS hero_experience FROM pve_battle_sessions b
       INNER JOIN player_characters c ON c.id = b.character_id
       INNER JOIN character_heroes ch ON ch.id = b.hero_instance_id
       INNER JOIN game_heroes h ON h.id = ch.hero_id
       WHERE b.id = ? AND c.account_id = ? LIMIT 1 FOR UPDATE`, [battleId, req.account!.id]);
    const battle = rows[0];
    if (!battle) { await connection.rollback(); res.status(404).json({ error: "BATTLE_NOT_FOUND", message: "Không tìm thấy trận chiến." }); return; }
    if (battle.status !== "ACTIVE") { await connection.rollback(); res.status(409).json({ error: "BATTLE_FINISHED", message: "Trận chiến đã kết thúc." }); return; }
    if (battle.territory_code) {
      const [ageRows] = await connection.execute<(RowDataPacket & { age_minutes: number })[]>(
        "SELECT TIMESTAMPDIFF(MINUTE, updated_at, CURRENT_TIMESTAMP(3)) AS age_minutes FROM pve_battle_sessions WHERE id=? LIMIT 1",
        [battleId],
      );
      if ((ageRows[0]?.age_minutes ?? 0) >= 30) {
        await connection.execute(
          "UPDATE pve_battle_sessions SET status='DEFEAT',last_log='Trận công thành đã hết thời gian chờ và được kết thúc.' WHERE id=? AND status='ACTIVE'",
          [battleId],
        );
        await connection.commit();
        res.status(409).json({ error: "BATTLE_EXPIRED", message: "Trận công thành đã hết hạn sau 30 phút không hoạt động. Hãy bắt đầu lượt công thành mới." });
        return;
      }
    }

    const actionType = req.body?.actionType === "SKILL" ? "SKILL" : "NORMAL";
    if (actionType === "SKILL" && (!battle.active_skill_name || battle.player_mana < battle.active_skill_mana_cost)) {
      await connection.rollback();
      res.status(409).json({ error: "SKILL_NOT_READY", message: "Chưa đủ khí lực để thi triển kỹ năng." });
      return;
    }
    const rawDamage = actionType === "SKILL"
      ? Math.floor(battle.player_attack * battle.active_skill_power_percent / 100)
      : battle.player_attack;
    const playerDamage = Math.max(1, rawDamage - Math.floor(battle.enemy_defense * 0.35));
    const enemyHp = Math.max(0, battle.enemy_hp - playerDamage);
    let playerHp = battle.player_hp;
    let playerMana = actionType === "SKILL"
      ? battle.player_mana - battle.active_skill_mana_cost
      : Math.min(battle.player_max_mana, battle.player_mana + 25);
    let status: "ACTIVE" | "VICTORY" | "DEFEAT" = "ACTIVE";
    let log = actionType === "SKILL" ? `${battle.hero_name} thi triển ${battle.active_skill_name}, gây ${playerDamage} sát thương!` : `Bạn gây ${playerDamage} sát thương lên ${battle.enemy_name}.`;
    let rewardExp = 0;
    let heroLevel = battle.hero_level;
    let heroExperience = battle.hero_experience;

    if (enemyHp === 0) {
      status = "VICTORY";
      let stageRewardRows: (RowDataPacket & { reward_exp: number; reward_equipment_code: string | null })[] = [];
      if (battle.stage_code) {
        const [rows] = await connection.execute<(RowDataPacket & { reward_exp: number; reward_equipment_code: string | null })[]>(
          "SELECT reward_exp, reward_equipment_code FROM pve_campaign_stages WHERE code = ? LIMIT 1",
          [battle.stage_code],
        );
        stageRewardRows = rows;
      }
      rewardExp = stageRewardRows[0]?.reward_exp ?? 50;
      log += " Địch đã bị đánh bại! Chiến thắng.";
      await connection.execute("UPDATE player_characters SET experience = experience + ? WHERE id = ?", [rewardExp, battle.character_id]);
      const equipmentRewardCode = stageRewardRows[0]?.reward_equipment_code;
      if (equipmentRewardCode) {
        await connection.execute(
          "INSERT IGNORE INTO character_equipment (id, character_id, equipment_code) VALUES (UUID(), ?, ?)",
          [battle.character_id, equipmentRewardCode],
        );
      }
      await connection.execute(
        "INSERT INTO character_inventory (character_id, item_id, quantity) SELECT ?, id, 1 FROM game_items WHERE code = 'SMITHING_STONE' ON DUPLICATE KEY UPDATE quantity = quantity + 1",
        [battle.character_id],
      );
      await connection.execute(
        "INSERT IGNORE INTO character_quest_progress (character_id, quest_code, progress) SELECT ?, code, 0 FROM game_quests WHERE event_code = 'WIN_PVE' AND is_active = 1",
        [battle.character_id],
      );
      await connection.execute(
        "UPDATE character_quest_progress p INNER JOIN game_quests q ON q.code=p.quest_code SET p.progress=LEAST(q.target_count,p.progress+1) WHERE p.character_id=? AND q.event_code='WIN_PVE' AND p.claimed_at IS NULL",
        [battle.character_id],
      );
      heroExperience += rewardExp;
      while (heroLevel < 60 && heroExperience >= heroLevel * 100) {
        heroExperience -= heroLevel * 100;
        heroLevel += 1;
      }
      await connection.execute(
        "UPDATE character_heroes SET level = ?, experience = ? WHERE id = ? AND character_id = ?",
        [heroLevel, heroExperience, battle.hero_instance_id, battle.character_id],
      );
      if (battle.stage_code) {
        const [previousClear] = await connection.execute<(RowDataPacket & { stage_code: string })[]>(
          "SELECT stage_code FROM character_campaign_progress WHERE character_id=? AND stage_code=? LIMIT 1",
          [battle.character_id, battle.stage_code],
        );
        await connection.execute(
          "INSERT INTO character_campaign_progress (character_id, stage_code, best_turn, clear_count) VALUES (?, ?, ?, 1) ON DUPLICATE KEY UPDATE best_turn = LEAST(best_turn, VALUES(best_turn)), clear_count = clear_count + 1, last_cleared_at = CURRENT_TIMESTAMP(3)",
          [battle.character_id, battle.stage_code, battle.turn_no + 1],
        );
        if (!previousClear[0]) {
          await connection.execute(
            "INSERT IGNORE INTO character_quest_progress (character_id, quest_code, progress) SELECT ?, code, 0 FROM game_quests WHERE event_code = 'CLEAR_STAGE' AND is_active = 1",
            [battle.character_id],
          );
          await connection.execute(
            "UPDATE character_quest_progress p INNER JOIN game_quests q ON q.code=p.quest_code SET p.progress=LEAST(q.target_count,p.progress+1) WHERE p.character_id=? AND q.event_code='CLEAR_STAGE' AND p.claimed_at IS NULL",
            [battle.character_id],
          );
        }
      }
      if (battle.territory_code) {
        const [characterRows] = await connection.execute<(RowDataPacket & {server_id:string;nation:"WEI"|"SHU"|"WU"})[]>(
          "SELECT server_id,nation FROM player_characters WHERE id=? LIMIT 1",
          [battle.character_id],
        );
        const character=characterRows[0];
        if (!character) throw new Error("Battle character missing during territory resolution.");
        const [territoryRows] = await connection.execute<(RowDataPacket & {owner_nation:string|null;capture_threshold:number;influence_reward:number;name:string})[]>(
          `SELECT st.owner_nation,t.capture_threshold,t.influence_reward,t.name
           FROM server_territories st INNER JOIN game_territories t ON t.code=st.territory_code
           WHERE st.server_id=? AND st.territory_code=? LIMIT 1 FOR UPDATE`,
          [character.server_id,battle.territory_code],
        );
        const territory=territoryRows[0];
        if (territory && territory.owner_nation !== character.nation) {
          await connection.execute(
            "INSERT INTO character_nation_contributions (server_id,character_id,nation,contribution_points,territory_victories,last_contributed_at) VALUES (?,?,?, ?,1,CURRENT_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE contribution_points=contribution_points+VALUES(contribution_points),territory_victories=territory_victories+1,last_contributed_at=CURRENT_TIMESTAMP(3)",
            [character.server_id,battle.character_id,character.nation,territory.influence_reward],
          );
          await connection.execute(
            "INSERT INTO territory_nation_influence (server_id,territory_code,nation,influence) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE influence=influence+VALUES(influence)",
            [character.server_id,battle.territory_code,character.nation,territory.influence_reward],
          );
          const [influenceRows] = await connection.execute<(RowDataPacket & {influence:number})[]>(
            "SELECT influence FROM territory_nation_influence WHERE server_id=? AND territory_code=? AND nation=? LIMIT 1",
            [character.server_id,battle.territory_code,character.nation],
          );
          const influence=influenceRows[0]?.influence??0;
          if (influence >= territory.capture_threshold) {
            await connection.execute(
              "UPDATE server_territories SET owner_nation=?,captured_at=CURRENT_TIMESTAMP(3) WHERE server_id=? AND territory_code=?",
              [character.nation,character.server_id,battle.territory_code],
            );
            await connection.execute(
              "DELETE FROM territory_nation_influence WHERE server_id=? AND territory_code=?",
              [character.server_id,battle.territory_code],
            );
            log += ` ${territory.name} đã đổi chủ, thuộc về quốc gia ${character.nation}!`;
            await connection.execute(
              "INSERT INTO audit_events (id,account_id,event_type,payload) VALUES (UUID(),?,'TERRITORY_CAPTURED',JSON_OBJECT('serverId',?,'territoryCode',?,'nation',?))",
              [req.account!.id,character.server_id,battle.territory_code,character.nation],
            );
          } else {
            log += ` Công thành tích lũy ${influence}/${territory.capture_threshold} điểm ảnh hưởng.`;
          }
        } else if (territory) {
          log += ` ${territory.name} đã thuộc quyền kiểm soát của quốc gia bạn.`;
        }
      }
    } else {
      const enemyDamage = Math.max(1, battle.enemy_attack - Math.floor(battle.player_defense * 0.35));
      playerHp = Math.max(0, playerHp - enemyDamage);
      playerMana = Math.min(battle.player_max_mana, playerMana + 10);
      log += ` ${battle.enemy_name} phản công, gây ${enemyDamage} sát thương.`;
      if (playerHp === 0) { status = "DEFEAT"; log += " Tướng của bạn đã gục ngã."; }
    }

    const nextTurn = battle.turn_no + 1;
    await connection.execute(
      `UPDATE pve_battle_sessions SET player_hp = ?, player_mana = ?, enemy_hp = ?, turn_no = ?, status = ?,
       last_log = ?, reward_exp = ? WHERE id = ?`,
      [playerHp, playerMana, enemyHp, nextTurn, status, log, rewardExp, battleId]);
    await connection.commit();
    res.json({ battle: {
      battleId, status, turn: nextTurn, territoryCode: battle.territory_code,
      hero: { name: battle.hero_name, title: battle.hero_title, level: heroLevel, hp: playerHp, maxHp: battle.player_max_hp },
      mana: { current: playerMana, max: battle.player_max_mana }, skill: battle.active_skill_name ? { name: battle.active_skill_name, cost: battle.active_skill_mana_cost, powerPercent: battle.active_skill_power_percent } : null,
      enemy: { name: battle.enemy_name, hp: enemyHp, maxHp: battle.enemy_max_hp },
      lastLog: log, rewardExp,
    }});
  } catch (error) {
    await connection.rollback(); throw error;
  } finally { connection.release(); }
});


apiRouter.get("/campaign/stages", requireAuth, async (req, res) => {
  const serverCode = typeof req.query.serverCode === "string" ? req.query.serverCode : "";
  if (!serverCode) {
    res.status(400).json({ error: "SERVER_REQUIRED", message: "Vui lòng chọn máy chủ." });
    return;
  }
  const [characters] = await db.execute<(RowDataPacket & { id: string })[]>(
    "SELECT c.id FROM player_characters c INNER JOIN game_servers s ON s.id = c.server_id WHERE c.account_id = ? AND s.code = ? LIMIT 1",
    [req.account!.id, serverCode],
  );
  const characterId = characters[0]?.id;
  if (!characterId) {
    res.status(404).json({ error: "CHARACTER_NOT_FOUND", message: "Không tìm thấy nhân vật." });
    return;
  }
  const [stages] = await db.execute<(RowDataPacket & { code: string; name: string; chapter_name: string; description: string; enemy_name: string; reward_exp: number; sort_order: number })[]>(
    "SELECT code, name, chapter_name, description, enemy_name, reward_exp, sort_order FROM pve_campaign_stages WHERE is_active = 1 ORDER BY sort_order",
  );
  const [clears] = await db.execute<(RowDataPacket & { stage_code: string })[]>(
    "SELECT stage_code FROM character_campaign_progress WHERE character_id = ?",
    [characterId],
  );
  const cleared = new Set(clears.map((row) => row.stage_code));
  res.json({
    stages: stages.map((stage, index) => ({
      code: stage.code,
      name: stage.name,
      chapterName: stage.chapter_name,
      description: stage.description,
      enemyName: stage.enemy_name,
      rewardExp: stage.reward_exp,
      cleared: cleared.has(stage.code),
      unlocked: index === 0 || cleared.has(stages[index - 1].code),
    })),
  });
});


apiRouter.get("/formation", requireAuth, async (req, res) => {
  const serverCode = typeof req.query.serverCode === "string" ? req.query.serverCode : "";
  if (!serverCode) { res.status(400).json({ error: "SERVER_REQUIRED", message: "Vui lòng chọn máy chủ." }); return; }
  const [characters] = await db.execute<(RowDataPacket & {id:string})[]>(
    "SELECT c.id FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1",
    [req.account!.id, serverCode],
  );
  const characterId=characters[0]?.id;
  if (!characterId) { res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."}); return; }
  const [roster] = await db.execute<(RowDataPacket & {instance_id:string;name:string;title:string;level:number;stars:number})[]>(
    "SELECT ch.id AS instance_id,h.name,h.title,ch.level,ch.stars FROM character_heroes ch INNER JOIN game_heroes h ON h.id=ch.hero_id WHERE ch.character_id=? ORDER BY ch.level DESC,ch.stars DESC,h.name",
    [characterId],
  );
  const [assigned] = await db.execute<(RowDataPacket & {slot_no:number;instance_id:string;hero_name:string;hero_title:string;level:number;stars:number})[]>(
    "SELECT f.slot_no,ch.id AS instance_id,h.name AS hero_name,h.title AS hero_title,ch.level,ch.stars FROM character_formations f INNER JOIN character_heroes ch ON ch.id=f.hero_instance_id INNER JOIN game_heroes h ON h.id=ch.hero_id WHERE f.character_id=? ORDER BY f.slot_no",
    [characterId],
  );
  res.json({
    slots: [1,2,3,4,5].map((slot) => {
      const hero=assigned.find((item)=>item.slot_no===slot);
      return {slot,hero:hero?{instanceId:hero.instance_id,name:hero.hero_name,title:hero.hero_title,level:hero.level,stars:hero.stars}:null};
    }),
    roster: roster.map((hero)=>({instanceId:hero.instance_id,name:hero.name,title:hero.title,level:hero.level,stars:hero.stars})),
  });
});

apiRouter.post("/formation/assign", requireAuth, async (req, res) => {
  const serverCode=typeof req.body?.serverCode==="string"?req.body.serverCode:"";
  const slot=Number(req.body?.slot);
  const heroInstanceId=req.body?.heroInstanceId===null?null:typeof req.body?.heroInstanceId==="string"?req.body.heroInstanceId:"";
  if (!serverCode || !Number.isInteger(slot) || slot<1 || slot>5 || heroInstanceId==="") {
    res.status(400).json({error:"INVALID_FORMATION",message:"Thông tin vị trí hoặc danh tướng không hợp lệ."}); return;
  }
  const connection=await db.getConnection();
  try {
    await connection.beginTransaction();
    const [characters]=await connection.execute<(RowDataPacket & {id:string})[]>(
      "SELECT c.id FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1 FOR UPDATE",
      [req.account!.id,serverCode],
    );
    const characterId=characters[0]?.id;
    if (!characterId) { await connection.rollback(); res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."}); return; }
    if (heroInstanceId) {
      const [owned]=await connection.execute<(RowDataPacket & {id:string})[]>(
        "SELECT id FROM character_heroes WHERE id=? AND character_id=? LIMIT 1",
        [heroInstanceId,characterId],
      );
      if (!owned[0]) { await connection.rollback(); res.status(403).json({error:"HERO_NOT_OWNED",message:"Danh tướng không thuộc nhân vật này."}); return; }
      await connection.execute("DELETE FROM character_formations WHERE character_id=? AND hero_instance_id=?",[characterId,heroInstanceId]);
      await connection.execute(
        "INSERT INTO character_formations (character_id,slot_no,hero_instance_id) VALUES (?,?,?) ON DUPLICATE KEY UPDATE hero_instance_id=VALUES(hero_instance_id),assigned_at=CURRENT_TIMESTAMP(3)",
        [characterId,slot,heroInstanceId],
      );
    } else {
      await connection.execute("DELETE FROM character_formations WHERE character_id=? AND slot_no=?",[characterId,slot]);
    }
    await connection.commit();
    res.json({success:true});
  } catch(error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
});



type ArmyCharacterRow = RowDataPacket & { id: string; level: number };
type ArmyRow = RowDataPacket & { id: string; team_no: number; team_name: string; formation_type: "ODD" | "EVEN" };
type ArmySlotRow = RowDataPacket & { army_id: string; slot_no: number; instance_id: string; name: string; title: string; level: number; stars: number };
type ArmyRosterRow = RowDataPacket & { instance_id: string; name: string; title: string; level: number; stars: number };

const activeArmySlots = (formationType: "ODD" | "EVEN") =>
  formationType === "ODD" ? [1, 3, 5] : [2, 4, 6];

async function ensureUnlockedArmies(connection: Awaited<ReturnType<typeof db.getConnection>>, characterId: string, level: number) {
  await connection.execute(
    "INSERT IGNORE INTO character_armies (id,character_id,team_no,team_name,formation_type) VALUES (?,?,1,'Đội hình 1','ODD')",
    [randomUUID(), characterId],
  );
  if (level >= 14) {
    await connection.execute(
      "INSERT IGNORE INTO character_armies (id,character_id,team_no,team_name,formation_type) VALUES (?,?,2,'Đội hình 2','ODD')",
      [randomUUID(), characterId],
    );
  }
  if (level >= 36) {
    await connection.execute(
      "INSERT IGNORE INTO character_armies (id,character_id,team_no,team_name,formation_type) VALUES (?,?,3,'Đội hình 3','ODD')",
      [randomUUID(), characterId],
    );
  }
}

// New multi-army API. The legacy /formation endpoints remain available while
// the client is migrated, but new gameplay should use these endpoints.
apiRouter.get("/formation/armies", requireAuth, async (req, res) => {
  const serverCode = typeof req.query.serverCode === "string" ? req.query.serverCode : "";
  if (!serverCode) { res.status(400).json({ error: "SERVER_REQUIRED", message: "Vui lòng chọn máy chủ." }); return; }
  const [characters] = await db.execute<ArmyCharacterRow[]>(
    `SELECT c.id,c.level FROM player_characters c
     INNER JOIN game_servers s ON s.id=c.server_id
     WHERE c.account_id=? AND s.code=? LIMIT 1`,
    [req.account!.id, serverCode],
  );
  const character = characters[0];
  if (!character) { res.status(404).json({ error: "CHARACTER_NOT_FOUND", message: "Không tìm thấy nhân vật." }); return; }
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    await ensureUnlockedArmies(connection, character.id, character.level);
    const [armies] = await connection.execute<ArmyRow[]>(
      "SELECT id,team_no,team_name,formation_type FROM character_armies WHERE character_id=? ORDER BY team_no",
      [character.id],
    );
    const [slots] = await connection.execute<ArmySlotRow[]>(
      `SELECT s.army_id,s.slot_no,ch.id AS instance_id,h.name,h.title,ch.level,ch.stars
       FROM character_army_slots s
       INNER JOIN character_heroes ch ON ch.id=s.hero_instance_id
       INNER JOIN game_heroes h ON h.id=ch.hero_id
       INNER JOIN character_armies a ON a.id=s.army_id
       WHERE a.character_id=? ORDER BY a.team_no,s.slot_no`,
      [character.id],
    );
    const [roster] = await connection.execute<ArmyRosterRow[]>(
      `SELECT ch.id AS instance_id,h.name,h.title,ch.level,ch.stars
       FROM character_heroes ch INNER JOIN game_heroes h ON h.id=ch.hero_id
       WHERE ch.character_id=? ORDER BY ch.level DESC,ch.stars DESC,h.name`,
      [character.id],
    );
    await connection.commit();
    res.json({
      characterLevel: character.level,
      armies: armies.map((army) => ({
        teamNo: army.team_no,
        teamName: army.team_name,
        formationType: army.formation_type,
        activeSlots: activeArmySlots(army.formation_type),
        slots: [1,2,3,4,5,6].map((slotNo) => {
          const hero = slots.find((item) => item.army_id === army.id && item.slot_no === slotNo);
          return { slot: slotNo, active: activeArmySlots(army.formation_type).includes(slotNo),
            hero: hero ? { instanceId: hero.instance_id, name: hero.name, title: hero.title, level: hero.level, stars: hero.stars } : null };
        }),
      })),
      roster: roster.map((hero) => ({ instanceId: hero.instance_id, name: hero.name, title: hero.title, level: hero.level, stars: hero.stars })),
    });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
});

apiRouter.post("/formation/armies/assign", requireAuth, async (req, res) => {
  const serverCode = typeof req.body?.serverCode === "string" ? req.body.serverCode : "";
  const teamNo = Number(req.body?.teamNo);
  const slotNo = Number(req.body?.slot);
  const formationType = req.body?.formationType === "EVEN" ? "EVEN" : "ODD";
  const heroInstanceId = req.body?.heroInstanceId === null ? null :
    typeof req.body?.heroInstanceId === "string" ? req.body.heroInstanceId : "";
  if (!serverCode || ![1,2,3].includes(teamNo) || ![1,2,3,4,5,6].includes(slotNo) || heroInstanceId === "") {
    res.status(400).json({ error: "INVALID_FORMATION", message: "Thông tin đội hình không hợp lệ." }); return;
  }
  if (!activeArmySlots(formationType).includes(slotNo)) {
    res.status(400).json({ error: "INACTIVE_FORMATION_SLOT", message: "Vị trí này không thuộc kiểu bố trận đã chọn." }); return;
  }
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [characters] = await connection.execute<ArmyCharacterRow[]>(
      `SELECT c.id,c.level FROM player_characters c
       INNER JOIN game_servers s ON s.id=c.server_id
       WHERE c.account_id=? AND s.code=? LIMIT 1 FOR UPDATE`,
      [req.account!.id, serverCode],
    );
    const character = characters[0];
    if (!character) { await connection.rollback(); res.status(404).json({ error: "CHARACTER_NOT_FOUND", message: "Không tìm thấy nhân vật." }); return; }
    const requiredLevel = teamNo === 1 ? 1 : teamNo === 2 ? 14 : 36;
    if (character.level < requiredLevel) {
      await connection.rollback();
      res.status(403).json({ error: "ARMY_LOCKED", message: `Đội hình ${teamNo} mở ở cấp ${requiredLevel}.` }); return;
    }
    await ensureUnlockedArmies(connection, character.id, character.level);
    const [armyRows] = await connection.execute<ArmyRow[]>(
      "SELECT id,team_no,team_name,formation_type FROM character_armies WHERE character_id=? AND team_no=? LIMIT 1 FOR UPDATE",
      [character.id, teamNo],
    );
    const army = armyRows[0];
    if (!army) { await connection.rollback(); res.status(404).json({ error: "ARMY_NOT_FOUND", message: "Không tìm thấy đội hình." }); return; }
    await connection.execute("UPDATE character_armies SET formation_type=? WHERE id=?", [formationType, army.id]);
    const allowedSlots = activeArmySlots(formationType);
    await connection.execute("DELETE FROM character_army_slots WHERE army_id=? AND slot_no NOT IN (?,?,?)", [army.id, ...allowedSlots]);
    if (heroInstanceId) {
      const [owned] = await connection.execute<(RowDataPacket & { id: string })[]>(
        "SELECT id FROM character_heroes WHERE id=? AND character_id=? LIMIT 1",
        [heroInstanceId, character.id],
      );
      if (!owned[0]) { await connection.rollback(); res.status(403).json({ error: "HERO_NOT_OWNED", message: "Danh tướng không thuộc nhân vật này." }); return; }
      await connection.execute(
        "DELETE s FROM character_army_slots s INNER JOIN character_armies a ON a.id=s.army_id WHERE a.character_id=? AND s.hero_instance_id=?",
        [character.id, heroInstanceId],
      );
      await connection.execute(
        "INSERT INTO character_army_slots (army_id,slot_no,hero_instance_id) VALUES (?,?,?) ON DUPLICATE KEY UPDATE hero_instance_id=VALUES(hero_instance_id),assigned_at=CURRENT_TIMESTAMP(3)",
        [army.id, slotNo, heroInstanceId],
      );
    } else {
      await connection.execute("DELETE FROM character_army_slots WHERE army_id=? AND slot_no=?", [army.id, slotNo]);
    }
    await connection.commit();
    res.json({ success: true, teamNo, formationType, slot: slotNo });
  } catch (error) {
    await connection.rollback();
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ER_DUP_ENTRY") {
      res.status(409).json({ error: "HERO_ALREADY_ASSIGNED", message: "Danh tướng này đã được bố trí trong đội hình khác." });
      return;
    }
    throw error;
  } finally { connection.release(); }
});

apiRouter.post("/formation/armies/type", requireAuth, async (req, res) => {
  const serverCode = typeof req.body?.serverCode === "string" ? req.body.serverCode : "";
  const teamNo = Number(req.body?.teamNo);
  const formationType = req.body?.formationType === "EVEN" ? "EVEN" : req.body?.formationType === "ODD" ? "ODD" : null;
  if (!serverCode || ![1,2,3].includes(teamNo) || !formationType) {
    res.status(400).json({ error: "INVALID_FORMATION", message: "Kiểu đội hình không hợp lệ." }); return;
  }
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [characters] = await connection.execute<ArmyCharacterRow[]>(
      `SELECT c.id,c.level FROM player_characters c
       INNER JOIN game_servers s ON s.id=c.server_id
       WHERE c.account_id=? AND s.code=? LIMIT 1 FOR UPDATE`,
      [req.account!.id, serverCode],
    );
    const character = characters[0];
    if (!character) { await connection.rollback(); res.status(404).json({ error: "CHARACTER_NOT_FOUND", message: "Không tìm thấy nhân vật." }); return; }
    const requiredLevel = teamNo === 1 ? 1 : teamNo === 2 ? 14 : 36;
    if (character.level < requiredLevel) { await connection.rollback(); res.status(403).json({ error: "ARMY_LOCKED", message: `Đội hình ${teamNo} mở ở cấp ${requiredLevel}.` }); return; }
    await ensureUnlockedArmies(connection, character.id, character.level);
    const [armyRows] = await connection.execute<ArmyRow[]>(
      "SELECT id,team_no,team_name,formation_type FROM character_armies WHERE character_id=? AND team_no=? LIMIT 1 FOR UPDATE",
      [character.id, teamNo],
    );
    const army = armyRows[0];
    if (!army) { await connection.rollback(); res.status(404).json({ error: "ARMY_NOT_FOUND", message: "Không tìm thấy đội hình." }); return; }
    await connection.execute("UPDATE character_armies SET formation_type=? WHERE id=?", [formationType, army.id]);
    const allowed = activeArmySlots(formationType);
    await connection.execute("DELETE FROM character_army_slots WHERE army_id=? AND slot_no NOT IN (?,?,?)", [army.id, ...allowed]);
    await connection.commit();
    res.json({ success: true, teamNo, formationType, activeSlots: allowed });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
});

apiRouter.get("/equipment", requireAuth, async (req, res) => {
  const serverCode=typeof req.query.serverCode==="string"?req.query.serverCode:"";
  if(!serverCode){res.status(400).json({error:"SERVER_REQUIRED",message:"Vui lòng chọn máy chủ."});return;}
  const [characters]=await db.execute<(RowDataPacket & {id:string})[]>(
    "SELECT c.id FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1",
    [req.account!.id,serverCode],
  );
  const characterId=characters[0]?.id;
  if(!characterId){res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
  const [items]=await db.execute<(RowDataPacket & {code:string;name:string;slot_code:string;description:string;hp_bonus:number;attack_bonus:number;defense_bonus:number;instance_id:string|null;enhancement_level:number|null;equipped_slot:string|null})[]>(
    `SELECT ge.code,ge.name,ge.slot_code,ge.description,ge.hp_bonus,ge.attack_bonus,ge.defense_bonus,
            ce.id AS instance_id,ce.enhancement_level,ce.equipped_slot
     FROM game_equipment ge LEFT JOIN character_equipment ce
       ON ce.equipment_code=ge.code AND ce.character_id=?
     ORDER BY ge.slot_code,ge.name`,
    [characterId],
  );
  const [stones]=await db.execute<(RowDataPacket & {quantity:number})[]>(
    "SELECT ci.quantity FROM character_inventory ci INNER JOIN game_items gi ON gi.id=ci.item_id WHERE ci.character_id=? AND gi.code='SMITHING_STONE' LIMIT 1",
    [characterId],
  );
  res.json({equipment:items,smithingStones:stones[0]?.quantity??0});
});

apiRouter.post("/equipment/equip", requireAuth, async (req,res) => {
  const serverCode=typeof req.body?.serverCode==="string"?req.body.serverCode:"";
  const equipmentId=typeof req.body?.equipmentId==="string"?req.body.equipmentId:"";
  const equipped=req.body?.equipped!==false;
  if(!serverCode||!equipmentId){res.status(400).json({error:"INVALID_EQUIPMENT",message:"Thiếu thông tin trang bị."});return;}
  const connection=await db.getConnection();
  try{
    await connection.beginTransaction();
    const [characters]=await connection.execute<(RowDataPacket & {id:string})[]>(
      "SELECT c.id FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1 FOR UPDATE",
      [req.account!.id,serverCode],
    );
    const characterId=characters[0]?.id;
    if(!characterId){await connection.rollback();res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
    const [owned]=await connection.execute<(RowDataPacket & {slot_code:string})[]>(
      "SELECT ge.slot_code FROM character_equipment ce INNER JOIN game_equipment ge ON ge.code=ce.equipment_code WHERE ce.id=? AND ce.character_id=? LIMIT 1 FOR UPDATE",
      [equipmentId,characterId],
    );
    if(!owned[0]){await connection.rollback();res.status(404).json({error:"EQUIPMENT_NOT_OWNED",message:"Bạn chưa sở hữu trang bị này."});return;}
    if(equipped){
      await connection.execute("UPDATE character_equipment SET equipped_slot=NULL WHERE character_id=? AND equipped_slot=?",[characterId,owned[0].slot_code]);
      await connection.execute("UPDATE character_equipment SET equipped_slot=? WHERE id=? AND character_id=?",[owned[0].slot_code,equipmentId,characterId]);
      await connection.execute(
        "INSERT IGNORE INTO character_quest_progress (character_id, quest_code, progress) SELECT ?, code, 0 FROM game_quests WHERE event_code='EQUIP_GEAR' AND is_active=1",
        [characterId],
      );
      await connection.execute(
        "UPDATE character_quest_progress p INNER JOIN game_quests q ON q.code=p.quest_code SET p.progress=LEAST(q.target_count,p.progress+1) WHERE p.character_id=? AND q.event_code='EQUIP_GEAR' AND p.claimed_at IS NULL",
        [characterId],
      );
    }else{
      await connection.execute("UPDATE character_equipment SET equipped_slot=NULL WHERE id=? AND character_id=?",[equipmentId,characterId]);
    }
    await connection.commit();
    res.json({success:true});
  }catch(error){await connection.rollback();throw error;}
  finally{connection.release();}
});

apiRouter.post("/equipment/enhance", requireAuth, async (req,res) => {
  const serverCode=typeof req.body?.serverCode==="string"?req.body.serverCode:"";
  const equipmentId=typeof req.body?.equipmentId==="string"?req.body.equipmentId:"";
  if(!serverCode||!equipmentId){res.status(400).json({error:"INVALID_EQUIPMENT",message:"Thiếu thông tin trang bị."});return;}
  const connection=await db.getConnection();
  try{
    await connection.beginTransaction();
    const [characters]=await connection.execute<(RowDataPacket & {id:string})[]>(
      "SELECT c.id FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1 FOR UPDATE",
      [req.account!.id,serverCode],
    );
    const characterId=characters[0]?.id;
    if(!characterId){await connection.rollback();res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
    const [owned]=await connection.execute<(RowDataPacket & {enhancement_level:number})[]>(
      "SELECT enhancement_level FROM character_equipment WHERE id=? AND character_id=? LIMIT 1 FOR UPDATE",
      [equipmentId,characterId],
    );
    if(!owned[0]){await connection.rollback();res.status(404).json({error:"EQUIPMENT_NOT_OWNED",message:"Bạn chưa sở hữu trang bị này."});return;}
    if(owned[0].enhancement_level>=10){await connection.rollback();res.status(409).json({error:"ENHANCEMENT_MAXED",message:"Trang bị đã đạt cấp cường hóa tối đa."});return;}
    const [stoneCatalog]=await connection.execute<(RowDataPacket & {id:string})[]>("SELECT id FROM game_items WHERE code='SMITHING_STONE' LIMIT 1");
    const stoneId=stoneCatalog[0]?.id;
    if(!stoneId){await connection.rollback();res.status(500).json({error:"MATERIAL_MISSING",message:"Chưa cấu hình nguyên liệu cường hóa."});return;}
    const [stoneRows]=await connection.execute<(RowDataPacket & {quantity:number})[]>(
      "SELECT quantity FROM character_inventory WHERE character_id=? AND item_id=? FOR UPDATE",
      [characterId,stoneId],
    );
    if((stoneRows[0]?.quantity??0)<1){await connection.rollback();res.status(409).json({error:"MATERIAL_REQUIRED",message:"Không đủ Đá Rèn để cường hóa."});return;}
    await connection.execute("UPDATE character_inventory SET quantity=quantity-1 WHERE character_id=? AND item_id=? AND quantity>0",[characterId,stoneId]);
    await connection.execute("UPDATE character_equipment SET enhancement_level=enhancement_level+1 WHERE id=? AND character_id=?",[equipmentId,characterId]);
    await connection.execute(
      "INSERT IGNORE INTO character_quest_progress (character_id, quest_code, progress) SELECT ?, code, 0 FROM game_quests WHERE event_code='ENHANCE_GEAR' AND is_active=1",
      [characterId],
    );
    await connection.execute(
      "UPDATE character_quest_progress p INNER JOIN game_quests q ON q.code=p.quest_code SET p.progress=LEAST(q.target_count,p.progress+1) WHERE p.character_id=? AND q.event_code='ENHANCE_GEAR' AND p.claimed_at IS NULL",
      [characterId],
    );
    await connection.commit();
    res.json({success:true,enhancementLevel:owned[0].enhancement_level+1});
  }catch(error){await connection.rollback();throw error;}
  finally{connection.release();}
});


apiRouter.get("/notifications", requireAuth, async (req,res) => {
  const serverCode=typeof req.query.serverCode==="string"?req.query.serverCode:"";
  if(!serverCode){res.status(400).json({error:"SERVER_REQUIRED",message:"Vui lòng chọn máy chủ."});return;}
  const [characters]=await db.execute<(RowDataPacket & {id:string})[]>(
    "SELECT c.id FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1",
    [req.account!.id,serverCode],
  );
  const characterId=characters[0]?.id;
  if(!characterId){res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
  const [rows]=await db.execute<(RowDataPacket & {id:string;notification_type:string;title:string;message:string;payload:unknown;read_at:Date|string|null;created_at:Date|string})[]>(
    "SELECT id,notification_type,title,message,payload,read_at,created_at FROM character_notifications WHERE character_id=? ORDER BY created_at DESC LIMIT 50",
    [characterId],
  );
  const [counts]=await db.execute<(RowDataPacket & {unread_count:number})[]>(
    "SELECT COUNT(*) AS unread_count FROM character_notifications WHERE character_id=? AND read_at IS NULL",
    [characterId],
  );
  res.json({notifications:rows.map((row)=>({
    id:row.id,type:row.notification_type,title:row.title,message:row.message,
    payload:typeof row.payload==="string"?JSON.parse(row.payload):row.payload,
    readAt:row.read_at?new Date(row.read_at).toISOString():null,
    createdAt:new Date(row.created_at).toISOString(),
  })),unreadCount:Number(counts[0]?.unread_count??0)});
});

apiRouter.post("/notifications/:notificationId/read", requireAuth, async (req,res) => {
  const serverCode=typeof req.body?.serverCode==="string"?req.body.serverCode:"";
  const notificationId=typeof req.params.notificationId==="string"?req.params.notificationId:"";
  if(!serverCode||!notificationId){res.status(400).json({error:"INVALID_NOTIFICATION",message:"Thiếu thông tin thông báo."});return;}
  const [characters]=await db.execute<(RowDataPacket & {id:string})[]>(
    "SELECT c.id FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1",
    [req.account!.id,serverCode],
  );
  const characterId=characters[0]?.id;
  if(!characterId){res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
  const [result]=await db.execute<ResultSetHeader>(
    "UPDATE character_notifications SET read_at=CURRENT_TIMESTAMP(3) WHERE id=? AND character_id=? AND read_at IS NULL",
    [notificationId,characterId],
  );
  res.json({success:true,updated:result.affectedRows>0});
});

apiRouter.post("/notifications/read-all", requireAuth, async (req,res) => {
  const serverCode=typeof req.body?.serverCode==="string"?req.body.serverCode:"";
  if(!serverCode){res.status(400).json({error:"SERVER_REQUIRED",message:"Vui lòng chọn máy chủ."});return;}
  const [characters]=await db.execute<(RowDataPacket & {id:string})[]>(
    "SELECT c.id FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1",
    [req.account!.id,serverCode],
  );
  const characterId=characters[0]?.id;
  if(!characterId){res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
  const [result]=await db.execute<ResultSetHeader>(
    "UPDATE character_notifications SET read_at=CURRENT_TIMESTAMP(3) WHERE character_id=? AND read_at IS NULL",
    [characterId],
  );
  res.json({success:true,updated:result.affectedRows});
});

apiRouter.get("/quests", requireAuth, async (req,res) => {
  const serverCode=typeof req.query.serverCode==="string"?req.query.serverCode:"";
  if(!serverCode){res.status(400).json({error:"SERVER_REQUIRED",message:"Vui lòng chọn máy chủ."});return;}
  const [characters]=await db.execute<(RowDataPacket & {id:string})[]>(
    "SELECT c.id FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1",
    [req.account!.id,serverCode],
  );
  const characterId=characters[0]?.id;
  if(!characterId){res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
  const [quests]=await db.execute<(RowDataPacket & {code:string;title:string;description:string;target_count:number;reward_exp:number;reward_stones:number;progress:number;claimed_at:Date|null})[]>(
    `SELECT q.code,q.title,q.description,q.target_count,q.reward_exp,q.reward_stones,
            COALESCE(p.progress,0) AS progress,p.claimed_at
     FROM game_quests q LEFT JOIN character_quest_progress p
       ON p.quest_code=q.code AND p.character_id=?
     WHERE q.is_active=1 ORDER BY q.sort_order`,
    [characterId],
  );
  res.json({quests:quests.map((q)=>({code:q.code,title:q.title,description:q.description,target:q.target_count,progress:q.progress,rewardExp:q.reward_exp,rewardStones:q.reward_stones,claimed:Boolean(q.claimed_at),completed:q.progress>=q.target_count}))});
});

apiRouter.post("/quests/:questCode/claim", requireAuth, async (req,res) => {
  const serverCode=typeof req.body?.serverCode==="string"?req.body.serverCode:"";
  const questCode=typeof req.params.questCode==="string"?req.params.questCode:"";
  if(!serverCode||!questCode){res.status(400).json({error:"INVALID_QUEST",message:"Thiếu thông tin nhiệm vụ."});return;}
  const connection=await db.getConnection();
  try{
    await connection.beginTransaction();
    const [characters]=await connection.execute<(RowDataPacket & {id:string})[]>(
      "SELECT c.id FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1 FOR UPDATE",
      [req.account!.id,serverCode],
    );
    const characterId=characters[0]?.id;
    if(!characterId){await connection.rollback();res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
    const [rows]=await connection.execute<(RowDataPacket & {target_count:number;reward_exp:number;reward_stones:number;progress:number;claimed_at:Date|null})[]>(
      `SELECT q.target_count,q.reward_exp,q.reward_stones,COALESCE(p.progress,0) AS progress,p.claimed_at
       FROM game_quests q LEFT JOIN character_quest_progress p
         ON p.quest_code=q.code AND p.character_id=?
       WHERE q.code=? AND q.is_active=1 LIMIT 1 FOR UPDATE`,
      [characterId,questCode],
    );
    const quest=rows[0];
    if(!quest){await connection.rollback();res.status(404).json({error:"QUEST_NOT_FOUND",message:"Không tìm thấy nhiệm vụ."});return;}
    if(quest.claimed_at){await connection.rollback();res.status(409).json({error:"QUEST_CLAIMED",message:"Phần thưởng nhiệm vụ đã được nhận."});return;}
    if(quest.progress<quest.target_count){await connection.rollback();res.status(409).json({error:"QUEST_INCOMPLETE",message:"Bạn chưa hoàn thành nhiệm vụ."});return;}
    await connection.execute("UPDATE character_quest_progress SET claimed_at=CURRENT_TIMESTAMP(3) WHERE character_id=? AND quest_code=? AND claimed_at IS NULL",[characterId,questCode]);
    await connection.execute("UPDATE player_characters SET experience=experience+? WHERE id=?",[quest.reward_exp,characterId]);
    if(quest.reward_stones>0){
      await connection.execute(
        "INSERT INTO character_inventory (character_id,item_id,quantity) SELECT ?,id,? FROM game_items WHERE code='SMITHING_STONE' ON DUPLICATE KEY UPDATE quantity=quantity+VALUES(quantity)",
        [characterId,quest.reward_stones],
      );
    }
    await connection.execute(
      "INSERT INTO character_notifications (id,character_id,notification_type,title,message,payload) VALUES (?,?,?,?,?,?)",
      [randomUUID(),characterId,"SYSTEM","Đã nhận thưởng nhiệm vụ","Nhiệm vụ " + questCode + ": +" + Number(quest.reward_exp).toLocaleString("vi-VN") + " EXP · +" + Number(quest.reward_stones).toLocaleString("vi-VN") + " Đá Rèn.",JSON.stringify({questCode,rewardExp:quest.reward_exp,rewardStones:quest.reward_stones})],
    );
    await connection.commit();
    res.json({success:true,reward:{experience:quest.reward_exp,smithingStones:quest.reward_stones}});
  }catch(error){await connection.rollback();throw error;}
  finally{connection.release();}
});


apiRouter.get("/world/territories", requireAuth, async (req,res) => {
  const serverCode=typeof req.query.serverCode==="string"?req.query.serverCode:"";
  if(!serverCode){res.status(400).json({error:"SERVER_REQUIRED",message:"Vui lòng chọn máy chủ."});return;}
  const [characters]=await db.execute<(RowDataPacket & {id:string;server_id:string;nation:string})[]>(
    "SELECT c.id,c.server_id,c.nation FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1",
    [req.account!.id,serverCode],
  );
  const character=characters[0];
  if(!character){res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
  await db.execute(
    "INSERT IGNORE INTO server_territories (server_id,territory_code,owner_nation) SELECT ?,code,initial_owner_nation FROM game_territories WHERE is_active=1",
    [character.server_id],
  );
  const [territories]=await db.execute<(RowDataPacket & {code:string;name:string;region_name:string;description:string;map_x:number;map_y:number;owner_nation:string|null;garrison_hp:number;garrison_attack:number;garrison_defense:number;capture_threshold:number;influence_reward:number;attack_cooldown_seconds:number})[]>(
    `SELECT t.code,t.name,t.region_name,t.description,t.map_x,t.map_y,
            st.owner_nation,t.garrison_hp,t.garrison_attack,t.garrison_defense,t.capture_threshold,t.influence_reward,t.attack_cooldown_seconds
     FROM game_territories t
     INNER JOIN server_territories st ON st.territory_code=t.code
     INNER JOIN game_servers s ON s.id=st.server_id
     WHERE s.code=? AND t.is_active=1 ORDER BY t.name`,
    [serverCode],
  );
  const [influences]=await db.execute<(RowDataPacket & {territory_code:string;nation:string;influence:number})[]>(
    "SELECT territory_code,nation,influence FROM territory_nation_influence WHERE server_id=?",
    [character.server_id],
  );
  const [cooldowns]=await db.execute<(RowDataPacket & {territory_code:string;remaining_seconds:number})[]>(
    "SELECT territory_code,GREATEST(0,TIMESTAMPDIFF(SECOND,CURRENT_TIMESTAMP(3),next_attack_at)) AS remaining_seconds FROM character_territory_cooldowns WHERE character_id=? AND next_attack_at>CURRENT_TIMESTAMP(3)",
    [character.id],
  );
  const influenceMap=new Map<string,{WEI:number;SHU:number;WU:number;QUN:number}>();
  for(const row of influences){
    const current=influenceMap.get(row.territory_code)??{WEI:0,SHU:0,WU:0,QUN:0};
    if(row.nation==="WEI"||row.nation==="SHU"||row.nation==="WU"||row.nation==="QUN") current[row.nation]=row.influence;
    influenceMap.set(row.territory_code,current);
  }
  const cooldownMap=new Map(cooldowns.map((row)=>[row.territory_code,row.remaining_seconds]));
  const counts={WEI:0,SHU:0,WU:0,QUN:0,NEUTRAL:0};
  for(const territory of territories){
    if(territory.owner_nation==="WEI") counts.WEI+=1;
    else if(territory.owner_nation==="SHU") counts.SHU+=1;
    else if(territory.owner_nation==="WU") counts.WU+=1;
    else if(territory.owner_nation==="QUN") counts.QUN+=1;
    else counts.NEUTRAL+=1;
  }
  res.json({playerNation:character.nation,territories:territories.map((t)=>({
    code:t.code,name:t.name,regionName:t.region_name,description:t.description,
    mapX:Number(t.map_x),mapY:Number(t.map_y),ownerNation:t.owner_nation,
    garrisonHp:t.garrison_hp,garrisonAttack:t.garrison_attack,garrisonDefense:t.garrison_defense,
    captureThreshold:t.capture_threshold,influenceReward:t.influence_reward,
    attackCooldownSeconds:t.attack_cooldown_seconds,
    influenceByNation:influenceMap.get(t.code)??{WEI:0,SHU:0,WU:0},
    playerCooldownSeconds:cooldownMap.get(t.code)??0,
  })),controlCounts:counts});
});


apiRouter.get("/world/nation-events", requireAuth, async (req,res) => {
  const serverCode=typeof req.query.serverCode==="string"?req.query.serverCode:"";
  if(!serverCode){res.status(400).json({error:"SERVER_REQUIRED",message:"Vui lòng chọn máy chủ."});return;}
  const [characters]=await db.execute<(RowDataPacket & {id:string;server_id:string;nation:"WEI"|"SHU"|"WU"})[]>(
    "SELECT c.id,c.server_id,c.nation FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1",
    [req.account!.id,serverCode],
  );
  const character=characters[0];
  if(!character){res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
  const [rows]=await db.execute<(RowDataPacket & {event_code:string;name:string;description:string;timezone:string;start_minute:number;end_minute:number;weekdays_mask:number})[]>(
    `SELECT e.event_code,e.name,e.description,w.timezone,w.start_minute,w.end_minute,w.weekdays_mask
     FROM game_nation_event_catalog e
     LEFT JOIN server_nation_event_windows w ON w.event_code=e.event_code
       AND w.server_id=? AND w.nation=? AND w.is_active=1
     WHERE e.is_active=1
     ORDER BY e.event_code,w.start_minute`,
    [character.server_id,character.nation],
  );
  const windows=rows.filter((row)=>row.timezone!==null);
  const now=new Date();
  const weekdayBits:Record<string,number>={Mon:1,Tue:2,Wed:4,Thu:8,Fri:16,Sat:32,Sun:64};
  const weekdayNames=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const activeEvents=new Set<string>();
  const formattedWindows=windows.map((row)=>{
    let activeNow=false;
    let localTime="--:--";
    let localDate="";
    let weekday="";
    try{
      const parts=new Intl.DateTimeFormat("en-GB",{
        timeZone:row.timezone,
        weekday:"short",
        year:"numeric",
        month:"2-digit",
        day:"2-digit",
        hour:"2-digit",
        minute:"2-digit",
        hourCycle:"h23",
      }).formatToParts(now);
      const values=Object.fromEntries(parts.map((part)=>[part.type,part.value]));
      weekday=values.weekday??"";
      const hour=Number(values.hour??0);
      const minute=Number(values.minute??0);
      const currentMinute=hour*60+minute;
      localTime=`${String(hour).padStart(2,"0")}:${String(minute).padStart(2,"0")}`;
      localDate=`${values.year}-${values.month}-${values.day}`;
      activeNow=Boolean((row.weekdays_mask & (weekdayBits[weekday]??0)) && currentMinute>=row.start_minute && currentMinute<row.end_minute);
      if(activeNow)activeEvents.add(row.event_code);
    }catch{/* Invalid time-zone configuration is shown as inactive. */}
    const time=(value:number)=>`${String(Math.floor(value/60)).padStart(2,"0")}:${String(value%60).padStart(2,"0")}`;
    return {
      eventCode:row.event_code,name:row.name,description:row.description,timezone:row.timezone,
      startTime:time(row.start_minute),endTime:time(row.end_minute),
      weekdays:weekdayNames.filter((day)=>row.weekdays_mask & weekdayBits[day]),
      activeNow,localTime,localDate,
    };
  });
  const events=Array.from(new Map(rows.map((row)=>[row.event_code,{
    code:row.event_code,name:row.name,description:row.description,
    configuredWindows:formattedWindows.filter((window)=>window.eventCode===row.event_code),
    activeNow:activeEvents.has(row.event_code),
  }])).values());
  res.json({nation:character.nation,events});
});


apiRouter.post("/territories/:territoryCode/start", requireAuth, async (req,res) => {
  const serverCode=typeof req.body?.serverCode==="string"?req.body.serverCode:"";
  const territoryCode=typeof req.params.territoryCode==="string"?req.params.territoryCode:"";
  if(!serverCode||!territoryCode){res.status(400).json({error:"INVALID_TERRITORY",message:"Thiếu máy chủ hoặc mã thành trì."});return;}
  const connection=await db.getConnection();
  try{
    await connection.beginTransaction();
    const [characters]=await connection.execute<(RowDataPacket & {id:string;server_id:string;nation:"WEI"|"SHU"|"WU"})[]>(
      "SELECT c.id,c.server_id,c.nation FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1 FOR UPDATE",
      [req.account!.id,serverCode],
    );
    const character=characters[0];
    if(!character){await connection.rollback();res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
    const [territories]=await connection.execute<(RowDataPacket & {code:string;name:string;owner_nation:string|null;garrison_hp:number;garrison_attack:number;garrison_defense:number;attack_cooldown_seconds:number})[]>(
      `SELECT t.code,t.name,st.owner_nation,t.garrison_hp,t.garrison_attack,t.garrison_defense,t.attack_cooldown_seconds
       FROM game_territories t INNER JOIN server_territories st ON st.territory_code=t.code
       WHERE st.server_id=? AND t.code=? AND t.is_active=1 LIMIT 1 FOR UPDATE`,
      [character.server_id,territoryCode],
    );
    const territory=territories[0];
    if(!territory){await connection.rollback();res.status(404).json({error:"TERRITORY_NOT_FOUND",message:"Không tìm thấy thành trì trên máy chủ này."});return;}
    if(territory.owner_nation===character.nation){await connection.rollback();res.status(409).json({error:"OWN_TERRITORY",message:"Thành trì đang thuộc quốc gia của bạn."});return;}
    const [activeBattles]=await connection.execute<(RowDataPacket & {id:string;age_minutes:number})[]>(
      "SELECT id,TIMESTAMPDIFF(MINUTE,updated_at,CURRENT_TIMESTAMP(3)) AS age_minutes FROM pve_battle_sessions WHERE character_id=? AND territory_code=? AND status='ACTIVE' LIMIT 1 FOR UPDATE",
      [character.id,territoryCode],
    );
    if(activeBattles[0] && activeBattles[0].age_minutes >= 30){
      await connection.execute(
        "UPDATE pve_battle_sessions SET status='DEFEAT',last_log='Trận công thành đã hết thời gian chờ và được kết thúc.' WHERE id=? AND status='ACTIVE'",
        [activeBattles[0].id],
      );
    }else if(activeBattles[0]){
      await connection.rollback();
      res.status(409).json({error:"TERRITORY_BATTLE_ACTIVE",message:"Bạn đang có một trận công thành chưa kết thúc."});
      return;
    }
    const [cooldowns]=await connection.execute<(RowDataPacket & {remaining_seconds:number})[]>(
      "SELECT GREATEST(0,TIMESTAMPDIFF(SECOND,CURRENT_TIMESTAMP(3),next_attack_at)) AS remaining_seconds FROM character_territory_cooldowns WHERE character_id=? AND territory_code=? AND next_attack_at>CURRENT_TIMESTAMP(3) LIMIT 1 FOR UPDATE",
      [character.id,territoryCode],
    );
    if(cooldowns[0]?.remaining_seconds>0){await connection.rollback();res.status(429).json({error:"TERRITORY_COOLDOWN",message:`Hãy chờ ${cooldowns[0].remaining_seconds} giây trước khi công thành tiếp.`});return;}
    await connection.execute(
      "INSERT INTO character_territory_cooldowns (character_id,territory_code,next_attack_at) VALUES (?,?,DATE_ADD(CURRENT_TIMESTAMP(3),INTERVAL ? SECOND)) ON DUPLICATE KEY UPDATE next_attack_at=DATE_ADD(CURRENT_TIMESTAMP(3),INTERVAL ? SECOND)",
      [character.id,territoryCode,territory.attack_cooldown_seconds,territory.attack_cooldown_seconds],
    );
    const [heroes]=await connection.execute<(RowDataPacket & {instance_id:string;hero_id:string;hero_name:string;hero_title:string;hero_level:number;base_hp:number;base_attack:number;base_defense:number})[]>(
      `SELECT ch.id AS instance_id,ch.hero_id,h.name AS hero_name,h.title AS hero_title,
              ch.level AS hero_level,h.base_hp,h.base_attack,h.base_defense
       FROM character_heroes ch INNER JOIN game_heroes h ON h.id=ch.hero_id
       WHERE ch.character_id=? AND h.is_active=1
       ORDER BY ch.level DESC,ch.stars DESC,ch.acquired_at ASC LIMIT 1`,
      [character.id],
    );
    const hero=heroes[0];
    if(!hero){await connection.rollback();res.status(409).json({error:"HERO_REQUIRED",message:"Nhân vật chưa có danh tướng."});return;}
    const [gear]=await connection.execute<(RowDataPacket & {hp_bonus:number;attack_bonus:number;defense_bonus:number;enhancement_level:number})[]>(
      `SELECT ge.hp_bonus,ge.attack_bonus,ge.defense_bonus,ce.enhancement_level
       FROM character_equipment ce INNER JOIN game_equipment ge ON ge.code=ce.equipment_code
       WHERE ce.character_id=? AND ce.equipped_slot IS NOT NULL`,
      [character.id],
    );
    const bonuses=gear.reduce((total,item)=>{
      const factor=1+item.enhancement_level*0.1;
      return {hp:total.hp+Math.floor(item.hp_bonus*factor),attack:total.attack+Math.floor(item.attack_bonus*factor),defense:total.defense+Math.floor(item.defense_bonus*factor)};
    },{hp:0,attack:0,defense:0});
    const [skills]=await connection.execute<(RowDataPacket & {id:string;name:string;mana_cost:number;power_percent:number})[]>(
      "SELECT id,name,mana_cost,power_percent FROM hero_skills WHERE hero_id=? AND skill_type='ACTIVE' AND unlock_level<=? ORDER BY sort_order LIMIT 1",
      [hero.hero_id,hero.hero_level],
    );
    const skill=skills[0]??null;
    const battleId=randomUUID();
    const playerMaxHp=Math.max(1,hero.base_hp+(hero.hero_level-1)*35+bonuses.hp);
    const playerAttack=Math.max(1,hero.base_attack+(hero.hero_level-1)*4+bonuses.attack);
    const playerDefense=Math.max(0,hero.base_defense+(hero.hero_level-1)*2+bonuses.defense);
    const enemyName=`Quân Thủ Thành · ${territory.name}`;
    const openingLog=`${hero.hero_name} dẫn quân tiến đánh ${territory.name}!`;
    await connection.execute(
      `INSERT INTO pve_battle_sessions
       (id,character_id,hero_instance_id,stage_code,territory_code,enemy_code,enemy_name,
        player_hp,player_max_hp,enemy_hp,enemy_max_hp,enemy_attack,enemy_defense,player_attack,player_defense,
        active_skill_id,active_skill_name,active_skill_mana_cost,active_skill_power_percent,
        turn_no,status,last_log,reward_exp)
       VALUES (?,?,?,NULL,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,'ACTIVE',?,0)`,
      [battleId,character.id,hero.instance_id,territoryCode,`GARRISON_${territory.code}`,enemyName,
        playerMaxHp,playerMaxHp,territory.garrison_hp,territory.garrison_hp,territory.garrison_attack,territory.garrison_defense,
        playerAttack,playerDefense,skill?.id??null,skill?.name??null,skill?.mana_cost??100,skill?.power_percent??150,openingLog],
    );
    await connection.commit();
    res.status(201).json({battle:{
      battleId,status:"ACTIVE",turn:1,territoryCode,
      hero:{name:hero.hero_name,title:hero.hero_title,level:hero.hero_level,hp:playerMaxHp,maxHp:playerMaxHp},
      enemy:{name:enemyName,hp:territory.garrison_hp,maxHp:territory.garrison_hp},
      mana:{current:0,max:100},skill:skill?{name:skill.name,cost:skill.mana_cost,powerPercent:skill.power_percent}:null,
      lastLog:openingLog,rewardExp:0,
    }});
  }catch(error){await connection.rollback();throw error;}
  finally{connection.release();}
});



apiRouter.get("/world/nation-offices", requireAuth, async (req,res) => {
  const serverCode=typeof req.query.serverCode==="string"?req.query.serverCode:"";
  if(!serverCode){res.status(400).json({error:"SERVER_REQUIRED",message:"Vui lòng chọn máy chủ."});return;}
  const [characters]=await db.execute<(RowDataPacket & {id:string;server_id:string;nation:"WEI"|"SHU"|"WU"})[]>(
    "SELECT c.id,c.server_id,c.nation FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1",
    [req.account!.id,serverCode],
  );
  const character=characters[0];
  if(!character){res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
  const [rows]=await db.execute<(RowDataPacket & {office_code:string;name:string;description:string;rank_order:number;max_seats:number;seat_no:number|null;holder_id:string|null;display_name:string|null;appointed_at:Date|string|null;term_ends_at:Date|string|null})[]>(
    `SELECT o.office_code,o.name,o.description,o.rank_order,o.max_seats,
            h.seat_no,c.id AS holder_id,c.display_name,h.appointed_at,h.term_ends_at
     FROM game_nation_office_catalog o
     LEFT JOIN server_nation_office_holders h
       ON h.office_code=o.office_code AND h.server_id=? AND h.nation=? AND h.status='ACTIVE'
        AND (h.term_ends_at IS NULL OR h.term_ends_at>CURRENT_TIMESTAMP(3))
     LEFT JOIN player_characters c
       ON c.id=h.character_id AND c.server_id=h.server_id AND c.nation=h.nation
     WHERE o.is_active=1
     ORDER BY o.rank_order ASC,o.office_code ASC,h.seat_no ASC`,
    [character.server_id,character.nation],
  );
  const offices=new Map<string,{code:string;name:string;description:string;rankOrder:number;maxSeats:number;holders:{characterId:string;displayName:string;seatNo:number;appointedAt:string;termEndsAt:string|null}[]}>();
  for(const row of rows){
    let office=offices.get(row.office_code);
    if(!office){
      office={code:row.office_code,name:row.name,description:row.description,rankOrder:row.rank_order,maxSeats:row.max_seats,holders:[]};
      offices.set(row.office_code,office);
    }
    if(row.holder_id && row.display_name){
      office.holders.push({
        characterId:row.holder_id,displayName:row.display_name,seatNo:row.seat_no??1,
        appointedAt:row.appointed_at?new Date(row.appointed_at).toISOString():"",
        termEndsAt:row.term_ends_at?new Date(row.term_ends_at).toISOString():null,
      });
    }
  }
  res.json({nation:character.nation,offices:Array.from(offices.values())});
});


apiRouter.get("/world/nation-ranking", requireAuth, async (req,res) => {
  const serverCode=typeof req.query.serverCode==="string"?req.query.serverCode:"";
  if(!serverCode){res.status(400).json({error:"SERVER_REQUIRED",message:"Vui lòng chọn máy chủ."});return;}
  const [characters]=await db.execute<(RowDataPacket & {id:string;server_id:string;nation:"WEI"|"SHU"|"WU"})[]>(
    "SELECT c.id,c.server_id,c.nation FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id WHERE c.account_id=? AND s.code=? LIMIT 1",
    [req.account!.id,serverCode],
  );
  const character=characters[0];
  if(!character){res.status(404).json({error:"CHARACTER_NOT_FOUND",message:"Không tìm thấy nhân vật."});return;}
  const [ranking]=await db.execute<(RowDataPacket & {character_id:string;display_name:string;contribution_points:number;territory_victories:number})[]>(
    `SELECT c.id AS character_id,c.display_name,nc.contribution_points,nc.territory_victories
     FROM character_nation_contributions nc
     INNER JOIN player_characters c ON c.id=nc.character_id
     WHERE nc.server_id=? AND nc.nation=?
     ORDER BY nc.contribution_points DESC,nc.territory_victories DESC,c.created_at ASC
     LIMIT 20`,
    [character.server_id,character.nation],
  );
  const [myRankRows]=await db.execute<(RowDataPacket & {rank_no:number})[]>(
    `SELECT COUNT(*)+1 AS rank_no
     FROM character_nation_contributions mine
     WHERE mine.server_id=? AND mine.nation=? AND (
       mine.contribution_points > COALESCE((SELECT contribution_points FROM character_nation_contributions WHERE server_id=? AND character_id=? LIMIT 1),0)
       OR (mine.contribution_points = COALESCE((SELECT contribution_points FROM character_nation_contributions WHERE server_id=? AND character_id=? LIMIT 1),0)
           AND mine.territory_victories > COALESCE((SELECT territory_victories FROM character_nation_contributions WHERE server_id=? AND character_id=? LIMIT 1),0))
     )`,
    [character.server_id,character.nation,character.server_id,character.id,character.server_id,character.id,character.server_id,character.id],
  );
  const [myContribution]=await db.execute<(RowDataPacket & {contribution_points:number;territory_victories:number})[]>(
    "SELECT contribution_points,territory_victories FROM character_nation_contributions WHERE server_id=? AND character_id=? LIMIT 1",
    [character.server_id,character.id],
  );
  res.json({
    nation:character.nation,
    myRank:myContribution[0]?myRankRows[0]?.rank_no:null,
    myContribution:myContribution[0]??{contribution_points:0,territory_victories:0},
    ranking:ranking.map((row,index)=>({rank:index+1,characterId:row.character_id,displayName:row.display_name,contributionPoints:row.contribution_points,territoryVictories:row.territory_victories})),
  });
});
