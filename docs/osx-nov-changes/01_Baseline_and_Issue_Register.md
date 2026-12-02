# Issue register — G01–G27 (and newly discovered)

**Baseline commit:** `9a3df22ca14b0780f897ae7dff9de150d04ab179` (upstream)
**Current head:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3` (`socaya/martbasev1`)
**Reviewed:** 2026-12-01

The companion file [`chart-audit-status.md`](chart-audit-status.md) carries the
author's own one-line status per finding. This file is the long-form register
required by the directive. Each record is written in current-head terms.

Legend — **Fixed**: implemented and covered by tests. **Partial**: implemented
with documented residual scope. **Open**: not implemented in this execution.

---

## G01 — Compare regions scope with multiple metrics — **Fixed**

- **Priority:** P0
- **Baseline evidence:** [`shared.ts` (audit commit)](https://github.com/HISP-Uganda/dhis2-superset/blob/9a3df22ca14b0780f897ae7dff9de150d04ab179/superset-frontend/src/explore/components/controls/DHIS2ColumnFilterControl/shared.ts#L96-L231)
- **Current head evidence:**
  - `superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/buildQuery.ts:50-51` — `dhis2RegionSeriesGroupby(formData, formData.groupby)` runs regardless of metric count.
  - `superset-frontend/src/explore/components/controls/DHIS2ColumnFilterControl/shared.ts:144-149` — `dhis2RegionSeriesClause()` emits `{ col, op: 'IN', val }` unconditionally.
  - `superset-frontend/src/explore/components/controls/DHIS2ColumnFilterControl/shared.test.ts:187-199` — "retains region scope and series when multiple metrics are selected".
- **Root cause (baseline):** `metrics.length > 1` guard dropped region groupby *and* region filter.
- **Resolution on this branch:** guard removed, scope preserved for all metric counts; tests enforce it.
- **Residual risk:** metric × region × series expansion budget is not yet declared per chart (G14 territory).

## G02 — Monthly-only filter widening — **Fixed**

- **Priority:** P0
- **Current head evidence:**
  - `superset-frontend/src/explore/components/controls/DHIS2ColumnFilterControl/shared.ts:158-168` — `NO_MONTHLY_PERIOD` sentinel is emitted only when `raw?.monthlyPeriodsOnly && raw.periodColumn` and the monthly list is empty; it never touches other filters.
  - `shared.test.ts:44-61` and `shared.test.ts:63-80` — unit tests for monthly-only + district and annual-only interactions.
- **Residual risk:** Weekly/quarterly handling still inherits the generic case — covered by G12.

## G03 — Mixed Chart A/B scope — **Fixed**

- **Priority:** P0
- **Current head evidence:**
  - `superset-frontend/plugins/plugin-chart-echarts/src/MixedTimeseries/buildQuery.ts:59-85` — single extraction of `dhis2Filters` and `monthlyPeriodsFilters`, both query branches concatenate them identically.
  - `plugin-chart-echarts/test/MixedTimeseries/buildQuery.test.ts:88-196` — both queries produce the same base filter list.

## G04 — Dedicated DHIS2 Bar and Pie — **Fixed (native)**

- **Priority:** P1
- **Current head evidence:**
  - `superset-frontend/src/visualizations/presets/MainPreset.js:210-211` — `new DHIS2ChartPlugin('bar').configure({ key: 'dhis2_bar' })` and the pie counterpart registered.
  - Full implementation: `superset-frontend/src/visualizations/DHIS2Charts/` (DHIS2Chart.tsx, buildQuery.ts, transformProps.ts, roles.ts, controlPanel.ts, layout.test.ts, plotData.ts).
- **Residual risk:** generic `echarts_timeseries_bar` and `pie` keep their existing controls for saved-chart compatibility; this is intentional.

## G05 — Chart capability resolver (cross-gallery) — **Partial**

- **Priority:** P1
- **Status on this branch:** The capability model exists *inside* `DHIS2Charts/roles.ts` (`isDimensionOption`, mode gating, variable-applicability filtering), so native Bar and Pie validate physical category assignments and filters. There is no shared resolver consumed by the existing generic gallery.
- **Remaining work:** promote the DHIS2Charts role model into a shared package with per-plugin registration and rollout.

## G06 — Category identity by UID / kind / instance — **Fixed (manifest v8)**

- **Priority:** P0
- **Current head evidence:** `superset/dhis2/analytical_serving.py:966-970` builds the identity tuple `(source_kind, normalized_instance_id, category_id | dimension_key | sanitized_label)`.
- **Residual risk:** persisted cross-instance explicit mappings and alias stability across renames are listed as open in `chart-audit-status.md`.

## G07 — Aggregation policy per metric — **Partial**

- **Priority:** P0
- **Current head evidence:** `analytical_serving.py:1710-1720` distinguishes indicator `NONE` from non-indicator `SUM` via `dhis2_is_indicator` and `dhis2_aggregation_type`. Native Bar and Pie reject an identifiable `SUM` on a non-additive data element or indicator.
- **Remaining work:** authoritative weighted indicator rollups and consistent SQL policies across ClickHouse, DuckDB and PostgreSQL.

## G08 — Total vs disaggregated plans — **Partial**

- **Priority:** P0
- **Current head evidence:** Native DHIS2 Pie rejects known totals mixed with their own category-option components and duplicate slice observations (`DHIS2Charts/roles.ts`, `plotData.ts`).
- **Remaining work:** reconciliation of raw total + component observations in both ClickHouse and non-ClickHouse serving paths.

## G09 — Fact grain explicit in query — **Partial**

- **Priority:** P0
- **Current head evidence:** region/monthly scopes are explicit and filters survive role moves. No `factGrain`/`effectiveGrain` first-class representation.
- **Remaining work:** mixed-grain national + facility + period hierarchy verification on live serving data.

## G10 — Multi-metric Pie — **Fixed (native)**

- **Priority:** P1
- **Current head evidence:** `DHIS2Charts/roles.ts:95-114` `pieLayout()` supports Auto mode, panel pies and component sets; `plotData.ts` emits one point per measure.
- **Residual risk:** author-confirmed relationships are per-chart; no shared semantic metadata store (G20 open item).

## G11 — Grouping candidates exclude numeric measures — **Fixed (native)**

- `superset-frontend/src/visualizations/DHIS2Charts/roles.ts:137-149` — `isDimensionOption()` rejects numeric columns tagged with `dhis2_variable_id`.
- **Remaining work:** apply equivalent filter in the generic pickers.

## G12 — Relative period / option discovery — **Partial**

- Table and Pivot share relative-period expansion via `dhis2ColumnFilterClauses`. Option discovery normalization across the full gallery is open.

## G13 — Versioned persisted layout — **Partial**

- Native DHIS2 Bar and Pie persist roles. No universal `layoutVersion` schema key across all plugins.

## G14 — Effective-selection summary — **Partial**

- Native charts render explicit validation banners when requested assignments cannot be plotted; CSV reflects effective marks and share (`DHIS2Charts/plotData.ts`). A shared cross-plugin report is open.

## G15 — Small Multiples first-series / null-to-zero — **Partial**

- `SmallMultiplesViz.tsx:389-397` distinguishes `hasData` from `value ?? 0`; mini-map metric picker exists. Panel-mode row/column facets are open.

## G16 — Map single-metric and no COUNT(*) fallback — **Open**

- `superset-frontend/src/visualizations/DHIS2Map/buildQuery.ts:402-412` and `UGMaps/buildQuery.ts:408-418` still inject `COUNT(*) AS __count` when no metric is selected to avoid a backend 500. Replacing this with an explicit validation state is a renderer-level task scheduled next.

## G17 — Specialized chart cardinality declarations — **Partial**

- Fixed charts: Stock Status (G22/G24), Ranked Variance (G23), Cohort Cascade (G21).
- Open: Big Number / Summary / Marquee / Comparison KPI declared limits documented in `02_Chart_Capability_Matrix.md`.

## G18 — Table / Pivot ordering and truncation disclosure — **Partial**

- `plugin-chart-pivot-table/src/plugin/buildQuery.ts:64` defaults to `metrics[0]` for orderBy; disclosure UI remains to be surfaced.

## G19 — Selected variables as X axis — **Fixed (native)**

- `DHIS2Charts/roles.ts:58` — `selectedVariables = dhis2_category_mode !== 'dimension'`. Swap between X and Series preserves metrics and filters.

## G20 — Pie Auto composition — **Partial**

- Native Pie supports one author-confirmed component set per slice configuration. Automatic multi-set discovery requires authoritative semantic metadata.

## G21 — Cohort Cascade split-dimension — **Fixed**

- `CohortCascade/transformProps.ts:52-86` iterates all data rows; no last-row shortcut.

## G22 — Age-Sex Pyramid / Stock Status / Violin named fields — **Fixed**

- All three forward their custom columns through `buildDhis2ChartQuery` (`AgeSexPyramid/buildQuery.ts:25`, `StockStatus/buildQuery.ts:25`, `ViolinDistribution/buildQuery.ts:25`).

## G23 — Ranked Variance entity grouping — **Fixed**

- `RankedVariance/buildQuery.ts:31` — `dimensions(fd.entity_grouping)` included in `columns` with `Set` dedup against `entity_column`.

## G24 — Stock Status missing vs zero — **Fixed**

- `StockStatus/transformProps.ts:69-72` — `mos` is `null` when SOH is null or AMC is zero/undefined, so missing readings remain *unknown*, true zero stock remains *stockout*.

## G25 — Role-aware chart switching — **Partial**

- Native DHIS2 Bar and Pie share a common role model and preserve selections across switches between the two. Cross-gallery `getStandardizedControls`-based preservation is open.

## G26 — Cartodiagram / Gantt / Vital Maps auxiliary-field grain — **Fixed**

- Gantt already dedupes via `Set` (`Gantt/buildQuery.ts:42-51`).
- Vital Maps dedupes with `filter(...indexOf)`.
- **This pass:** `plugin-chart-cartodiagram/src/plugin/buildQuery.ts` now filters user-selected `geom`-column duplicates (both string and `{column_name}` object forms) before `unshift(geometryColumn)`. New tests at `plugin-chart-cartodiagram/test/plugin/buildQuery.test.ts` cover both forms.

## G27 — Dashboard cross-tab row-ID collision — **Fixed**

- `superset-frontend/src/dashboard/util/gridstackConverter.ts:174-203` — `usedRowIds` Set + `ROW-gs-{gridId}-{rowIdx}-{suffix}` allocator + `while(layout[rowId] || usedRowIds.has(rowId))` collision check.
- Companion diagnostic described in `05_Dashboard_Integrity_and_Recovery.md`.

---

## Newly discovered

### G28 — DHIS2 Map / UG Maps lack validation UI for missing metric (follow-up to G16) — **Fixed**

- **Priority:** P2
- **Current head evidence:**
  - `superset-frontend/src/dhis2/chartCapability/mapBanner.ts` — `MAP_METRIC_FALLBACK_KEY`, `emitMapFallbackFlag`, `readMapFallbackState`.
  - `superset-frontend/src/visualizations/DHIS2Map/buildQuery.ts` — flags missing / unresolved metric at both the minimal-fallback (line ~149) and main-fallback (line ~402) paths.
  - `superset-frontend/src/visualizations/UGMaps/buildQuery.ts` — symmetric wiring.
  - `superset-frontend/src/visualizations/DHIS2Map/DHIS2MapWithBanner.tsx` + `UGMaps/UGMapsWithBanner.tsx` — render the shared `ValidationBanner` above the map.
  - `transformProps` (both) — exposes `metricFallbackState` to the wrapper.

## New paths added in the latest execution window

- `superset-frontend/src/dhis2/chartCapability/` — shared capability /
  layout / summary / grain / eligibility / period / option discovery /
  component set / switch-chart / map banner / truncation.
  - `types.ts`, `registry.ts`, `layout.ts`, `summary.ts`, `grain.ts`,
    `eligibility.ts`, `period.ts`, `optionDiscovery.ts`,
    `componentSet.ts`, `switchChart.ts`, `mapBanner.ts`, `truncation.ts`,
    `index.ts`, `chartCapability.test.ts`.
- `superset-frontend/src/dhis2/components/ValidationBanner.tsx` —
  shared soft banner component.
- `superset/dhis2/aggregation_policy.py` — `AggregationPolicy` +
  `detect_total_component_overlap`.
- `tests/dhis2/aggregation_policy_test.py` — pytest coverage.
