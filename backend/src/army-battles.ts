import { Router } from "express";
import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import { requireAuth } from "./auth.js";
import { db } from "./db.js";
import { simulateBattle, type BattlePassive, type BattleSkill, type BattleStateSnapshot, type BattleUnit } from "./battle-engine.js";

type CharacterRecord = RowDataPacket & { id: string; server_id: string; nation: string; level: number };
type HeroRecord = RowDataPacket & {
  slot_no: number; instance_id: string; hero_id: string; name: string; title: string;
  level: number; stars: number; base_hp: number; base_attack: number; base_defense: number; base_speed: number;
};
type EnemyRecord = RowDataPacket & { stage_code: string; enemy_code: string; name: string; hp: number; attack: number; defense: number; reward_exp?: number; reward_equipment_code?: string | null; sort_order: number };

export const armyBattleRouter = Router();

async function findCharacter(executor: PoolConnection, accountId: string, serverCode: string) {
  const [rows] = await executor.execute<CharacterRecord[]>(
    `SELECT c.id,c.server_id,c.nation,c.level
     FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id
     WHERE c.account_id=? AND s.code=? LIMIT 1`,
    [accountId, serverCode],
  );
  return rows[0] ?? null;
}

async function loadArmy(executor: PoolConnection, characterId: string, teamNo: number) {
  const [armyRows] = await executor.execute<(RowDataPacket & { id: string; formation_type: "ODD" | "EVEN" })[]>(
    "SELECT id,formation_type FROM character_armies WHERE character_id=? AND team_no=? LIMIT 1",
    [characterId, teamNo],
  );
  const army = armyRows[0];
  if (!army) return null;

  const [heroes] = await executor.execute<HeroRecord[]>(
    `SELECT s.slot_no,ch.id AS instance_id,ch.hero_id,h.name,h.title,ch.level,ch.stars,
            h.base_hp,h.base_attack,h.base_defense,h.base_speed
     FROM character_army_slots s
     INNER JOIN character_heroes ch ON ch.id=s.hero_instance_id AND ch.character_id=?
     INNER JOIN game_heroes h ON h.id=ch.hero_id AND h.is_active=1
     WHERE s.army_id=? ORDER BY s.slot_no`,
    [characterId, army.id],
  );

  const activeSlots = army.formation_type === "ODD" ? [1,3,5] : [2,4,6];
  const units: Array<BattleUnit | null> = Array.from({ length: 6 }, () => null);
  for (const hero of heroes) {
    if (!activeSlots.includes(hero.slot_no)) continue;
    const level = Math.max(1, Number(hero.level));
    const [skillRows] = await executor.execute<(RowDataPacket & { id: string; name: string; power_percent: number; skill_type: string })[]>(
      "SELECT id,name,power_percent,skill_type FROM hero_skills WHERE hero_id=? AND unlock_level<=? ORDER BY sort_order ASC",
      [hero.hero_id, level],
    );
    let skillDefinition: BattleSkill | null = null;
    const passiveDefinitions: BattlePassive[] = [];
    for (const skill of skillRows) {
      const [effectRows] = await executor.execute<(RowDataPacket & { effect_code: string; trigger_code: string; target_code: BattleSkill["target"]; effect_value: number; duration_actions: number })[]>(
        "SELECT effect_code,trigger_code,target_code,effect_value,duration_actions FROM hero_skill_effects WHERE skill_id=? LIMIT 1",
        [skill.id],
      );
      const configured = effectRows[0];
      if (!configured) {
        if (skill.skill_type === "ACTIVE" && !skillDefinition) {
          skillDefinition = { name: skill.name, powerPercent: Number(skill.power_percent), rageCost: 100, effect: "DAMAGE", target: "ENEMY_FRONT" };
        }
        continue;
      }
      if (skill.skill_type === "ACTIVE" && configured.trigger_code === "ACTIVE" && !skillDefinition) {
        const activeEffects = ["DAMAGE","HEAL","REVIVE","STUN","SEAL","SILENCE","RAGE_DRAIN"];
        skillDefinition = {
          name: skill.name,
          powerPercent: Number(skill.power_percent),
          rageCost: 100,
          effect: activeEffects.includes(configured.effect_code) ? configured.effect_code as BattleSkill["effect"] : "DAMAGE",
          target: configured.target_code ?? "ENEMY_FRONT",
          effectValue: Number(configured.effect_value),
          durationActions: Number(configured.duration_actions),
        };
      } else if (skill.skill_type === "PASSIVE") {
        const passiveEffects = ["ATTACK_UP","DEFENSE_UP","HP_UP","START_RAGE","RAGE_GAIN_UP","DAMAGE_REDUCTION"];
        const triggers: Record<string, BattlePassive["trigger"]> = {
          PASSIVE_START: "START",
          PASSIVE_ON_ATTACK: "ON_ATTACK",
          PASSIVE_ON_HIT: "ON_HIT",
        };
        if (passiveEffects.includes(configured.effect_code) && triggers[configured.trigger_code]) {
          passiveDefinitions.push({
            trigger: triggers[configured.trigger_code],
            effect: configured.effect_code as BattlePassive["effect"],
            value: Number(configured.effect_value),
          });
        }
      }
    }
    const maxHp = Math.max(1, Number(hero.base_hp) + (level - 1) * 35);
    units[hero.slot_no - 1] = {
      instanceId: hero.instance_id,
      name: hero.name,
      slot: hero.slot_no,
      maxHp,
      hp: maxHp,
      attack: Math.max(1, Number(hero.base_attack) + (level - 1) * 4),
      defense: Math.max(0, Number(hero.base_defense) + (level - 1) * 2),
      speed: Number(hero.base_speed),
      rage: 0,
      skill: skillDefinition,
      passives: passiveDefinitions,
      effects: [],
      revived: false,
    };
  }
  const deployed = units.filter((unit): unit is BattleUnit => unit !== null);
  if (deployed.length === 0) return null;

  // Provisional comparison score: sum of the currently implemented hero combat stats.
  // Replace with the approved full power formula when equipment/books/chariots are connected.
  const power = deployed.reduce((sum, unit) => sum + unit.maxHp + unit.attack + unit.defense + unit.speed, 0);
  return { formationType: army.formation_type, units, power, deployed };
}

function emptyEnemy(name: string, hp: number, attack: number, defense: number, code: string): BattleUnit {
  return {
    instanceId: code, name, slot: 1, maxHp: Math.max(1, hp), hp: Math.max(1, hp),
    attack: Math.max(1, attack), defense: Math.max(0, defense), speed: 0,
    rage: 0, skill: null, effects: [], revived: false,
  };
}

function mapLog(entry: { sequence: number; cycle: number; side: "A" | "B"; slot: number; actor: string; action: string; target?: string; targetSlots?: number[]; damage?: number; healing?: number; rageAfter?: number; message: string; state: BattleStateSnapshot }) {
  return {
    sequence: entry.sequence, cycle: entry.cycle, side: entry.side, slot: entry.slot,
    actor: entry.actor, action: entry.action, target: entry.target ?? null, targetSlots: entry.targetSlots ?? [],
    damage: entry.damage ?? 0, healing: entry.healing ?? 0,
    rageAfter: entry.rageAfter ?? null, message: entry.message, state: entry.state,
  };
}

armyBattleRouter.post("/start", requireAuth, async (req, res) => {
  const serverCode = typeof req.body?.serverCode === "string" ? req.body.serverCode : "";
  const mode = req.body?.mode;
  const teamNo = Number(req.body?.teamNo ?? 1);
  if (!serverCode || !["CAMPAIGN", "SIEGE", "PVP"].includes(mode) || !Number.isInteger(teamNo) || teamNo < 1 || teamNo > 3) {
    res.status(400).json({ error: "INVALID_BATTLE_REQUEST", message: "Thông tin trận chiến không hợp lệ." });
    return;
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const character = await findCharacter(connection, req.account!.id, serverCode);
    if (!character) {
      await connection.rollback();
      res.status(404).json({ error: "CHARACTER_NOT_FOUND", message: "Không tìm thấy nhân vật." });
      return;
    }

    const attacker = await loadArmy(connection, character.id, teamNo);
    if (!attacker) {
      await connection.rollback();
      res.status(409).json({ error: "ARMY_EMPTY", message: "Đội hình chưa có tướng hợp lệ để xuất trận." });
      return;
    }

    let defenderCharacter: CharacterRecord | null = null;
    let defenderTeamNo: number | null = null;
    let defender = null as Awaited<ReturnType<typeof loadArmy>> | null;
    let enemy: BattleUnit | null = null;
    let stageCode: string | null = null;
    let territoryCode: string | null = null;
    let rewardExp = 0;
    let battleName = "";

    if (mode === "CAMPAIGN") {
      stageCode = typeof req.body?.stageCode === "string" ? req.body.stageCode : "CHAPTER_1_STAGE_1";
      const [stages] = await connection.execute<EnemyRecord[]>(
        "SELECT code AS stage_code,enemy_code,enemy_name AS name,enemy_hp AS hp,enemy_attack AS attack,enemy_defense AS defense,reward_exp,reward_equipment_code,sort_order FROM pve_campaign_stages WHERE code=? AND is_active=1 LIMIT 1",
        [stageCode],
      );
      const stage = stages[0];
      if (!stage) {
        await connection.rollback();
        res.status(404).json({ error: "STAGE_NOT_FOUND", message: "Không tìm thấy ải chiến dịch." });
        return;
      }
      const [previous] = await connection.execute<(RowDataPacket & { code: string })[]>(
        "SELECT code FROM pve_campaign_stages WHERE is_active=1 AND sort_order<? ORDER BY sort_order DESC LIMIT 1",
        [stage.sort_order],
      );
      if (previous[0]) {
        const [cleared] = await connection.execute<(RowDataPacket & { stage_code: string })[]>(
          "SELECT stage_code FROM character_campaign_progress WHERE character_id=? AND stage_code=? LIMIT 1",
          [character.id, previous[0].code],
        );
        if (!cleared[0]) {
          await connection.rollback();
          res.status(403).json({ error: "STAGE_LOCKED", message: "Hãy hoàn thành ải trước để mở khóa." });
          return;
        }
      }
      enemy = emptyEnemy(stage.name, Number(stage.hp), Number(stage.attack), Number(stage.defense), stage.enemy_code);
      rewardExp = Number(stage.reward_exp ?? 0);
      battleName = stage.name;
    } else if (mode === "SIEGE") {
      territoryCode = typeof req.body?.territoryCode === "string" ? req.body.territoryCode : "";
      if (!territoryCode) {
        await connection.rollback();
        res.status(400).json({ error: "TERRITORY_REQUIRED", message: "Thiếu mã thành trì." });
        return;
      }
      const [territories] = await connection.execute<(RowDataPacket & { name: string; owner_nation: string | null; garrison_hp: number; garrison_attack: number; garrison_defense: number; attack_cooldown_seconds: number })[]>(
        `SELECT t.name,st.owner_nation,t.garrison_hp,t.garrison_attack,t.garrison_defense,t.attack_cooldown_seconds
         FROM game_territories t INNER JOIN server_territories st ON st.territory_code=t.code
         WHERE st.server_id=? AND t.code=? AND t.is_active=1 LIMIT 1 FOR UPDATE`,
        [character.server_id, territoryCode],
      );
      const territory = territories[0];
      if (!territory || territory.owner_nation === character.nation) {
        await connection.rollback();
        res.status(409).json({ error: "TERRITORY_NOT_ATTACKABLE", message: "Thành trì không tồn tại hoặc đã thuộc quốc gia của bạn." });
        return;
      }
      const [cooldowns] = await connection.execute<(RowDataPacket & { remaining_seconds: number })[]>(
        "SELECT GREATEST(0,TIMESTAMPDIFF(SECOND,CURRENT_TIMESTAMP(3),next_attack_at)) AS remaining_seconds FROM character_territory_cooldowns WHERE character_id=? AND territory_code=? AND next_attack_at>CURRENT_TIMESTAMP(3) LIMIT 1 FOR UPDATE",
        [character.id,territoryCode],
      );
      if (Number(cooldowns[0]?.remaining_seconds ?? 0) > 0) {
        await connection.rollback();
        res.status(429).json({ error: "TERRITORY_COOLDOWN", message: `Hãy chờ ${cooldowns[0].remaining_seconds} giây trước khi công thành tiếp.` });
        return;
      }
      await connection.execute(
        "INSERT INTO character_territory_cooldowns (character_id,territory_code,next_attack_at) VALUES (?,?,DATE_ADD(CURRENT_TIMESTAMP(3),INTERVAL ? SECOND)) ON DUPLICATE KEY UPDATE next_attack_at=DATE_ADD(CURRENT_TIMESTAMP(3),INTERVAL ? SECOND)",
        [character.id,territoryCode,territory.attack_cooldown_seconds,territory.attack_cooldown_seconds],
      );
      enemy = emptyEnemy(`Quân Thủ Thành · ${territory.name}`, territory.garrison_hp, territory.garrison_attack, territory.garrison_defense, `GARRISON_${territoryCode}`);
      battleName = territory.name;
    } else {
      const targetId = typeof req.body?.defenderCharacterId === "string" ? req.body.defenderCharacterId : "";
      defenderTeamNo = Number(req.body?.defenderTeamNo ?? 1);
      if (!targetId || !Number.isInteger(defenderTeamNo) || defenderTeamNo < 1 || defenderTeamNo > 3) {
        await connection.rollback();
        res.status(400).json({ error: "PVP_TARGET_REQUIRED", message: "Cần chọn nhân vật và đội hình phòng thủ." });
        return;
      }
      const [targets] = await connection.execute<CharacterRecord[]>(
        "SELECT id,server_id,nation,level FROM player_characters WHERE id=? AND server_id=? LIMIT 1 FOR UPDATE",
        [targetId, character.server_id],
      );
      defenderCharacter = targets[0] ?? null;
      if (!defenderCharacter || defenderCharacter.id === character.id || defenderCharacter.nation === character.nation) {
        await connection.rollback();
        res.status(404).json({ error: "PVP_TARGET_INVALID", message: "Không tìm thấy đối thủ hợp lệ khác quốc gia trên máy chủ." });
        return;
      }
      defender = await loadArmy(connection, defenderCharacter.id, defenderTeamNo);
      if (!defender) {
        await connection.rollback();
        res.status(409).json({ error: "DEFENDER_ARMY_EMPTY", message: "Đối thủ chưa bố trí đội hình phòng thủ." });
        return;
      }
      battleName = "Đối chiến người chơi";
    }

    const sideB = defender?.units ?? [enemy, null, null, null, null, null];
    const defenderPower = defender?.power ?? (enemy ? enemy.maxHp + enemy.attack + enemy.defense : 0);
    const result = simulateBattle({
      sideA: attacker.units,
      sideB,
      teamPowerA: attacker.power,
      teamPowerB: defenderPower,
    });

    const battleId = randomUUID();
    const status = result.winner === "A" ? "VICTORY" : result.winner === "B" ? "DEFEAT" : "DRAW";
    const payload = {
      battleId, mode, name: battleName, territoryCode, stageCode, status, winner: result.winner,
      firstSide: result.firstSide, cycles: result.cycles,
      attackerPower: result.effectivePowerA, defenderPower: result.effectivePowerB,
      sideA: result.sideA, sideB: result.sideB,
      initialState: result.initialState,
      log: result.log.map(mapLog),
      rewardExp: status === "VICTORY" && mode === "CAMPAIGN" ? rewardExp : 0,
      powerFormula: "SUM(hero max HP + attack + defense + speed) — provisional",
    };

    await connection.execute(
      `INSERT INTO army_battle_sessions
       (id,server_id,battle_type,attacker_character_id,defender_character_id,attacker_team_no,defender_team_no,
        stage_code,territory_code,status,winner_side,attacker_power,defender_power,cycles,result_json)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [battleId,character.server_id,mode,character.id,defenderCharacter?.id??null,teamNo,defenderTeamNo,
       stageCode,territoryCode,status,result.winner,result.effectivePowerA,result.effectivePowerB,result.cycles,JSON.stringify(payload)],
    );

    for (const entry of result.log) {
      await connection.execute(
        `INSERT INTO army_battle_logs
         (battle_id,sequence_no,cycle_no,side_code,slot_no,actor_name,action_code,log_json)
         VALUES (?,?,?,?,?,?,?,?)`,
        [battleId,entry.sequence,entry.cycle,entry.side,entry.slot,entry.actor,entry.action,JSON.stringify(mapLog(entry))],
      );
    }

    const outcomeLabel = status === "VICTORY" ? "chiến thắng" : status === "DEFEAT" ? "thất bại" : "hòa";
    const notificationType = mode === "CAMPAIGN" ? "CAMPAIGN_REWARD" : mode === "SIEGE" ? "SIEGE_RESULT" : "PVP_RESULT";
    const notificationTitle = mode === "CAMPAIGN" ? "Kết quả chiến dịch" : mode === "SIEGE" ? "Kết quả công thành" : "Kết quả đối chiến";
    const rewardNote = status === "VICTORY" && mode === "CAMPAIGN" ? ` · Nhận ${rewardExp.toLocaleString("vi-VN")} EXP.` : "";
    await connection.execute(
      "INSERT INTO character_notifications (id,character_id,notification_type,title,message,payload) VALUES (?,?,?,?,?,?)",
      [randomUUID(),character.id,notificationType,notificationTitle,`${battleName}: ${outcomeLabel}.${rewardNote}`,JSON.stringify({battleId,mode,status,stageCode,territoryCode,rewardExp:status === "VICTORY" && mode === "CAMPAIGN" ? rewardExp : 0})],
    );

    if (status === "VICTORY" && mode === "CAMPAIGN" && stageCode) {
      await connection.execute("UPDATE player_characters SET experience=experience+? WHERE id=?", [rewardExp, character.id]);
      if (stageCode) {
        const [rewardRows] = await connection.execute<(RowDataPacket & { reward_equipment_code: string | null })[]>(
          "SELECT reward_equipment_code FROM pve_campaign_stages WHERE code=? LIMIT 1", [stageCode],
        );
        const equipmentCode = rewardRows[0]?.reward_equipment_code;
        if (equipmentCode) {
          await connection.execute(
            "INSERT IGNORE INTO character_equipment (id,character_id,equipment_code) VALUES (UUID(),?,?)",
            [character.id,equipmentCode],
          );
        }
        await connection.execute(
          "INSERT IGNORE INTO character_quest_progress (character_id,quest_code,progress) SELECT ?,code,0 FROM game_quests WHERE event_code='WIN_PVE' AND is_active=1",
          [character.id],
        );
        await connection.execute(
          "UPDATE character_quest_progress p INNER JOIN game_quests q ON q.code=p.quest_code SET p.progress=LEAST(q.target_count,p.progress+1) WHERE p.character_id=? AND q.event_code='WIN_PVE' AND p.claimed_at IS NULL",
          [character.id],
        );
      }
      const [previousClear] = await connection.execute<(RowDataPacket & { stage_code: string })[]>(
        "SELECT stage_code FROM character_campaign_progress WHERE character_id=? AND stage_code=? LIMIT 1",
        [character.id,stageCode],
      );
      await connection.execute(
        `INSERT INTO character_campaign_progress (character_id,stage_code,best_turn,clear_count)
         VALUES (?,?,?,1)
         ON DUPLICATE KEY UPDATE best_turn=LEAST(best_turn,VALUES(best_turn)),clear_count=clear_count+1,last_cleared_at=CURRENT_TIMESTAMP(3)`,
        [character.id,stageCode,result.cycles],
      );
      await connection.execute(
        "INSERT INTO character_inventory (character_id,item_id,quantity) SELECT ?,id,1 FROM game_items WHERE code='SMITHING_STONE' ON DUPLICATE KEY UPDATE quantity=quantity+1",
        [character.id],
      );
      if (!previousClear[0]) {
        await connection.execute(
          "INSERT IGNORE INTO character_quest_progress (character_id,quest_code,progress) SELECT ?,code,0 FROM game_quests WHERE event_code='CLEAR_STAGE' AND is_active=1",
          [character.id],
        );
        await connection.execute(
          "UPDATE character_quest_progress p INNER JOIN game_quests q ON q.code=p.quest_code SET p.progress=LEAST(q.target_count,p.progress+1) WHERE p.character_id=? AND q.event_code='CLEAR_STAGE' AND p.claimed_at IS NULL",
          [character.id],
        );
      }
      const deployedIds = attacker.deployed.map((unit) => unit.instanceId);
      const share = deployedIds.length ? Math.floor(rewardExp / deployedIds.length) : 0;
      const remainder = deployedIds.length ? rewardExp - share * deployedIds.length : 0;
      for (const [heroIndex, heroId] of deployedIds.entries()) {
        const [heroRows] = await connection.execute<(RowDataPacket & { level: number; experience: number })[]>(
          "SELECT level,experience FROM character_heroes WHERE id=? AND character_id=? FOR UPDATE",
          [heroId,character.id],
        );
        const hero = heroRows[0];
        if (!hero) continue;
        let level = Number(hero.level);
        let experience = Number(hero.experience) + share + (heroIndex < remainder ? 1 : 0);
        while (level < 60 && experience >= level * 100) { experience -= level * 100; level += 1; }
        await connection.execute("UPDATE character_heroes SET level=?,experience=? WHERE id=?", [level,experience,heroId]);
      }
    }

    if (status === "VICTORY" && mode === "SIEGE" && territoryCode) {
      const [territories] = await connection.execute<(RowDataPacket & { owner_nation: string | null; capture_threshold: number; influence_reward: number; name: string })[]>(
        `SELECT st.owner_nation,t.capture_threshold,t.influence_reward,t.name
         FROM server_territories st INNER JOIN game_territories t ON t.code=st.territory_code
         WHERE st.server_id=? AND st.territory_code=? LIMIT 1 FOR UPDATE`,
        [character.server_id,territoryCode],
      );
      const territory = territories[0];
      if (territory && territory.owner_nation !== character.nation) {
        await connection.execute(
          `INSERT INTO character_nation_contributions (server_id,character_id,nation,contribution_points,territory_victories,last_contributed_at)
           VALUES (?,?,?, ?,1,CURRENT_TIMESTAMP(3))
           ON DUPLICATE KEY UPDATE contribution_points=contribution_points+VALUES(contribution_points),territory_victories=territory_victories+1,last_contributed_at=VALUES(last_contributed_at)`,
          [character.server_id,character.id,character.nation,territory.influence_reward],
        );
        await connection.execute(
          `INSERT INTO territory_nation_influence (server_id,territory_code,nation,influence)
           VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE influence=influence+VALUES(influence)`,
          [character.server_id,territoryCode,character.nation,territory.influence_reward],
        );
        const [influenceRows] = await connection.execute<(RowDataPacket & { influence: number })[]>(
          "SELECT influence FROM territory_nation_influence WHERE server_id=? AND territory_code=? AND nation=? LIMIT 1",
          [character.server_id,territoryCode,character.nation],
        );
        const influence = Number(influenceRows[0]?.influence ?? 0);
        if (influence >= territory.capture_threshold) {
          await connection.execute("UPDATE server_territories SET owner_nation=?,captured_at=CURRENT_TIMESTAMP(3) WHERE server_id=? AND territory_code=?", [character.nation,character.server_id,territoryCode]);
          await connection.execute("DELETE FROM territory_nation_influence WHERE server_id=? AND territory_code=?", [character.server_id,territoryCode]);
          await connection.execute(
            "INSERT INTO audit_events (id,account_id,event_type,payload) VALUES (UUID(),?,'TERRITORY_CAPTURED',JSON_OBJECT('serverId',?,'territoryCode',?,'nation',?))",
            [req.account!.id,character.server_id,territoryCode,character.nation],
          );
        }
      }
    }

    await connection.commit();
    res.status(201).json({ battle: payload });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
});

armyBattleRouter.get("/opponents", requireAuth, async (req, res) => {
  const serverCode = typeof req.query.serverCode === "string" ? req.query.serverCode : "";
  if (!serverCode) {
    res.status(400).json({ error: "SERVER_REQUIRED", message: "Vui lòng chọn máy chủ." });
    return;
  }
  const [characterRows] = await db.execute<CharacterRecord[]>(
    `SELECT c.id,c.server_id,c.nation,c.level
     FROM player_characters c INNER JOIN game_servers s ON s.id=c.server_id
     WHERE c.account_id=? AND s.code=? LIMIT 1`,
    [req.account!.id,serverCode],
  );
  const character = characterRows[0];
  if (!character) {
    res.status(404).json({ error: "CHARACTER_NOT_FOUND", message: "Không tìm thấy nhân vật." });
    return;
  }
  const [rows] = await db.execute<(RowDataPacket & { character_id: string; display_name: string; nation: string; team_no: number; team_name: string; formation_type: string; hero_count: number })[]>(
    `SELECT c.id AS character_id,c.display_name,c.nation,a.team_no,a.team_name,a.formation_type,
            COUNT(s.hero_instance_id) AS hero_count
     FROM player_characters c
     INNER JOIN game_servers g ON g.id=c.server_id
     INNER JOIN character_armies a ON a.character_id=c.id
     LEFT JOIN character_army_slots s ON s.army_id=a.id
     WHERE g.code=? AND c.id<>? AND c.nation<>?
     GROUP BY c.id,c.display_name,c.nation,a.team_no,a.team_name,a.formation_type
     HAVING COUNT(s.hero_instance_id)>0
     ORDER BY c.display_name,a.team_no`,
    [serverCode,character.id,character.nation],
  );
  res.json({ opponents: rows.map((row) => ({
    characterId: row.character_id, displayName: row.display_name, nation: row.nation,
    teamNo: row.team_no, teamName: row.team_name, formationType: row.formation_type,
    heroCount: Number(row.hero_count),
  })) });
});

armyBattleRouter.get("/history", requireAuth, async (req, res) => {
  const serverCode = typeof req.query.serverCode === "string" ? req.query.serverCode : "";
  if (!serverCode) {
    res.status(400).json({ error: "SERVER_REQUIRED", message: "Vui lòng chọn máy chủ." });
    return;
  }
  const [rows] = await db.execute<(RowDataPacket & { id: string; battle_type: string; status: string; created_at: Date | string; result_json: unknown })[]>(
    `SELECT b.id,b.battle_type,b.status,b.created_at,b.result_json
     FROM army_battle_sessions b
     INNER JOIN game_servers s ON s.id=b.server_id
     WHERE s.code=? AND (
       b.attacker_character_id IN (SELECT id FROM player_characters WHERE account_id=?)
       OR b.defender_character_id IN (SELECT id FROM player_characters WHERE account_id=?)
     )
     ORDER BY b.created_at DESC LIMIT 30`,
    [serverCode,req.account!.id,req.account!.id],
  );
  res.json({ battles: rows.map((row) => ({
    battleId: row.id, mode: row.battle_type, status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    result: typeof row.result_json === "string" ? JSON.parse(row.result_json) : row.result_json,
  })) });
});
