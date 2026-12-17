# GM Backend Foundation / Nền tảng Backend GM

## Status / Trạng thái

This is an isolated GM authentication and authorization foundation. It is not yet connected to the original CTXD player database, Java server, or original ThinkPHP GM tables.

Đây là nền tảng đăng nhập và phân quyền GM độc lập. Hiện chưa kết nối database người chơi CTXD gốc, Java server hoặc các bảng GM ThinkPHP gốc.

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
GM_BOOTSTRAP_EMAIL=admin@example.invalid
GM_BOOTSTRAP_PASSWORD=replace-with-a-unique-12-plus-character-secret
GM_BOOTSTRAP_NAME=System Administrator
```

Use a dedicated MySQL account restricted to the GM database. Do not commit `.env` or credentials.

## Initial setup / Khởi tạo lần đầu

1. Create a new empty database for GM administration.
2. Apply `backend/migrations/gm/001_admin_schema.sql` to that database only.
3. Configure `ADMIN_DATABASE_URL` in the backend environment.
4. Set the bootstrap email/password temporarily in the environment.
5. Run `npm run gm:bootstrap -w backend` from the repository root once (or `npm run gm:bootstrap` from the backend directory).
6. Remove the bootstrap password from the environment immediately after success.
7. Start the API and sign in through `POST /api/admin/auth/login`.

The bootstrap command inserts one SUPER_ADMIN and intentionally fails if that email already exists. It does not reset passwords or create duplicate admins.

## API foundation / API nền tảng

- `POST /api/admin/auth/login`: separate GM login; issues an HttpOnly, SameSite=Strict cookie with an 8-hour expiry.
- `POST /api/admin/auth/logout`: invalidates the GM session.
- `GET /api/admin/auth/me`: current GM identity and effective permissions.
- `GET /api/admin/health`: protected GM database health check.
- `GET /api/admin/players`: intentionally returns HTTP 501 until a verified CTXD read adapter is implemented.
- `GET /api/admin/audit`: returns the latest 100 authentication audit events; requires `audit.read`.

## Roles / Vai trò

- `SUPER_ADMIN`: all defined permissions.
- `ADMIN`: operational read/write permissions; cannot manage administrator accounts.
- `OPERATOR`: read-only operational access.
- `VIEWER`: dashboard and game-data read access.

The role-permission map is currently code-defined. A later phase should add a dedicated administrator management UI and controlled role assignment.

## Security notes / Ghi chú bảo mật

- GM sessions are separate from player sessions and store only SHA-256 token hashes.
- Passwords use Node.js scrypt with random salts.
- GM login is mounted under the existing API auth rate limiter.
- Audit currently records successful GM login/logout. Sensitive game-data mutations are not implemented.
- Browser-origin validation is applied to GM login/logout when an Origin header is present; the session cookie is SameSite=Strict and HttpOnly.
- Before production: add MFA, session revocation on password/role change, login-failure audit, automated security tests, and review proxy/IP trust.
- Do not expose the admin API publicly until HTTPS, reverse-proxy trust configuration, rate limiting, and origin policy are reviewed.

## Not implemented yet / Chưa triển khai

- The GM login screen and session restore/logout flow use the separate GM API.
- The audit screen reads authentication events from the dedicated GM database.
- No live CTXD player/VIP/month/roulette/chariot queries.
- No GM write operations.
- No server process controls or Java gateway integration.
- No original CTXD database adapter.
- No claim of compatibility with the original ThinkPHP GM panel.
