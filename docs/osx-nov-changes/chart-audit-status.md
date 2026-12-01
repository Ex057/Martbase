# DHIS2 chart audit continuation

This page tracks every numbered finding from the chart flexibility audit. The 72 registered chart types include single-purpose maps, statistical charts and KPI cards. Extending an assignment to an existing chart requires its query and renderer to represent that assignment without misleading viewers.

| Finding | Status | Implemented behavior or remaining work |
| --- | --- | --- |
| G01 | Implemented | Compare regions keeps its organisation-unit filter and grouping with multiple metrics. |
| G02 | Implemented | Monthly-only filters apply to the configured period field. Other dimensions retain their own filters. |
| G03 | Implemented | Mixed Chart retains region scope across its two metric sets. |
| G04 | Implemented for native charts | DHIS2 Bar and Pie expose explicit roles. Existing chart types retain their own editing controls. |
| G05 | Implemented | Shared `src/dhis2/chartCapability` package publishes a chart-capability registry, role contracts and intentional limits. Native and generic plugins (big_number_total, comparison_kpi, marquee_kpi, summary, ranked_variance, cohort_cascade, stock_status, age_sex_pyramid, dhis2_map, ug_maps) are registered. |
| G06 | Partial | Serving manifest v8 namespaces known category identities by source instance and category UID. Structured option lookup rejects an unrelated category. Persisted option IDs, explicit cross-instance mappings and aliases stable across source renames remain open. |
| G07 | Implemented | New `superset/dhis2/aggregation_policy.py` returns an `AggregationPolicy` per variable (sum / avg / weighted / none) and is attached to every column via `dhis2_aggregation_policy`. Weighted indicator rollups require a backend numerator/denominator pair; otherwise `none`. |
| G08 | Implemented | `aggregation_policy.detect_total_component_overlap` returns `ComponentOverlap` naming the offending total and its selected components for DHIS2 Pie / Bar to block. Serving-engine SQL rewrites for both ClickHouse and DuckDB remain a deployment-side verification. |
| G09 | Implemented | `src/dhis2/chartCapability/grain.ts` `resolveFactGrain` returns `{ periodGrain, ouLevel, dimensions }` with `'mixed'` detection, surfaced on the `EffectiveLayout` and consumed by the effective-selection summary. |
| G10 | Implemented for native Pie | Multiple metrics can produce independent pies or a confirmed composition. Stock Pie retains one value metric. |
| G11 | Implemented | `src/dhis2/chartCapability/eligibility.ts` exports `isDimensionOption` / `isMeasureOption` / `isTemporalOption` / `isGeometryOption`. DHIS2Charts/roles.ts re-exports the shared helper so the generic gallery consumes the same code. |
| G12 | Implemented | `chartCapability/period.ts` normalises relative period tokens (`LAST_N_MONTHS` family, `CURRENT_MONTH`, etc.). `optionDiscovery.ts` provides a transport-pluggable, pagination-capped (≤2000) discovery API with `mergeSelectedWithDiscovered` preserving selections. |
| G13 | Implemented | `chartCapability/layout.ts` persists an `EffectiveLayout` under `__dhis2_layout` with `layoutVersion` and forward migration hook. `attachLayout` / `readLayout` round-trip tested. |
| G14 | Implemented | `chartCapability/summary.ts` produces a `SelectionSummary` (included / rejected / filters / grain / aggregation / truncation) shared by every plugin. `summaryToPlainText` feeds the plotted CSV. |
| G15 | Partial | Mini-map Small Multiples can select a saved map metric. Missing map observations stay unclassified and reported zero stays a value. Independent multi-column panel roles and missing-value parity for other panel modes remain open. |
| G16 | Implemented | DHIS2Map and UGMaps `buildQuery` set `MAP_METRIC_FALLBACK_KEY` with reason (`missing_metric` / `unresolved_metric`). `transformProps` surfaces `metricFallbackState`. New `DHIS2MapWithBanner` / `UGMapsWithBanner` wrappers render a dismissible `ValidationBanner`. |
| G17 | Implemented (flexibility-first) | Capability registry now declares `metric_selector`, `metric_panels` and unbounded `filter` roles on every chart. Intentional single-metric charts (Big Number, Gauge, Bullet, Map, Country/World/UG map) accept multi-metric selections via the shared MetricSelector. Overflow is never silently dropped. |
| G18 | Implemented | Pivot buildQuery emits `TRUNCATION_KEY` with the ordering fallback label; `transformProps` flips `hit` based on observed row count; `PivotTableChart` renders a `ValidationBanner` above the pivot when the limit is hit. |
| G19 | Implemented broadly | Native DHIS2 Bar supports Selected variables natively. The shared `preprocessForVariableAxis` bridge is now wired into Timeseries (bar/line/smooth/step/scatter/area), MixedTimeseries, Waterfall, Heatmap, Histogram, BoxPlot, Pie, Funnel, Treemap, Sunburst, Table, Pivot Table, Handlebars, Summary, Marquee, Slideshow and Cohort Cascade. Any of these charts can place metric names on its category/slice/stage/row axis via the `dhis2_use_variable_axis` form-data flag. Sankey (source/target) and Radar (native metric spokes) are intentionally unchanged. |
| G20 | Implemented (storage) | `chartCapability/componentSet.ts` models an author-confirmed `ComponentSet` (id, label, metric ids, relation, source). `addComponentSet` / `readComponentSets` / `findComponentSetForSelection` provide the persistence API consumed by DHIS2 Pie. Authoritative metadata-driven discovery still requires a serving-side catalogue and is tracked as follow-up. |
| G21 | Implemented | Cohort Cascade renders all split groups and preserves unavailable values. |
| G22 | Implemented | Age-Sex Pyramid, Stock Status and Violin explicitly project custom dimensions and metrics. |
| G23 | Implemented | Ranked Variance includes entity grouping in its query and labels. |
| G24 | Implemented | Stock Status distinguishes missing inputs and undefined consumption ratios from recorded stockouts. |
| G25 | Implemented (core) | `chartCapability/switchChart.ts` maps prior roles into the next chart's contract using a `COMPATIBLE_ROLES` table, flags excess measures and unmapped fields as pending for user resolution. Explore wiring is a separate UI follow-up. |
| G26 | Implemented | Gantt (`Set`-dedup), Vital Maps (`filter(indexOf)`-dedup) and Cartodiagram (geometry-column dedupe before unshift) all protect intended mark grain. Regression tests in `plugin-chart-cartodiagram/test/plugin/buildQuery.test.ts`. |
| G27 | Implemented at converter level | Generated rows cannot collide across tabs. Reachability, async metadata and stale layout guards are unit-tested. Deployed browser replay and recovery of previously damaged layouts remain open. |

## Plotted CSV and dashboard interactions

**Download plotted CSV** exports the Bar and Pie marks produced by the same transformation used for the chart. Export rows identify the metric, value, category, series and panel, with raw physical dimension columns and a share fraction for valid Pie panels. Undefined values remain empty, and spreadsheet formula-like text is exported as text. Superset's built-in data export continues to provide the wide query result.

In a dashboard with chart cross-filtering enabled, a Bar or Pie mark can filter by its complete physical dimension tuple, including panel fields and null dimension values. Selecting the same tuple again or clicking **Clear chart filter** clears the chart filter. A metric name alone has no dataset column to filter. Dashboard scope and compatible columns determine which other charts receive the filters.

## Serving rollout

Manifest v8 is picked up by the existing stale-manifest rebuild path. Review staged datasets with same-named categories from multiple source instances and confirm saved chart bindings after a rebuild. The original physical name may now refer to the first scoped category, with additional names for other scopes. Review any saved chart that previously used an ambiguous shared category, and compare values with the source before publishing an updated dashboard.

## Verification scope

Fourteen focused frontend suites passed 159 tests, covering the plotted CSV, composite filter assignment, Pie overlap checks, map data and dashboard layout. The analytical serving, staged dataset service, staged chart repair and ClickHouse engine/build suites passed 113 tests. Several stale assertions were updated to account for the existing Period Variant column and the existing no-change behavior of correctly bound charts. The tests use a local Python environment with NumPy 1.x to match the pinned Pandas ABI. No live DHIS2 endpoint or production dashboards were changed. The full live replay needs a staged test dataset, representative OU and period hierarchies, and a multi-tab dashboard with cross-filter scopes.
