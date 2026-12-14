# Phase 6 – World, Territory War, and National Ranking

## Scope

This phase builds the first playable national-world loop on top of the character, hero, PvE, equipment, and quest systems:

- Server-scoped territory ownership and a fictional strategic map.
- Three nations: WEI, SHU, WU.
- Continuous territory ownership; ownership is not reset daily.
- Siege battles use the server-authoritative PvE battle engine, including active skills and equipment bonuses.
- Nation influence accumulates from victories. A territory changes owner when the configured capture threshold is reached.
- Territory influence is cleared after a successful capture.
- Per-character/per-territory attack cooldowns.
- Nation contribution leaderboard, scoped to the current server and the character's nation.

## Migrations

Apply each migration only if it has not already been applied, in ascending order:

- `011_world_territory_foundation.sql`
- `012_territory_siege_rules.sql`
- `013_nation_contribution_ranking.sql`

Earlier dependencies include migrations 004–010. Do not drop or recreate the database and do not rerun migrations that have already succeeded.

## Siege lifecycle and concurrency

- A character can have only one active siege battle against a given territory.
- A battle action locks its battle-session row.
- Territory resolution locks the matching `server_territories` row before reading ownership and applying influence. Concurrent victories are therefore serialized against the same server/territory ownership row.
- After one nation captures a territory, a later victory from a battle started earlier cannot overwrite the new owner: the victory handler re-reads the current owner under the row lock and only adds influence if the territory is still not owned by the attacking nation.
- An abandoned siege battle expires after 30 minutes without an action. The next attack request ends it as a defeat; a new siege can be started after the stale session is closed.
- Siege cooldown is applied when the battle starts. The cooldown and battle state are stored server-side.

## Current prototype balance

- Standard territory influence reward: 25 points per victory.
- Standard territory capture threshold: 100 points.
- Lạc Dương threshold: 150 points.
- Default per-character/per-territory cooldown: 60 seconds.
- These are prototype values and can be tuned in the territory catalog.

## APIs

- `GET /api/world/territories?serverCode=...`
- `POST /api/territories/:territoryCode/start` with `{ "serverCode": "..." }`
- `POST /api/battles/:battleId/attack` with optional `{ "actionType": "NORMAL" | "SKILL" }`
- `GET /api/world/nation-ranking?serverCode=...`

All endpoints require an authenticated account and resolve the character on the requested server.

## Still intentionally undecided

The following confirmed game concepts need product rules before implementation: exact daily national-quest windows, Emperor/official appointment and tenure rules, and the final national defense/fortification model. No arbitrary schedule or office term is hard-coded in this phase.

## Verification status

Repository changes are committed to `main`. The developer environment used for these edits does not run the user's Windows/XAMPP environment; run the complete typecheck/build and database acceptance sequence locally at the Phase 6 review. No local runtime test is claimed here.
