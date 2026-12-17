# CTXD Read-only Adapter — Players and Roulette

## Purpose

This document describes the first Web GM adapters that read original CTXD data. They are read-only and are not a replacement for the Java game server or the original ThinkPHP application.

## Source evidence

### HT controller/model
- `source/ht/application/index/controller/User.php` calls UserModel for list/status/name search.
- `source/ht/application/index/model/User.php` reads `player`, sorts by `player_id DESC`, and searches `player_name LIKE %name%`.
- `source/ht/application/index/controller/Qs.php` exposes roulette list and name search.
- `source/ht/application/index/model/Qs.php` joins `turntable_info a` to `player b` on `b.player_id = a.player_id`; returns player name, `total_times`, `has_times`, and player ID.

### Package schema snapshot
File: `package/qqsg/空数据库/s1.sql`

- `player`: `player_id INT`, `player_name VARCHAR(20)`, `player_lv INT`, `status INT`, `vip_lv INT`, `force_id INT`; primary key on `player_id`; indexes include `player_name`, `vip_lv`, `force_id`.
- `turntable_info`: `player_id INT`, `total_times INT`, `day_times INT`, `has_times INT`; unique key on `player_id`.

This is the schema bundled with the research package. It must be compared with the actual deployed database before connecting.

## API contract

### GET /api/admin/vip
- Requires GM session and `vip.read`.
- Reads `player_id`, `player_name`, `player_lv`, `vip_lv`, and `force_id` from the verified `player` table.
- The VIP level is a read-only player field. This endpoint does not implement VIP grants or changes.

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

Set `CTXD_READONLY_DATABASE_URL` to a dedicated MySQL account with SELECT only. Set `CTXD_SERVER_LABEL` for the label shown in the UI. The current implementation connects one game database per backend instance. Multi-server routing is not yet implemented.

Do not use the game server's privileged DB account. Enforce grants and network restrictions in MySQL. Do not run migrations against the CTXD database.

## Deferred modules

Month-card and chariot endpoints are intentionally not exposed yet. The current research repository does not contain their complete HT controller/model implementation and the deployed schema has not been verified. The previous draft SQL assumptions were removed rather than treating guessed columns or joins as production contracts.
