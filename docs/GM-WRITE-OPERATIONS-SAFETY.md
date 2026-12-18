# GM write operations — safety review

**Decision:** CTXD game data remains read-only except for the narrowly scoped legacy GM reward-mail operation. Other game-data mutations remain disabled until their Java/runtime side effects are verified.

## 1. Source-backed operation matrix

| HT operation | Database side effect found in PHP | Risk / missing evidence | Web GM decision |
|---|---|---|---|
| Account lock — User::off | Sets player.status=1 and also resets player_lv=1 for the same player_id. | Locking is destructive to level. No online-session check, transaction or Java push/cache invalidation is shown in the controller/model. | Do not port as a simple lock. Product must decide whether level reset is intended. |
| Account unlock — User::on | Sets player.status=0. | No online-session reconciliation or Java-side refresh is shown. | Read-only until runtime behavior is understood. |
| Nation/force change — User::change | Updates player.force_id, player_official.force_id, resets player_official.official_id=1994, and updates player_contend_core.force_id. | Multi-table operation has no visible transaction; partial updates can leave inconsistent nation state. Java runtime and ranking/contend caches are unknown. | Do not expose until transaction and runtime synchronization are designed. |
| Roulette counter edit — Qs::editnew | Updates turntable_info.has_times. | PHP alone does not establish the relationship between has_times, total_times, already consumed draws, and Java-side cached state. | Read-only; investigate Java draw consumption before any write. |
| Roulette clear — Qs::clear | Sets turntable_info.total_times=0. | Reset semantics and side effects on remaining draws are not established. | Read-only. |
| Month-card activation/change — Month::editMonth | Inserts or updates player_month_card with card_id, activation date and last reward date. card_id=1 represents 7 days; card_id=2 represents 30 days in this HT source. | Duplicate rows per player are possible; PHP date/timezone behavior and reward scheduler consumption need verification. The sibling Month1 has a plaer_id typo in one update path. | Read-only; no write until duplicate-row and scheduler rules are verified. |
| VIP edit — Vip::editnew | Updates player.vip_lv. | No Java attribute refresh, client push, transaction or before/after audit is shown. | Read-only. |
| Chariot max aptitude — Car::car | Sets att_aptitude, def_aptitude, hp_aptitude to 1200 for the selected chariot record. | Only rows filtered to improvement_lv=50 are shown. No validation against current cap or Java recalculation is established. | Read-only. |
| Server opening time — User::editTime | Updates server_config.time for id=1. | May affect event schedules, date calculations or runtime timers; Java scheduler/cache behavior is unknown. | Read-only. |
| GM reward mail — playerquery.php | Inserts a type=1 row into mail, with attachment expression, GM2 attribute and 80-hour expiry. | Direct DB insert does not invoke Java MailService or mail-change push. Historical GM logs record successful hero/item/tech attachment expressions. | Implemented as a separately permissioned legacy-compatible mail insert; online push is not provided. |

## 2. Cross-cutting findings

- The reviewed HT mutation paths do not show a consistent transaction boundary around multi-table changes.
- The controllers do not show a durable before/after audit trail for game-data mutations.
- The reviewed paths do not prove that an online player is disconnected, locked, or notified before mutation.
- The PHP source does not prove that Java services reload modified rows, invalidate caches, recalculate derived attributes, or emit push messages.
- The HT panel's legacy authentication secret is not reused. Web GM authentication is separate.
- The Web GM database writes (GM account creation/role/status/password reset and audit) are isolated from CTXD game databases.

## 3. Minimum contract before enabling any game-data write

1. Trace the corresponding Java read/write path and identify authoritative fields, caches, scheduled jobs and push messages.
2. Define exact business semantics and reject ambiguous operations. In particular, decide whether HT account lock should reset player level.
3. Use a transaction for all related table writes; define rollback behavior and handle concurrent GM actions.
4. Check online/session state and use a server-side lock or maintenance-safe procedure where required.
5. Validate input against server-owned limits and current state; never trust client-supplied derived values.
6. Record actor, target, operation, timestamp, reason and before/after values in an immutable audit event.
7. Add an explicit permission per operation, confirmation for destructive changes, idempotency protection and staging tests.
8. Test the operation against a disposable shard and compare both database state and live Java/client behavior before production.

## 4. Current implementation boundary

- CTXD read adapters remain GET-only and use a dedicated SELECT-only MySQL account.
- The only CTXD write exception is POST /api/admin/rewards/mail: it uses a separate per-shard writer account, reads only the recipient identity and matching mail GUID, and inserts one legacy GM mail row. It does not update or delete game rows.
- The GM delivery ledger and operator audit are stored in the separate GM database; apply 002_reward_mail_deliveries.sql there only.
- The reward-mail path does not emit Java push notifications. Do not infer that other HT PHP mutations are safe to port; their Java-side cache/session/scheduler effects remain unverified.
