# UI Roadmap — Phases 1–10

Visual direction: **2.5D side view, realistic historical Three Kingdoms setting**. The UI uses React for application screens and SVG/CSS for the current scene presentation. Phaser remains available in the frontend dependency tree but is not yet used as the renderer for the capital or battle scene.

## Phase 1 — Game shell
- Player HUD, server/nation/level/EXP identity.
- Main navigation and responsive shell.
- Initial side-view capital scene.

## Phase 2 — Interactive capital
- Capital scene has selectable hotspots for the hero archive, armory, drill ground, administration, supplies storehouse and campaign gate.
- Hotspots route into existing application screens and APIs; they do not simulate server actions.

## Phase 3 — World map
- Existing territory coordinates and ownership data remain server-driven.
- Map presentation receives a terrain-like visual treatment, clearer ownership markers and selected-territory emphasis.
- Territory attack, influence and cooldown still use the existing server endpoints.

## Phase 4 — Heroes, formation and equipment
- Existing hero catalog/owned roster, three-army formation, ODD/EVEN slots and equipment flows are retained.
- Visual styling is unified with the historical game shell.
- No hero statistics or game rules are fabricated by the UI.

## Phase 5 — Battle presentation
- Existing automatic battle result, six-position boards, HP/rage and server battle log receive the unified battlefield styling.
- This is a presentation layer over the authoritative backend result. It is not yet a frame-by-frame Phaser animation or live combat simulation.

## Phase 6 — Quests, activities and inventory
- Personal quests and claim actions use existing APIs.
- Nation event schedules are displayed from the existing world data.
- Inventory view displays the character inventory returned by the profile endpoint.
- A transactional shop is intentionally not exposed: there is no verified shop catalogue, currency pricing or purchase API in the current backend.

## Phase 7 — PvP and national systems
- Existing cross-nation opponent list, PvP battles, territory sieges, nation rankings, offices and event schedules remain accessible.
- Guild/clan features are not represented as live features because no verified guild backend exists yet.

## Phase 8 — Interaction polish
- Panel entrance transitions, hotspot hover/focus states, active/selected states and button feedback.
- Reduced-motion preference is respected.

## Phase 9 — Responsive and usability pass
- Layout adapts to desktop, tablet and narrow mobile screens.
- Navigation and hotspots remain keyboard-focusable.
- Inventory and map panels use responsive grids.
- The in-game notification inbox stores battle outcomes on the server and supports unread counts, read-one and read-all actions. Global announcements, scheduled push delivery and audio still require separate services/assets.

## Phase 10 — Integration and validation
- Shared visual tokens and screen styling are applied across existing screens.
- Existing backend endpoints remain the source of truth.
- Typecheck, production build and backend test suite run in CI.
- No database migration is added for this UI batch.

## Acceptance boundaries
The UI roadmap is implemented as a coherent presentation/integration pass through Phase 10. Phase 10 does not mean every future gameplay system is complete. A transactional shop and guild system require separate product/backend decisions. The battle-result inbox is implemented, but global announcement/push delivery and an approved audio asset pack remain future work. The capital uses Phaser; the battlefield currently replays authoritative per-action snapshots through the React/CSS presentation rather than a full Phaser combat simulation.


## Follow-up implementation — Notification inbox and replay state
- Migration 018 adds persistent character notifications.
- Campaign, siege and PvP outcomes create inbox entries in the same database transaction as the battle record.
- Players can view the last 50 entries, see unread count, mark one or all as read, and reopen the matching battle replay from the inbox.
- Battle replay payloads now include an opening snapshot and a state snapshot after every action, including HP, rage, control durations and revive state. Older saved battles without snapshots remain readable using their final unit state.
