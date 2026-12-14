USE tam_quoc_truyen_ky;

-- Phase 4.1: initial playable roster. One faction-aligned general is granted
-- to each character; the catalog entries remain globally shared across servers.
INSERT INTO game_heroes
  (id, code, name, title, nation, rarity_code, rarity_sort, role_code,
   base_hp, base_attack, base_defense, base_speed, is_active)
VALUES
  ('41000000-0000-4000-8000-000000000001', 'STARTER_XIAHOU_DUN', 'Hạ Hầu Đôn', 'Độc Nhãn Tướng Quân', 'WEI', 'RARE', 2, 'WARRIOR', 1250, 118, 92, 84, 1),
  ('41000000-0000-4000-8000-000000000002', 'STARTER_ZHAO_YUN', 'Triệu Vân', 'Thường Thắng Tướng Quân', 'SHU', 'RARE', 2, 'WARRIOR', 1180, 124, 86, 96, 1),
  ('41000000-0000-4000-8000-000000000003', 'STARTER_ZHOU_YU', 'Chu Du', 'Đại Đô Đốc', 'WU', 'RARE', 2, 'STRATEGIST', 1050, 132, 78, 102, 1)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  title = VALUES(title),
  nation = VALUES(nation),
  rarity_code = VALUES(rarity_code),
  rarity_sort = VALUES(rarity_sort),
  role_code = VALUES(role_code),
  base_hp = VALUES(base_hp),
  base_attack = VALUES(base_attack),
  base_defense = VALUES(base_defense),
  base_speed = VALUES(base_speed),
  is_active = 1;

INSERT INTO hero_skills
  (id, hero_id, code, name, description, skill_type, unlock_level, sort_order)
SELECT '42000000-0000-4000-8000-000000000001', id, 'STARTER_STRIKE', 'Trảm Kích',
       'Đòn đánh đơn mục tiêu, gây sát thương vật lý cơ bản.', 'ACTIVE', 1, 1
FROM game_heroes WHERE code = 'STARTER_XIAHOU_DUN'
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);

INSERT INTO hero_skills
  (id, hero_id, code, name, description, skill_type, unlock_level, sort_order)
SELECT '42000000-0000-4000-8000-000000000002', id, 'STARTER_DRAGON', 'Long Đảm',
       'Đòn đánh đơn mục tiêu với sức công kích cao.', 'ACTIVE', 1, 1
FROM game_heroes WHERE code = 'STARTER_ZHAO_YUN'
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);

INSERT INTO hero_skills
  (id, hero_id, code, name, description, skill_type, unlock_level, sort_order)
SELECT '42000000-0000-4000-8000-000000000003', id, 'STARTER_FLAME', 'Hỏa Kế',
       'Đòn đánh chiến thuật đơn mục tiêu.', 'ACTIVE', 1, 1
FROM game_heroes WHERE code = 'STARTER_ZHOU_YU'
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);

-- Backfill existing characters once, without duplicating any owned general.
INSERT INTO character_heroes
  (id, character_id, hero_id, level, experience, stars, acquired_source)
SELECT UUID(), c.id, h.id, 1, 0, 1, 'STARTER'
FROM player_characters c
INNER JOIN game_heroes h
  ON h.code = CASE c.nation
    WHEN 'WEI' THEN 'STARTER_XIAHOU_DUN'
    WHEN 'SHU' THEN 'STARTER_ZHAO_YUN'
    WHEN 'WU' THEN 'STARTER_ZHOU_YU'
  END
LEFT JOIN character_heroes owned
  ON owned.character_id = c.id AND owned.hero_id = h.id
WHERE owned.id IS NULL;
