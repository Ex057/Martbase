# Custom Legend Sets — Implementation Plan

**Status:** Draft · **Owner:** TBD · **Target branch:** `custom-legend-sets`

## 1. Goal

Let an authorised user author a reusable **Legend Set** (a named, ordered
list of value-range + colour pairs) inside Data Engine. Once authored
it appears in every chart's **Customize → Color scheme** picker
alongside the stock categorical schemes and the DHIS2-synced legend
sets — and in the DHIS2 Map's **Legend** control.

## 2. Non-goals

- Replacing the DHIS2-synced legend sets. Those stay authoritative for
  metadata coming from the DHIS2 server; custom legend sets are a
  Superset-local layer.
- Per-dashboard colour overrides. Those already exist via
  `label_colors`/`metric_colors`; this feature is about reusable
  *schemes*, not per-chart overrides.
- Linear (sequential) schemes. First cut covers categorical ranges;
  linear can be added once the CRUD is stable.

## 3. Existing scaffolding we reuse

| Piece | Where it lives | Why we keep it |
|---|---|---|
| DHIS2 legend set → scheme bridge | `superset-frontend/src/utils/dhis2LegendColorSchemes.ts` | Already registers schemes into `CategoricalSchemeRegistry` under prefix `dhis2_legendset_`. Custom legend sets use the same registration path with a sibling prefix. |
| Deferred-scheme guard | `isDeferredColorScheme` in same file | Protects saved `color_scheme` ids from being clobbered by `hydrateExplore` before async registration completes. Add our prefix. |
| Pro-theme preset precedent | `PRO_THEME_PRESET_SCHEME_ID` | Model for app-wide dynamic scheme id handling. |
| DHIS2 admin UI shell | `superset/dhis2/admin_views.py` + `superset-frontend/src/pages/DHIS2LocalData/` | Target placement under Data Engine. |
| Metadata staging migration pattern | `superset/migrations/versions/2026_01_02_staged_metadata_architecture.py` | Alembic conventions for new tables + indices. |

## 4. Data model

New table: `custom_legend_sets`.

| Column | Type | Notes |
|---|---|---|
| `id` | `Integer PK` | |
| `uuid` | `CHAR(36) UNIQUE NOT NULL` | Stable id used in `color_scheme` string. |
| `name` | `String(128) NOT NULL` | Author-facing name. |
| `description` | `Text` | Optional. |
| `scheme_type` | `String(16) NOT NULL` | `categorical` (phase 1) / `linear` (phase 2). |
| `created_by_fk` / `changed_by_fk` | `Integer FK users.id` | Standard audit columns. |
| `created_on` / `changed_on` | `DateTime` | |
| `is_active` | `Boolean NOT NULL DEFAULT true` | Soft-delete path. |

Child table: `custom_legend_set_bands` — one row per band / colour slot.

| Column | Type | Notes |
|---|---|---|
| `id` | `Integer PK` | |
| `legend_set_id` | `Integer FK custom_legend_sets.id ON DELETE CASCADE` | |
| `sort_order` | `Integer NOT NULL` | 0-based; drives scheme colour order. |
| `label` | `String(128) NOT NULL` | Displayed in map legend + Customize preview. |
| `color` | `String(16) NOT NULL` | Hex (`#RRGGBB`) or rgba string. |
| `start_value` | `Float` nullable | For map use (range shading). `NULL` means categorical-only. |
| `end_value` | `Float` nullable | Same. |

Indices: `(legend_set_id, sort_order)` unique; FK index on `legend_set_id`.

**Alembic migration:** `2027_01_<date>_add_custom_legend_sets.py`.

## 5. Backend REST API

Build on `flask-appbuilder`'s ModelRestApi pattern to stay idiomatic
with the rest of Superset.

Route prefix: `/api/v1/custom-legend-sets/`

| Verb | Path | Purpose |
|---|---|---|
| `GET` | `/api/v1/custom-legend-sets/` | List (filter by `scheme_type`, `is_active`). |
| `POST` | `/api/v1/custom-legend-sets/` | Create (body: name + bands[]). |
| `GET` | `/api/v1/custom-legend-sets/{id}` | Full detail including bands. |
| `PUT` | `/api/v1/custom-legend-sets/{id}` | Replace. |
| `DELETE` | `/api/v1/custom-legend-sets/{id}` | Soft-delete (set `is_active=false`). |
| `POST` | `/api/v1/custom-legend-sets/{id}/duplicate` | Clone a set (users iterate on variants). |
| `GET` | `/api/v1/custom-legend-sets/_registry` | Lightweight payload (id, uuid, name, type, bands minimal) used by the frontend scheme loader on bootstrap. |

FAB view: `CustomLegendSetView` registered under category `"Data Engine"`
with `menu_cond = can_list on CustomLegendSetView`. New permissions:
`can_list`, `can_read`, `can_write`, `can_delete`.

## 6. Frontend — three surfaces

### 6.1 Admin page (Data Engine → Legend Sets)

- New route: `/superset/dhis2/custom-legend-sets/` (SPA page under
  `src/pages/CustomLegendSets/`).
- Table layout mirroring `DHIS2LocalData` (StandardPage shell for
  UI_CLEAN_MODE consistency).
- Columns: Name, Type, Bands (count + mini colour strip), Modified by,
  Modified on, Actions (Edit / Duplicate / Delete).
- "+ New legend set" opens a modal with:
  - Name / description inputs.
  - Scheme type radio.
  - Bands editor: reorderable rows (drag handle), each with label,
    colour swatch (uses the shared `ColorPicker`), start/end value
    inputs (for linear).
  - Live preview strip (echoes the categorical scheme preview under
    Customize).

### 6.2 Scheme registry hook

- New module: `superset-frontend/src/utils/customLegendColorSchemes.ts`
  - `const CUSTOM_SCHEME_PREFIX = 'custom_legendset_';`
  - `registerCustomLegendSets(sets: CustomLegendSet[])` — mirrors
    `registerDHIS2LegendSets`, builds `CategoricalScheme` from
    sorted bands' colours, pushes into `CategoricalSchemeRegistry` with
    id `custom_legendset_<uuid>`.
  - Group under new `ColorSchemeGroup` label: `"Custom legend sets"`.
- Add the new prefix to `isDeferredColorScheme` so `hydrateExplore`
  preserves saved values.
- Loader hook: `useLoadCustomLegendSets()` called from the Explore and
  Dashboard shells (same lifecycle as `useLoadDHIS2LegendSchemes`) —
  fetches `/api/v1/custom-legend-sets/_registry` on mount.

### 6.3 Customize picker — no plugin changes

The Color scheme picker reads directly from `CategoricalSchemeRegistry`,
so once custom schemes are registered they appear automatically grouped
under "Custom legend sets" below the existing groups. Zero plugin edits.

### 6.4 DHIS2 Map — Legend field

The map's `staged_legend_column` control currently lists only
DHIS2-synced legend sets. Extend its `mapStateToProps` to also surface
custom legend sets whose `scheme_type === 'linear'` and that carry
`start_value` / `end_value`.

## 7. Permissions

- `can_write CustomLegendSetView` required to create/edit/delete.
- `can_read CustomLegendSetView` required to see the set in the picker
  (gated on fetch of `_registry`).
- Default: assigned to `Admin` and new role `Palette Author`. Other
  roles see the registered schemes but can't modify.

## 8. Versioning + stability

- `color_scheme` on a saved chart holds `custom_legendset_<uuid>`.
- Deleting a set soft-deletes (`is_active=false`) and keeps the row so
  existing charts still find the scheme at load.
- Export/import: add `custom_legend_sets` + bands to the YAML export
  bundle (Superset's existing export mechanism). Imports skip-or-merge
  by `uuid`.

## 9. Testing

| Area | Tests |
|---|---|
| Backend model + migration | Alembic upgrade/downgrade round-trip, FK cascade. |
| REST API | CRUD + permissions matrix + duplicate + soft-delete semantics. |
| Scheme registry | `registerCustomLegendSets` idempotency, `isDeferredColorScheme` coverage. |
| Admin page | List, create, edit, delete, duplicate — Jest + Playwright. |
| Export/import | Round-trip fidelity. |

## 10. Execution plan (4 weeks)

### Week 1 — Backend
- Alembic migration + models.
- REST API (list/create/read/update/delete).
- Permission wiring.
- Backend tests.

### Week 2 — Scheme registry + loader
- `customLegendColorSchemes.ts` + `useLoadCustomLegendSets`.
- `isDeferredColorScheme` update.
- Unit tests.
- Verify a seeded scheme appears in the Customize picker.

### Week 3 — Admin UI
- `CustomLegendSets` SPA page.
- Create / edit modal with drag-and-drop band editor.
- Live preview.
- Jest + Playwright coverage.

### Week 4 — Polishing
- Duplicate + soft-delete flows.
- Export / import.
- DHIS2 Map legend field integration.
- Docs + walkthrough screenshots.

## 11. Open questions

1. Should custom legend sets be **tenant-wide** or **per-dashboard**?
   Draft assumes tenant-wide (reusable). Confirm.
2. Do we need a **merge-with-DHIS2** mode so a custom set can inherit
   bands from a DHIS2-synced set? Nice-to-have for Week 4.
3. Export bundle — should custom legend sets travel with
   dashboards they're used in, or only via dedicated export?
