# Web GM Foundation — v0.1

**Project:** CTXD Web — Hoa Linh  
**Status:** UI foundation, demo data only  
**Scope:** Initial Web GM shell and integration boundaries

## Related reconciliation

The verified comparison against the original HT GM source, safety findings, and implementation order are maintained in [WEB-GM-RECONCILIATION.md](./WEB-GM-RECONCILIATION.md).

## 1. Objective

Move the existing CTXD administration capabilities into a browser-based GM console while retaining the original Java server and database as the intended system of record. This is not a rewrite of the gameplay engine.

## 2. Current frontend

Entry point: `frontend/src/App.tsx`  
Main UI: `frontend/src/AdminApp.tsx`  
Styles: `frontend/src/admin.css`

Pages currently represented:
- Overview dashboard.
- Player/account search.
- VIP management.
- Month-card management.
- Roulette/draw management.
- Chariot management.
- Server/configuration overview.
- Audit-log view.

The page navigation, responsive sidebar, search/filter interactions, read-only tables and demo notifications are functional frontend behavior.

## 3. Data and safety boundary

All displayed player/server/activity values are mock data authored for the UI. They are not read from the original server package or a live database.

No write operation is enabled. Buttons that are not yet integrated display a notice rather than mutating data.

Do not:
- expose database credentials to the browser;
- let the browser execute SQL;
- reuse the legacy shared GM password/session marker;
- write directly to player tables while the player may be online;
- assume a DB update is sufficient when the Java runtime may hold cached state.

## 4. Existing backend scaffold

The repository already contains an Express/TypeScript backend, authentication helpers and MySQL connection scaffold for the earlier prototype. These are not yet an approved production Admin API and are not currently used by the new GM UI.

Before connecting this backend to the original GAME database:
1. Audit and separate account authentication from GM operator authentication.
2. Add role-based authorization for every Admin endpoint.
3. Add CSRF/origin protection for cookie-authenticated mutations.
4. Add strict request validation and response field allow-lists.
5. Add append-only audit events.
6. Implement a service adapter boundary; do not expose generic SQL.
7. Confirm transaction, cache invalidation, player lock and push requirements per operation.

## 5. Integration order

### Phase A — UI foundation
- [x] Replace old player-facing prototype entry with Web GM shell.
- [x] Add overview and navigation.
- [x] Add read-only page skeletons for reviewed HT domains.
- [x] Mark mock data and disable live mutations.
- [ ] Add operator login and RBAC-aware navigation.
- [ ] Add reusable table/filter/detail components.

### Phase B — Read-only integration
- [ ] Identify authoritative GAME database schema and connection topology.
- [ ] Build server-side Admin API with explicit read DTOs.
- [ ] Integrate player lookup first.
- [ ] Compare API results against original HT and Java service behavior.

### Phase C — Controlled mutations
- [ ] Trace User status/nation operations.
- [ ] Trace VIP semantics.
- [ ] Trace roulette counters.
- [ ] Trace month-card activation/claim/expiry.
- [ ] Trace chariot aptitude calculation.
- [ ] Implement one operation at a time with transaction, online-state consistency and audit coverage.

### Phase D — Game client
- [ ] Identify original client package/runtime.
- [ ] Determine whether an existing browser client can be hosted.
- [ ] Trace login, role selection, initial snapshot and push framing.
- [ ] Choose direct web hosting, protocol adapter or browser streaming only after evidence.

## 6. Initial domain mapping

| Web page | Legacy HT evidence | Integration status |
|---|---|---|
| Players | `User.php`, player table and related player fields | UI only; mutations require Java side-effect audit |
| VIP | `Vip.php`, `player.vip_lv` | UI only; confirm Java VIP domain |
| Roulette | `Qs.php`, `turntable_info` | UI only; trace counter semantics |
| Month card | `Month.php`, `player_month_card` | UI only; trace claim/expiry and timezone |
| Chariot | `Car.php`, `player_chariot` | UI only; verify cap and aptitude calculation |
| Server config | `User.php`, `server_config` | UI only; determine reload/restart behavior |
| Audit | No trusted complete legacy audit source established | New backend capability required |

## 7. Definition of done for first usable GM release

- Secure operator login, logout and session expiry.
- Server-side RBAC on every endpoint.
- Player lookup and read-only domain views backed by verified sources.
- Every mutation has explicit validation, audit record and documented Java/cache/push behavior.
- No legacy secrets or unsafe SQL patterns are reused.
- All operations tested against an isolated copy of the original stack before production.
