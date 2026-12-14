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


## National event schedule foundation (migration 014)

Apply `014_nation_event_schedule.sql` once after migration 013.

- `game_nation_event_catalog` stores shared national-event definitions. The migration seeds `NATION_WAR`.
- `server_nation_event_windows` stores opening windows independently by server and nation.
- Each window has an IANA timezone (default `Asia/Ho_Chi_Minh`), start/end minute of day, and a weekday bitmask.
- Weekday bits are Monday=1, Tuesday=2, Wednesday=4, Thursday=8, Friday=16, Saturday=32, Sunday=64. Use 127 for every day.
- Windows use start-inclusive/end-exclusive time. Overnight windows should be represented as two windows across the day boundary.
- No opening hours are seeded because the final daily time slots have not yet been confirmed. Until configured, the UI explicitly reports that no window is set; it does not invent a schedule.

Configure a window only after deciding its intended hours. Example SQL shape (replace the values with the approved schedule; do not execute with placeholder values):

```sql
INSERT INTO server_nation_event_windows
(id, server_id, nation, event_code, timezone, start_minute, end_minute, weekdays_mask, is_active)
SELECT UUID(), id, 'WEI', 'NATION_WAR', 'Asia/Ho_Chi_Minh',
       <START_MINUTE>, <END_MINUTE>, 127, 1
FROM game_servers
WHERE code = 'hoa-linh-01';
```

API: `GET /api/world/nation-events?serverCode=...` returns the current character's nation's configured windows and whether each event is open at request time. The backend evaluates the schedule using the window's IANA timezone.

## Verification status update

Migration 014 and its API/UI integration are committed to `main`. The schedule is configuration-only at this stage; event battle objectives, participation rewards, and office appointment rules are not yet implemented. No local typecheck/build or MariaDB execution is claimed.


## National offices foundation (migration 015)

Apply `015_nation_offices_foundation.sql` once after migration 014.

- `game_nation_office_catalog` stores office titles, descriptions, display order, and seat capacity.
- `server_nation_office_holders` stores active/ended/revoked incumbencies by server, nation, office, and seat.
- The migration deliberately seeds no titles and appoints nobody. Exact offices, election/appointment rules, eligibility, and tenure remain product decisions.
- `GET /api/world/nation-offices?serverCode=...` returns the current character nation's configured offices and active holders.
- The world map displays configured offices; until configured it shows an explicit empty state.
- No appointment mutation endpoint is exposed yet. This prevents arbitrary self-appointment before governance rules are approved.

