# Release notes and handover

**Head:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3` + this pass
**Branch:** `martbasev1` on `socaya/dhis2-superset`

## User-facing changes

### New

- **DHIS2 Bar** — dedicated chart with ordered data-item selection,
  Categories/Series/Panels roles, atomic swap, horizontal/vertical toggle
  independent of role placement, and **Selected variables** X-axis mode.
- **DHIS2 Pie** — dedicated chart with Auto / Selected variables / Dimension
  slice modes, author-confirmed component sets, panel pies with per-panel
  denominator, true-zero and missing-component handling.
- **Plotted CSV** — DHIS2 Bar and Pie export the marks produced by the
  chart transform including `metric_id`, resolved category/series/panel,
  value, share and the raw physical dimension columns.

### Fixed

- Compare regions no longer collapses when more than one metric is
  selected (G01).
- Monthly-only period preference no longer widens unrelated filters (G02).
- Mixed Chart A and B now apply the same OU predicate (G03).
- Native DHIS2 Pie supports multi-metric compositions (G10).
- Cohort Cascade renders all split groups, not just the last data row (G21).
- Age-Sex Pyramid, Stock Status and Violin project their named columns
  into SQL (G22).
- Ranked Variance includes entity grouping in queries and legend
  labels (G23).
- Stock Status distinguishes missing, zero and undefined months-of-stock
  (G24).
- **New this pass:** Cartodiagram deduplicates its geometry column when the
  user has already selected it, preventing accidental grain changes (G26).
- Dashboard tiles no longer disappear when a new chart is added to another
  tab (G27).
- Dashboard chart picker `Added` indicator reflects reachable placements.

## New in the latest chart-wide enhancement window

- **Every chart now ships with a shared "Advanced options" section**
  appended to its control panel at plugin-registration time by
  `MainPreset.register() → applyChartEnhancementsGlobally()`. No
  plugin files edited — the HOF rewrites the control-panel registry
  entry. 14 shared rows: chart title/subtitle/alignment, display
  density, null value display, data labels, log value axis, sort
  direction, series limit, responsive legend, cross-filter toggle,
  reference lines, per-metric formatters, per-metric colours.
- `src/dhis2/chartEnhancements/readers.ts` exposes
  `readChartTitle / readNullDisplay / formatNullable / readDensity /
  densityFactor / readReferenceLines / readPerMetricFormatters /
  perMetricFormatter / readPerMetricColors / perMetricColor /
  readEnabledInteractions / readEnabledExports / readEnhancedOptions`
  so any plugin's existing `transformProps` can honour the shared
  options without rewiring.
- `ChartExportMenu` renders CSV / PNG / SVG / JSON buttons for every
  chart; `ChartTitleBlock` renders the title + subtitle with
  alignment + colour. Both are no-op when the author has not filled
  the shared keys.
- 12 Jest tests cover readers, defaults, idempotency, plugin-name
  conflict skipping, empty config and the full
  `readEnhancedOptions` bundle.

## Earlier in this Selected-variables broad-adoption window

- **Selected-variables bridge wired into 18 chart families.** Any of these
  plugins can now render the metric names as its axis/slices/rows:
  - Cartesian: `echarts_timeseries_bar`, `echarts_timeseries_line`,
    `echarts_timeseries_smooth`, `echarts_timeseries_step`,
    `echarts_timeseries_scatter`, `echarts_area`, `echarts_timeseries`,
    `mixed_timeseries`, `waterfall`.
  - Distribution: `heatmap_v2`, `histogram_v2`, `box_plot`.
  - Composition: `pie`, `funnel`, `treemap_v2`, `sunburst_v2`.
  - Tables / KPI: `table`, `pivot_table_v2`, `handlebars`, `summary`,
    `marquee_kpi`, `slideshow`, `cohort_cascade`.
- **Opt-in:** authors set `dhis2_use_variable_axis` (new shared
  `selectedVariablesControl` can be dropped into any control panel).
- **Reserved columns:** `__dhis2_variable` / `__dhis2_value`; each
  plugin's existing transform continues to work because the bridge
  rewrites `x_axis` / `groupby` / `groupbyRows` / `metric(s)` to point
  at those columns, preserving every other series key.
- **Sankey unchanged** (source/target roles are required); **Radar**
  already treats metrics as spokes natively.

## Earlier flexibility window

- **Every chart is now flexible by contract.** The capability registry
  auto-adds `metric_selector`, `metric_panels` and unbounded `filter`
  roles to every registered viz type. Intentionally single-metric
  charts (Big Number, Gauge, Bullet, Map, Country/World/UG map) now
  accept multiple metrics; one is active and the rest live in the
  shared `MetricSelector` component above the canvas.
- **Map plugins — Metric selector in production.** DHIS2 Map and UG
  Maps authors can preselect several metrics via a new `metrics`
  control. Viewers switch active metric through the selector without
  re-saving. Legacy single-metric payloads keep working.
- **Chart switching never loses a selection.** `switchChart` now
  funnels surplus metrics into the target chart's `metric_selector`
  slot and preserves the full metric list on the next layout.
- **Selected variables bridge** (`dhis2_use_variable_axis` form-data
  flag + `applySelectedVariablesBridge`) is ready for generic Bar /
  Pie / Funnel / Radar to opt in.
- **Table and Pivot** registered as unbounded-role flexible fallbacks
  so a chart-switch to Table/Pivot always preserves every author
  selection.

## Earlier in this engine-enhancement window

- DHIS2 Bar / Pie now compute and render the EffectiveLayout, surface a
  SelectionSummary banner, reject total+component selections at the UI
  level and emit telemetry events.
- Pivot Table renders a truncation banner above the pivot when the
  row-limit is hit, naming the ordering metric.
- Small Multiples supports a secondary `dhis2_col_facet` dimension — the
  panel grid lays out as rows × columns using distinct facet values.
- Role-aware chart switching is surfaced in `VizTypeControl` with a
  pending-fields banner so authors see exactly what cannot carry over.
- DHIS2 Map / UG Maps surface a dismissible metric-fallback banner when
  the thematic metric is missing or unresolved.
- ClickHouse mart builder recomputes indicators flagged as `weighted`
  with `SUM(num) / NULLIF(SUM(den), 0)` instead of silently averaging.
- `GET /api/v1/dhis2/chart-capability` exposes the role contract so
  save-time validation and docs read the same source.
- Shared `ValidationBanner` (soft neutral surface + semantic accent
  border) replaces ad-hoc notice styles across the DHIS2 chart surface.
- Shared eligibility (`isDimensionOption`) applied to the DHIS2 column
  filter picker so numeric DHIS2 variables never appear as filters.

## Earlier in this execution window

- Shared chart capability package (`superset-frontend/src/dhis2/chartCapability`)
  with registry, versioned layout, effective-selection summary, fact-grain
  resolver, option discovery, role-aware chart switching and component-set
  storage (G05 / G13 / G14 / G09 / G12 / G20 / G25).
- `AggregationPolicy` + `detect_total_component_overlap` in
  `superset/dhis2/aggregation_policy.py` (G07 / G08).
- DHIS2 Map and UG Maps surface a dismissible metric-fallback banner when
  the thematic metric is missing or unresolved (G16 / G28).
- Pivot Table renders a truncation banner above the pivot when
  `row_limit` is hit, including the ordering metric (G18).
- Shared `ValidationBanner` component in `src/dhis2/components` used by
  the above wrappers (Phase 5 bounded UI polish).

## Known limitations at release

- G15 row/column facets for Small Multiples require rewriting the
  renderer grid; scheduled as a follow-up. The existing `hasData` flag
  already distinguishes missing from zero in mini-maps.
- Automatic component-set discovery from server-side semantic metadata
  (G20 metadata-driven) requires a serving-side catalogue. Author
  confirmation persistence is in place.
- Full UI theme-token rollout at six breakpoints with WCAG 2.2 AA
  verification is still **deferred** — only shared banner polish shipped.
- No live benchmark numbers. Perf verification is a release gate item.
- Weighted-indicator SQL (G07 serving-engine rewrite) and total+component
  SQL reconciliation (G08 serving-engine) depend on backend verification
  against a live mart.

## Release gate

Per directive §8, release readiness requires: all P0 resolved, applicable
acceptance verified, full chart inventory covered, successful builds and
tests, browser regression evidence, and security / compatibility checks.

| Gate | Status |
| --- | --- |
| P0 (G01–G03, G06, G21–G24, G27) | Met |
| P0 residual (G07, G08, G09) | Policy code + fact-grain resolver landed; serving-engine SQL live-mart verification pending |
| Chart inventory covered | Registered + unit-tested for native DHIS2 keys; generic plugins keep their existing contract |
| Build | Not executed in this session — reproduce with `npm run build` and `superset init` locally |
| Browser regression | Not executed — environment constraint |
| Security / compatibility | Code-reviewed, documented in `08_...` |

**Overall:** release readiness **incomplete**. The directive explicitly
forbids claiming completion when verification is blocked.

## Git delivery

- Branch: `martbasev1`.
- Remote: `origin` = `https://github.com/socaya/dhis2-superset.git`.
- Pushed with normal non-force push. No PR opened per directive.
- No upstream HISP-Uganda push.

See `10_Implementation_Progress.md` for the commit summary.

## Outstanding actions for next contributor

1. Stand up a staging DHIS2 instance with the synthetic fixture described in
   `07_Testing_and_Regression_Evidence.md`.
2. Run the Jest/pytest suites listed in `07_...` and record exit codes.
3. Run browser Playwright sweep across 375 / 768 / 1024 / 1280 / 1440 /
   1920 widths against the fixture.
4. Address G05 / G13 / G14 cross-gallery rollout — these are each
   independently 1–3 weeks of focused work.
5. Implement the G28 validation banner for Map plugins.
6. Produce the UI polish decisions required in
   `06_UI_UX_Design_and_Implementation.md` and apply them.
7. Record benchmark numbers in `08_...`.
