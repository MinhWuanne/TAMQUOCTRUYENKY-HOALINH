USE tam_quoc_truyen_ky;

ALTER TABLE player_characters
  ADD COLUMN level INT UNSIGNED NOT NULL DEFAULT 1 AFTER nation,
  ADD COLUMN experience BIGINT UNSIGNED NOT NULL DEFAULT 0 AFTER level;

CREATE TABLE IF NOT EXISTS game_items (
  id CHAR(36) NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NOT NULL DEFAULT '',
  stack_limit INT UNSIGNED NOT NULL DEFAULT 999,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_game_items_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS character_inventory (
  character_id CHAR(36) NOT NULL,
  item_id CHAR(36) NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (character_id, item_id),
  CONSTRAINT fk_inventory_character FOREIGN KEY (character_id) REFERENCES player_characters(id) ON DELETE CASCADE,
  CONSTRAINT fk_inventory_item FOREIGN KEY (item_id) REFERENCES game_items(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO game_items (id, code, name, description, stack_limit)
VALUES (
  '00000000-0000-4000-8000-000000000002',
  'RENAME_SCROLL',
  'Lệnh Đổi Tên',
  'Vật phẩm dùng một lần để đổi tên nhân vật.',
  99
)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  stack_limit = VALUES(stack_limit);
