# Admin delivery status

## Delivered

### GM identity and audit
- Dedicated GM login, session restoration and logout; player prototype accounts are separate.
- HttpOnly, SameSite=Strict GM session cookie with an 8-hour expiry.
- Backend RBAC roles: SUPER_ADMIN, ADMIN, OPERATOR and VIEWER.
- Successful GM login/logout events are stored in the dedicated GM database.
- Audit screen reads paginated GM audit events and supports search by action, operator name/email and IP address.

### Verified CTXD read-only integration
- Added an independent CTXD MySQL pool using CTXD_READONLY_DATABASE_URL. It is not the GM identity database and is not the player prototype DATABASE_URL.
- Added GET /api/admin/players with explicit selected fields, name/ID search and bounded server-side pagination.
- Added GET /api/admin/roulette with the original HT join from turntable_info to player, name/ID search and bounded server-side pagination.
- Added GET /api/admin/vip using the verified `player.vip_lv` field and the same player identity/level/nation columns.
- Added GET /api/admin/server-config to read `server_config.id=1.time`, matching the original HT `User::servertime()` query.
- Added GET /api/admin/overview for verified total-player, locked-account and VIP 5+ counts; it does not invent online counts.
- Dashboard and Server pages now show the selected shard and per-shard DB connection state, not fabricated server ports, online counts or JVM load.
- All CTXD read endpoints require GM authentication and their respective read permission.
- All CTXD adapters issue SELECT only, use prepared values and return HTTP 503 when the read-only database is not configured.
- Frontend player and roulette sections now request these APIs, show the configured source/server label when connected, and clearly fall back to demo records if the CTXD reader is unavailable.
- Player status is labelled as account state (Đang mở/Bị khóa), not online presence.
- Verified field names against the HT source and package snapshot schema:
  - player: player_id, player_name, player_lv, status, vip_lv, force_id.
  - turntable_info: player_id, total_times, has_times.
- Added a separate DB health indicator for the optional CTXD reader.

## Still demo / not delivered

- Online counts, server load/JVM state and multi-server topology. Dashboard aggregate counts are now read from CTXD, but runtime metrics remain unavailable.
- VIP reads `player.vip_lv`; Month card reads `player` and `player_month_card`; Chariot reads `player_chariot` joined to `player`; Server reads `server_config.id=1.time`. All four are read-only adapters; no mutation action is enabled.
- Multi-server registry is implemented through an explicit backend allowlist; each shard has its own pool and public label. Production still needs the correct per-shard environment values.
- Player online status. The HT player.status field is account state, not proof of online/offline runtime state.
- Any write operation to the CTXD database.
- MFA, browser-level CSRF/security integration tests, and deployment-specific proxy/network validation.

## Safety boundary

- Configure CTXD_READONLY_DATABASE_URL with a dedicated MySQL account that has SELECT privilege only on the required CTXD database/tables. Enforce this in MySQL grants and network ACLs; application code alone is not the security boundary.
- Never point CTXD_READONLY_DATABASE_URL at the prototype DB or GM identity DB.
- Never point ADMIN_DATABASE_URL at the original CTXD game database.
- Never run backend migrations against the CTXD game database.
- The package snapshot schema is not proof that a deployed server has the same schema/version. Compare the target deployment with a backup or schema metadata before connecting.
- No lock/unlock, nation reassignment, VIP edit, month-card activation, roulette counter edit, chariot edit, server restart or server-config write is enabled.

## Required setup before live read testing

1. Provision a dedicated GM database and apply only backend/migrations/gm/001_admin_schema.sql there.
2. Bootstrap the first SUPER_ADMIN as described in GM-BACKEND-FOUNDATION.md.
3. Create a separate CTXD MySQL reader account with SELECT only; do not reuse the game server's privileged account.
4. Set CTXD_READONLY_DATABASE_URL and CTXD_SERVER_LABEL in backend environment after verifying the target schema/version.
5. Restart backend and verify /api/admin/health reports ctxdReadOnlyDatabase=connected.
6. Select each configured shard in the global server selector. Open Players, VIP, Month card, Roulette and Chariot and compare row counts/records against the matching HT database. Verify month-card duplicate rows and DB/PHP timezone behavior.

## Verification
- Earlier GM auth batch CI passed typecheck, build and backend tests.
- GitHub Actions passed for the read-only player/roulette adapter and dashboard batch: npm install, typecheck, build and backend tests. Latest batch `cc73018` passed GitHub Actions: npm install, typecheck, build and backend tests (push and pull-request workflows). The GM password hash format also has a dedicated compatibility test. Local Windows verification is still required.
- No live DB integration test has been run; no CTXD database has been connected or modified.


## Batch update — Month card and Chariot

- Added `GET /api/admin/month`, based on the original HT player listing and `player_month_card` detail lookup. The response includes card type, activation/last-receive dates, remaining days and duplicate-record count.
- Added `GET /api/admin/chariot`, based on the original HT join from `player_chariot.unique_id` to `player.unique_id`, filtered to `improvement_lv = 50`, returning bag VID, star level and aptitude fields.
- Connected both UI pages to the live APIs with server-side pagination/search, refresh, CSV export, detail view and explicit LIVE READ ONLY labeling. Demo data remains fallback only when the CTXD reader is unavailable.
- Month-card rows may be duplicated in the source table. The adapter deterministically selects the lowest `vid` and reports the number of records. Original HT `find()` does not specify an order.
- Remaining days use elapsed whole 86,400-second periods from the activation date; verify DB/PHP timezone alignment on the target host.
- No month-card activation, chariot modification or other game-data write route was added.


## GM identity management batch

- Added a SUPER_ADMIN-only GM account page backed by the separate GM identity database.
- Added list/create, role update, enable/disable and password reset endpoints. New accounts can be ADMIN, OPERATOR or VIEWER; SUPER_ADMIN remains bootstrap-managed and cannot be assigned through the UI.
- Passwords use the same scrypt format as GM login. Disabling an account and resetting its password revoke all sessions for that account.
- The API prevents self-disable, self-role-change, self-password-reset and disabling the final active SUPER_ADMIN. Account changes are written to the GM audit table.
- These actions modify only `gm_admin_users` and `gm_admin_sessions` in the dedicated GM database; they do not write to CTXD game tables.
- Latest code batch `cc73018` passed GitHub Actions on push and pull-request workflows: install, typecheck, build and backend tests. No live database test has been run.


## Audit console update

- `GET /api/admin/audit` now supports bounded server-side pagination (20 rows by default) and search across action, GM display name, email and IP address.
- Audit UI now includes search, refresh and pagination. VIEWER navigation no longer exposes the Audit page because VIEWER does not hold `audit.read`.
- GM password reset now updates the password hash and deletes the target's sessions in one transaction.


## HT GM source inventory

The packaged HT menu exposes User, Qs and Month. VIP and Car have source files but their menu entries are commented out in the packaged menu template. The legacy Index login also uses a hard-coded GM secret and is not reused. See `WEB-GM-RECONCILIATION.md` for the module-by-module source and side-effect notes.


## GM authentication hardening

- Failed GM login attempts are now recorded in the GM audit table without storing the submitted password or attempted email.
- GM login/logout and account-management mutations now reject requests with a missing or mismatched Origin header; configure CLIENT_ORIGIN to the exact browser origin.


## Multi-shard CTXD reader

- Added an allowlisted multi-shard registry using `CTXD_READONLY_SERVERS` and per-shard `CTXD_READONLY_DATABASE_URL_<KEY>`, label and optional game server ID variables.
- Preserved the legacy single-server `CTXD_READONLY_DATABASE_URL` configuration.
- Added `GET /api/admin/server-catalog`; health now reports each shard's database connection status.
- All CTXD read endpoints accept a `server` key and select only from the backend allowlist. Browser input cannot select arbitrary database names or connection URLs.
- Added a global server selector in GM Console; Dashboard, Players, VIP, Month, Roulette, Chariot and Server config queries use the selected shard.
- Package research confirms three sample shards (`s1/s2/s3`, game server IDs `910001/910002/910003`); these are examples only, not hard-coded defaults. Production connection URLs and labels must be configured explicitly.


## Multi-shard registry

- The original package includes three game instances with server IDs 910001/910002/910003 and database names s1/s2/s3. The web app does not hard-code these values.
- Configure `CTXD_READONLY_SERVERS` and per-key `CTXD_READONLY_DATABASE_URL_<KEY>`, `CTXD_SERVER_LABEL_<KEY>` and optional `CTXD_SERVER_ID_<KEY>` in backend environment. The old single-URL configuration remains supported.
- `GET /api/admin/server-catalog` exposes only allowlisted IDs/labels/server IDs, never credentials. Data APIs require the selected `server` key when multiple shards are configured.


## Shard topology research

- Added `docs/CTXD-SHARD-TOPOLOGY.md` with package evidence for three game instances, per-shard databases/server IDs, shared List/Common services, HT's default S1 database target and the separate runtime opening-time property.
- Confirmed the packaged HT panel is not automatically multi-shard: its database config points to S1. Production topology must still be verified before configuring environment URLs.


## CTXD schema preflight

- Added `GET /api/admin/schema-check?server=<key>` to compare the selected shard against required columns from the packaged `s1.sql` snapshot.
- Server page now shows table-by-table schema compatibility for `player`, `turntable_info`, `player_month_card`, `player_chariot` and `server_config`.
- This is a structural preflight only; it does not prove the database account has SELECT-only grants or validate production business data. Compare the live schema and HT results before enabling operations.


## Read-only database preflight

- Added a reusable CTXD schema validator and unit tests for complete/missing-column cases.
- Added `npm run check:ctxd-readonly` at the repository root. It tests all allowlisted shard connections with `SELECT 1`, compares the schema with the packaged snapshot, prints missing columns and exits non-zero on failure.
- The preflight does not prove SELECT-only grants; verify MySQL grants separately and do not use privileged game DB accounts.


## Preflight usability

- The Server page no longer calls shard-specific endpoints before a server has been selected/configured.
- The CLI preflight redacts MySQL URLs from error output so connection strings are not printed to the terminal.


## Game-data write safety review

- Added GM-WRITE-OPERATIONS-SAFETY.md covering the original HT mutation side effects for account lock/unlock, nation change, roulette counters, month cards, VIP, chariot and server opening time.
- Confirmed User::off resets player level as well as setting account status. Nation changes span multiple tables. These are not safe to port as simple one-table actions.
- No CTXD write API was enabled. Java cache/session/push/scheduler effects remain unverified and must be researched before implementation.


## Group 2 — CTXD data validation and query fidelity

- Compared adapter fields with the packaged HT controller/model and `package/qqsg/空数据库/s1.sql`. The SQL dump header is dated 2020-05-09; it is a historical package snapshot, not proof of the deployed 2021/current schema.
- Schema preflight now checks required columns, MySQL data types and primary/unique key markers, not only column names.
- Month-card API now flags duplicate `player_month_card` rows as ambiguous. The package schema has no unique key on `player_id`, and HT's `find()` has no explicit ordering; the adapter no longer presents one arbitrary duplicate as an authoritative active card.
- Month-card remaining days use whole elapsed 86,400-second periods based on MySQL `NOW()`, closer to the original PHP floor-based calculation than `DATEDIFF`. MySQL session/global timezone and DB/UTC clocks are exposed in preflight for comparison. PHP timezone must still be checked separately.
- Chariot count and page query use the same player join and `improvement_lv = 50` filter so pagination totals describe the visible rows.
- These checks do not replace live staging comparison. No live CTXD database has been connected; no game table has been modified.


## Group 3 — GM security and deployment hardening

- Centralized exact-Origin validation for every unsafe method under `/api/admin` (POST/PUT/PATCH/DELETE), so future mutation endpoints inherit the CSRF boundary.
- Added no-store/no-cache response headers to the GM API.
- Added a dedicated rate limit for GM write requests in addition to the login-specific limiter.
- Hardened malformed cookie parsing and validate the stored scrypt hash format before deriving a key, avoiding malformed stored hashes triggering oversized scrypt work.
- Added opportunistic cleanup of expired GM sessions during successful login.
- Added a role-permission matrix test: VIEWER is read-only and cannot access audit or account management; ADMIN cannot manage GM accounts; SUPER_ADMIN can.
- GM account create/role/status/password-reset operations now write their audit row in the same GM database transaction as the account mutation. Disabling/resetting also revokes the target sessions in that transaction.
- Added `docs/GM-DEPLOYMENT-RUNBOOK.md` covering separate GM schema, database grants, SUPER_ADMIN bootstrap, shard reader accounts, startup verification and production boundaries.
- Remaining production controls: MFA, IP allowlisting, full browser-level CSRF tests, a reverse-proxy trust review, backup/restore drills and deployment-specific TLS/network validation.
- No CTXD game write route was added. GM account/session/audit writes remain confined to the dedicated GM database.

- Added a unit test for exact-Origin acceptance/rejection, including missing Origin, foreign origins, lookalike domains and trailing-slash mismatch. This tests the origin decision helper; browser-level CSRF integration tests remain outstanding.


## Group 4 — standalone GM startup and database preflight

- Made the player-prototype MySQL pool lazy. The standalone GM console no longer requires `DATABASE_URL` merely to start; prototype player API routes still require that separate database when used.
- Added `npm run gm:check -w backend`. It verifies that `ADMIN_DATABASE_URL` points to the expected dedicated GM database (default `ctxd_gm_admin`), and that `gm_admin_users`, `gm_admin_sessions`, and `gm_admin_audit_events` exist with required columns and InnoDB storage.
- The preflight is read-only: it does not create tables, run migrations, bootstrap an account or change any data. It explicitly does not claim to verify effective MySQL grants.
- Hardened GM DB URL parsing and disabled multi-statement execution in the GM pool. Bootstrap now validates the display-name length against the database column.
- Updated the deployment runbook and foundation docs with the actual standalone startup requirements and preflight order; removed outdated statements that multi-shard routing was not implemented.
- No CTXD game DB credentials are required to start and sign into the GM console. CTXD read-only data pages remain unavailable until a dedicated SELECT-only shard reader is configured.


## Original GM reward catalog — first integrated feature batch

- Added authenticated, read-only `GET /api/admin/catalog/items` with bounded pagination, search and category filtering.
- Added a dedicated Admin Web page for the original GM reward allowlist, sourced from `package/qqsg/127.0.0.1/gm/item.txt` in the research repository.
- Preserves original GM codes and numeric IDs for heroes/items; displays original Chinese names for direct cross-checking.
- The catalog is static package data and does not require a populated player database or CTXD connection.
- The parser follows the legacy PHP two-column semicolon format. The malformed `item,21,：战功册` line is intentionally excluded because the original PHP parser would not render it.
- Added the `items.read` permission to all current GM roles; no write permission or game-database mutation was added.
- GM mail delivery is not enabled in this batch. The legacy PHP inserts rows into `mail`, but Java-side attachment parsing, grant semantics, online delivery/cache behavior and validation must be traced before implementing a real send operation.

## Current batch — GM reward mail delivery

- Added the Web GM page Phát thưởng qua thư for ADMIN and SUPER_ADMIN. It searches real player records on the selected shard, uses the original GM item allowlist, previews the attachment expression and requires explicit confirmation.
- Added POST /api/admin/rewards/mail and GET /api/admin/rewards/mail/history, with RBAC, exact-Origin enforcement, rate limiting, parameterized SQL and GM audit events.
- Ported the legacy PHP GM mail-row contract: type=1, from_id=0, from_name=T_COMM_10005, attachment_attribute=GM2, item=attachment, and an 80-hour expiry. Supported attachment forms are based on the original playerquery.php and historical GM mail logs.
- The game DB writer is separate from the SELECT-only reader. It is allowlisted per shard and should receive only SELECT on the required player/mail columns plus INSERT on the required mail columns.
- Added a GM-DB delivery ledger and UUID idempotency recovery. Added backend/migrations/gm/002_reward_mail_deliveries.sql; run it only against the dedicated GM database.
- Java MailService.sendGmMail() is not directly invoked. This path follows the legacy PHP GM's direct mail-table insertion and does not emit the Java mail-change push; an online recipient may need to refresh the mailbox or log in again.
- No live send has been performed. The writer account, GM ledger migration and target shard still require local configuration and a controlled test account.
- GitHub Actions on feature/gm-reward-mail passed: install, typecheck, build and backend tests.