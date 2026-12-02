# Chart capability matrix

**Head:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3`
**Reviewed:** 2026-12-01

The branch registers **74 visualization keys** on `martbasev1`: the 72 keys
audited upstream *plus* `dhis2_bar` and `dhis2_pie` added during this
execution window. Two keys (`pop_kpi`, `ag-grid-table`) are feature-gated. The
five native filter controls remain outside the chart count.

Boundary of verification:

- **Unit-tested:** build-query, transform-props and layout tests exist for the
  cells marked *tested*. Full inventory list below.
- **Not browser-verified in this pass:** every entry requires live DHIS2 data
  and a browser harness to complete acceptance; see `07_Testing_and_Regression_Evidence.md`.

Status column abbreviations: **F** fixed and tested, **P** partial, **O** open, **I** intentional limit retained.

## Cartesian and distribution

| Key | Chart | Roles contract | Status | Notes |
| --- | --- | --- | --- | --- |
| `dhis2_bar` | DHIS2 Bar (native) | Ordered Data items, Categories/Series swap, Selected variables X, independent orientation, panels | F (unit) | G04/G19 — `DHIS2Charts/roles.ts`, `layout.test.ts` |
| `echarts_timeseries_bar` | Bar | One category axis, multiple metrics / breakdowns | P | G19 action lives in dhis2_bar; generic keeps saved-chart contract |
| `echarts_timeseries_line` | Line | Shared X, metrics, groupings | I | Audit action deferred |
| `echarts_timeseries_smooth` | Smooth Line | Shared X, metrics, groupings | I | |
| `echarts_timeseries_step` | Stepped Line | Shared X, metrics, groupings | I | |
| `echarts_timeseries_scatter` | Scatter Plot | Shared X, multiple Y series | I | |
| `echarts_area` | Area | Shared X, Y measures, series | I | |
| `echarts_timeseries` | Generic Chart | Configurable mark | I | |
| `mixed_timeseries` | Mixed Chart | Shared X, independent A/B roles | F | G03 — `MixedTimeseries/buildQuery.test.ts` |
| `waterfall` | Waterfall | Category X, one metric, optional breakdown | I | |
| `heatmap_v2` | Heatmap | X dim, Y dim, color metric | I | |
| `histogram_v2` | Histogram | Raw numeric columns | I | |
| `box_plot` | Box Plot | Metrics, group-by, observation dims | I | |
| `violin_distribution` | Violin | Group + value columns | F | G22 — custom columns forwarded |
| `bubble_v2` | Bubble | Named X/Y/size/entity/series | I | |
| `bubble` | Bubble (legacy) | Named X/Y/size/entity/series | I | |
| `para` | Parallel Coordinates | Metric axes, series | I | |
| `radar` | Radar | Multiple metrics as spokes | I | |
| `paired_ttest` | Paired t-test | Metric array + grouping | I | |
| `control_chart` | Control Chart | Ordered X + metric | I | |

## Composition, hierarchy and relationships

| Key | Chart | Roles contract | Status | Notes |
| --- | --- | --- | --- | --- |
| `dhis2_pie` | DHIS2 Pie (native) | Auto composition, Selected variables, per-measure slices, panels | F (unit) | G04/G10/G20 — `DHIS2Charts/plotData.ts`, `roles.ts`, `layout.test.ts` |
| `pie` | Pie | Single metric + group-by slices | I | Original contract retained |
| `funnel` | Funnel | One metric, stage labels | I | |
| `cohort_cascade` | Cohort Cascade | Ordered metrics + grouping | F | G21 — `transformProps.ts` processes all rows |
| `treemap_v2` | Treemap | Hierarchy group-by + area metric | I | |
| `sunburst_v2` | Sunburst | Hierarchy tuple + metrics | I | |
| `tree_chart` | Tree | Parent/child edges + metric | I | |
| `partition` | Partition (legacy) | Metrics + hierarchy | I | |
| `sankey_v2` | Sankey | Source, target, flow metric | I | |
| `graph_chart` | Graph | Source/target + categories | I | |
| `chord` | Chord | Source, target, metric | I | |
| `rose` | Nightingale Rose | Metrics + groupings | I | |
| `word_cloud` | Word Cloud | Term dim + weight metric | I | |

## Tables, cards and scheduling

| Key | Chart | Roles contract | Status | Notes |
| --- | --- | --- | --- | --- |
| `table` | Table | Grouped dims + metrics/raw columns | P | G12 relative-period expansion shared |
| `ag-grid-table` | AG Grid Table (flag) | Raw + grouped + metrics | I | Flag-gated |
| `pivot_table_v2` | Pivot Table | Row/col dims + metrics | P | G18 — orderBy still defaults to `metrics[0]`; truncation disclosure open |
| `time_table` | Time-series Table | Metrics + groups + temporal column | I | |
| `handlebars` | Handlebars | Template-rendered | I | |
| `big_number_total` | Big Number | One metric | I | Declared single-metric |
| `big_number` | Big Number with Trendline | Metric + time grain | I | |
| `pop_kpi` | Period over Period (flag) | Metric + period comparison | I | Flag-gated |
| `gauge_chart` | Gauge | Reading metric + groups | I | |
| `bullet` | Bullet | Observed metric + ranges | I | |
| `marquee_kpi` | Marquee | Multi-metric cards from one row | I | |
| `slideshow` | Slideshow | Multi-metric slides | I | |
| `summary` | Summary | Metrics + groupings + optional trend | P | Grouped trend limitation documented |
| `comparison_kpi` | Comparison KPI | Paired metric roles | I | |
| `ranked_variance` | Ranked Variance | Entity + actual/target + grouping | F | G23 — `buildQuery.ts:31` dimensions dedup |
| `stock_status` | Stock Status | Commodity + stock/consumption/incoming | F | G22/G24 |
| `gantt_chart` | Gantt | Start/end/task/series/tooltips | F | G26 — Set-based dedup |
| `age_sex_pyramid` | Age-Sex Pyramid | Age + sex options + count + optional baseline | F | G22 |
| `small_multiples` | Small Multiples | Facet + X + metrics (mode-dependent) | P | G15 hasData flag present |

## Time-specific

| Key | Chart | Status | Notes |
| --- | --- | --- | --- |
| `cal_heatmap` | Calendar Heatmap | I | |
| `compare` | Time-series Percent Change | I | |
| `horizon` | Horizon | I | |
| `time_pivot` | Period Pivot | I | |

## Maps and spatial

| Key | Chart | Status | Notes |
| --- | --- | --- | --- |
| `dhis2_map` | DHIS2 Map | P | G16 open — COUNT(*) fallback still present |
| `ug_maps` | UG Maps | P | G16 open |
| `vital_maps` | Vital Maps | F | G26 — pre-existing dedup |
| `cartodiagram` | Cartodiagram | F | G26 fixed this pass — geometry column dedupe + tests |
| `country_map` | Country Map | I | |
| `world_map` | World Map | I | |
| `mapbox` | MapBox | I | |
| `deck_arc`..`deck_screengrid` | deck.gl (11) | I | Per-layer contracts retained |

## Verification coverage summary

| Category | Tested | Browser-verified |
| --- | --- | --- |
| DHIS2 Bar + Pie | Yes (`DHIS2Charts/layout.test.ts`) | No — environment constraint |
| Serving identity, rollups, totals | Yes (`tests/dhis2/test_analytical_serving.py`) | No |
| Dashboard cross-tab preservation | Yes (`gridstackConverter` tests) | No |
| Cartodiagram geometry dedup (G26) | Yes — new in this pass | No |
| Other plugins | Pre-existing coverage | No |

Full test command index and counts live in `07_Testing_and_Regression_Evidence.md`.
