# Phase 3.1 – Hero collection foundation

This phase adds the database and read APIs for the hero catalog and each character's owned hero instances. It deliberately does not define summon rates, hero rewards, upgrade costs, duplicate conversion, formation slots, turn order, mana rules, or battle calculations.

## Prerequisites

- Node.js 22+
- MySQL 8+ or compatible MariaDB
- Existing database with migrations 001 and 002 already applied
- A configured `backend/.env`

## Apply the migration

Pull the latest `main` branch, then execute this file exactly once in phpMyAdmin:

`backend/migrations/003_hero_collection_foundation.sql`

Do not rerun migrations 001 or 002. Migration 003 creates:
- `game_heroes`: shared hero definitions and base stats.
- `hero_skills`: hero skill descriptions and unlock levels.
- `character_heroes`: owned hero instances, progression fields and acquisition source.

This migration intentionally inserts no hero records. The catalog and roster endpoints therefore return empty arrays until approved hero content and legitimate acquisition flows are added.

## API

All endpoints below require a logged-in account.

- `GET /api/heroes/catalog` – returns active hero definitions and skill descriptions.
- `GET /api/heroes/catalog?nationCode=WEI` – filters the catalog by WEI, SHU or WU.
- `GET /api/heroes/roster?serverCode=hoa-linh-01` – returns owned hero instances for the authenticated character on the selected server.

The roster endpoint scopes the query by both authenticated account ID and server code. A client cannot request another account's roster by supplying a character ID.

## Local verification

From the repository root:

```powershell
git pull origin main
npm install
npm run typecheck
npm run dev
```

Then sign in and verify:
1. `GET /api/heroes/catalog` returns HTTP 200 and `heroes: []` before hero definitions are seeded.
2. `GET /api/heroes/catalog?nationCode=WEI` returns HTTP 200.
3. An invalid nation filter returns HTTP 400.
4. `GET /api/heroes/roster?serverCode=hoa-linh-01` returns HTTP 200 and `heroes: []` before any hero is granted.
5. Calling either endpoint without a valid session is rejected.
6. The existing character profile and onboarding flow still work.

## Design decisions intentionally deferred

Before adding hero content or gameplay mutations, confirm:
- Hero roster size and whether duplicate copies are possible.
- Rarity tiers and nation-specific hero pools.
- Which heroes are starter rewards and how heroes are recruited.
- Skill slots, skill effects, and unlock progression.
- Level, star and breakthrough caps/costs.
- Whether hero stats are flat values or use derived formulas.
- Formation slots and battle turn/mana/targeting rules.


# Phase 3.2 – Hero Gallery interface

This phase adds a read-only in-game Hero Gallery connected to the Phase 3.1 APIs. It does not add hero definitions or grant heroes.

## Interface

From the character profile, select **KHÁM PHÁ DANH TƯỚNG**. The gallery provides:
- Catalog cards with hero name, title, nation, rarity and role.
- Text search across hero name and title.
- Nation and rarity filters.
- A detail panel with base HP, attack, defense, speed and skill descriptions.
- An ownership marker based on the current character's roster.
- A clear empty state when the catalog has not yet been populated.

The UI loads `GET /api/heroes/catalog` and `GET /api/heroes/roster?serverCode=...` together. Returning to the character profile does not mutate game data.

## Verification

```powershell
git pull origin main
npm install
npm run typecheck
npm run build
npm run dev
```

Sign in and open the character profile, then:
1. Select **KHÁM PHÁ DANH TƯỚNG**.
2. Confirm the gallery opens and shows the empty-state message while no hero definitions exist.
3. Confirm the profile navigation returns to the character profile.
4. After approved hero records are seeded in a future content phase, verify search, nation/rarity filters, detail stats/skills and ownership markers.
5. Confirm the browser console has no React or API errors.

No database migration is required for Phase 3.2. Do not rerun earlier migrations.

## Phase 4.1 – Starter generals

Run `backend/migrations/004_starter_heroes.sql` once after migrations 001–003. It seeds one faction-aligned starter general (Hạ Hầu Đôn for Ngụy, Triệu Vân for Thục, Chu Du for Ngô), adds a basic active skill, and grants the matching general to existing characters that do not already own that general. New characters receive their faction starter in the same character-creation transaction. The migration does not reset or delete player data. Verify by signing in and opening Danh Tướng; the roster should contain one owned general. This is initial prototype content; balance and final starter selection can be revised before launch.

## Phase 4.2 – PvE battle core

Run `backend/migrations/005_pve_battle_core.sql` once after migrations 001–004. It creates persistent PvE battle sessions and does not reset existing data. Authenticated endpoints:
- `POST /api/battles/start` with `{ "serverCode": "hoa-linh-01" }` starts a battle using the character's strongest owned active general.
- `POST /api/battles/:battleId/attack` resolves one attack and the enemy counterattack on the server.

Prototype rules: one owned general versus one NPC scout; damage is derived from server-stored attack/defense; the server owns HP, turn count and outcome. Victory grants 50 character EXP exactly once. Defeat grants no EXP. These are initial test values, not final combat balance or final team rules. Frontend profile includes the PvE entry point and battle arena.

Verification after pulling: run `npm run typecheck`, `npm run build`; start API and Vite; log in with a character that owns its starter general; enter PvE, attack until victory/defeat, and confirm character EXP refreshes after victory. Apply migration 005 only once.


## Phase 4.3 – PvE campaign progression

Apply `backend/migrations/006_pve_campaign.sql` exactly once after migrations 001–005. It creates the campaign stage catalog and per-character clear records, adds the selected stage code to battle sessions, and seeds three initial stages. It does not delete or reset player data.

Authenticated API:
- `GET /api/campaign/stages?serverCode=hoa-linh-01` returns stage order, clear status, and unlock status for the authenticated character.
- `POST /api/battles/start` accepts `{ "serverCode": "hoa-linh-01", "stageCode": "CHAPTER_1_STAGE_1" }`. The server validates stage unlocks and loads enemy parameters from the database.
- Existing `POST /api/battles/:battleId/attack` persists the stage clear and awards the stage's EXP reward in the same battle transaction when victory is reached.

Initial chapter: Ngoại ô Hoa Linh, with three sequential stages. Stage 1 is initially unlocked; each next stage unlocks after the previous stage is cleared. These are prototype encounter values and can be balanced later.

Verification: after pulling, run typecheck/build, start the app, open **CHIẾN DỊCH · PvE**, clear stage 1, return to the campaign list and confirm stage 2 unlocks. Confirm stage rewards update character EXP. Apply migration 006 once only; never rerun migrations 001–005.


## Phase 4.4 – Five-slot hero formation

Apply `backend/migrations/007_hero_formation.sql` exactly once after migrations 001–006. It creates a character-scoped formation table with five legal slot numbers and a uniqueness constraint preventing the same owned hero instance from occupying multiple slots.

Authenticated API:
- `GET /api/formation?serverCode=hoa-linh-01` returns five slots and the authenticated character's owned roster.
- `POST /api/formation/assign` accepts `{ "serverCode": "hoa-linh-01", "slot": 1, "heroInstanceId": "..." }` to assign a hero; pass `heroInstanceId: null` to clear a slot.
- The backend verifies character ownership and hero ownership; the client cannot assign another character's hero.

The profile now links to **THIẾT LẬP ĐỘI HÌNH**. This phase manages formation membership only. It deliberately does not impose front/back targeting, turn order, speed resolution, or alter the Phase 4.2 one-hero battle calculation. Those rules remain separate until the combat design is confirmed.

Verification: run typecheck/build, open formation, assign the starter general to one slot, verify the other four remain empty, move the same general to another slot, clear it, and confirm a refresh preserves the saved state. Apply migration 007 once only.


## Phase 5.1 – Hero experience and levels

PvE victory now grants the stage EXP reward to both the character and the participating general. General EXP is stored in the existing `character_heroes.experience` field; no migration is required. Prototype progression uses a threshold of current level × 100 EXP and a prototype level cap of 60. The server performs the level-up loop and persists the resulting level/remaining EXP inside the locked battle transaction. Existing roster APIs already expose each general's level and EXP.

These progression numbers are initial test values, not final economy or level-cap decisions. Verify by clearing a campaign stage and checking the general's level/EXP in the roster; confirm a general levels up when accumulated EXP reaches its next threshold. No database migration is required for this subphase.


## Phase 4.5 – Active skills and mana (prototype combat rules)

Apply `backend/migrations/008_active_skills_and_mana.sql` once after migration 007. It adds skill mana cost/power metadata and persistent mana/skill snapshots to battle sessions. It does not delete player data.

The battle arena now offers:
- Normal attack: gains 25 mana.
- Enemy counterattack: grants 10 mana to the player when the enemy survives the action.
- Active skill: consumes 100 mana and deals the skill's configured power percentage (starter skills currently use 180% of base attack before defense mitigation).
- Mana is capped at 100; the server validates skill readiness and resolves all damage/resource changes under the battle row lock.

Starter active skills use the existing `hero_skills` catalog records. The selected skill is snapshotted into the battle session so later catalog edits do not alter an ongoing battle. If the hero has no unlocked active skill, the skill action is unavailable.

These are prototype values only. Shared/individual team mana, skill targeting, cooldowns, status effects, passive skills, and final turn-order rules remain undecided. Verify that normal attacks build mana, skill use is rejected before the cost is met, a ready skill spends mana and deals increased damage, and refresh/reload does not reset battle mana. Apply migration 008 once only.


## Phase 5.2 – Equipment, rewards and enhancement

Apply `backend/migrations/009_equipment_progression.sql` once after migration 008. It creates a shared equipment catalog and per-character equipment ownership, adds first-clear gear rewards to the three initial campaign stages, and seeds the `SMITHING_STONE` material. It does not delete or reset existing player data.

First-clear stage rewards:
- Stage 1: Thiết Kiếm Sơn Lộ (weapon, attack bonus).
- Stage 2: Giáp Hộ Vệ Cũ (armor, HP and defense bonuses).
- Stage 3: Hộ Tâm Ngọc Bội (accessory, balanced bonuses).

Every PvE victory also grants one Đá Rèn. Equipment copies are unique per character and equipment code; repeating a cleared stage does not create duplicate copies. The character can equip one item per equipment slot. Enhancement consumes one Đá Rèn per level, up to +10; each enhancement level increases that item's base stat bonuses by 10% in battle calculations.

Authenticated APIs:
- `GET /api/equipment?serverCode=hoa-linh-01` returns the catalog, ownership/equipped state, enhancement level and stone count.
- `POST /api/equipment/equip` accepts `{ "serverCode":"hoa-linh-01", "equipmentId":"...", "equipped":true }`; set equipped false to unequip.
- `POST /api/equipment/enhance` accepts `{ "serverCode":"hoa-linh-01", "equipmentId":"..." }`.

Battle start snapshots the equipped gear bonuses into the battle's existing attack/defense/HP values. Changing gear does not retroactively modify an active battle. Enhancement values and gear bonuses are initial tuning values, not final balance.

Verification: clear stage 1 and confirm the weapon appears in **TRANG BỊ & CƯỜNG HÓA**; equip it and start a new battle to confirm the general's damage increases; win another stage to obtain Đá Rèn; enhance the weapon and confirm the displayed level increments; verify the material count decreases by one. Apply migration 009 once only.


## Phase 5.3 – Personal quest milestones

Apply `backend/migrations/010_personal_quests.sql` once after migration 009. It seeds four persistent, character-scoped milestones:
- Win the first PvE battle.
- Clear three different campaign stages.
- Equip one gear item.
- Enhance one gear item.

Progress is recorded by server-side gameplay events. Campaign-stage progress counts first clears of distinct stages, not repeated farming of the same stage. Quest progress is capped at its target. Claims are transactional and can be collected once; rewards grant character EXP and/or Smithing Stones. This initial board is a persistent milestone board, not a daily reset system.

Authenticated API:
- `GET /api/quests?serverCode=hoa-linh-01` returns progress, completion and claim state.
- `POST /api/quests/:questCode/claim` with `{ "serverCode":"hoa-linh-01" }` claims an eligible reward once.

Verification: complete each milestone action, refresh the quest board and confirm progress persists; claim a completed quest and verify the reward is added; attempt to claim it again and confirm the server rejects the duplicate. Apply migration 010 once only.


## Phase 6.1 – World map and territory ownership foundation

Apply `backend/migrations/011_world_territory_foundation.sql` once after migration 010. It creates the shared territory catalog and per-server ownership state, then seeds six initial territories for every existing server. The three national capitals begin under their corresponding nation; Hứa Xương, Trường An and Lạc Dương begin neutral. Existing territory ownership is not overwritten by a rerun of the seed insert.

Authenticated API:
- `GET /api/world/territories?serverCode=hoa-linh-01` returns the authenticated character's nation, territory map positions, current owners, garrison prototype stats and nation control totals.

The profile now exposes **BẢN ĐỒ THIÊN HẠ**. The map is server-specific; each server has independent ownership state. Ownership is persistent and has no daily reset. This subphase is the read/map foundation only; live siege, capture contribution, defense and cooldown rules are added in Phase 6.2.

Verification: apply migration 011 once, open the world map, verify six territory markers, three nation capitals and three neutral cities. Create/select a character on another server and confirm its territory state is independent. Apply migration 011 once only.


## Phase 6.2 – Continuous territory siege and capture

Apply `backend/migrations/012_territory_siege_rules.sql` once after migration 011. It adds per-nation influence, per-character/per-city attack cooldowns and siege settings. It does not reset existing territory ownership.

Territory rules in this prototype:
- A character can attack a neutral city or a city controlled by another nation, but cannot attack a city already controlled by their own nation.
- Each city victory contributes the configured influence amount (initially 25) to the attacker's nation.
- When one nation's influence reaches that city's capture threshold (initially 100; Lạc Dương uses 150), ownership changes immediately and all competing influence on that city is cleared.
- Each character has a per-city attack cooldown (initially 60 seconds) and cannot start another siege battle for the same city while an earlier one remains active.
- City ownership is continuous and persists until another nation captures it. There is no daily reset.
- Siege battles reuse the server-authoritative PvE combat engine, hero level, equipped gear and active skill. A territory victory also grants normal prototype PvE EXP/material rewards.

Authenticated API:
- `POST /api/territories/:territoryCode/start` with `{ "serverCode":"hoa-linh-01" }` starts a siege battle after server-side ownership/cooldown checks.
- `GET /api/world/territories?serverCode=hoa-linh-01` returns current owners, influence by nation and the current character's remaining cooldown.
- The existing battle attack endpoint resolves the siege and applies influence/capture inside the battle transaction.

These influence amounts and cooldowns are initial tuning values and can be balanced later. Verification: attack a neutral/hostile city, win enough times to reach the influence threshold, confirm ownership changes, confirm competing influence clears, confirm the city remains owned after reload, and confirm a second server has independent ownership. Apply migration 012 once only.


## Phase 6.3 – National war contribution ranking

Apply `backend/migrations/013_nation_contribution_ranking.sql` once after migration 012. It creates per-character contribution totals scoped by server and nation.

Each successful siege victory against a city not controlled by the player's nation adds that city's configured influence reward to the character's national contribution and increments territory victories. The world map now displays the top 20 contributors in the player's nation and the player's own position/total. This is a contribution leaderboard only; it does not yet appoint an Emperor or official rank. Final office titles, tenure, appointment and demotion rules remain unconfirmed.

Authenticated API:
- `GET /api/world/nation-ranking?serverCode=hoa-linh-01` returns the player's nation, their rank/score and the top 20 national contributors.

Verification: win a siege battle and confirm the contribution score and victory count increase; confirm another nation cannot see the character in its ranking; confirm data is independent between servers. Apply migration 013 once only.
