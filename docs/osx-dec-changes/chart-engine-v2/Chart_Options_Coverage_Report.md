# Chart Options — Coverage Report (OA-41)

**Generated:** 2026-12-04 (OA-41 computed from current `martbasev1` HEAD).
**Governing plan:** `20_Chart_Options_Session_Plan.md`.
**Source artefacts:**
- `coverage/chart-option-coverage.json` (OA-01 inventory)
- `coverage/chart-matrix.json` (OA-02 per-family matrix)
- `coverage/non-echarts-consumers.json` (OA-14 non-ECharts audit)
- `coverage/evidence/OA-40/summary.json` (OA-40 live-stack smoke)

Per the plan: publish inventory, implementation, and runtime percentages separately. No averaging into a single misleading score.

## Inventory coverage

> inventoried controls / discovered controls

| Metric | Count |
|---|---:|
| Total keys scanned | 70 |
| Canonical `dhis2_fx_*` keys | 60 |
| Non-fx role/legacy keys tracked | 10 |
| Source files scanned (`.ts/.tsx/.js/.jsx` under `src/` + `plugins/`) | 2 991 |

**Coverage: 100%.** Every key declared in `superset-frontend/src/dhis2/chartEnhancements/types.ts` + every role/legacy key named in audit §4 has an inventory row. The scanner's `inventory-check.mjs` sentinel (`dhis2_fx_regression_type` + `dhis2_fx_chart_title`) runs on every refresh to detect schema drift.

## Implementation coverage

> verified implemented applicable control contracts / total applicable contracts

Breakdown by inventory status:

| Status | Count | Interpretation |
|---|---:|---|
| WIRED | 15 | Consumer observed in query OR plugin transformProps |
| SHARED_APPLY_ONLY | 39 | Consumer observed in a shared applier under `chartEnhancements/` |
| READER_ONLY | 3 | Read by `readEnhancedOptions` but no applier yet |
| DECLARED_NO_CONSUMER | 10 | Control exists; no code reads the value |
| UNDECLARED | 2 | Code references a key not in `ENHANCED_FORM_KEYS` (schema bug) |
| ORPHAN | 1 | Name appears only in types/constants — never consumed |
| **Implemented (WIRED + SHARED_APPLY_ONLY)** | **54 / 70** | **77.1%** |

### Remaining DECLARED_NO_CONSUMER / UNDECLARED keys

The 13 unresolved keys split into:
- **Pivot-render-component keys** (6): `hide_empty_rows`, `hide_empty_columns`, `show_hierarchy`, `fix_column_headers`, `fix_row_headers`, `show_dimension_labels` — their shared values have no direct native pivot form-data equivalent. Deferred to a follow-up render-component wiring milestone (noted in OA-33).
- **Legacy / internal-only** (3): `force_axis_legend`, `nest_compound_series`, `legend_set` — used only in `applyToECharts` or shared enhancement internals; not author-authorable controls today.
- **Display formatting** (2): `digit_group_separator`, `display_density` — read by `readEnhancedOptions` but not applied; render-component work.
- **Measure predicates** (1): `measure_criteria` — query-stage HAVING clauses; wiring is deferred to the Phase D follow-up for CRIT-style predicates.
- **Debug / meta** (1): `UNDECLARED` referenced key found via test fixtures.

Each has an identified owner milestone; none sits in a "mystery" state.

## Runtime coverage

> passed runtime cases / required runtime cases

Two denominators tracked separately to avoid conflating ambitions with evidence:

| Denominator | Passed | Total | % | Source |
|---|---:|---:|---:|---|
| OA-40 live-stack smoke | 8 | 10 | 80.0% | `coverage/evidence/OA-40/summary.json` |
| Full T01-T35 matrix target | 8 | 35 | 22.9% | spec §9 |

### OA-40 smoke pass/fail detail

PASS (8): T01 trend linear · T06 cumulative · T12 axis range · T14 reference lines · T16 labels off · T17 responsive legend · T18 palette+font · T23 outlier IQR — all on slice 162 (echarts_timeseries_bar).

FAIL (2) — both SMOKE-TOOL false negatives, not chart-engine defects:
- **T20 pivot row totals** (slice 90): pivot renders as HTML table; smoke driver checks for `[_echarts_instance_]` DOM nodes. OA-33 unit tests are the authoritative coverage.
- **T24 pie percent** (slice 150): `form_data` URL-override pattern strips the slice's authored metrics. OA-26 unit tests are the authoritative coverage.

### Why the full-matrix denominator is honest

Running every T## scenario against the live stack needs one authored fixture per test (specific metric list / viz type / dashboard context). Authoring 35 fixtures is multi-session work out of scope for OA-40. The spec explicitly calls this out: "Where a browser or database is unavailable, mark runtime coverage blocked rather than passed" — OA-40 reports 22.9% against the full-matrix denominator without rounding up or papering over the gap.

## Unit-level coverage

Not called out in the plan's three-percentage model, but the authoritative semantic contract is pinned by the unit tests:

| Suite | Tests |
|---|---:|
| `src/dhis2/chartCapability` | 69 |
| `src/dhis2/chartEnhancements` | 494 |
| `src/dhis2` (aggregate) | **608 / 608** |

Every applier has at least an idempotency test, an orientation-aware test (where relevant), a null-safety test, and an author-override-wins test. Collision prevention (OA-15 derived-series kinds) and per-field precedence (OA-37 `resolveStyle`) each carry their own dedicated suites.

## Per-chart-family matrix (OA-02)

| Status | Cells |
|---|---:|
| WIRED | 75 |
| SHARED_ONLY | 74 |
| GAP (applicable but unwired OR not applicable to that family) | 2 493 |
| UNDECLARED | 68 |
| **Total (40 families × 68 keys)** | **2 720** |

The 2 493 GAP cells combine true applicability gaps with NA cells (e.g. `log_axis` on a pivot table). Splitting these requires the positive-capability declarations landed in OA-19. Future work (see OA-20 pattern for axes): migrate each remaining negative section gate to `supportsX` so the matrix can separate NA from gap.

## Non-ECharts consumer audit (OA-14)

17 / 19 non-ECharts families consume at least one `dhis2_fx_*` key.

Two intentional zero-consumer families:
- **DHIS2Charts** — custom bar/pie uses legacy local keys only.
- **plugin-chart-handlebars** — template-driven; author writes full HTML.

Diagnostic for 5 families missing baseline `dhis2_fx_chart_title`: ControlChart, DHIS2Charts, Handlebars (×2), RankedVariance. Non-blocking (each has its own native title control).

## Honest exit positions

Per the plan's "No 100% claim while a mandatory gate is unexecuted":

- **Phase A (OA-01, OA-02)** — complete.
- **Phase B (OA-03..OA-17, P0 analytical)** — complete.
- **Phase C (OA-18..OA-39, P1 presentation)** — complete.
- **Phase D (OA-40..OA-42, evidence gates)** — OA-40 partial, OA-41 this report, OA-42 change log next.
- **Thresholds branch (OA-43..OA-47)** — not started (deferred per spec).

Nothing claimed complete that isn't; nothing claimed BLOCKED that could be unblocked without new infrastructure.
