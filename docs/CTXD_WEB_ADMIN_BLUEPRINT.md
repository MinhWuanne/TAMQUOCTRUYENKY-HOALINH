# CTXD Mobile Web — Admin-first Rebuild Blueprint

> Trạng thái: Architecture baseline v0.1  
> Mục tiêu: tái xây dựng CTXD Mobile thành web game, bắt đầu từ Admin Console và cấu hình vận hành server.  
> Nguyên tắc: không kế thừa UI/UX người chơi, luồng nghiệp vụ hoặc schema Tam Quốc hiện tại. Chỉ tái sử dụng source/assets đã được xác minh là thuộc CTXD và có quyền sử dụng.

## 1. Product direction

CTXD Mobile Web là một web adaptation của client CTXD Mobile. Admin Console là sản phẩm đầu tiên được triển khai; game client dành cho người chơi là một ứng dụng độc lập, triển khai sau khi giao thức và dữ liệu gốc được xác minh.

### Non-goals của giai đoạn đầu
- Không dựng lại giao diện người chơi dựa trên giao diện Tam Quốc.
- Không tự suy diễn request/response/push protocol.
- Không hard-code dữ liệu game vào frontend.
- Không cho Admin sửa trực tiếp dữ liệu production mà thiếu phân quyền, audit và cơ chế preview/rollback.
- Không coi các bảng gameplay hiện có trong repo là schema chuẩn của CTXD.

## 2. Architecture principles

1. **Admin-first, API-first**: mọi thao tác quản trị đi qua API có xác thực, phân quyền và audit.
2. **Config-driven runtime**: cấu hình gameplay, server, event, shop, resource và feature flag được quản lý tập trung; runtime đọc snapshot có version.
3. **Domain isolation**: Identity, Server Operations, Game Configuration, Content/Assets, Economy, Events, Observability và Audit là các domain riêng.
4. **Protocol evidence first**: contract giữa web client và backend chỉ được chốt từ Lua/source, network traces, request/response và push đã truy vết.
5. **Safe changes**: draft → validate → preview → publish → version → rollback.
6. **No destructive admin action without guardrails**: xác nhận, quyền chuyên biệt, audit log và idempotency cho thao tác nhạy cảm.
7. **Environment separation**: local / staging / production có secrets và cấu hình tách biệt.

## 3. Proposed system topology

```text
Admin Browser
   |
   v
Admin Web (React + TypeScript)
   |
   v
Admin API / BFF
   |---- Admin Identity + RBAC
   |---- Server Operations
   |---- Configuration Registry
   |---- Content & Asset Registry
   |---- Audit / Observability
   |
   +---- MySQL (authoritative operational data)
   +---- Redis (sessions, cache, locks, runtime pub/sub)
   +---- Object Storage (assets, exports, backups)

Game Browser (later phase)
   |
   +---- Web Gateway / API Gateway
            |---- Auth & Account
            |---- Game Domain Services
            |---- Realtime Gateway (WebSocket; protocol mapping pending evidence)
            +---- Runtime Config Snapshot
```

Giai đoạn Admin có thể triển khai theo modular monolith để giảm vận hành; ranh giới module và API phải đủ rõ để tách service khi tải thực tế yêu cầu. Không chia microservices sớm.

## 4. Admin Console information architecture

### 4.1 Overview Dashboard
- Tổng quan cụm máy chủ: online / degraded / maintenance / offline.
- Số phiên đăng nhập và kết nối đang hoạt động.
- Tình trạng API, database, Redis, queue và storage.
- Cảnh báo lỗi, độ trễ, dung lượng và job thất bại.
- Hoạt động quản trị gần nhất.
- Bộ lọc theo environment, region và server group.

### 4.2 Server & Cluster Operations
- Server registry: code, display name, region, environment, endpoint, capacity.
- Lifecycle: provisioning, open, maintenance, draining, closed.
- Mở/đóng đăng nhập; mở/đóng tạo nhân vật; giới hạn kết nối.
- Lịch bảo trì, thông báo bảo trì và thời gian dự kiến.
- Server group / shard / channel topology.
- Health checks, heartbeat, last-seen và operational notes.
- Không hiển thị server là online chỉ dựa trên cờ cấu hình; phải dựa trên heartbeat/health signal.

### 4.3 Configuration Center
- Game-wide configuration.
- Per-region / per-server / per-server-group overrides.
- Versioned configuration sets và schema validation.
- Draft, diff, preview, publish, scheduled publish, rollback.
- Effective-config resolver hiển thị giá trị cuối cùng và nguồn override.
- Feature flags và staged rollout.
- Config change audit: người sửa, lý do, thời điểm, version trước/sau.
- Không cho phép publish cấu hình không hợp lệ hoặc có key chưa được registry khai báo.

### 4.4 Game Data & Master Data
- Danh mục entity theo domain sau khi xác minh source: item, hero/character, equipment, skill, stage, NPC, shop, currency, reward, quest, formation, event.
- Import/export CSV/JSON có validate, dry-run và báo cáo lỗi theo dòng.
- Data provenance: source file, source hash, locale, revision và trạng thái xác minh.
- Không tạo master data chỉ dựa trên suy đoán tên gọi từ asset.

### 4.5 Economy & Commerce
- Currency registry và sink/source ledger definitions.
- Shop catalog, price rules, purchase limits, reset windows.
- Reward tables, drop tables, exchange rules.
- Transaction inspection và reconciliation.
- Điều chỉnh số dư phải là operation có lý do, quyền riêng, idempotency và audit.
- Các công thức/giá trị game chỉ được nhập từ dữ liệu gốc hoặc quyết định thiết kế được phê duyệt.

### 4.6 Events & Scheduling
- Event registry, event windows, timezone.
- Eligibility, reward references, server targeting.
- Draft/preview/publish/stop.
- Schedule conflict detection và audit.
- Lưu timezone rõ ràng; runtime timestamps chuẩn UTC.

### 4.7 Accounts & Player Operations
- Tìm kiếm tài khoản/người chơi theo định danh được phép.
- Trạng thái tài khoản, sessions, server/character associations.
- Lock/unlock, revoke sessions, operational notes.
- Công cụ hỗ trợ phải che/mask dữ liệu nhạy cảm và ghi audit.
- Không cho Admin xem mật khẩu hoặc token dạng thô.

### 4.8 Asset & Localization
- Asset catalog: key, file path, hash, dimensions, format, locale, bundle, usage references.
- Upload/import theo batch; kiểm tra duplicate, missing reference và file integrity.
- Locale management, translation status, fallback chain.
- Asset preview chỉ dùng tài sản đã xác minh nguồn và quyền sử dụng.

### 4.9 Access Control
- Admin users, roles, permissions, scopes.
- RBAC theo environment / region / server group.
- Tách quyền read, edit draft, publish, rollback và destructive operations.
- MFA bắt buộc cho quyền cao trong production.
- Break-glass access có thời hạn và audit.

### 4.10 Audit, Jobs & Observability
- Audit log bất biến ở tầng ứng dụng, hỗ trợ lọc và export.
- Job queue: import, publish, scheduled tasks, asset processing.
- API error rate, latency, trace/correlation ID.
- Health, readiness và dependency status.
- Alert rules và incident timeline.

## 5. Permission model

Các role khởi điểm (có thể tinh chỉnh theo vận hành):
- `SUPER_ADMIN`: quản trị toàn hệ thống; quyền production đặc biệt được bảo vệ.
- `OPS_ADMIN`: vận hành cụm máy chủ, lịch bảo trì, sessions.
- `GAME_DESIGNER`: sửa draft cấu hình và master data.
- `CONFIG_PUBLISHER`: validate/publish/rollback config.
- `CUSTOMER_SUPPORT`: tra cứu người chơi và thao tác hỗ trợ giới hạn.
- `ASSET_MANAGER`: asset, localization, import/export.
- `AUDITOR`: chỉ đọc audit và lịch sử thay đổi.

Quy tắc:
- Deny-by-default; quyền được cấp theo permission code, không kiểm tra role name rải rác trong code.
- Scope bắt buộc với thao tác server-bound.
- Production publish/rollback cần permission chuyên biệt và lý do thao tác.
- Destructive operations cần re-authentication và xác nhận bổ sung.

## 6. Data architecture (logical domains)

Schema vật lý chỉ chốt sau khi đối chiếu protocol và source CTXD. Logical domains dự kiến:

| Domain | Core records |
|---|---|
| Admin Identity | admin_users, admin_sessions, roles, permissions, role_bindings |
| Server Ops | environments, regions, server_groups, game_servers, server_health, maintenance_windows |
| Config Registry | config_namespaces, config_schemas, config_sets, config_versions, config_entries, config_publications |
| Master Data | data_collections, data_records, data_import_jobs, data_provenance |
| Content | asset_bundles, assets, asset_references, locales, translations |
| Economy | currencies, shops, price_rules, reward_tables, economy_operations |
| Events | events, event_schedules, event_targets, event_publications |
| Audit | audit_events, admin_action_reasons |
| Jobs | jobs, job_attempts, outbox_events |

Mọi bảng cần có primary key, timestamps, unique constraints, indexes theo truy vấn thực tế và foreign keys phù hợp. Không dùng JSON thay thế quan hệ cốt lõi; JSON chỉ dành cho payload có schema/version rõ ràng.

## 7. API conventions

Admin API prefix: `/api/admin/v1`.

Quy ước:
- JSON request/response; timestamp ISO-8601 UTC.
- Pagination bằng cursor cho danh sách lớn.
- Filter/sort có allowlist.
- Error envelope ổn định: `code`, `message`, `details`, `correlationId`.
- Idempotency-Key cho publish, import, economy operation và thao tác có side effect.
- ETag / config version để chống lost update.
- OpenAPI là contract nguồn cho Admin API.

Nhóm route dự kiến:
- `/auth/*`, `/me`, `/permissions`
- `/dashboard/*`, `/health/*`
- `/servers/*`, `/server-groups/*`, `/maintenance-windows/*`
- `/configs/*`, `/config-versions/*`, `/publications/*`
- `/master-data/*`, `/imports/*`, `/exports/*`
- `/assets/*`, `/locales/*`
- `/events/*`, `/economy/*`
- `/accounts/*`, `/players/*`
- `/audit/*`, `/jobs/*`

Đây là nhóm tài nguyên dự kiến, không phải khẳng định protocol CTXD hiện hữu.

## 8. Security baseline

- Admin identity tách khỏi player identity.
- Secure, HttpOnly, SameSite cookies; CSRF protection nếu dùng cookie auth.
- Password hashing bằng Argon2id hoặc thuật toán tương đương đã được kiểm định.
- MFA cho privileged accounts.
- Rate limiting, login throttling, session rotation và revoke.
- Secrets chỉ ở secret manager / environment, không commit.
- Input validation bằng schema; parameterized SQL.
- CSP, Helmet, CORS allowlist, TLS.
- Audit log cho login, permission changes, config edits/publish/rollback, server lifecycle và player operations.
- Backup/restore runbook và kiểm thử phục hồi.
- Không ghi password, session token, API key hoặc dữ liệu cá nhân thô vào logs.

## 9. CTXD source and protocol evidence gate

Trước khi chốt Game API và gameplay schema, cần lập evidence ledger theo từng domain:
1. Source file / symbol / line range.
2. Trigger phía client.
3. Request: transport, endpoint/message ID, fields, types, required/optional.
4. Response: success/error envelope, fields, state transition.
5. Push: message ID, payload, trigger và ordering assumptions.
6. Persistence effect và cross-domain dependencies.
7. Confidence: confirmed / inferred / unknown.
8. Test trace hoặc captured payload tham chiếu.

Không biến mục inferred/unknown thành contract production. Admin configuration schema chỉ được gắn với các field có nguồn hoặc có quyết định thiết kế được ghi nhận.

## 10. Delivery phases

### Phase A — Repository reset and Admin foundation
- Tạo branch rebuild, giữ nguyên main để rollback.
- Thay frontend người chơi bằng Admin shell mới.
- Tạo module boundaries, design tokens, navigation, auth shell và permission-aware routes.
- Thêm CI: install, lint/typecheck, build, unit tests.
- Tạo local environment template và setup docs.

### Phase B — Admin identity and access
- Admin login/logout/session restore.
- RBAC, permission scopes, MFA integration point.
- Audit login and access changes.

### Phase C — Server Operations
- Server registry, server groups, lifecycle, maintenance windows.
- Health/readiness dashboards.
- Operational audit.

### Phase D — Configuration Center
- Schema registry, versioned config, diff, validation, preview, publish, rollback.
- Runtime snapshot delivery and cache invalidation.

### Phase E — CTXD data and protocol mapping
- Complete source/protocol evidence ledger by domain.
- Master data import pipeline and provenance.
- Define Game API contracts only from verified evidence.

### Phase F — Game Web foundation
- Player identity and web session integration.
- Realtime gateway after push protocol is known.
- Game client UI and interaction flows after design review.

## 11. Acceptance criteria for the first Admin milestone

- Admin app is visually and technically separate from player game client.
- Admin login is real; no hard-coded production credentials.
- Permission checks are enforced server-side.
- Server list, status and maintenance actions persist in MySQL.
- Configuration can be drafted, schema-validated, versioned, previewed and audited.
- Failed publish leaves active config unchanged.
- Rollback restores a prior immutable version.
- All privileged operations create audit records.
- Build, typecheck and automated tests pass in CI.
- Setup, migration, backup and recovery instructions are documented.

## 12. Open decisions (must be resolved with evidence or explicit approval)

- CTXD network transport and exact request/response/push contracts per domain.
- Which original assets are legally and technically reusable on web.
- Production topology, hosting, Redis/object storage providers.
- Admin MFA provider and operational identity policy.
- Final server/shard/channel semantics and config inheritance precedence.
- Data retention, privacy and support access policy.
