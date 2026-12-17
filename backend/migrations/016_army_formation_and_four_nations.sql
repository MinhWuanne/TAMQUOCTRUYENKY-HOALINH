USE tam_quoc_truyen_ky;

-- Phase 1: expand the nation model to the four agreed factions.
-- Existing values are preserved; QUN is added as an allowed value only.
ALTER TABLE player_characters
  MODIFY nation ENUM('WEI','SHU','WU','QUN') NOT NULL;

ALTER TABLE game_heroes
  MODIFY nation ENUM('WEI','SHU','WU','QUN') NOT NULL;

ALTER TABLE game_territories
  MODIFY initial_owner_nation ENUM('WEI','SHU','WU','QUN') NULL;

ALTER TABLE server_territories
  MODIFY owner_nation ENUM('WEI','SHU','WU','QUN') NULL;

ALTER TABLE territory_nation_influence
  MODIFY nation ENUM('WEI','SHU','WU','QUN') NOT NULL;

ALTER TABLE character_nation_contributions
  MODIFY nation ENUM('WEI','SHU','WU','QUN') NOT NULL;

ALTER TABLE server_nation_event_windows
  MODIFY nation ENUM('WEI','SHU','WU','QUN') NOT NULL;

ALTER TABLE server_nation_office_holders
  MODIFY nation ENUM('WEI','SHU','WU','QUN') NOT NULL;

-- Army-level formation foundation. The legacy character_formations table is
-- intentionally retained for rollback and for users who still need to review
-- old assignments.
CREATE TABLE IF NOT EXISTS character_armies (
  id CHAR(36) NOT NULL,
  character_id CHAR(36) NOT NULL,
  team_no TINYINT UNSIGNED NOT NULL,
  team_name VARCHAR(60) NOT NULL,
  formation_type ENUM('ODD','EVEN') NOT NULL DEFAULT 'ODD',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_character_army_team (character_id, team_no),
  KEY idx_character_armies_owner (character_id, team_no),
  CONSTRAINT chk_character_army_team_no CHECK (team_no BETWEEN 1 AND 3),
  CONSTRAINT fk_character_army_character FOREIGN KEY (character_id)
    REFERENCES player_characters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS character_army_slots (
  army_id CHAR(36) NOT NULL,
  slot_no TINYINT UNSIGNED NOT NULL,
  hero_instance_id CHAR(36) NOT NULL,
  assigned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (army_id, slot_no),
  UNIQUE KEY uq_character_army_hero (hero_instance_id),
  CONSTRAINT chk_character_army_slot CHECK (slot_no BETWEEN 1 AND 6),
  CONSTRAINT fk_character_army_slot_army FOREIGN KEY (army_id)
    REFERENCES character_armies(id) ON DELETE CASCADE,
  CONSTRAINT fk_character_army_slot_hero FOREIGN KEY (hero_instance_id)
    REFERENCES character_heroes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Backfill teams for existing characters. Team 2 and 3 are created only when
-- the character has reached the agreed unlock level (14 and 36).
INSERT IGNORE INTO character_armies
  (id, character_id, team_no, team_name, formation_type)
SELECT UUID(), c.id, 1, 'Đội hình 1', 'ODD'
FROM player_characters c;

INSERT IGNORE INTO character_armies
  (id, character_id, team_no, team_name, formation_type)
SELECT UUID(), c.id, 2, 'Đội hình 2', 'ODD'
FROM player_characters c
WHERE c.level >= 14;

INSERT IGNORE INTO character_armies
  (id, character_id, team_no, team_name, formation_type)
SELECT UUID(), c.id, 3, 'Đội hình 3', 'ODD'
FROM player_characters c
WHERE c.level >= 36;

-- Migrate the first three legacy slots to the first army's active positions.
-- Legacy slots 4 and 5 are moved into team 2 only when it is unlocked.
-- The old table remains untouched, so no legacy assignment is destroyed.
INSERT IGNORE INTO character_army_slots (army_id, slot_no, hero_instance_id)
SELECT a.id,
       CASE f.slot_no WHEN 1 THEN 1 WHEN 2 THEN 3 WHEN 3 THEN 5 END,
       f.hero_instance_id
FROM character_formations f
INNER JOIN character_armies a
  ON a.character_id = f.character_id AND a.team_no = 1
WHERE f.slot_no BETWEEN 1 AND 3;

INSERT IGNORE INTO character_army_slots (army_id, slot_no, hero_instance_id)
SELECT a.id,
       CASE f.slot_no WHEN 4 THEN 1 WHEN 5 THEN 3 END,
       f.hero_instance_id
FROM character_formations f
INNER JOIN player_characters c ON c.id = f.character_id AND c.level >= 14
INNER JOIN character_armies a
  ON a.character_id = f.character_id AND a.team_no = 2
WHERE f.slot_no IN (4,5);
