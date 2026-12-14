USE tam_quoc_truyen_ky;

CREATE TABLE IF NOT EXISTS game_equipment (
  code VARCHAR(60) NOT NULL,
  name VARCHAR(100) NOT NULL,
  slot_code ENUM('WEAPON','ARMOR','ACCESSORY') NOT NULL,
  description VARCHAR(255) NOT NULL DEFAULT '',
  hp_bonus INT UNSIGNED NOT NULL DEFAULT 0,
  attack_bonus INT UNSIGNED NOT NULL DEFAULT 0,
  defense_bonus INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS character_equipment (
  id CHAR(36) NOT NULL,
  character_id CHAR(36) NOT NULL,
  equipment_code VARCHAR(60) NOT NULL,
  enhancement_level TINYINT UNSIGNED NOT NULL DEFAULT 0,
  equipped_slot ENUM('WEAPON','ARMOR','ACCESSORY') NULL,
  acquired_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_character_equipment_code (character_id, equipment_code),
  UNIQUE KEY uq_character_equipment_slot (character_id, equipped_slot),
  CONSTRAINT fk_character_equipment_character FOREIGN KEY (character_id) REFERENCES player_characters(id) ON DELETE CASCADE,
  CONSTRAINT fk_character_equipment_definition FOREIGN KEY (equipment_code) REFERENCES game_equipment(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE pve_campaign_stages
  ADD COLUMN IF NOT EXISTS reward_equipment_code VARCHAR(60) NULL;

INSERT INTO game_equipment
(code,name,slot_code,description,hp_bonus,attack_bonus,defense_bonus)
VALUES
('OUTSKIRT_IRON_SWORD','Thiết Kiếm Sơn Lộ','WEAPON','Kiếm sắt thu được từ toán sơn tặc, tăng sức công kích.',0,18,0),
('OUTSKIRT_GUARD_ARMOR','Giáp Hộ Vệ Cũ','ARMOR','Áo giáp của thủ lĩnh canh phòng, tăng sinh lực và phòng ngự.',180,0,14),
('BANDIT_CHIEF_TALISMAN','Hộ Tâm Ngọc Bội','ACCESSORY','Ngọc bội của Đại Đương Gia, tăng toàn diện khả năng sinh tồn.',120,8,8)
ON DUPLICATE KEY UPDATE
name=VALUES(name),description=VALUES(description),hp_bonus=VALUES(hp_bonus),
attack_bonus=VALUES(attack_bonus),defense_bonus=VALUES(defense_bonus);

UPDATE pve_campaign_stages SET reward_equipment_code='OUTSKIRT_IRON_SWORD' WHERE code='CHAPTER_1_STAGE_1';
UPDATE pve_campaign_stages SET reward_equipment_code='OUTSKIRT_GUARD_ARMOR' WHERE code='CHAPTER_1_STAGE_2';
UPDATE pve_campaign_stages SET reward_equipment_code='BANDIT_CHIEF_TALISMAN' WHERE code='CHAPTER_1_STAGE_3';

INSERT INTO game_items (id,code,name,description,stack_limit)
VALUES ('00000000-0000-4000-8000-000000000003','SMITHING_STONE','Đá Rèn','Nguyên liệu dùng để cường hóa trang bị.',999)
ON DUPLICATE KEY UPDATE name=VALUES(name),description=VALUES(description),stack_limit=VALUES(stack_limit);
