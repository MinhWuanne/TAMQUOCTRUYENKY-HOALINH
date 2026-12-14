USE tam_quoc_truyen_ky;

-- Flexible national office definitions and server/nation-scoped incumbents.
-- No office titles or appointment rules are seeded until game design is approved.
CREATE TABLE IF NOT EXISTS game_nation_office_catalog (
  office_code VARCHAR(60) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(500) NOT NULL DEFAULT '',
  rank_order INT NOT NULL DEFAULT 100,
  max_seats SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (office_code),
  CONSTRAINT chk_nation_office_max_seats CHECK (max_seats >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS server_nation_office_holders (
  id CHAR(36) NOT NULL,
  server_id CHAR(36) NOT NULL,
  nation ENUM('WEI','SHU','WU') NOT NULL,
  office_code VARCHAR(60) NOT NULL,
  seat_no SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  character_id CHAR(36) NOT NULL,
  appointed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  term_ends_at DATETIME(3) NULL,
  status ENUM('ACTIVE','ENDED','REVOKED') NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  active_seat_key VARCHAR(220) GENERATED ALWAYS AS (CASE WHEN status='ACTIVE' THEN CONCAT(server_id,':',nation,':',office_code,':',seat_no) ELSE NULL END) PERSISTENT,
  UNIQUE KEY uq_active_nation_office_seat (active_seat_key),
  KEY idx_nation_office_holder (server_id,nation,status,office_code),
  KEY idx_nation_office_character (character_id,status),
  CONSTRAINT fk_nation_office_server FOREIGN KEY (server_id) REFERENCES game_servers(id) ON DELETE CASCADE,
  CONSTRAINT fk_nation_office_catalog FOREIGN KEY (office_code) REFERENCES game_nation_office_catalog(office_code) ON DELETE CASCADE,
  CONSTRAINT fk_nation_office_character FOREIGN KEY (character_id) REFERENCES player_characters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
