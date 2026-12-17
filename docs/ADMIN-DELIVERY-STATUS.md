# Admin delivery status

## Delivered

### Admin frontend
- GM login screen uses the dedicated /api/admin/auth/login endpoint; player credentials are not accepted by the GM identity store.
- Session restoration uses /api/admin/auth/me; logout invalidates the server-side GM session.
- The authenticated header displays the actual GM display name, email and role.
- The eight existing Admin sections remain available as the navigation shell.
- Player, VIP, month-card, roulette, chariot, dashboard and server values remain explicitly marked demo data.
- Player/VIP/month/roulette/chariot tables retain search, server filter, pagination, CSV export and demo-only detail dialog.
- The audit screen now reads the latest 100 authentication audit events from the dedicated GM database.
- Login/logout POST endpoints validate the browser Origin when the header is present; GM cookie is HttpOnly and SameSite=Strict.

### Admin backend
- Separate ADMIN_DATABASE_URL, isolated from the player prototype DATABASE_URL.
- GM user/session/audit schema under backend/migrations/gm/001_admin_schema.sql.
- Password hashing with scrypt, random session tokens with SHA-256 token hashes, 8-hour server-side sessions.
- Backend-enforced role permissions for SUPER_ADMIN, ADMIN, OPERATOR and VIEWER.
- Protected endpoints: auth login/logout/me, GM database health, read-only audit.
- /api/admin/players deliberately returns HTTP 501 until a verified CTXD adapter exists.
- Bootstrap command creates the first SUPER_ADMIN; setup is documented in GM-BACKEND-FOUNDATION.md.

## Explicitly not delivered / not safe to enable

- No connection to the original CTXD MySQL database or original ThinkPHP GM tables.
- No live player, VIP, month-card, roulette or chariot queries. All those pages still show demo records.
- No live dashboard counts, online player counts, JVM health, server load or server configuration reads.
- No player lock/unlock, nation change, VIP edit, month-card activation, roulette counter edit, chariot edit, server restart or configuration write.
- No administrator management screen or self-service role assignment.
- Audit currently records successful GM login/logout only; it does not yet record failed login attempts or game-data mutations.
- No MFA, automated GM-auth integration/security test suite, or production reverse-proxy trust review.

The legacy HT GM source contains multi-table and counter mutations whose transaction, online-state, Java cache/push and rollback behavior are not fully established. Do not port those mutations directly.

## Required setup before testing GM login

1. Create a dedicated empty MySQL database for GM administration.
2. Apply only backend/migrations/gm/001_admin_schema.sql to that dedicated database.
3. Configure ADMIN_DATABASE_URL and CLIENT_ORIGIN in the backend environment.
4. Set GM_BOOTSTRAP_EMAIL, GM_BOOTSTRAP_PASSWORD (12–128 characters) and GM_BOOTSTRAP_NAME temporarily.
5. Run npm run gm:bootstrap -w backend once, then remove the bootstrap password from the environment.
6. Start the backend and frontend; sign in using the GM bootstrap identity.

Never point ADMIN_DATABASE_URL or the GM migration at the original CTXD game database. Never commit .env or credentials.

## Verification

- GitHub Actions Validate Battle Engine passed for commit 6bca1e18aea4da09591beef179a1e8c15bfa351c: npm install, typecheck, build and backend tests.
- Local verification after pulling this delivery is still required.
- Live GM login/audit cannot be exercised until the separate GM database has been provisioned and migrated.
- Inspect the UI at desktop and mobile widths after local build.
