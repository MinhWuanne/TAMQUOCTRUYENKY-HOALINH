# Admin delivery status

## Delivered in this iteration

### Admin frontend
- Kept the GM-first application entry point and existing eight navigation sections.
- Kept the demo-only warning visible; no mock value is represented as live server data.
- Added client-side pagination (5 rows per page) to the player, roulette, month-card, chariot and VIP tables.
- Pagination resets when changing page, search text or server filter.
- Added CSV export for the currently filtered demo records. Export filenames include `demo`.
- Added a record detail dialog that explicitly identifies the selected row as demo data.
- Replaced the hard-coded calendar date with the browser's current local date.
- Added responsive styling for the detail dialog.

## Explicitly not delivered / not safe to enable yet

- GM operator login, session management and RBAC.
- Admin-specific API namespace and database schema.
- Connection to the original CTXD MySQL schema.
- Live player/roulette/VIP/month/chariot queries.
- Live server process health, player online counts, load metrics or configuration editing.
- Persistent append-only GM audit events.
- Any write operation against original player, VIP, month-card, roulette, chariot or server configuration tables.

The current backend authentication is for prototype player accounts. It must not be reused as GM authentication. The existing `DATABASE_URL` may point to the prototype schema; it has not been verified as the original CTXD database. The legacy HT GM source has direct multi-table mutations and counter updates whose transaction, Java cache and push effects are not yet established.

## Acceptance checklist before enabling real GM data

1. Create a separate GM operator identity and session store, independent from player accounts.
2. Enforce RBAC in backend middleware for every Admin endpoint.
3. Add CSRF/origin protection for cookie-authenticated write endpoints.
4. Add append-only audit records for authentication and every privileged action.
5. Create a separate, least-privilege read-only DB connection for original CTXD data.
6. Confirm table/column definitions against the original SQL and deployed server version.
7. Implement and compare read-only player and roulette queries against HT GM.
8. Add integration tests using a disposable database snapshot.
9. Only then plan mutations individually, with transaction, online-state, cache/push, rollback and audit semantics.

## Local verification required

Run `npm run build` and inspect the Admin UI at desktop and mobile widths. This repository update is not a claim that original CTXD data is connected or that production GM authentication is ready.
