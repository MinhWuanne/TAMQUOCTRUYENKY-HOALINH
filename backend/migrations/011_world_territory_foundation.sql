USE tam_quoc_truyen_ky;

CREATE TABLE IF NOT EXISTS game_territories (
  code VARCHAR(60) NOT NULL,
  name VARCHAR(100) NOT NULL,
  region_name VARCHAR(100) NOT NULL,
  description VARCHAR(300) NOT NULL DEFAULT '',
  map_x DECIMAL(5,2) NOT NULL,
  map_y DECIMAL(5,2) NOT NULL,
  initial_owner_nation ENUM('WEI','SHU','WU') NULL,
  garrison_hp INT UNSIGNED NOT NULL DEFAULT 1200,
  garrison_attack INT UNSIGNED NOT NULL DEFAULT 70,
  garrison_defense INT UNSIGNED NOT NULL DEFAULT 25,
  capture_threshold INT UNSIGNED NOT NULL DEFAULT 100,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS server_territories (
  server_id CHAR(36) NOT NULL,
  territory_code VARCHAR(60) NOT NULL,
  owner_nation ENUM('WEI','SHU','WU') NULL,
  captured_at DATETIME(3) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (server_id,territory_code),
  CONSTRAINT fk_server_territory_server FOREIGN KEY (server_id) REFERENCES game_servers(id) ON DELETE CASCADE,
  CONSTRAINT fk_server_territory_catalog FOREIGN KEY (territory_code) REFERENCES game_territories(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO game_territories
(code,name,region_name,description,map_x,map_y,initial_owner_nation,garrison_hp,garrison_attack,garrison_defense,capture_threshold)
VALUES
('YE_CITY','Nghiệp Thành','Trung Nguyên','Trọng trấn phía bắc, cửa ngõ của thế lực Ngụy.',72.00,24.00,'WEI',1500,78,30,100),
('SHU_CAPITAL','Thành Đô','Tây Thục','Đô thành hiểm yếu giữa núi non đất Thục.',18.00,63.00,'SHU',1500,78,30,100),
('WU_CAPITAL','Kiến Nghiệp','Giang Đông','Thành trì ven sông, trung tâm của Giang Đông.',82.00,72.00,'WU',1500,78,30,100),
('XUCHANG','Hứa Xương','Trung Nguyên','Đầu mối giao thương chiến lược giữa các vùng.',52.00,36.00,NULL,1250,72,26,100),
('CHANGAN','Trường An','Quan Trung','Cửa ải trọng yếu nối liền các tuyến hành quân.',35.00,30.00,NULL,1400,76,28,100),
('LUOYANG','Lạc Dương','Trung Nguyên','Cổ đô có vị trí chiến lược bậc nhất thiên hạ.',54.00,55.00,NULL,1800,88,34,150)
ON DUPLICATE KEY UPDATE
name=VALUES(name),region_name=VALUES(region_name),description=VALUES(description),
map_x=VALUES(map_x),map_y=VALUES(map_y),garrison_hp=VALUES(garrison_hp),
garrison_attack=VALUES(garrison_attack),garrison_defense=VALUES(garrison_defense),
capture_threshold=VALUES(capture_threshold),is_active=1;

INSERT IGNORE INTO server_territories (server_id,territory_code,owner_nation)
SELECT s.id,t.code,t.initial_owner_nation
FROM game_servers s CROSS JOIN game_territories t
WHERE t.is_active=1;
