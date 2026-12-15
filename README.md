# CTXD Mobile Web — Admin-first Rebuild

Dự án tái xây dựng CTXD Mobile thành phiên bản web. Giai đoạn đầu tập trung hoàn toàn vào **Admin Console và vận hành máy chủ**; game client dành cho người chơi sẽ được phát triển sau khi source và giao thức CTXD được truy vết, xác minh.

## Product principles

- Không kế thừa thiết kế UI/UX người chơi của dự án Tam Quốc.
- Admin Console và Game Web là hai ứng dụng tách biệt.
- Cấu hình game theo schema, có version, preview, publish và rollback.
- Mọi thao tác quản trị quan trọng có RBAC và audit trail.
- Không tự suy diễn protocol hoặc gameplay schema khi chưa có bằng chứng từ source/trace.

## Architecture baseline

Xem [CTXD Web Admin Blueprint](docs/CTXD_WEB_ADMIN_BLUEPRINT.md) để biết:
- Kiến trúc tổng thể và domain boundaries.
- Admin Console information architecture.
- Server Operations và Configuration Center.
- RBAC, data domains, API conventions và security baseline.
- Evidence gate cho request/response/push protocol.
- Các phase triển khai và tiêu chí nghiệm thu.

## First delivery scope

1. Admin application shell và design system.
2. Admin identity, sessions và permission model.
3. Server/cluster operations.
4. Versioned configuration center.
5. Audit log và observability.
6. CI, migration, setup, backup/restore documentation.

## Technology direction

- Web Admin: React + TypeScript.
- Backend: Node.js + TypeScript modular monolith, API-first.
- Database: MySQL.
- Cache/session/coordination: Redis (introduced where required).
- Asset storage: S3-compatible object storage (provider TBD).
- API contract: OpenAPI.
- Runtime/game realtime transport: pending source and protocol verification.

Technology versions and package layout will be fixed in the implementation baseline after repository reset.

## Development status

- [x] Admin-first product direction documented.
- [x] Architecture and domain blueprint committed.
- [ ] New Admin UI shell.
- [ ] Admin authentication and RBAC.
- [ ] Server Operations.
- [ ] Configuration Center.
- [ ] CI and automated tests.
- [ ] CTXD protocol evidence ledger by domain.
- [ ] Game Web foundation.

## Repository workflow

The rebuild is developed on `rebuild/ctxd-mobile-web-admin-first`. The current `main` branch remains unchanged until the replacement has passed review and validation.
