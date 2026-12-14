# Kiến trúc nền tảng

## Tổng quan
Dự án sử dụng monorepo với ba workspace:
- `frontend`: React/Vite cho giao diện game.
- `backend`: Express API, nơi xử lý luật chơi và xác thực dữ liệu.
- `shared`: kiểu dữ liệu và hợp đồng API dùng chung.

## Nguyên tắc thiết kế
1. Backend là nguồn dữ liệu có thẩm quyền; client không tự quyết định kết quả chiến đấu, phần thưởng hoặc quyền sở hữu thành trì.
2. Mọi dữ liệu gameplay gắn với `serverId` để hỗ trợ nhiều máy chủ trong tương lai.
3. Quốc gia được lưu ở hồ sơ nhân vật trong server và khóa sau khi người chơi xác nhận lựa chọn.
4. Các tác vụ theo ngày dùng thời gian máy chủ và múi giờ cấu hình, không dùng đồng hồ từ trình duyệt.
5. Thay đổi lãnh thổ, tài nguyên và phần thưởng phải có transaction, kiểm tra điều kiện và nhật ký sự kiện.

## Các phân hệ dự kiến
- Identity & Player Profile
- General Collection & Progression
- Formation & Turn-based Battle
- Inventory, Equipment & Skills
- Quest, Event & Reward
- Nation, Office & Contribution
- Territory & Siege
- Guild, PvP & Leaderboards

## Thứ tự triển khai
1. Hoàn thiện cấu trúc dự án và quy trình chạy/build.
2. Thiết kế mô hình dữ liệu và API nền.
3. Xây dựng vòng lặp gameplay PvE: sưu tập tướng → lập đội hình → chiến đấu → nhận thưởng.
4. Bổ sung nhiệm vụ, phát triển tướng và sự kiện.
5. Triển khai quốc gia, chức quan và chiến trường lãnh thổ.


## Identity & world foundation (Phase 2)
- MySQL/MariaDB schema is introduced in `backend/migrations/001_identity_and_world.sql`.
- Accounts use scrypt password hashes; raw passwords are never persisted.
- Browser sessions use opaque random tokens in HttpOnly cookies; only SHA-256 token hashes are stored.
- Authentication endpoints: register, login, logout and current-account lookup.
- Server list is read from `game_servers`; the initial Hoa Linh server is seeded by the migration.
- Character uniqueness is enforced by database constraints: one character per account per server and unique normalized character name per server.
- Nation is stored as a non-null enum on character creation; no nation-change endpoint is exposed.
- Character profile exposes level, experience, creation timestamp and inventory from the server database.
- Character renaming consumes one `RENAME_SCROLL` in the same transaction as the name update and audit event; the nation field remains immutable.
- Item catalog and per-character inventory are introduced in migration `002_character_profile_inventory.sql`.


## Hero collection foundation (Phase 3.1)
- Hero definitions are stored in the server-independent `game_heroes` catalog.
- Skill descriptions and unlock levels are stored in `hero_skills`; combat formulas/effects are intentionally not encoded yet.
- Owned hero instances are stored in `character_heroes` and linked to a character, so ownership is isolated by game server through the character relationship.
- Read APIs expose the active catalog and the authenticated character's roster: `GET /api/heroes/catalog` and `GET /api/heroes/roster?serverCode=...`.
- No hero definitions are seeded in this foundation migration. Hero content, recruitment costs, duplicate handling, progression costs, formation rules and battle behavior remain separate design decisions.


## Hero Gallery (Phase 3.2)

The authenticated character profile links to a read-only Hero Gallery. The frontend loads the shared hero catalog and the current character's server-scoped roster, then provides name/title search, nation and rarity filters, base-stat and skill details, and an ownership indicator. The gallery intentionally displays an empty state until approved hero definitions are seeded. It does not grant, upgrade, summon, or otherwise mutate hero ownership.

## Starter roster (Phase 4.1)
- Migration `004_starter_heroes.sql` seeds one faction-aligned starter general and a basic skill for each nation.
- Existing characters are backfilled only when they do not already own their matching starter; new characters receive the matching starter during the character-creation transaction.
- Starter content and stats are prototype values, not final combat balance.

## PvE battle core (Phase 4.2)
- Battle sessions are persisted in `pve_battle_sessions`, scoped to the owning character and hero instance.
- `POST /api/battles/start` validates the authenticated account's character on the requested server and selects an owned active general.
- `POST /api/battles/:battleId/attack` locks the session row, calculates both sides' damage on the backend, persists HP/turn/status, and grants 50 character EXP only on the first transition to victory.
- The current one-general-versus-one-scout encounter is a vertical-slice prototype. It does not define final formation, speed, mana, targeting, skill, or balance rules.


## PvE campaign (Phase 4.3)
- Campaign stage definitions live in `pve_campaign_stages`; each character's clears are isolated in `character_campaign_progress`.
- Stage unlocks are calculated server-side from the immediately preceding stage clear.
- Battle sessions store their stage code. Enemy stats and EXP rewards are loaded from the stage catalog rather than trusted from the browser.
- A victory updates character EXP and campaign progress in the same locked battle transaction.
- The initial three-stage chapter is prototype content; encounter balance is not final.


## Hero formation (Phase 4.4)
- `character_formations` stores up to five unique owned hero instances per character.
- Assignment APIs scope the character by authenticated account and server, then verify the hero belongs to that character.
- The formation manager is a roster-management feature only. It does not yet define row targeting, speed order, turn resolution, or multi-hero battle math.


## Hero progression (Phase 5.1)
- PvE victory grants the stage EXP reward to the character and participating hero.
- Hero EXP and level use the existing `character_heroes` fields; level-up calculations run server-side in the battle transaction.
- Current threshold and cap are prototype values and must be balanced before release.


## Active skills and mana (Phase 4.5)
- `hero_skills` stores skill mana cost and power percentage.
- Battle sessions snapshot the selected active skill and persist current/max mana.
- Normal attacks and enemy counterattacks build mana; skill use consumes mana.
- The battle API validates resources and calculates damage server-side under the battle-session row lock.
- Current costs, mana gain, and skill power are prototype tuning values, not final combat design.


## Equipment progression (Phase 5.2)
- `game_equipment` stores equipment definitions and base stat bonuses; `character_equipment` stores character-owned copies, enhancement levels and one equipped item per slot.
- Campaign stage first-clear rewards grant the stage's unique gear; each PvE victory grants one smithing stone.
- Equip/enhance APIs scope ownership to the authenticated character. Enhancement consumes inventory material under a transaction and is capped at +10.
- Battle start snapshots aggregate equipped gear bonuses into battle stats; active sessions are not changed by later equipment updates.


## Personal quests (Phase 5.3)
- `game_quests` defines persistent milestone goals and rewards; `character_quest_progress` isolates progress/claim state per character.
- Server-side victory, first-stage-clear, equip and enhancement events update capped quest progress.
- Claiming validates completion and unclaimed status under a transaction, then grants character EXP and smithing materials exactly once.
- The initial implementation is persistent progression, not a daily/weekly reset schedule.


## World map and territory ownership (Phase 6.1)
- `game_territories` is the shared catalog, including fictional map coordinates and garrison tuning.
- `server_territories` stores current ownership per server; new servers receive the initial capital/neutral setup.
- Territory map reads are scoped by authenticated account and server code. Ownership is persistent, not daily-reset.
- Live siege and capture mechanics are intentionally separated into Phase 6.2.


## Territory siege and capture (Phase 6.2)
- `territory_nation_influence` tracks competing nation influence independently per server and territory.
- `character_territory_cooldowns` enforces a per-character/per-city cooldown; active siege sessions prevent duplicate concurrent battles.
- Siege battles reuse `pve_battle_sessions` with a territory code. Victory adds configured influence; reaching the capture threshold changes `server_territories.owner_nation` and clears all competing influence atomically.
- Territory ownership is persistent/continuous and server-scoped. Capture thresholds, influence rewards and cooldowns are configurable catalog values.


## National war contribution ranking (Phase 6.3)
- `character_nation_contributions` stores server- and nation-scoped character contribution totals.
- Successful siege victories against non-friendly territory increase contribution and siege victory count within the same battle transaction.
- The ranking API exposes the top 20 contributors and the authenticated character's position, filtered to their own nation/server.
- This leaderboard does not appoint Emperor/official offices; political titles and tenure rules remain a separate design decision.


## National event schedule

Migration 014 adds a shared national-event catalog and per-server/per-nation opening windows. The first catalog entry is `NATION_WAR`; actual hours remain unconfigured until product timing is approved. The `GET /api/world/nation-events` endpoint evaluates configured windows using their IANA timezone and reports whether the event is currently open. No event schedule is assumed or seeded.
