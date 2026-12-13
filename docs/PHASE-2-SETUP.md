# Phase 2.2 – Live account and character onboarding

This phase connects the onboarding experience to the backend and database. It replaces the local-only prototype actions with real API requests.

## Requirements
- Node.js 22+
- MySQL 8+ or compatible MariaDB
- A configured `backend/.env`
- The schema from `backend/migrations/001_identity_and_world.sql`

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

Item-backed rename, nation population balancing, and the wider game systems remain future phases.