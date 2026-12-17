USE tam_quoc_truyen_ky;

-- Persistent snapshots for the automatic multi-hero battle engine.
-- Existing pve_battle_sessions is retained for compatibility during migration.
CREATE TABLE IF NOT EXISTS army_battle_sessions (
  id CHAR(36) NOT NULL,
  server_id CHAR(36) NOT NULL,
  battle_type ENUM('CAMPAIGN','SIEGE','PVP') NOT NULL,
  attacker_character_id CHAR(36) NOT NULL,
  defender_character_id CHAR(36) NULL,
  attacker_team_no TINYINT UNSIGNED NOT NULL DEFAULT 1,
  defender_team_no TINYINT UNSIGNED NULL,
  stage_code VARCHAR(80) NULL,
  territory_code VARCHAR(80) NULL,
  status ENUM('VICTORY','DEFEAT','DRAW') NOT NULL,
  winner_side ENUM('A','B') NULL,
  attacker_power BIGINT UNSIGNED NOT NULL DEFAULT 0,
  defender_power BIGINT UNSIGNED NOT NULL DEFAULT 0,
  cycles SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  result_json JSON NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_army_battles_attacker (attacker_character_id, created_at),
  KEY idx_army_battles_defender (defender_character_id, created_at),
  KEY idx_army_battles_server_type (server_id, battle_type, created_at),
  CONSTRAINT fk_army_battle_server FOREIGN KEY (server_id) REFERENCES game_servers(id) ON DELETE CASCADE,
  CONSTRAINT fk_army_battle_attacker FOREIGN KEY (attacker_character_id) REFERENCES player_characters(id) ON DELETE CASCADE,
  CONSTRAINT fk_army_battle_defender FOREIGN KEY (defender_character_id) REFERENCES player_characters(id) ON DELETE SET NULL,
  CONSTRAINT chk_army_battle_attacker_team CHECK (attacker_team_no BETWEEN 1 AND 3),
  CONSTRAINT chk_army_battle_defender_team CHECK (defender_team_no IS NULL OR defender_team_no BETWEEN 1 AND 3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS army_battle_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  battle_id CHAR(36) NOT NULL,
  sequence_no INT UNSIGNED NOT NULL,
  cycle_no SMALLINT UNSIGNED NOT NULL,
  side_code ENUM('A','B') NOT NULL,
  slot_no TINYINT UNSIGNED NOT NULL,
  actor_name VARCHAR(120) NOT NULL,
  action_code ENUM('NORMAL','SKILL','SKIP','DEFEAT','REVIVE') NOT NULL,
  log_json JSON NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_army_battle_log_sequence (battle_id, sequence_no),
  KEY idx_army_battle_logs_battle (battle_id, cycle_no, sequence_no),
  CONSTRAINT fk_army_battle_log_session FOREIGN KEY (battle_id) REFERENCES army_battle_sessions(id) ON DELETE CASCADE,
  CONSTRAINT chk_army_battle_log_slot CHECK (slot_no BETWEEN 1 AND 6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Optional, data-driven active-skill effects. No hero skill is assigned an effect
-- until its behavior is explicitly configured in game data.
CREATE TABLE IF NOT EXISTS hero_skill_effects (
  id CHAR(36) NOT NULL,
  skill_id CHAR(36) NOT NULL,
  effect_code ENUM('DAMAGE','HEAL','REVIVE','STUN','SEAL','SILENCE','RAGE_DRAIN','ATTACK_UP','DEFENSE_UP','HP_UP','START_RAGE','RAGE_GAIN_UP','DAMAGE_REDUCTION') NOT NULL,
  trigger_code ENUM('ACTIVE','PASSIVE_START','PASSIVE_ON_ATTACK','PASSIVE_ON_HIT') NOT NULL DEFAULT 'ACTIVE',
  target_code ENUM('SELF','ALLY_LOWEST_HP','ENEMY_FRONT','ENEMY_ALL') NOT NULL DEFAULT 'ENEMY_FRONT',
  effect_value DECIMAL(8,2) NOT NULL DEFAULT 0,
  duration_actions TINYINT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_hero_skill_effect (skill_id),
  CONSTRAINT fk_hero_skill_effect_skill FOREIGN KEY (skill_id) REFERENCES hero_skills(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
