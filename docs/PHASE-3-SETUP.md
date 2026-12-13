# Phase 3.1 – Hero collection foundation

This phase adds the database and read APIs for the hero catalog and each character's owned hero instances. It deliberately does not define summon rates, hero rewards, upgrade costs, duplicate conversion, formation slots, turn order, mana rules, or battle calculations.

## Prerequisites

- Node.js 22+
- MySQL 8+ or compatible MariaDB
- Existing database with migrations 001 and 002 already applied
- A configured `backend/.env`

## Apply the migration

Pull the latest `main` branch, then execute this file exactly once in phpMyAdmin:

`backend/migrations/003_hero_collection_foundation.sql`

Do not rerun migrations 001 or 002. Migration 003 creates:
- `game_heroes`: shared hero definitions and base stats.
- `hero_skills`: hero skill descriptions and unlock levels.
- `character_heroes`: owned hero instances, progression fields and acquisition source.

This migration intentionally inserts no hero records. The catalog and roster endpoints therefore return empty arrays until approved hero content and legitimate acquisition flows are added.

## API

All endpoints below require a logged-in account.

- `GET /api/heroes/catalog` – returns active hero definitions and skill descriptions.
- `GET /api/heroes/catalog?nationCode=WEI` – filters the catalog by WEI, SHU or WU.
- `GET /api/heroes/roster?serverCode=hoa-linh-01` – returns owned hero instances for the authenticated character on the selected server.

The roster endpoint scopes the query by both authenticated account ID and server code. A client cannot request another account's roster by supplying a character ID.

## Local verification

From the repository root:

```powershell
git pull origin main
npm install
npm run typecheck
npm run dev
```

Then sign in and verify:
1. `GET /api/heroes/catalog` returns HTTP 200 and `heroes: []` before hero definitions are seeded.
2. `GET /api/heroes/catalog?nationCode=WEI` returns HTTP 200.
3. An invalid nation filter returns HTTP 400.
4. `GET /api/heroes/roster?serverCode=hoa-linh-01` returns HTTP 200 and `heroes: []` before any hero is granted.
5. Calling either endpoint without a valid session is rejected.
6. The existing character profile and onboarding flow still work.

## Design decisions intentionally deferred

Before adding hero content or gameplay mutations, confirm:
- Hero roster size and whether duplicate copies are possible.
- Rarity tiers and nation-specific hero pools.
- Which heroes are starter rewards and how heroes are recruited.
- Skill slots, skill effects, and unlock progression.
- Level, star and breakthrough caps/costs.
- Whether hero stats are flat values or use derived formulas.
- Formation slots and battle turn/mana/targeting rules.
