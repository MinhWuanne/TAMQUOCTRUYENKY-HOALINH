USE tam_quoc_truyen_ky;

-- National event definitions are shared; opening windows are configured per server and nation.
CREATE TABLE IF NOT EXISTS game_nation_event_catalog (
  event_code VARCHAR(60) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(500) NOT NULL DEFAULT '',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (event_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS server_nation_event_windows (
  id CHAR(36) NOT NULL,
  server_id CHAR(36) NOT NULL,
  nation ENUM('WEI','SHU','WU') NOT NULL,
  event_code VARCHAR(60) NOT NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  start_minute SMALLINT UNSIGNED NOT NULL,
  end_minute SMALLINT UNSIGNED NOT NULL,
  weekdays_mask TINYINT UNSIGNED NOT NULL DEFAULT 127,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_server_nation_event_window (server_id,nation,event_code,start_minute),
  KEY idx_nation_event_schedule (server_id,nation,is_active,event_code),
  CONSTRAINT fk_nation_event_window_server FOREIGN KEY (server_id) REFERENCES game_servers(id) ON DELETE CASCADE,
  CONSTRAINT fk_nation_event_window_catalog FOREIGN KEY (event_code) REFERENCES game_nation_event_catalog(event_code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO game_nation_event_catalog (event_code,name,description,is_active)
VALUES ('NATION_WAR','Quốc Chiến','Hoạt động chiến trường quốc gia mở theo khung giờ được cấu hình riêng cho từng máy chủ và quốc gia.',1)
ON DUPLICATE KEY UPDATE name=VALUES(name),description=VALUES(description),is_active=VALUES(is_active);
