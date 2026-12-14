USE tam_quoc_truyen_ky;

CREATE TABLE IF NOT EXISTS pve_campaign_stages (
  code VARCHAR(60) NOT NULL,
  chapter_name VARCHAR(100) NOT NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(500) NOT NULL DEFAULT '',
  enemy_code VARCHAR(60) NOT NULL,
  enemy_name VARCHAR(100) NOT NULL,
  enemy_hp INT UNSIGNED NOT NULL,
  enemy_attack INT UNSIGNED NOT NULL,
  enemy_defense INT UNSIGNED NOT NULL,
  reward_exp INT UNSIGNED NOT NULL DEFAULT 50,
  sort_order INT UNSIGNED NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (code),
  UNIQUE KEY uq_campaign_stage_order (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS character_campaign_progress (
  character_id CHAR(36) NOT NULL,
  stage_code VARCHAR(60) NOT NULL,
  best_turn INT UNSIGNED NOT NULL DEFAULT 0,
  clear_count INT UNSIGNED NOT NULL DEFAULT 1,
  first_cleared_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_cleared_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (character_id, stage_code),
  KEY idx_campaign_progress_stage (stage_code),
  CONSTRAINT fk_campaign_progress_character FOREIGN KEY (character_id) REFERENCES player_characters(id) ON DELETE CASCADE,
  CONSTRAINT fk_campaign_progress_stage FOREIGN KEY (stage_code) REFERENCES pve_campaign_stages(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE pve_battle_sessions
  ADD COLUMN IF NOT EXISTS stage_code VARCHAR(60) NULL AFTER hero_instance_id;

ALTER TABLE pve_battle_sessions
  ADD KEY idx_pve_battle_stage (stage_code);

INSERT INTO pve_campaign_stages
(code, chapter_name, name, description, enemy_code, enemy_name, enemy_hp, enemy_attack, enemy_defense, reward_exp, sort_order)
VALUES
('CHAPTER_1_STAGE_1','Ngoại ô Hoa Linh','Dẹp loạn sơn tặc','Đánh tan toán sơn tặc đang quấy nhiễu con đường phía đông.','BANDIT_SCOUT','Sơn Tặc Tiền Quân',720,68,24,50,10),
('CHAPTER_1_STAGE_2','Ngoại ô Hoa Linh','Cứ điểm sơn tặc','Tiến sâu vào cứ điểm và đánh bại thủ lĩnh canh phòng.','BANDIT_GUARD','Sơn Tặc Đầu Mục',1050,82,32,75,20),
('CHAPTER_1_STAGE_3','Ngoại ô Hoa Linh','Thủ lĩnh đạo tặc','Kết thúc mối họa tại ngoại ô Hoa Linh.','BANDIT_CHIEF','Đại Đương Gia',1450,98,42,110,30)
ON DUPLICATE KEY UPDATE
chapter_name=VALUES(chapter_name), name=VALUES(name), description=VALUES(description),
enemy_code=VALUES(enemy_code), enemy_name=VALUES(enemy_name), enemy_hp=VALUES(enemy_hp),
enemy_attack=VALUES(enemy_attack), enemy_defense=VALUES(enemy_defense),
reward_exp=VALUES(reward_exp), is_active=1;
