USE tam_quoc_truyen_ky;

-- Hero definitions are server-independent content. Ownership is always attached
-- to a character, which is already scoped to one game server.
CREATE TABLE IF NOT EXISTS game_heroes (
  id CHAR(36) NOT NULL,
  code VARCHAR(60) NOT NULL,
  name VARCHAR(100) NOT NULL,
  title VARCHAR(160) NOT NULL DEFAULT '',
  nation ENUM('WEI', 'SHU', 'WU') NOT NULL,
  rarity_code VARCHAR(20) NOT NULL,
  rarity_sort TINYINT UNSIGNED NOT NULL DEFAULT 1,
  role_code VARCHAR(32) NOT NULL,
  base_hp INT UNSIGNED NOT NULL DEFAULT 0,
  base_attack INT UNSIGNED NOT NULL DEFAULT 0,
  base_defense INT UNSIGNED NOT NULL DEFAULT 0,
  base_speed INT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_game_heroes_code (code),
  KEY idx_game_heroes_nation_active (nation, is_active, rarity_sort)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hero_skills (
  id CHAR(36) NOT NULL,
  hero_id CHAR(36) NOT NULL,
  code VARCHAR(60) NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  skill_type VARCHAR(24) NOT NULL,
  unlock_level INT UNSIGNED NOT NULL DEFAULT 1,
  sort_order TINYINT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_hero_skill_code (hero_id, code),
  KEY idx_hero_skills_order (hero_id, sort_order),
  CONSTRAINT fk_hero_skills_hero FOREIGN KEY (hero_id) REFERENCES game_heroes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS character_heroes (
  id CHAR(36) NOT NULL,
  character_id CHAR(36) NOT NULL,
  hero_id CHAR(36) NOT NULL,
  level INT UNSIGNED NOT NULL DEFAULT 1,
  experience BIGINT UNSIGNED NOT NULL DEFAULT 0,
  stars TINYINT UNSIGNED NOT NULL DEFAULT 1,
  acquired_source VARCHAR(40) NOT NULL DEFAULT 'UNSPECIFIED',
  acquired_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_character_heroes_owner (character_id, level, stars),
  KEY idx_character_heroes_hero (hero_id),
  CONSTRAINT fk_character_heroes_character FOREIGN KEY (character_id) REFERENCES player_characters(id) ON DELETE CASCADE,
  CONSTRAINT fk_character_heroes_definition FOREIGN KEY (hero_id) REFERENCES game_heroes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
