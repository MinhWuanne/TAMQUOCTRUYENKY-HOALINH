USE tam_quoc_truyen_ky;

-- Persistent player inbox. Notifications are created inside the same transaction
-- as the game event so the inbox cannot announce a result that was not saved.
CREATE TABLE IF NOT EXISTS character_notifications (
  id CHAR(36) NOT NULL,
  character_id CHAR(36) NOT NULL,
  notification_type ENUM('BATTLE_RESULT','CAMPAIGN_REWARD','SIEGE_RESULT','PVP_RESULT','SYSTEM') NOT NULL,
  title VARCHAR(140) NOT NULL,
  message VARCHAR(500) NOT NULL,
  payload JSON NULL,
  read_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_character_notifications_inbox (character_id, read_at, created_at),
  CONSTRAINT fk_character_notifications_character
    FOREIGN KEY (character_id) REFERENCES player_characters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
