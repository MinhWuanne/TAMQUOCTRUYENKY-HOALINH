CREATE DATABASE IF NOT EXISTS tam_quoc_truyen_ky
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE tam_quoc_truyen_ky;

CREATE TABLE IF NOT EXISTS accounts (
  id CHAR(32) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  status ENUM('ACTIVE', 'LOCKED') NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_accounts_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_servers (
  id CHAR(36) NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(100) NOT NULL,
  status ENUM('OPEN', 'MAINTENANCE', 'CLOSED') NOT NULL DEFAULT 'OPEN',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_game_servers_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS player_characters (
  id CHAR(36) NOT NULL,
  account_id CHAR(32) NOT NULL,
  server_id CHAR(36) NOT NULL,
  display_name VARCHAR(16) NOT NULL,
  normalized_name VARCHAR(32) NOT NULL,
  nation ENUM('WEI', 'SHU', 'WU') NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_character_account_server (account_id, server_id),
  UNIQUE KEY uq_character_server_name (server_id, normalized_name),
  CONSTRAINT fk_character_account FOREIGN KEY (account_id) REFERENCES accounts(id),
  CONSTRAINT fk_character_server FOREIGN KEY (server_id) REFERENCES game_servers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_sessions (
  id CHAR(36) NOT NULL,
  account_id CHAR(32) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_auth_sessions_token_hash (token_hash),
  KEY ix_auth_sessions_account (account_id),
  KEY ix_auth_sessions_expiry (expires_at),
  CONSTRAINT fk_session_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_events (
  id CHAR(36) NOT NULL,
  account_id CHAR(32) NULL,
  event_type VARCHAR(80) NOT NULL,
  payload JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_audit_account_created (account_id, created_at),
  KEY ix_audit_event_created (event_type, created_at),
  CONSTRAINT fk_audit_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO game_servers (id, code, name, status, sort_order)
VALUES ('00000000-0000-4000-8000-000000000001', 'hoa-linh-01', 'Hoa Linh · Khởi Nguyên', 'OPEN', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), status = VALUES(status);
