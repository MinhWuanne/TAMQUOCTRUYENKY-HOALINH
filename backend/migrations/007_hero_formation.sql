USE tam_quoc_truyen_ky;

CREATE TABLE IF NOT EXISTS character_formations (
  character_id CHAR(36) NOT NULL,
  slot_no TINYINT UNSIGNED NOT NULL,
  hero_instance_id CHAR(36) NOT NULL,
  assigned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (character_id, slot_no),
  UNIQUE KEY uq_formation_hero_instance (hero_instance_id),
  CONSTRAINT fk_formation_character FOREIGN KEY (character_id) REFERENCES player_characters(id) ON DELETE CASCADE,
  CONSTRAINT fk_formation_hero FOREIGN KEY (hero_instance_id) REFERENCES character_heroes(id) ON DELETE CASCADE,
  CONSTRAINT chk_formation_slot CHECK (slot_no BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
