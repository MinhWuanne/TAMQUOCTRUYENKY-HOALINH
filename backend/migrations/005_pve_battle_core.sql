USE tam_quoc_truyen_ky;

CREATE TABLE IF NOT EXISTS pve_battle_sessions (
  id CHAR(36) NOT NULL,
  character_id CHAR(36) NOT NULL,
  hero_instance_id CHAR(36) NOT NULL,
  enemy_code VARCHAR(60) NOT NULL,
  enemy_name VARCHAR(100) NOT NULL,
  player_hp INT UNSIGNED NOT NULL,
  player_max_hp INT UNSIGNED NOT NULL,
  enemy_hp INT UNSIGNED NOT NULL,
  enemy_max_hp INT UNSIGNED NOT NULL,
  enemy_attack INT UNSIGNED NOT NULL,
  enemy_defense INT UNSIGNED NOT NULL,
  player_attack INT UNSIGNED NOT NULL,
  player_defense INT UNSIGNED NOT NULL,
  turn_no INT UNSIGNED NOT NULL DEFAULT 1,
  status ENUM('ACTIVE', 'VICTORY', 'DEFEAT') NOT NULL DEFAULT 'ACTIVE',
  last_log VARCHAR(500) NOT NULL DEFAULT '',
  reward_exp INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_pve_battle_character (character_id, status, created_at),
  CONSTRAINT fk_pve_battle_character FOREIGN KEY (character_id) REFERENCES player_characters(id) ON DELETE CASCADE,
  CONSTRAINT fk_pve_battle_hero FOREIGN KEY (hero_instance_id) REFERENCES character_heroes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
