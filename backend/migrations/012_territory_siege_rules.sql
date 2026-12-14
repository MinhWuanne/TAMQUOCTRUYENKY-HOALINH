USE tam_quoc_truyen_ky;

ALTER TABLE pve_battle_sessions
  ADD COLUMN IF NOT EXISTS territory_code VARCHAR(60) NULL AFTER stage_code;

ALTER TABLE game_territories
  ADD COLUMN IF NOT EXISTS influence_reward INT UNSIGNED NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS attack_cooldown_seconds INT UNSIGNED NOT NULL DEFAULT 60;

CREATE TABLE IF NOT EXISTS territory_nation_influence (
  server_id CHAR(36) NOT NULL,
  territory_code VARCHAR(60) NOT NULL,
  nation ENUM('WEI','SHU','WU') NOT NULL,
  influence INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (server_id,territory_code,nation),
  CONSTRAINT fk_territory_influence_server FOREIGN KEY (server_id) REFERENCES game_servers(id) ON DELETE CASCADE,
  CONSTRAINT fk_territory_influence_territory FOREIGN KEY (territory_code) REFERENCES game_territories(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS character_territory_cooldowns (
  character_id CHAR(36) NOT NULL,
  territory_code VARCHAR(60) NOT NULL,
  next_attack_at DATETIME(3) NOT NULL,
  PRIMARY KEY (character_id,territory_code),
  CONSTRAINT fk_territory_cooldown_character FOREIGN KEY (character_id) REFERENCES player_characters(id) ON DELETE CASCADE,
  CONSTRAINT fk_territory_cooldown_territory FOREIGN KEY (territory_code) REFERENCES game_territories(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

UPDATE game_territories SET influence_reward=25,attack_cooldown_seconds=60;
