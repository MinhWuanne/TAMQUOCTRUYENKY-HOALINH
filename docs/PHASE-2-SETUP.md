# Phase 2.1 – Backend identity setup

This phase adds the first real backend foundation. The onboarding screen is not yet connected to these endpoints; frontend integration is a separate acceptance step.

## Requirements
- Node.js 22+
- MySQL 8+ or a compatible MariaDB installation
- npm

## 1. Create the database
Open phpMyAdmin or a MySQL client and execute the complete script:

`backend/migrations/001_identity_and_world.sql`

The script creates the `tam_quoc_truyen_ky` database, identity/world tables, and the initial `hoa-linh-01` server record.

## 2. Configure the backend
Copy `backend/.env.example` to `backend/.env`, then set the database username and password:

```env
PORT=3000
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
DATABASE_URL=mysql://root:YOUR_PASSWORD@127.0.0.1:3306/tam_quoc_truyen_ky
```

If the local MySQL root account has no password, leave the password section empty:
`mysql://root@127.0.0.1:3306/tam_quoc_truyen_ky`

Do not commit `backend/.env`.

## 3. Install and run
From the repository root:

```powershell
npm install
npm run typecheck
npm run dev
```

The frontend is served by Vite (normally `http://localhost:5173`) and the API by Express (`http://localhost:3000`).

## 4. Current API endpoints
- `POST /api/auth/register` – body: `{ "email": "...", "password": "..." }`
- `POST /api/auth/login` – same body
- `POST /api/auth/logout`
- `GET /api/auth/me` – returns the authenticated account
- `GET /api/servers` – lists non-closed game servers
- `GET /api/health` – reports API and database connectivity

Authentication uses scrypt password hashes and opaque HttpOnly session cookies. The database stores only a SHA-256 hash of each session token.

## Acceptance boundary
This phase provides database schema, account authentication, session handling, basic request hardening, and server listing. The onboarding UI still uses its local prototype state until the next integration step. Character creation, nation locking, item-backed rename, and population balancing are not yet exposed as APIs.
