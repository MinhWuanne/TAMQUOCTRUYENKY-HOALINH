# Master Configuration Inventory — Hero

**Status:** Initial source inventory (read-only extraction; not yet runtime-validated)  
**Source repository:** `MinhWuanne/CODE_CTXD_MOBILE`  
**Source branch:** `main`  
**Target implementation repository:** `MinhWuanne/TAMQUOCTRUYENKY-HOALINH`  
**Implementation branch:** `rebuild/ctxd-mobile-web-admin-first`

## 1. Scope

This document inventories the Hero master-data cluster found in the localized client source. It is not a claim about the original server database schema. The Lua tables are client-side configuration evidence; runtime behavior and server authority still need separate tracing.

Files inspected:

| File | Observed role |
|---|---|
| [ConfigData_hero.lua](https://github.com/MinhWuanne/CODE_CTXD_MOBILE/blob/main/extracted/localized/assets/src/app/common/config/data/CN/ConfigData_hero.lua) | Hero form/variant records and descriptive metadata |
| [ConfigData_hero_evolution.lua](https://github.com/MinhWuanne/CODE_CTXD_MOBILE/blob/main/extracted/localized/assets/src/app/common/config/data/CN/ConfigData_hero_evolution.lua) | Directed evolution mapping from one champ ID to another |
| [ConfigData_hero_recruitment.lua](https://github.com/MinhWuanne/CODE_CTXD_MOBILE/blob/main/extracted/localized/assets/src/app/common/config/data/CN/ConfigData_hero_recruitment.lua) | Recruitment eligibility records keyed by champ ID and version |
| [HeroConfig.lua](https://github.com/MinhWuanne/CODE_CTXD_MOBILE/blob/main/extracted/localized/assets/src/app/common/config/HeroConfig.lua) | Client presentation metadata: portrait/model names, positioning, scale, flip, sound and illustration keys |

## 2. Quantitative inventory

Parsed from the complete CN `ConfigData_hero.lua` table:

- **1,090** hero-form records.
- **254** distinct `champ_id` values.
- **1,090** distinct `id` values; observed range: 11–200044.
- **133** champ IDs have more than one form/variant record.
- `star`: values 1–7.
- `aptitude`: values 3–9.
- `nation`: values 1–4.
- `role`: values 1–3.
- `if_show`: 731 records set to `1`; 359 set to `0`.
- `if_hero`: 1,078 records set to `1`; 12 set to `0`.
- `sex`: 220 records set to `1`; 870 set to `2`.
- **70** evolution mapping records.
- **140** recruitment records.

Counts are for this checked CN file only. They do not establish the number of heroes available on a live server or in another product-line configuration.

## 3. Source fields

Fields present in each `ConfigData.hero` record:

| Field | Observed value shape | Initial interpretation |
|---|---|---|
| `id` | Numeric string | Unique form/variant record ID; must not be conflated with `champ_id` |
| `champ_id` | Numeric string | Shared hero identity across multiple forms/stars; candidate canonical hero key |
| `name` | Localization key | Display-name lookup key, not the localized text itself |
| `pic` | Asset/model key | Links to hero artwork/model naming convention |
| `intro` | Localization key | Main description lookup |
| `extra_intro` | Localization key | Secondary description lookup |
| `aptitude` | Numeric string, 3–9 | Quality/aptitude classification; exact labels and gameplay meaning require tracing |
| `star` | Numeric string, 1–7 | Star/form progression dimension |
| `nation` | Numeric string, 1–4 | Faction/country classification; enum labels require tracing |
| `role` | Numeric string, 1–3 | Combat role classification; enum labels require tracing |
| `sex` | Numeric string, 1–2 | Character metadata; enum labels require tracing |
| `if_show` | `0` / `1` | Client config visibility flag; exact scope and enforcement are unverified |
| `if_hero` | `0` / `1` | Record classification flag; exact semantics are unverified |

Example: the Zhenji records use the same `champ_id = 1` with separate `id` values for stars 1–7. This supports separating the canonical hero identity from its progression/form records.

## 4. Related configuration

### 4.1 Evolution

`ConfigData_hero_evolution.lua` contains 70 records with:

- `id`: evolution rule identifier.
- `champ_id`: source hero/form identifier.
- `new_id`: target hero/form identifier.

Treat this as a directed graph, not as a simple star increment. The data includes transitions across multiple ID ranges. Validation must detect missing source/target references, duplicate rules, cycles, and unintended many-to-one transitions.

### 4.2 Recruitment

`ConfigData_hero_recruitment.lua` contains 140 records with:

- `id`: recruitment config row identifier.
- `champ_id`: hero/form reference.
- `version`: a numeric version/group value.

Do not interpret `version` as a release date or live availability flag until its consuming code is traced. Recruitment eligibility must ultimately be independently controllable from hero existence and hero visibility.

### 4.3 Client presentation

`HeroConfig.lua` uses `champId` and presentation properties including:

- `hero_name`, `pic`, `pittura`
- arrays for `x`, `y`, `scale`, `flipX`
- optional regional overrides such as `x_jp`, `y_jp`, `scale_jp`, and other keyed overrides
- `particle`, `randsound`

These are client rendering/presentation concerns. They should be modeled as presentation metadata or asset references, not mixed into combat stats or player-owned hero state.

## 5. Recommended target domain model

The new platform should normalize the source concepts instead of copying the Lua table as one database table.

| Target entity | Responsibility |
|---|---|
| `hero_master` | Canonical hero identity, stable `champ_id`, internal code, localized name/description keys, faction, role, gender, aptitude |
| `hero_form` | Source `id`, owning `champ_id`, star/form rank, portrait/model/skin references and form-specific metadata |
| `hero_presentation` | Per-client/per-region visual offsets, scale, flip, illustration, sound and animation references |
| `hero_evolution_rule` | Source form, target form, requirements/costs to be added after gameplay tracing, ordering and validation |
| `hero_recruitment_pool` | Recruitment pool membership, weight/cost/rules and schedule; source `version` preserved as legacy metadata until decoded |
| `hero_release_policy` | Independent visibility, recruitability, usability, ownership-grant eligibility, server scope and effective window |
| `hero_release_revision` | Immutable versioned changes and publish/rollback history |
| `hero_localization` | Locale-specific strings keyed by localization key |

Player-owned heroes belong in a separate player-state domain (for example `player_hero`), never in `hero_master`.

## 6. Required admin capabilities

The Hero Management module should support:

1. Create/edit a canonical hero without requiring immediate publication.
2. Manage multiple forms/stars under one canonical hero.
3. Preview and validate all linked assets/localization keys.
4. Edit stats and skill links only after their source tables and combat consumers are traced.
5. Configure evolution edges and run graph/reference validation.
6. Configure recruitment pools separately from the hero master record.
7. Configure release controls independently:
   - visible in collection/index;
   - recruitable;
   - usable in formation/battle;
   - grantable by event/quest/mail/GM;
   - restricted by server, client version, locale and time window.
8. Validate, simulate, review, publish and roll back immutable config revisions.
9. Audit who changed what, when, why, and which revision was published.

A hero can therefore exist in master data while remaining hidden, unrecruitable, unusable and undistributable. These are separate policy dimensions and must be enforced by server APIs, not only by hiding UI elements.

## 7. Validation rules for import and publishing

- `id` must be unique within the source form table.
- `champ_id` must resolve to a canonical hero.
- Every form must reference valid localization and asset keys.
- Enum values for nation, role, sex, aptitude and star must resolve to managed dictionaries.
- Every evolution source and target must resolve; detect cycles and duplicate edges.
- Every recruitment row must reference a valid hero/form and a valid pool/version definition.
- A release cannot publish if required assets, localization, skill links or evolution references are missing.
- Changes to a published revision create a new revision; do not mutate the live snapshot in place.
- In-progress battles should remain pinned to the config revision with which they started.

## 8. Open questions — do not guess

The following require tracing the client consumers and, where possible, protocol/server behavior:

1. Exact semantic labels for aptitude, nation, role, sex and `if_hero`.
2. Whether `id` represents star-specific hero variants, server-side hero templates, or a broader legacy entity type across all systems.
3. Meaning and consumer of recruitment `version`.
4. Whether `if_show` affects only client collection visibility or is also enforced server-side.
5. Where base stats, growth curves, skill bindings, passive skills and battle attributes are configured.
6. How hero IDs map to portraits, skeletons, animations, voice, effects and localized text.
7. Whether the source contains hero data for other regions/product lines and how the active product line selects them.
8. Which hero mutations and recruitment operations are validated by the server.

## 9. Next investigation

Continue this same Hero cluster by tracing the consumers of `champ_id`, `id`, `if_show`, `if_hero`, and recruitment `version`; then locate the authoritative stat/skill configuration. Do not start Item Management until the Hero data contract is sufficiently stable.

---

**Evidence limitation:** This is a static source inventory from the checked repository files. It is not a runtime trace, a server schema, or a confirmation of live production settings.
