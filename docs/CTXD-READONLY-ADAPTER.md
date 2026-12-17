# CTXD Read-only Adapter — Web GM read-only data modules

## Purpose

This document describes the first Web GM adapters that read original CTXD data. They are read-only and are not a replacement for the Java game server or the original ThinkPHP application.

## Source evidence

### HT controller/model
- `package/qqsg/127.0.0.1/ht/application/index/controller/Month.php` and `model/Month.php`: list all players, search by player name, and fetch month-card details by player ID. `idData()` uses `find()` without explicit ordering; `editMonth()` blocks reactivation while the 7/30-day period remains positive, then inserts or updates the card row.
- `package/qqsg/127.0.0.1/ht/application/index/controller/Car.php` and `model/Car.php`: join `player_chariot` to `player` on `unique_id`, filter `improvement_lv = 50`, and search by player name. The write action sets all three aptitudes to 1200 and is not ported.
- `package/qqsg/127.0.0.1/ht/application/index/controller/Vip.php` and `model/Vip.php`: list/search `player`; `editnew()` updates `player.vip_lv` and is not ported.
- `package/qqsg/127.0.0.1/ht/application/index/controller/User.php` calls UserModel for list/status/name search.
- `source/ht/application/index/model/User.php` reads `player`, sorts by `player_id DESC`, and searches `player_name LIKE %name%`.
- `source/ht/application/index/controller/Qs.php` exposes roulette list and name search.
- `source/ht/application/index/model/Qs.php` joins `turntable_info a` to `player b` on `b.player_id = a.player_id`; returns player name, `total_times`, `has_times`, and player ID.

### Package schema snapshot
File: `package/qqsg/空数据库/s1.sql`

- `player`: `player_id INT`, `player_name VARCHAR(20)`, `player_lv INT`, `status INT`, `vip_lv INT`, `force_id INT`; primary key on `player_id`; indexes include `player_name`, `vip_lv`, `force_id`.
- `turntable_info`: `player_id INT`, `total_times INT`, `day_times INT`, `has_times INT`; unique key on `player_id`.
- `player_month_card`: `vid` primary key, `player_id`, `card_id`, `last_active_date`, `last_receive_date`. There is no unique key on `player_id`, so multiple records can exist.
- `player_chariot`: `bag_vid` primary key, `unique_id`, `star_lv`, `improvement_lv`, `att_aptitude`, `def_aptitude`, `hp_aptitude`.
- `server_config`: `id` primary key and nullable `time` (Unix timestamp).

This is the schema bundled with the research package. It must be compared with the actual deployed database before connecting.

## API contract

### GET /api/admin/vip
- Requires GM session and `vip.read`.
- Reads `player_id`, `player_name`, `player_lv`, `vip_lv`, and `force_id` from the verified `player` table.
- The VIP level is a read-only player field. This endpoint does not implement VIP grants or changes.

### GET /api/admin/month
- Requires GM session and `month.read`.
- Reproduces the HT player listing/search from `player`, then inspects `player_month_card` rows per player. When exactly one row exists, it returns the card type, activation/last-receive dates and estimated remaining days. When multiple rows exist, it suppresses the selected row's details and marks the player `Cần đối chiếu` rather than pretending that one row is authoritative.
- Original HT `find()` has no explicit ordering and the table has no unique key on `player_id`. The adapter's lowest-`vid` selection is only a deterministic probe used to detect duplicates; its data is not presented as authoritative when duplicates exist.
- Remaining days use whole elapsed 86,400-second periods from midnight of `last_active_date` using MySQL `NOW()`, closer to the PHP floor-based calculation than calendar-day `DATEDIFF`. PHP and MySQL timezone/session settings must still be compared; schema preflight reports DB session/global timezone and DB/UTC clocks.
- No activation or edit operation is exposed.

### GET /api/admin/chariot
- Requires GM session and `chariot.read`.
- Joins `player_chariot.unique_id` to `player.unique_id`, filters `improvement_lv = 50`, and returns bag VID, star level and attack/defense/HP aptitude values.
- Search is by player name or bag VID. The HT action that sets aptitudes to 1200 is intentionally not exposed.

### GET /api/admin/server-config
- Requires GM session and `servers.read`.
- Reads `server_config.time` for `id = 1`, matching the original HT `User::servertime()` method.
- Returns the Unix timestamp as `openTimeUnix`; this is a read-only display value. The original HT `editTime()` write behavior is intentionally not ported.



### GET /api/admin/overview
- Requires GM session and `dashboard.read`.
- Returns total player count, locked account count (`status = 1`) and VIP 5+ count (`vip_lv >= 5`).
- Does not return online counts because the HT player table's `status` field represents account state, not online presence.


### GET /api/admin/players
- Requires GM session and `players.read`.
- Query: `page` (1-based), `limit` (1–100), `q` (name or ID).
- Selected columns: `player_id`, `player_name`, `player_lv`, `status`, `vip_lv`, `force_id`.
- Maps `force_id` 1/2/3 to Ngụy/Thục/Ngô.
- Maps `status` 0/1 to account enabled/locked. It is not online presence.

### GET /api/admin/roulette
- Requires GM session and `roulette.read`.
- Query: `page`, `limit`, `q`.
- Joins `turntable_info` to `player` using `player_id`.
- Returns `total_times` and `has_times` as read-only values.

Both endpoints:
- use the independent `CTXD_READONLY_DATABASE_URL` pool;
- use prepared values and bounded pagination;
- execute SELECT statements only;
- return 503 when the CTXD reader is not configured;
- never fall back to prototype `DATABASE_URL`.

## Configuration

Preferred multi-shard configuration uses `CTXD_READONLY_SERVERS` and one `CTXD_READONLY_DATABASE_URL_<KEY>` per allowlisted shard, plus its public label and optional server ID. The legacy single-server `CTXD_READONLY_DATABASE_URL` plus `CTXD_SERVER_LABEL` remains supported. Each URL must use a dedicated MySQL account with SELECT only. Browser input can select only keys explicitly allowlisted by backend environment; it cannot provide arbitrary database names or connection URLs.

Do not use the game server's privileged DB account. Enforce grants and network restrictions in MySQL. Do not run migrations against the CTXD database.

## Remaining integration boundary

The read-only adapters are implemented against the packaged HT controller/model and the historical `package/qqsg/空数据库/s1.sql` schema snapshot (dump header dated 2020-05-09). This is not proof of the schema deployed with the 2021 package or a current server. The actual deployed database still needs schema validation before the reader connection is enabled. No write operations are exposed. Online/JVM metrics, multi-server routing and operational controls remain outside this adapter.


## Data-validation batch — schema fidelity and ambiguity handling

- Schema preflight now compares required column presence, MySQL data types and key markers, including the unique `turntable_info.player_id` constraint and primary keys used by the adapters.
- The CLI and Server page report MySQL session/global timezone plus database and UTC clocks. This is diagnostic evidence for comparing PHP `time()` calculations with MySQL `NOW()`; it does not automatically prove the PHP timezone.
- Month-card rows are not unique by player in the package schema. The API reports duplicate count and suppresses card/date/remaining-day interpretation when more than one row exists.
- Month-card remaining-day arithmetic uses elapsed whole 86,400-second periods from the activation date, matching the original PHP floor-based approach more closely than calendar-day `DATEDIFF`. PHP/MySQL timezone alignment remains a deployment check.
- Chariot list count uses the same player join and improvement-level filter as the visible rows, avoiding pagination totals that include orphan chariot records.
- Schema compatibility is structural only. It does not prove that the target is the intended shard, that the read-only account has only SELECT grants, or that current Java gameplay semantics match the PHP panel.
