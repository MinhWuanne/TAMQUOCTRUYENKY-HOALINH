# Phase 2.3 – Character profile and item inventory

This phase connects the onboarding experience to the backend and database. It replaces the local-only prototype actions with real API requests.

## Requirements
- Node.js 22+
- MySQL 8+ or compatible MariaDB
- A configured `backend/.env`
- The schemas from `backend/migrations/001_identity_and_world.sql` and `backend/migrations/002_character_profile_inventory.sql`

## Run locally

From the repository root:

```powershell
npm install
npm run typecheck
npm run dev
```

Open the Vite frontend at `http://localhost:5173`. The Vite development server proxies `/api` requests to Express at `http://localhost:3000`.

## Connected API endpoints

- `POST /api/auth/register` – creates an account and starts a session.
- `POST /api/auth/login` – authenticates an existing account.
- `POST /api/auth/logout` – ends the current session.
- `GET /api/auth/me` – restores the current account session on page reload.
- `GET /api/servers` – loads available game servers.
- `GET /api/characters?serverCode=hoa-linh-01` – checks whether the account already has a character on a server.
- `POST /api/characters` – creates a character with a server, nation, and display name.
- `GET /api/characters/profile?serverCode=hoa-linh-01` – loads the persistent character profile, level, experience, creation date, and inventory.
- `POST /api/characters/rename` – renames a character by consuming one `RENAME_SCROLL` item in a database transaction.
- `GET /api/health` – reports API and database connectivity.

Authentication uses scrypt password hashes and opaque HttpOnly session cookies. Only a SHA-256 hash of each session token is stored in the database.

## Character creation rules enforced by the backend

- One character per account per server.
- A character can only be created on an OPEN server.
- Nation must be WEI, SHU, or WU.
- Character names must be 3–16 supported characters.
- Character names are unique per server after normalization.
- Nation is stored at creation and there is no nation-change endpoint.
- Character creation and its audit event are committed in one database transaction.

## Acceptance checks

1. Register a new test account.
2. Confirm the server list loads from the database.
3. Create one character and select a nation.
4. Refresh the browser; the session and character should be restored.
5. Attempt to create a second character on the same server; the backend must reject it.
6. Register another account and attempt to reuse the same character name on the same server; the backend must reject it.

## Phase 2.3 database migration

After pulling the latest code, execute `backend/migrations/002_character_profile_inventory.sql` once in phpMyAdmin. It adds level and experience defaults, the item catalog, character inventory, and the `RENAME_SCROLL` catalog entry. Existing characters remain level 1 with 0 EXP and receive no free rename item.

The rename UI remains disabled when the character has no `Lệnh Đổi Tên`. Items will be granted by future quest/event/reward systems; no test item is granted automatically.

## Acceptance checks

1. Log in and open a character created before this migration; confirm its profile loads as level 1 / 0 EXP.
2. Confirm inventory shows zero `Lệnh Đổi Tên` and the rename action is disabled.
3. Confirm changing nation is still unavailable.
4. Later, after a legitimate reward grants a rename scroll, rename once and verify one item is consumed, the new name persists after refresh, and the audit event is written.

Nation population balancing and the wider gameplay systems remain future phases.