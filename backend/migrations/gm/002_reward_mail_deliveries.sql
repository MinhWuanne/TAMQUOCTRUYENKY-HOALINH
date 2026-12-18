-- Run ONLY against the dedicated GM database configured by ADMIN_DATABASE_URL.
-- This is an audit/idempotency ledger; it does not alter the CTXD game schema.
CREATE TABLE IF NOT EXISTS gm_reward_mail_deliveries (
  request_id CHAR(36) NOT NULL PRIMARY KEY,
  admin_user_id CHAR(36) NULL,
  server_id VARCHAR(24) NOT NULL,
  player_id INT NOT NULL,
  player_name VARCHAR(50) NULL,
  item_code VARCHAR(40) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  attachment VARCHAR(300) NOT NULL,
  status ENUM('PROCESSING','SENT') NOT NULL DEFAULT 'PROCESSING',
  mail_vid INT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  sent_at DATETIME(3) NULL,
  KEY ix_gm_reward_created (created_at),
  KEY ix_gm_reward_server_created (server_id, created_at),
  KEY ix_gm_reward_player (server_id, player_id),
  CONSTRAINT fk_gm_reward_admin FOREIGN KEY (admin_user_id) REFERENCES gm_admin_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
