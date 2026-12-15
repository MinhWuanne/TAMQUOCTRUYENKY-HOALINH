# CTXD Admin Console — UX and Visual System

> Design baseline v0.1. Admin product only; this is not the player-facing game UI.

## 1. Product character

The console should feel like a professional live-operations control room: dense enough for operators, calm under incident pressure, and explicit about state and risk. Avoid fantasy-game decoration, oversized hero banners, ornamental gold/red palettes, and mobile-game navigation patterns.

## 2. Application frame

### Desktop layout
- Fixed left navigation rail: 248 px expanded, 72 px collapsed.
- Top utility bar: environment selector, server/region scope, global search, alert center, current admin identity.
- Main content max width: 1600 px; operational tables may use full available width.
- Breadcrumbs above page title.
- Page title row contains primary action, contextual help and last-updated timestamp.
- Content uses 12-column grid with 16–24 px gutters.
- Minimum supported viewport: 1280 px desktop; tablet is read-only/degraded layout in first release.

### Navigation groups
1. Overview
2. Operations
   - Server Fleet
   - Maintenance Windows
   - Health & Incidents
3. Game Configuration
   - Config Registry
   - Config Sets
   - Publish History
   - Feature Flags
4. Game Data
   - Data Catalog
   - Import Jobs
   - Validation Reports
5. Content
   - Asset Library
   - Localization
6. Player Operations
   - Accounts
   - Characters
   - Sessions
7. Security
   - Admin Users
   - Roles & Permissions
8. System
   - Audit Log
   - Background Jobs
   - Integrations

Navigation visibility is permission-aware, but hiding a menu item is never a substitute for backend authorization.

## 3. Visual tokens

Use a neutral dark-slate navigation surface with a light neutral workspace. Reserve semantic colors for status and risk only.

| Token | Intent |
|---|---|
| Canvas | #F5F7FA page background |
| Surface | #FFFFFF cards and panels |
| Sidebar | #111827 |
| Sidebar elevated | #1F2937 |
| Primary | #2563EB action and selected state |
| Text | #111827 |
| Muted text | #64748B |
| Border | #E2E8F0 |
| Success | #15803D |
| Warning | #B45309 |
| Danger | #B91C1C |
| Info | #0369A1 |

Typography:
- UI: Inter or system sans-serif.
- Numeric metrics: tabular numerals.
- Page title: 24–28 px, semibold.
- Section title: 16–18 px, semibold.
- Body: 13–14 px.
- Table density: 12–13 px with 44–48 px row height.

Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48 px. Radius: 8 px standard, 12 px for larger panels. Avoid excessive shadows; use border and subtle elevation.

## 4. Reusable interaction patterns

- Status badge: label + semantic color + optional tooltip; never color alone.
- Data table: server-side pagination, sort allowlist, column visibility, saved filters, row selection only when bulk action is safe.
- Detail drawer: quick inspection; full detail page for complex edits.
- Edit forms: grouped fields, inline validation, dirty-state indicator, explicit Save Draft.
- Config editor: schema-aware fields, JSON/raw view only for authorized advanced users, live validation, diff against active version.
- Dangerous action: dedicated confirmation dialog showing exact target, impact, environment, reason field and re-authentication when required.
- Publish workflow: Validate → Review diff → Preview effective config → Confirm publish → Show immutable version.
- Empty states: explain missing data and next valid action; no decorative illustration required.
- Loading: skeleton for page structure; inline spinner for action state.
- Error states: actionable message, correlation ID and retry guidance where safe.

## 5. Dashboard composition

First viewport:
- Environment and scope context.
- Four to six operational KPIs: healthy servers, degraded/offline servers, active sessions, API error rate, p95 latency, pending jobs.
- Server fleet health table with status, region, load, heartbeat age and active alerts.
- Active incidents / maintenance timeline.
- Recent admin actions.

Avoid vanity metrics. Every KPI must define its source, sampling interval and freshness timestamp.

## 6. Server Fleet page

Table columns:
- Server code / display name
- Region / group
- Lifecycle status
- Health signal
- Active sessions / configured capacity
- Heartbeat age
- Current config version
- Updated at
- Actions

Server detail tabs:
- Summary
- Runtime & Health
- Configuration
- Maintenance
- Activity / Audit

Lifecycle transitions must be explicit and validated; do not use a generic toggle for multiple distinct server states.

## 7. Configuration Center page

Three-pane workflow on wide screens:
- Left: namespace and config-set tree.
- Center: schema-aware editor and field descriptions.
- Right: validation, effective value, override source and change metadata.

Header context:
- Environment, server scope, active version, draft version.
- Actions: Validate, Compare, Preview, Publish (permission gated).

Version history must be immutable. Rollback creates a new publication referencing a prior content version; it does not rewrite history.

## 8. Accessibility and localization

- WCAG 2.2 AA target for core workflows.
- Keyboard navigation, visible focus, semantic labels and accessible dialogs.
- Status always includes text, not color alone.
- Vietnamese as initial Admin locale; architecture supports English and Simplified Chinese.
- Dates/times displayed in operator locale, stored as UTC.
- Destructive and irreversible actions use plain, explicit language.

## 9. Responsive behavior

- Desktop is the primary operations environment.
- Tablet: sidebar collapses; tables retain key columns and allow horizontal scroll; editing may be restricted.
- Mobile: incident read-only and basic server health only in first release. No production publish or economy mutation from mobile.

## 10. Acceptance review

- Admin shell is visually distinct from the old player game interface.
- Navigation and actions reflect actual permissions.
- Tables support large datasets without client-side loading of all records.
- All state-changing actions show pending, success and failure states.
- Risky actions clearly identify environment and target.
- Config editing always shows validation and version context.
- Color, typography, spacing and component behavior use shared tokens rather than one-off page styles.
