# GM Backend Foundation / Nền tảng Backend GM

## Status / Trạng thái

This is an isolated GM identity/session/audit service. It includes verified read-only adapters for CTXD data and a SUPER_ADMIN-only GM account-management interface. It does not replace the Java game server or original ThinkPHP write workflows.

Đây là dịch vụ danh tính/session/audit GM độc lập, có adapter chỉ đọc cho dữ liệu CTXD đã đối chiếu và giao diện quản lý tài khoản chỉ dành cho SUPER_ADMIN. Dịch vụ này không thay thế Java server hoặc các thao tác ghi của HT ThinkPHP gốc.

## Database boundary / Ranh giới cơ sở dữ liệu

- Player prototype continues to use `DATABASE_URL`.
- GM identity/session/audit uses a separate `ADMIN_DATABASE_URL`.
- Apply `backend/migrations/gm/001_admin_schema.sql` only to the dedicated GM database.
- Never point the GM migration at the original CTXD database.
- No existing CTXD table is modified by this migration.

- Phần tài khoản người chơi prototype tiếp tục dùng `DATABASE_URL`.
- Danh tính/session/audit GM dùng riêng `ADMIN_DATABASE_URL`.
- Chỉ chạy migration này trên database riêng dành cho GM.
- Tuyệt đối không trỏ migration GM vào database CTXD gốc.
- Migration không sửa bất kỳ bảng CTXD hiện hữu nào.

## Environment / Biến môi trường

Add to `backend/.env`:

```env
ADMIN_DATABASE_URL=mysql://gm_user:strong_password@127.0.0.1:3306/ctxd_gm_admin
GM_EXPECTED_DATABASE_NAME=ctxd_gm_admin
GM_BOOTSTRAP_EMAIL=admin@example.invalid
GM_BOOTSTRAP_PASSWORD=replace-with-a-unique-12-plus-character-secret
GM_BOOTSTRAP_NAME=System Administrator
```

Use a dedicated MySQL account restricted to the GM database. Do not commit `.env` or credentials.

## Initial setup / Khởi tạo lần đầu

1. Create a new empty database for GM administration.
2. Apply `backend/migrations/gm/001_admin_schema.sql` to that database only.
3. Configure `ADMIN_DATABASE_URL` in the backend environment.
4. Run `npm run gm:check -w backend` to confirm the expected GM database and required InnoDB tables/columns are present. This command does not migrate or modify the database.
5. Set the bootstrap email/password temporarily in the environment.
6. Run `npm run gm:bootstrap -w backend` from the repository root once (or `npm run gm:bootstrap` from the backend directory).
7. Remove the bootstrap password from the environment immediately after success.
8. Start the API and sign in through `POST /api/admin/auth/login`.

The bootstrap command inserts one SUPER_ADMIN and intentionally fails if that email already exists. It does not reset passwords or create duplicate admins.

## API foundation / API nền tảng

- `POST /api/admin/auth/login`: separate GM login; issues an HttpOnly, SameSite=Strict cookie with an 8-hour expiry.
- `POST /api/admin/auth/logout`: invalidates the GM session.
- `GET /api/admin/auth/me`: current GM identity and effective permissions.
- `GET /api/admin/health`: protected GM database health check.
- `GET /api/admin/players`, `/vip`, `/month`, `/roulette`, `/chariot`: CTXD read-only adapters; see `CTXD-READONLY-ADAPTER.md`.
- `GET /api/admin/audit`: paginated GM audit events (20 by default, maximum 100), searchable by action, GM name/email and IP; requires `audit.read`.
- `GET /api/admin/admins`: lists GM accounts; SUPER_ADMIN only.
- `POST /api/admin/admins`: creates ADMIN/OPERATOR/VIEWER accounts with a 12–128 character initial password.
- `PATCH /api/admin/admins/:id/role` and `/status`: updates the role or enabled state of non-SUPER_ADMIN accounts.
- `POST /api/admin/admins/:id/reset-password`: resets another GM account password and revokes its sessions.

## Roles / Vai trò

- `SUPER_ADMIN`: all defined permissions.
- `ADMIN`: operational read/write permissions; cannot manage administrator accounts.
- `OPERATOR`: read-only operational access.
- `VIEWER`: dashboard and game-data read access.

The role-permission map is code-defined. The GM account-management UI and APIs are restricted to SUPER_ADMIN. SUPER_ADMIN is provisioned through the bootstrap script and cannot be assigned through the UI.

## Security notes / Ghi chú bảo mật

- GM sessions are separate from player sessions and store only SHA-256 token hashes.
- Passwords use Node.js scrypt with random salts.
- GM login is mounted under the existing API auth rate limiter.
- Audit records successful GM login/logout, failed login attempts, and GM account creation, role changes, status changes and password resets. GM account mutations and their audit rows are committed in the same transaction. Game-data mutations are not implemented.
- Every unsafe method (POST/PUT/PATCH/DELETE) under `/api/admin` is centrally guarded by an exact Origin match with CLIENT_ORIGIN; missing or mismatched Origin is rejected, including for future endpoints. GM API responses are marked no-store. GM writes have a separate rate limit in addition to login throttling. The session cookie is SameSite=Strict and HttpOnly.
- Disabling an account or resetting its password revokes its sessions. Role changes take effect on the next request because the current role is reloaded from the database for each authenticated request. Expired sessions are opportunistically pruned on successful login.
- Before production: add MFA, automated browser/CSRF integration tests, IP allowlisting if required, and review proxy/IP trust. The current test suite covers password hashing and role permissions but is not a full penetration test.
- Do not expose the admin API publicly until HTTPS, reverse-proxy trust configuration, rate limiting, and origin policy are reviewed.

## Remaining boundaries / Giới hạn còn lại

- No server process controls, JVM health metrics or Java gateway integration.
- No original ThinkPHP GM write-workflow integration.
- No claim of full behavioral compatibility with the original ThinkPHP GM panel.
- No game-data mutation endpoint is enabled; all CTXD data adapters remain SELECT-only.
- The GM console can start without the optional prototype `DATABASE_URL`; player-prototype API routes still require that separate database when used.
- Before production, complete MFA, browser-level security testing, proxy/IP trust review, backup/restore drills and deployment-specific TLS/network validation.

## CTXD read-only adapter (Players, VIP, Month, Roulette, Chariot and server opening date)

The optional CTXD reader supports an allowlisted multi-shard registry (`CTXD_READONLY_SERVERS` plus one `CTXD_READONLY_DATABASE_URL_<KEY>` per shard), using a dedicated MySQL account with **SELECT privilege only**. The legacy `CTXD_READONLY_DATABASE_URL` single-server setting remains supported. It is independent from both `ADMIN_DATABASE_URL` and the prototype `DATABASE_URL`.

- Multi-shard mode: set `CTXD_READONLY_SERVERS=s1,s2,s3`; then configure each URL, label and optional game `serverId` using `_S1`, `_S2`, `_S3` suffixes. The browser can select only keys present in this backend allowlist.
- The legacy single-server mode uses `CTXD_SERVER_LABEL` and defaults to the key `default`.
- The adapter currently reads only the confirmed HT GM fields:
  - `player`: `player_id`, `player_name`, `player_lv`, `status`, `vip_lv`, `force_id`.
  - `turntable_info` joined to `player`: `player_id`, `total_times`, `has_times`, `player_name`.
  - `player_month_card` joined to the player listing; if more than one row exists for a player, card details are marked ambiguous rather than presenting an arbitrary row as authoritative.
  - `player_chariot` joined to `player` on `unique_id`, filtered to `improvement_lv=50`.
  - `server_config.time` for `id=1`, read only to display the opening date.
- Endpoints: `GET /api/admin/players`, `/vip`, `/month`, `/roulette`, `/chariot`, `/overview` and `/server-config`; all require GM authentication and the corresponding read permission.
- Audit is a separate GM-database endpoint and does not query CTXD tables.
- CTXD data endpoints require `server=<allowlisted-key>` when multiple shards are configured; in legacy single-server mode the only server is selected automatically. Query parameters also include `page` (1-based), `limit` (1–100, default 5), and `q` (up to 80 characters; searches player name or ID).
- The SQL uses explicit column allow-lists, prepared values, bounded pagination and SELECT statements only.
- If the read-only URL is absent, endpoints return HTTP 503. They never fall back to the prototype player database.
- `GET /api/admin/server-catalog` returns the allowlisted server keys and public labels; it never returns connection URLs or credentials.
- `GET /api/admin/schema-check?server=<key>` checks the required tables/columns against `information_schema` for the selected shard. It does not read or modify game records.
- `/api/admin/health` reports connection status for each configured CTXD shard and the GM database separately.

The checked-in empty schema file `package/qqsg/空数据库/s1.sql` confirms the above table/column names and data types for this package snapshot. This does not prove that a deployed server has the same schema/version. Compare against a backup or metadata from the exact target server before configuring the connection.

**Database grants must enforce read-only access.** Do not rely only on the API code: create a separate MySQL user with SELECT on the required game database/tables, no INSERT/UPDATE/DELETE/DDL/GRANT privileges, and restrict network access to the backend host. Never run migrations against the CTXD database.
