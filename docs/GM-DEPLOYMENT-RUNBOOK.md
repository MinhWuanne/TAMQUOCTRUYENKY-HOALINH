# GM deployment runbook / Hướng dẫn triển khai Web GM

This runbook prepares the GM console for local or staging use. It does not connect to or modify a CTXD game database by itself.

## 1. Database separation is mandatory

Use three separate database identities/configurations:

| Environment variable | Purpose | Minimum privilege |
|---|---|---|
| `DATABASE_URL` | Existing player prototype only | Prototype schema permissions |
| `ADMIN_DATABASE_URL` | GM users, sessions and audit | SELECT, INSERT, UPDATE, DELETE on the dedicated GM schema |
| `CTXD_READONLY_DATABASE_URL_<SHARD>` | Original CTXD shard reads | SELECT only on the intended game schema/tables |

Never point `ADMIN_DATABASE_URL` or prototype migrations at a CTXD game database. Never use the game server's privileged MySQL account for the reader.

## 2. Create the dedicated GM database

Run on the GM MySQL instance (replace placeholders and use a strong unique password):

```sql
CREATE DATABASE ctxd_gm_admin CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'gm_admin_app'@'BACKEND_HOST' IDENTIFIED BY 'REPLACE_WITH_LONG_RANDOM_SECRET';
GRANT SELECT, INSERT, UPDATE, DELETE ON ctxd_gm_admin.* TO 'gm_admin_app'@'BACKEND_HOST';
FLUSH PRIVILEGES;
```

The application account must not have CREATE, ALTER, DROP, FILE, PROCESS, SUPER, GRANT OPTION or access to the game schemas. Apply schema changes with a separate deployment identity.

Apply only the GM migration to this database:

```powershell
mysql -h GM_DB_HOST -u GM_SCHEMA_MIGRATOR -p ctxd_gm_admin < backend/migrations/gm/001_admin_schema.sql
```

Do not run this migration against S1/S2/S3.

## 3. Configure backend environment

Copy `backend/.env.example` to `backend/.env` (never commit the real file). Set at least:

```env
NODE_ENV=production
PORT=3000
CLIENT_ORIGIN=https://gm.example.invalid
ADMIN_DATABASE_URL=mysql://gm_admin_app:URL_ENCODED_PASSWORD@GM_DB_HOST:3306/ctxd_gm_admin
GM_EXPECTED_DATABASE_NAME=ctxd_gm_admin
```

`DATABASE_URL` is optional for the standalone GM console. It is required only if you also run the separate player-prototype API. The backend initializes that pool lazily, so missing prototype DB configuration does not prevent GM startup.

### MySQL 8 caching_sha2_password over local non-TLS TCP

mysql2 3.26.0 and later rejects unauthenticated RSA public-key retrieval by default. For a local MySQL connection that uses `caching_sha2_password` without TLS, pin the RSA public key belonging to that MySQL instance:

1. Connect to the MySQL server through a trusted local administrative connection.
2. Run:

   ```sql
   SHOW STATUS LIKE 'Caching_sha2_password_rsa_public_key';
   ```

3. Copy the PEM value, including the BEGIN/END lines, into `ADMIN_DATABASE_SERVER_PUBLIC_KEY` in `backend/.env`. Store it as one line with literal `\\n` separators, for example:

   ```env
   ADMIN_DATABASE_SERVER_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\\nPASTE_KEY_BODY_HERE\\n-----END PUBLIC KEY-----"
   ```

The backend converts those separators to PEM newlines and passes the pinned key to mysql2. Do not set `allowPublicKeyRetrieval=true`; do not use a public key copied from an untrusted host. If TLS is configured and verified, use TLS instead and the pinned RSA key is unnecessary. If the server RSA key is rotated, update this value from a trusted local connection.

If the backend is deployed behind a reverse proxy, configure the proxy to forward the original host/protocol correctly and restrict direct access to the Node port. Review Express proxy trust before relying on `req.ip` for audit/rate-limit identity. Do not enable broad proxy trust on an internet-facing server.

## 4. Bootstrap the first SUPER_ADMIN

Temporarily set the following environment variables in the backend process environment (not in source control or a shared terminal transcript):

```env
GM_BOOTSTRAP_EMAIL=your-admin-email
GM_BOOTSTRAP_PASSWORD=UNIQUE_RANDOM_SECRET_AT_LEAST_12_CHARACTERS
GM_BOOTSTRAP_NAME=Primary Administrator
```

From the repository root:

```powershell
npm run gm:bootstrap -w backend
```

The script creates one SUPER_ADMIN and fails on a duplicate email. Immediately remove `GM_BOOTSTRAP_PASSWORD` and the other bootstrap values from the runtime environment after success. Do not leave bootstrap secrets in a persistent service definition.

## 5. Configure CTXD read-only shards (optional)

Only after confirming the exact target schema/version and network path, create a dedicated reader:

```sql
CREATE USER 'ctxd_gm_reader'@'BACKEND_HOST' IDENTIFIED BY 'REPLACE_WITH_LONG_RANDOM_SECRET';
GRANT SELECT ON s1.* TO 'ctxd_gm_reader'@'BACKEND_HOST';
GRANT SELECT ON s2.* TO 'ctxd_gm_reader'@'BACKEND_HOST';
GRANT SELECT ON s3.* TO 'ctxd_gm_reader'@'BACKEND_HOST';
FLUSH PRIVILEGES;
```

If granting whole-schema SELECT is too broad, grant SELECT only on the tables listed in `docs/CTXD-READONLY-ADAPTER.md`. Do not grant write or DDL privileges.

Configure allowlisted shard keys:

```env
CTXD_READONLY_SERVERS=s1,s2,s3
CTXD_READONLY_DATABASE_URL_S1=mysql://ctxd_gm_reader:URL_ENCODED_PASSWORD@CTXD_DB_HOST:3306/s1
CTXD_SERVER_LABEL_S1=Shard 1
CTXD_SERVER_ID_S1=910001
CTXD_READONLY_DATABASE_URL_S2=mysql://ctxd_gm_reader:URL_ENCODED_PASSWORD@CTXD_DB_HOST:3306/s2
CTXD_SERVER_LABEL_S2=Shard 2
CTXD_SERVER_ID_S2=910002
CTXD_READONLY_DATABASE_URL_S3=mysql://ctxd_gm_reader:URL_ENCODED_PASSWORD@CTXD_DB_HOST:3306/s3
CTXD_SERVER_LABEL_S3=Shard 3
CTXD_SERVER_ID_S3=910003
```

URL-encode reserved characters in usernames/passwords. Browser input can select only configured shard keys; it cannot supply a host or database name.

## 6. Start and verify

```powershell
npm install
npm run build
npm run test -w backend
npm run gm:check -w backend
npm run dev
```

The root `npm run dev` starts both the backend API and frontend development server. To start only the API, use `npm run dev -w backend`.

For staging/production, run the built backend under a process supervisor and serve the frontend over HTTPS behind a reverse proxy. Keep the GM API inaccessible directly from untrusted networks.

The GM preflight command checks that `ADMIN_DATABASE_URL` resolves to the expected dedicated GM database (default name `ctxd_gm_admin`), and that the three required InnoDB tables and columns exist. If you use a different dedicated database name, set `GM_EXPECTED_DATABASE_NAME` accordingly. It does not run migrations or inspect effective MySQL grants.

Verify in this order:
1. `npm run gm:check -w backend` passes.
2. GM login works and `GET /api/admin/auth/me` returns the expected role.
3. `GET /api/admin/health` reports the GM database separately from each CTXD shard.
4. Server preflight shows required columns, data types and key markers.
5. Read-only pages show the selected shard label and live/read-only state.
6. Confirm at MySQL level that the CTXD reader cannot INSERT, UPDATE, DELETE or run DDL.
7. Confirm Viewer cannot see audit or manage GM accounts; only SUPER_ADMIN can manage GM accounts.

## 7. Security and operational boundary

- All unsafe GM API methods require an exact Origin match with `CLIENT_ORIGIN`; the GM cookie is HttpOnly and SameSite=Strict.
- GM API responses are marked no-store; GM write requests have a separate rate limit in addition to login throttling.
- Passwords use scrypt hashes; session tokens are random and only SHA-256 hashes are stored.
- Expired sessions are pruned opportunistically at successful login. Disabled accounts and password resets revoke sessions.
- Audit events record authentication and GM account administration. Do not put passwords, cookies, DB URLs or secret material in audit actions.
- Keep HTTPS mandatory in production. Configure a narrow, trusted reverse-proxy boundary; do not trust arbitrary forwarded headers.
- This release does not provide MFA, IP allowlisting, Java process health/control, game-data writes, automatic backups, or high-availability failover. Treat it as a staging GM console until those operational controls are designed and reviewed.
- No CTXD game table is modified by these read-only adapters. The GM identity database is the only database receiving GM-account/session/audit writes.
