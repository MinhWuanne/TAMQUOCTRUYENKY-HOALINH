USE tam_quoc_truyen_ky;

CREATE TABLE IF NOT EXISTS character_nation_contributions (
  server_id CHAR(36) NOT NULL,
  character_id CHAR(36) NOT NULL,
  nation ENUM('WEI','SHU','WU') NOT NULL,
  contribution_points BIGINT UNSIGNED NOT NULL DEFAULT 0,
  territory_victories INT UNSIGNED NOT NULL DEFAULT 0,
  last_contributed_at DATETIME(3) NULL,
  PRIMARY KEY (server_id,character_id),
  KEY idx_nation_contribution_rank (server_id,nation,contribution_points,territory_victories),
  CONSTRAINT fk_nation_contribution_server FOREIGN KEY (server_id) REFERENCES game_servers(id) ON DELETE CASCADE,
  CONSTRAINT fk_nation_contribution_character FOREIGN KEY (character_id) REFERENCES player_characters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
