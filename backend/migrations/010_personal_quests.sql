USE tam_quoc_truyen_ky;

CREATE TABLE IF NOT EXISTS game_quests (
  code VARCHAR(60) NOT NULL,
  title VARCHAR(120) NOT NULL,
  description VARCHAR(300) NOT NULL DEFAULT '',
  event_code VARCHAR(40) NOT NULL,
  target_count INT UNSIGNED NOT NULL DEFAULT 1,
  reward_exp INT UNSIGNED NOT NULL DEFAULT 0,
  reward_stones INT UNSIGNED NOT NULL DEFAULT 0,
  sort_order INT UNSIGNED NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (code),
  KEY idx_game_quests_event (event_code,is_active,sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS character_quest_progress (
  character_id CHAR(36) NOT NULL,
  quest_code VARCHAR(60) NOT NULL,
  progress INT UNSIGNED NOT NULL DEFAULT 0,
  claimed_at DATETIME(3) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (character_id,quest_code),
  CONSTRAINT fk_quest_progress_character FOREIGN KEY (character_id) REFERENCES player_characters(id) ON DELETE CASCADE,
  CONSTRAINT fk_quest_progress_quest FOREIGN KEY (quest_code) REFERENCES game_quests(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO game_quests
(code,title,description,event_code,target_count,reward_exp,reward_stones,sort_order)
VALUES
('QUEST_FIRST_VICTORY','Thắng trận đầu tiên','Đánh bại kẻ địch trong chiến dịch PvE.','WIN_PVE',1,50,1,10),
('QUEST_CAMPAIGN_THREE','Dẹp loạn ngoại ô','Vượt qua ba ải chiến dịch khác nhau.','CLEAR_STAGE',3,120,2,20),
('QUEST_EQUIP_GEAR','Chuẩn bị binh giáp','Trang bị một món trang bị cho danh tướng.','EQUIP_GEAR',1,40,1,30),
('QUEST_ENHANCE_GEAR','Rèn binh khí','Cường hóa một món trang bị bất kỳ.','ENHANCE_GEAR',1,70,2,40)
ON DUPLICATE KEY UPDATE
title=VALUES(title),description=VALUES(description),event_code=VALUES(event_code),
target_count=VALUES(target_count),reward_exp=VALUES(reward_exp),
reward_stones=VALUES(reward_stones),sort_order=VALUES(sort_order),is_active=1;
