# Session-sized execution plan — Chart Options Functionality Audit

**Status:** executable runbook. Translates `docs/DHIS2_Superset_Chart_Options_Functionality_Audit.md` (FX-001..FX-036, T01..T35, Phase A-E) into session-sized milestones with objectively verifiable exit commands. Sibling of `19_Session_Execution_Plan.md` (vitalcharts) — the two plans share `martbasev1`, coverage ledger, and governance rules but are otherwise independent.

**Scope non-negotiables (from §8 of the audit):**
- Work in the user's active branch (`martbasev1`).
- No destructive git. No PR without authorization. No rebase/reset.
- Revalidate every finding against current code at session start — the audit's commit SHA (`df814b9fba`) is stale; current HEAD differs.
- Never claim a runtime failure based solely on a missing string.
- A control counts as implemented only when its advertised effect is wired AND verified at the relevant stage. No mapped-only completion.
- Existing working behavior MUST be preserved. P0 correctness > P1 visibility > P2 usability.

**Prior art already landed on `martbasev1` that this plan builds on:**
- Canonical `ChartDataLayout` + `resolveChartLayout()` at `superset-frontend/src/dhis2/chartCapability/resolveChartLayout.ts` (CE-004/007). Every option that touches roles or category/series semantics reads this.
- `applyFacetedTransformPropsGlobally` + `applyPanelFacetsGlobally` (CE-008, including `echarts_radar`).
- `usesVariableAxis` → `layoutFiresVariableAxis` delegation (CE-009, dual snake/camel read).
- S01-S20 acceptance matrix pinned at resolver layer (`acceptanceMatrix.test.ts`).
- `dhis2_region_series` legacy shims retired (contract tests updated).

---

## Governance (apply every session)

1. One milestone per session unless explicitly chained. Each milestone produces one commit (multiple commits allowed when a milestone has sub-exits).
2. Every milestone has an exit command that returns 0. The commit message includes that command's output verbatim.
3. `docs/osx-dec-changes/chart-engine-v2/14_Implementation_Progress.md` is updated in the same commit (new OA ledger table appended).
4. Session start: `git fetch origin martbasev1 && git pull --ff-only origin martbasev1`, then regenerate `coverage/test-results.json`.
5. A milestone blocked by missing infrastructure is marked **BLOCKED** with evidence; a downstream non-blocked milestone proceeds.
6. No milestone is counted done by:
   - A declaration that exists but isn't consumed.
   - A test that imports the symbol without exercising it.
   - A UI control whose change is only visible in the control panel, not in the rendered chart.
7. P0 milestones block P1 of the same capability (e.g. trend-line visibility gating depends on trend-line fit landing first).

---

## Milestone map (47 sessions — 36 audit items + 5 thresholds + 2 inventory + 4 gates)

Legend: **C** = fixes a confirmed source defect; **G** = closes a shared-pipeline gap; **V** = resolves a verification item once implemented. Priority ordering mirrors the audit's P0/P1 labels.

### Phase A — Inventory (foundations, no fixes)

| M | FX | Session goal | Exit command |
|---|---|---|---|
| **OA-01** | — | Generate `coverage/chart-option-coverage.json` from current HEAD. One row per `(viz_type, control_key, stage)` with: declaration path, reader path, buildQuery consumer, transformProps consumer, renderer consumer, feature flag, defaults, aliases, native/shared ownership, status (`WIRED` / `DECLARED_NO_CONSUMER` / `SHARED_ONLY` / `NATIVE_ONLY` / `CONFLICT`). Pure static trace; no runtime. | `node tools/chart-engine-v2/inventory-options.mjs --write` writes the JSON; `node tools/chart-engine-v2/inventory-check.mjs` reports counts matching `grep`-derived denominators. |
| **OA-02** | — | Generate per-chart matrix from OA-01 inventory. Expand §6 of the audit (35 chart families × their applicable controls). Mark every cell `WIRED` / `GAP` / `NA` with path pointer. | `docs/osx-dec-changes/chart-engine-v2/Chart_Options_Chart_By_Chart_Matrix.md` exists; a `coverage/chart-matrix.json` sibling exists; CI script `coverage:chart-matrix` exits 0. |

### Phase B — P0 analytical correctness (FX-001..FX-004, FX-022, FX-026..FX-028, FX-032, FX-034, FX-035, FX-036 C-part)

Each P0 milestone fixes one capability end-to-end: query (if applicable) → shape → render → acceptance test.

| M | FX | Session goal | Acceptance (T##) | Exit command |
|---|---|---|---|---|
| **OA-03** | FX-001 | Trend line — **Linear least squares**. Resolve `dhis2_fx_regression_type='linear'` at the shape stage. Fit each eligible numeric series independently using ordered domain coords. Deterministic derived series ID, legend label `"<metric> — Linear trend"`, dashed style, distinct color, correct axis. Guard: ≥2 distinct finite x; preserve nulls; no extrapolation beyond observed domain. Unsupported chart families must NOT expose the control (positive-capability gate). | T01, T03, T05 | `npx jest src/dhis2/chartEnhancements/regression` passes; Playwright script renders slice 162 + linear trend and asserts 2 bar series + 2 line overlays with pinned fitted values. |
| **OA-04** | FX-001 | Trend line — **Polynomial**. Explicit degree (default 2, max 4). Minimum `degree+1` distinct points. Numerically stable fitting (Vandermonde + QR, not raw matrix inversion). Reject singular fits with diagnostic. | T02 (part), T04 | Polynomial fit matches independent reference calc within 1e-6 for the canonical fixture. |
| **OA-05** | FX-001 | Trend line — **LOESS**. Explicit span (default 0.5, min 0.1, max 1.0). Adequate sample support check (span × n ≥ 3). Singular-fit handling. Document local-regression boundary behavior. | T02 (part) | LOESS fit matches R-style loess output on the paired fixture within tolerance. |
| **OA-06** | FX-001, FX-034 | Trend line — chart-family coverage: horizontal bar, line, area, stacked, mixed, faceted. Independent fit per facet. Horizontal via adapter coordinate swap, NOT by changing authored roles. Log axis policy: fit on linear scale, document. Keep trend distinct from `forecastEnabled` / Prophet. | T05 | Playwright matrix across 6 chart families all render fitted overlays without regressing baseline bars/lines. |
| **OA-07** | FX-002 | Cumulative values — running totals per series/panel after chronological ordering. Prevent double-execution with native rolling. Prevent cumulative-of-cumulative. Reset per facet. | T06, T31 | Fixture A=[10,20,30], B=[3,4,5] → A_cum=[10,30,60], B_cum=[3,7,12] on both regular and faceted render. |
| **OA-08** | FX-003 | Aggregation selector mapped to metric-level aggregation at the query grain. Preserve explicit metrics' aggregation; reject ratio measures with a non-ratio aggregation. Stddev/variance convention documented. | T07 | Unit test on buildQuery: `dhis2_fx_aggregation_type='avg'` with a sum-default metric produces a query with the override aggregation; ratio measure + `'sum'` emits a typed diagnostic. |
| **OA-09** | FX-004 | Completed-only — require authoritative completion metadata on the dataset; never conflate statuses. Hide the control when the dataset lacks the eligibility column. | T08 | Metadata adapter test: dataset without completion column produces visibility=false; dataset with it produces filter on query. |
| **OA-10** | FX-022 | Sort direction + series limit executed at the correct stage (query for backend-pageable, post-query for client). Top N / measure criteria wired. Deterministic tie policy. Dashboard filters and exports use identical scope. | T11 | Snapshot test: top-5 by descending metric A produces exactly 5 series, same order in csv export. |
| **OA-11** | FX-026 | Global movement of `x_axis` / `stack` / `pivot` controls MUST preserve plugin-local defaults, validation, visibility, dependencies, overrides. Audit `applyGlobally.ts` lines 365-401. | — | `npx jest src/dhis2/chartEnhancements/applyGlobally.test.ts` passes with new tests that assert plugin-local override survival for Timeseries, Pivot, Table. |
| **OA-12** | FX-027 | Audit raw vs camelized form_data across chart runtime. Enumerate every place the shared transform reads `formData` vs `rawFormData`. Produce a diff doc. Fix any site that silently drops a snake_case key. | — | `npx jest src/dhis2/chartCapability` + a new `camelKeySurvival.test.ts` passes for the full 56-key set. |
| **OA-13** | FX-028 | `renderTrigger` audit — every control's declared trigger value matches its actual effect stage (query vs shape vs presentation). Mis-declared triggers forced to the correct bucket. | T29 | New `renderTrigger.test.ts` iterates every registered control and asserts: query-affecting → `renderTrigger=false`; render-only → `renderTrigger=true`. |
| **OA-14** | FX-032 | Non-ECharts, legacy and custom renderers — verify every chart family's option consumer independently. For Table, AG-Grid, Pivot, Summary, StockStatus, CohortCascade, Big Number family, Gauge, Bullet, Maps, DeckGL: inspect each `transformProps` and record which shared keys it actually reads. | — | `coverage/non-echarts-consumers.json` lists every non-ECharts renderer with its actual consumption map, auto-generated from source scan. |
| **OA-15** | FX-034 | Native forecasting, annotations, time comparison, rolling windows, contribution, regression — document ordering, distinct derived-series metadata (`derivedSeriesKind: 'forecast' \| 'rolling' \| 'regression' \| 'contribution'`). Prevent same-name collisions in legend. | T35 | Feature-interaction fixtures render without legend-name collisions; each derived series has a stable `derivedSeriesKind` on its ECharts series config. |
| **OA-16** | FX-035 | Unknown viz_type must fail CLOSED on optional controls, not get empty flag object that admits everything. Positive capability declarations for the base registry types. | T33 | Registry test: a registered unknown viz_type receives an empty positive-capability set, blocking all optional shared sections. |
| **OA-17** | FX-036 | Algorithm-specific outlier defaults: IQR=1.5, Z-score=3, MAD=3.5 (constants recorded with provenance). `None` clears markers. Each algorithm tested independently. | T23 | Fixture 30-row dataset flags: IQR flags expected 2 outliers; Z-score flags expected 1; MAD flags expected 3. |

### Phase C — P1 presentation correctness (FX-005..FX-021, FX-023..FX-025, FX-029..FX-033, FX-036 remainder)

| M | FX | Session goal | Acceptance | Exit command |
|---|---|---|---|---|
| **OA-18** | FX-005 | Skip rounding — display-precision policy, NOT query value mutation. Scope: labels, tooltips, exports. | T09 | Display test: `skipRounding=true` + value 1.234567 → "1.234567" in tooltip; CSV export = "1.234567"; underlying datum unchanged. |
| **OA-19** | FX-006, FX-008 | Replace broad negative capability gating with positive `supportsRegression`, `supportsCumulative`, `supportsLimits`, `supportsNumericAxis`, `supportsCompletionFilter`. Every registered viz_type declares its positive set. | T33 | Capability registry test: filter plugin → all analytical caps false; table → supportsLimits=true, supportsRegression=false; map → supportsCompletionFilter=true, supportsNumericAxis=false. |
| **OA-20** | FX-007 | Axes section gated by `supportsCartesianAxes` positive capability, not by hardcoded family list. | T12 | Registry test: pivot/map/summary/big_number → axes section absent; timeseries/scatter/mixed → axes section present. |
| **OA-21** | FX-009 | Axis range: min, max, steps, decimals, title, domain title — map to native ECharts axis options with explicit precedence (authored shared > native authored > plugin default). | T12 | Fixture: shared min=0 + native min=10 → shared wins; shared unset + native min=10 → native preserved. |
| **OA-22** | FX-010 | Secondary axis + per-series axis/type overrides execute. Stable series IDs. Valid type guard (bar/line/area only). | T15 | Per-series fixture: series A→left axis bar, B→right axis line; survives save/reload. |
| **OA-23** | FX-011 | Normalize `target_line_value` / `base_line_value` into the unified `referenceLines` model. One line renderer, correct axis per line, no duplicate append on repeated enhancement. | T14 | Fixture: target=90, base=0, dual axis → markLines on correct axes, labels correct, idempotent across 3 re-renders. |
| **OA-24** | FX-012 | Log axis — route to actual logical value-axis (horizontal bar → xAxis; vertical → yAxis; mixed temporal → per-axis). Positive-domain validation with diagnostic. | T13 | Horizontal bar + log → xAxis.type='log'; non-positive data → diagnostic. |
| **OA-25** | FX-013 | Data labels tri-state: `unset` (plugin decides), `off` (explicit disable), `value` / `percent` / `both` (explicit enable). No early-return that leaves later defaulting to re-enable. | T16 | Fixture 3 variants: unset → native default; off → `label.show=false` on every series; value → correct text. |
| **OA-26** | FX-014 | Percentage label denominator computed by chart semantics (pie slice / stacked total / overall sum). Replace generic `{d}%`. | T16 | Pie percent: correct slice /total. Stacked bar percent: slice / stack total. |
| **OA-27** | FX-015 | Reference lines attached to the correct axis per line (not first-series only). Multi-axis / multi-panel support. No duplicate append across re-renders. | T14 | Fixture dual axis + 2 reference lines + 3 re-renders → each line appears exactly once on its declared axis. |
| **OA-28** | FX-016 | Responsive legend: `off` / `on` / `auto` tri-state. Preserve explicit native `legend.type`. `auto` picks scroll for >N series. | T17 | Three variants at narrow + wide viewport; native `legend.type='plain'` survives. |
| **OA-29** | FX-017 | Axis-label density defaults honor authored settings. Don't blindly reset `axisLabel.interval=0` or disable `hideOverlap` when the plugin authored them. | T17 | Fixture: authored `axisLabel.interval='auto'` survives shared enhancement. |
| **OA-30** | FX-018 | Nested compound-series grouping — stable identity through verbose label rewrite. Duplicate-label dedup. Legend toggle, cross-filter, export verified. | T19 | Fixture with duplicate labels: unique series IDs; legend toggles the right series; export rows match legend. |
| **OA-31** | FX-019 | Per-metric colors + per-metric formatters wired into ECharts series color + tooltip/label formatter. Stable metric identity across reorder. | T18 | Fixture: 3 metrics with colors #111/#222/#333; reorder metric list; colors stick to metric identity, not position. |
| **OA-32** | FX-020, FX-021 | Palette + font + bar spacing (column gap) applied to native options. Legend display strategy / style wired (categorical vs value legend). No duplicate legends. | T18, T17 | Palette fixture renders with authored colors; font-size scale applied; `legendDisplayStrategy='value'` produces a value legend, not a categorical one. |
| **OA-33** | FX-023 | Pivot shared keys wired to native pivot renderer: hide empty, totals, subtotals, hierarchy, density, headers, separators. Via native alias map, not duplicate controls. | T20, T21, T22 | Pivot fixture: hide_empty_rows=true removes only genuinely empty rows; show_row_totals=true adds totals row; density=compact applies to DOM. |
| **OA-34** | FX-024 | Outlier UI already in OA-17 at the algorithm level. This milestone wires algorithm selection in the shared pipeline so the picked algorithm actually runs end-to-end. | T23 | E2E: outlier=IQR + threshold=2 on fixture 100-row dataset flags correct rows with ECharts markPoint. |
| **OA-35** | FX-025 | Options composer dedupe — exactly one owner per key. Series tab no longer repeats advanced metric editor; Style tab no longer repeats title/density. | — | Composer snapshot: for each registered viz_type, no shared key appears in more than one section. |
| **OA-36** | FX-029 | Faceting applies enhancements per-panel, not just outer chart. Each panel gets its own trend line, cumulative series, reference lines. | T05 (facet subset) | Faceted fixture: trend line fits per facet; reference line appears on every facet. |
| **OA-37** | FX-030 | Precedence doc: shared vs native labels/formats/colors/title/legend/null/density. Produce `Chart_Options_Precedence.md` with the authoritative resolution order. Code enforces the doc via a single `resolveStyle(spec, native, authored, dashboard)` helper. | — | `resolveStyle` unit tests cover all 12 (shared × native × authored × dashboard) combinations. |
| **OA-38** | FX-031 | Interaction/export declarations — verify every host hook exists: tooltip, cross-filter, drill, zoom, export menu. Authorization enforced. | T32 | Cross-filter fixture triggers the correct dashboard filter; export menu lists only permitted formats. |
| **OA-39** | FX-033 | Lifecycle test — repeated edits, reset, saved reload, dashboard resize, cache, chart switching leave no stale options. | T30, T31 | Playwright: 5× cycle edit → reset → reload → switch viz → switch back; chart option snapshot matches baseline each time. |

### Phase C.1 — Thresholds (new capability, cross-family)

Thresholds are value cutoffs that drive color/state/annotation on applicable charts. Not in the original FX-001..FX-036 audit; added here as a first-class capability with its own positive-capability declaration (`supportsThresholds`). OA-19 adds the capability to the registry; the milestones below implement it per-family.

**Data model** (lands in OA-43, reused by every renderer):
```ts
type Threshold = {
  id: string;                    // stable; survives reorder
  value: number;                 // inclusive lower bound of the band it opens
  operator: '>=' | '>' | '=';    // default '>='
  label?: string;                // shown on legend / annotations
  color: string;                 // band color
  showLine?: boolean;            // render reference line at `value` (Cartesian only)
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  derivedKind: 'threshold';      // for OA-15 FX-034 collision prevention
};
type ThresholdSpec = {
  mode: 'off' | 'bands' | 'line_only' | 'point_coloring';
  direction: 'higher_is_better' | 'lower_is_better' | 'neutral';
  thresholds: Threshold[];       // sorted by value ascending at resolve time
  fallbackColor?: string;        // for values below the lowest threshold
};
```

Form keys: `dhis2_fx_threshold_mode`, `dhis2_fx_threshold_direction`, `dhis2_fx_thresholds` (JSON-serialized `Threshold[]`), `dhis2_fx_threshold_fallback_color`. All honor the dual snake/camel read via `resolveChartLayout`-style helper.

**Applicability by family** (positive capability `supportsThresholds` + sub-flags):

| Family | Mode support | How thresholds render |
|---|---|---|
| Big Number / Big Number Total / Comparison KPI / pop_kpi / Summary | `point_coloring` | Number color band based on current value's threshold |
| Gauge / Bullet / marquee_kpi | `bands` | Colored segments on the gauge/bullet axis |
| Timeseries Bar/Line/Area, Mixed, Waterfall, Scatter | `bands`, `line_only`, `point_coloring` | Horizontal reference lines at threshold values; optional datum coloring by band |
| Pie / Funnel / Rose | `point_coloring` | Slice color by band; incompatible with explicit `per_metric_colors` (explicit color wins — OA-37 precedence) |
| Heatmap / Calendar Heatmap | `bands` | Discrete color scale derived from thresholds (overrides continuous scale when mode=bands) |
| Treemap / Sunburst / Partition | `point_coloring` | Leaf color by band |
| Radar | `line_only`, `bands` | Concentric ring at threshold value; band fill between rings |
| Table / AG-Grid / Pivot | `point_coloring` | Conditional cell background per value column; respects authored column formatters (OA-37 precedence) |
| Age-Sex Pyramid, Stock Status, Cohort Cascade, Ranked Variance | `point_coloring` | Bar/segment color by band |
| Box Plot, Histogram, Violin | `line_only` | Reference line at threshold value, labeled |
| Control Chart | **excluded** | Control-limit lines use the chart's own statistics; thresholds would conflict. Explicit `supportsThresholds=false`. |
| Maps (all) | `point_coloring` | Choropleth / bubble color per band; overrides continuous color scale when mode=bands. OA-45 covers DHIS2Map + Country/World Map; deck.gl layers deferred to vitalcharts WP08. |
| Gantt, Sankey, Graph, Tree, Chord, Word Cloud, Handlebars, Small Multiples, DeckGL | **excluded or deferred** | Not natural threshold consumers; `supportsThresholds=false` in registry. |
| Dashboard filter plugins | **excluded** | Always `supportsThresholds=false` — no analytical rendering. |

| M | Session goal | Acceptance | Exit command |
|---|---|---|---|
| **OA-43** | Threshold data model + shared authoring UI. `dhis2_fx_thresholds` control (grid editor: value, label, color, showLine). Validation: strictly ascending values, distinct IDs, color-string validity. Positive capability `supportsThresholds` declared in the registry (OA-19 adds the slot; this milestone populates the per-family value). Resolver returns a normalized `ThresholdSpec` from raw form_data with dual snake/camel reads. Zero rendering work — just authoring + schema. | — | `npx jest src/dhis2/chartEnhancements/thresholds` passes with: parse/serialize round-trip, invalid-value rejection, sort stability, capability registry assertion for 35 families. |
| **OA-44** | **KPI + Gauge + Bullet renderers**. Point-coloring on Big Number family; segmented bands on Gauge / Bullet / marquee_kpi. Threshold bands take precedence over `per_metric_colors` only for non-metric-identity surfaces (the number color, not the metric legend). | T27 (KPI subset) | Playwright: Big Number fixture value=75 with thresholds [{v:60,c:yellow},{v:80,c:red}] renders yellow number; value=85 renders red. Gauge fixture renders 3 colored segments. |
| **OA-45** | **Cartesian + composition renderers**. Bar / Line / Area / Mixed / Waterfall / Scatter: reference lines at threshold values (reuse OA-23 unified reference-line model, flag source as `derivedKind='threshold'` for OA-15 collision prevention) + optional point coloring. Pie / Funnel / Rose / Treemap / Sunburst: slice/leaf coloring by band. Heatmap: band mode overrides continuous scale. Maps: choropleth/bubble color per band. | T14 (extend), T24, T26 (threshold subset) | Playwright matrix: 1 fixture × 8 Cartesian/composition families + 1 heatmap + 1 map all render thresholds without regressing baseline. |
| **OA-46** | **Table / Pivot cell formatting**. Conditional cell background per value column. Respects authored column formatters — threshold color is BACKGROUND only; `per_metric_formatters` still controls the cell TEXT (OA-37 precedence). Honor `mode=off` and `direction` (for diverging / higher-is-better displays). | T20 (extend), T28 | Pivot fixture: 3×3 numeric cells with thresholds [{v:50,c:#fee},{v:80,c:#fcc}] renders correct background per cell; text format unchanged. |
| **OA-47** | **Threshold lifecycle + interactions**. Save/reload preserves threshold IDs. Dashboard filters respect threshold-colored data (cross-filter still works). Export (CSV/PNG) carries thresholds visually (PNG) but not as synthetic columns (CSV). Removing all thresholds reverts to baseline color. | T30, T31, T32 (threshold subset) | Playwright: save with 3 thresholds, reload, assert all 3 IDs survive; cross-filter click still filters; CSV export has no `__threshold__` column. |

Add rows to `coverage/chart-option-coverage.json` (OA-01) for the four new form keys. The coverage regression test (OA-41) must count thresholds as a top-level capability with its own implementation / runtime percentages.

### Phase D — Evidence & completion gates

| M | Session goal | Exit |
|---|---|---|
| **OA-40** | Full T01-T35 regression on `martbasev1`. Playwright, each test runs once, result captured under `coverage/evidence/OA-40/`. | 35 test outputs recorded; no silent skips; no synthetic pass. |
| **OA-41** | Publish three separate percentages: inventory coverage, implementation coverage, runtime coverage. Append to `14_Implementation_Progress.md`. | Report file dated; denominators documented. |
| **OA-42** | Final `Chart_Options_Change_Log.md` listing every FX item's resolution, evidence, and commit SHA. | Change log exists; cross-references the OA ledger. |

---

## Dependency graph

```
                              ┌─── OA-11 (FX-026)
OA-01 (inventory) → OA-02 (matrix) ┼─── OA-12 (FX-027) ──┐
                                   ├─── OA-13 (FX-028)   │
                                   ├─── OA-14 (FX-032)   ├── OA-15 (FX-034) → OA-16 (FX-035)
                                   ├─── OA-19 (FX-006)   │
                                   └─── OA-20 (FX-007)   │
                                                         │
                                                         ├── OA-03 (FX-001 linear) → OA-04 (poly) → OA-05 (LOESS) → OA-06 (families)
                                                         ├── OA-07 (FX-002)
                                                         ├── OA-08 (FX-003)
                                                         ├── OA-09 (FX-004)
                                                         ├── OA-10 (FX-022)
                                                         ├── OA-17 (FX-036)
                                                         │
                                                         └── P1 phase (OA-18..OA-39), roughly parallel-safe within capability family

OA-03..OA-39 → OA-40 (T01-T35 regression) → OA-41 (coverage %) → OA-42 (change log)

Thresholds branch (depends on OA-01 + OA-02 + OA-19 capability slot):
  OA-19 → OA-43 (model + authoring) → OA-44 (KPI/Gauge/Bullet)
                                    → OA-45 (Cartesian + composition + maps + heatmap)
                                    → OA-46 (Table/Pivot)
                                    → OA-47 (lifecycle) → OA-40 (gate)
```

## Interaction with vitalcharts plan

This audit targets the LEGACY engine. Fixes land in `src/dhis2/chartEnhancements/`, `plugins/plugin-chart-echarts/`, and the per-plugin `transformProps`. They do NOT touch `src/vitalcharts/`.

Where a capability is cheap to port, the OA milestone's commit MAY add a mirror in `src/vitalcharts/` behind the `VITALCHARTS_ENABLED` flag, but only when:
- The vitalcharts package skeleton (M04) is landed, AND
- The port adds < 100 LOC, AND
- The flag-off behavior is proven unchanged.

Otherwise the vitalcharts plan picks up the capability in its own milestone.

## Next session entry point

**OA-01**: inventory generation. Prereq: current HEAD on `martbasev1` with vitalcharts runbook already landed.

Starter tool to write: `tools/chart-engine-v2/inventory-options.mjs`. It should:
1. `rg`-scan `superset-frontend/src` + `superset-frontend/plugins` for every `dhis2_fx_*` and shared-control name.
2. For each key, classify every hit as: `declaration` (controls.ts / sections/), `reader` (readers.ts), `query consumer` (buildQuery.ts), `shape consumer` (post-processing operator), `render consumer` (transformProps.ts, applyToECharts.ts), `test` (test files to exclude from consumer counts).
3. Emit one row per `(viz_type, control_key, stage)`.
4. Fail-closed: a control with a declaration but no consumer in any stage is `DECLARED_NO_CONSUMER`.

The exit command is:
```
node tools/chart-engine-v2/inventory-options.mjs --write && \
test -s coverage/chart-option-coverage.json && \
node tools/chart-engine-v2/inventory-check.mjs
```
