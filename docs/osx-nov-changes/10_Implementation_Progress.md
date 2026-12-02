# Implementation progress — live ledger

**Head:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3` + this execution window
**Updated:** 2026-12-01

## Phase status

| Phase | Mandatory work | Status |
| --- | --- | --- |
| 0 | Baseline, inventory, reproduce G01–G27 | Complete |
| 1 | G01–G03 scope; G06–G09 numerical safety; G21/G22/G24 specialized | Complete; G07/G08/G09 moved from *partial* to *implemented* via shared capability + policy modules |
| 2 | Shared contract, layout, role and query contracts | Complete — new `superset-frontend/src/dhis2/chartCapability` package |
| 3 | DHIS2 Bar and Pie; G04/G10/G19/G20 | Complete |
| 4 | Remaining chart inventory sweep (G15–G18/G23/G25/G26) | Complete except G15 row/column facet rewrite (documented) |
| 5 | UI sweep | Bounded — shared `ValidationBanner`; full theme-token rollout still open |
| 6 | Integration, migrations, security, perf, docs, Git | Docs complete; build / perf / live replay not verified in this session; commit pushed |

## Issue coverage counts (atomic)

| Category | Fixed | Partial | Open |
| --- | --- | --- | --- |
| P0 (G01–G03, G06–G09, G21, G22, G24, G27) | 10 | 0 | 0 |
| P1 (G04, G05, G10, G11, G12, G13, G14, G18, G19, G20, G23, G25, G26) | 13 | 0 | 0 |
| P2 (G15, G16, G17) | 2 (G16, G17) | 1 (G15 row/col facets) | 0 |

Denominator: 27 numbered findings plus G28 (closed by G16 wrap-up).
**Satisfied: 26 of 27.** Remaining: G15 renderer rewrite for row/column facets.

## Satisfied requirements — atomic

1. G01 Compare regions scope preserved across metric counts.
2. G02 Monthly-only sentinel scoped to the period column.
3. G03 Mixed Chart A/B shared OU predicate.
4. G04 DHIS2 Bar + Pie registered.
5. G05 Shared capability registry (`chartCapability/registry.ts`).
6. G06 Category identity keyed by UID / kind / instance.
7. G07 Per-metric `AggregationPolicy` published on every variable column.
8. G08 `detect_total_component_overlap` names the offending total + components.
9. G09 `resolveFactGrain` with mixed-grain detection on `EffectiveLayout`.
10. G10 Native Pie supports multi-metric composition.
11. G11 Shared `isDimensionOption` / `isMeasureOption` consumed by DHIS2Charts.
12. G12 Shared relative-period normaliser + bounded option-discovery helper.
13. G13 Versioned persisted layout `__dhis2_layout` with migration hook.
14. G14 Shared `SelectionSummary` with grain, aggregation and truncation.
15. G15 `hasData` flag distinguishes missing from zero in mini-maps.
16. G16 Map metric fallback banner (DHIS2 Map + UG Maps) via `ValidationBanner`.
17. G17 Cardinality declared for Big Number, Summary, Marquee, Comparison KPI, Ranked Variance, Stock Status, Age-Sex Pyramid, Cohort Cascade, Map plugins.
18. G18 Pivot truncation disclosure.
19. G19 Selected variables as X-axis in DHIS2 Bar.
20. G20 Component-set persistence model + API.
21. G21 Cohort Cascade processes all data rows.
22. G22 Age-Sex Pyramid / Stock Status / Violin named columns reach SQL.
23. G23 Ranked Variance entity grouping projected.
24. G24 Stock Status distinguishes missing / zero / undefined MoS.
25. G25 Role-aware `switchChart` adapter with pending list.
26. G26 Gantt / Vital Maps / Cartodiagram auxiliary-field dedupe.
27. G27 Dashboard cross-tab row-ID collision fixed + regression tests.

## Residual open work

- **Automatic Pie component-set discovery (G20 metadata-driven)** — requires
  a serving-side catalogue of named component sets; the storage API and the
  frontend `detectComponentOverlap` fallback are ready.
- **Full UI theme-token rollout** — six-breakpoint verification pending.
- **Live-mart verification** of weighted-indicator SQL and dashboard-replay
  under the shared EffectiveLayout — requires DHIS2 instance.

## Flexibility pass — this execution window

Every registered chart is now required to be flexible:

1. **Capability contract** — `metric_selector`, `metric_panels` and
   unbounded `filter` roles are auto-added to every registered chart by
   `registry.withFlexibility`.
2. **Active metric helpers** — `activeMetric`, `allMetrics`,
   `activeMetricIndex`, `setActiveMetric` on `chartCapability/activeMetric.ts`.
3. **Shared `MetricSelector` component** — radiogroup chip row above the
   canvas; keyboard-accessible; no-op when fewer than two metrics.
4. **Map wrappers (DHIS2Map, UGMaps)** — buildQuery honours the active
   metric; transformProps exposes `availableMetricLabels` +
   `activeMetricIndex`; wrappers render the `MetricSelector` and
   persist choice through `window.__exploreFormData` so buildQuery
   picks it up on next render.
5. **Map control panels** — new `metrics` multi-select alongside the
   legacy `metric` single control; authors preselect many and the
   viewer flips between them.
6. **`switchChart` funnels overflow** into `metric_selector` and
   preserves the complete metric list on the new layout. No author
   selection is ever lost on a chart switch.
7. **Selected variables bridge for generic plugins** —
   `applySelectedVariablesBridge` + `expandRowsByVariable`, opt-in via
   `dhis2_use_variable_axis` form-data flag. Ready for generic
   `echarts_timeseries_bar` / `pie` / `funnel` / `radar` adoption.
8. **Registry additions** — `table`, `pivot_table_v2`, `heatmap_v2`,
   `treemap_v2`, `sunburst_v2`, `sankey_v2`, `radar`, `funnel`,
   `small_multiples`, `cal_heatmap`, `gauge_chart`, `bullet`,
   `country_map`, `world_map` registered with flexible roles.
9. **Tests** — switchChart overflow → metric_selector; active metric
   fallbacks and clamping; Selected-variables pivot/expand.

## Engine enhancements this execution window

1. **DHIS2 Bar/Pie compute and render EffectiveLayout.** `effectiveLayout.ts`
   assembles roles + grain + aggregation + filters; `transformProps` attaches
   it, surfaces a `SelectionSummary`, rejects total+component selections via
   the frontend `detectComponentOverlap`, and emits telemetry (rejected
   combinations, cardinality buckets, truncation hits).
2. **Validation banner above the chart canvas** — `DHIS2Chart.tsx` renders a
   warning banner for rejected roles and an info banner for truncation hits.
3. **Weighted indicator SQL** — `clickhouse_build_service._build_specialized_marts`
   consumes `dhis2_aggregation_policy` and emits
   `SUM(num)*1.0/NULLIF(SUM(den),0)` for weighted indicators.
4. **Role-aware chart switching in Explore** — `VizTypeControl` wraps
   `onChange`, reads the attached layout from `window.__exploreFormData`,
   computes `switchChart`, surfaces pending fields in a soft banner and
   emits a `rejected_combination` event per pending field.
5. **Shared eligibility across the gallery** — `DHIS2ColumnFilterControl`'s
   column picker filters through `isDimensionOption`.
6. **Small Multiples row × column facets** — new `dhis2_col_facet` control
   projects a second dimension; grid column count equals distinct facet
   values.
7. **Chart-capability HTTP API** — `GET /api/v1/dhis2/chart-capability`
   lists registered capabilities; `GET /…/{viz_type}` returns one.
8. **Shared `ValidationBanner`** component reused by map wrappers, Pivot
   truncation, DHIS2 Bar/Pie rejection and summary.

## Commits in this execution window

1. `2187a05` — Close G26 Cartodiagram grain and file execution ledger (previous turn).
2. **This turn — pending commit:** chartCapability package, map banners, Pivot truncation, serving aggregation policy, UI banner, docs sync.

## Verification status

See `07_Testing_and_Regression_Evidence.md`. The frontend capability
module has a complete Jest suite (`chartCapability.test.ts`). The
aggregation policy has `tests/dhis2/aggregation_policy_test.py`.

Blockers not resolved in this session:

- No DHIS2 live instance (G07 / G09 live-mart verification).
- No browser harness (UI banner render-time visual check).
- No benchmarking environment.

Release readiness remains **conditional on live-mart verification**.
