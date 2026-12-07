# Chart capability and option register

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

### 1A.1 Canonical family and variant register

The following 34 proposed families map all 72 reference keys exactly once. Names and IDs are proposed V2 identifiers, not a request to rename persisted legacy `viz_type` values. A variant can require a different role schema, query compiler, analysis method or renderer; shared presentation does not imply shared mathematics. The picker presents generic families with searchable variants and legacy-name aliases, not separate duplicate entries. Preserve each feature-gated variant's authorization/availability and all existing chart titles. If source verification demonstrates an unsafe consolidation, retain the separate specialized implementation within the family or document a justified separate family; do not omit functionality. Keep all original legacy registrations operational in parallel.

| V2 family ID (proposed) | Display name | Variant / preset | Legacy key(s) |
|---|---|---|---|
| `bar` | Bar & Column | standard | `echarts_timeseries_bar` |
| `line` | Line | straight | `echarts_timeseries_line` |
| `line` | Line | smooth | `echarts_timeseries_smooth` |
| `line` | Line | step | `echarts_timeseries_step` |
| `area` | Area | standard / stacked / percent | `echarts_area` |
| `combination` | Combination Chart | generic | `echarts_timeseries` |
| `combination` | Combination Chart | mixed / dual axis | `mixed_timeseries` |
| `scatter` | Scatter & Bubble | scatter | `echarts_timeseries_scatter` |
| `scatter` | Scatter & Bubble | bubble | `bubble_v2`, `bubble` |
| `waterfall` | Waterfall | waterfall | `waterfall` |
| `heatmap` | Heatmap | matrix | `heatmap_v2` |
| `heatmap` | Heatmap | calendar | `cal_heatmap` |
| `histogram` | Histogram | histogram | `histogram_v2` |
| `box` | Box Plot | box / whisker | `box_plot` |
| `violin` | Violin Plot | violin | `violin_distribution` |
| `parallel` | Parallel Coordinates | parallel | `para` |
| `radar` | Radar | radar | `radar` |
| `statistical_test` | Statistical Test | paired t-test | `paired_ttest` |
| `control` | Control Chart | control chart | `control_chart` |
| `pie` | Pie & Polar | pie / donut | `pie` |
| `pie` | Pie & Polar | rose / radial area | `rose` |
| `funnel` | Funnel | funnel | `funnel` |
| `hierarchy` | Hierarchy Chart | treemap | `treemap_v2` |
| `hierarchy` | Hierarchy Chart | sunburst | `sunburst_v2` |
| `hierarchy` | Hierarchy Chart | partition | `partition` |
| `hierarchy` | Hierarchy Chart | tree | `tree_chart` |
| `flow` | Flow Diagram | sankey | `sankey_v2` |
| `flow` | Flow Diagram | chord | `chord` |
| `network` | Network Graph | graph | `graph_chart` |
| `word_cloud` | Word Cloud | word cloud | `word_cloud` |
| `cohort` | Cohort Cascade | cohort cascade | `cohort_cascade` |
| `table` | Table | standard | `table` |
| `table` | Table | advanced grid | `ag-grid-table` |
| `table` | Table | time-oriented | `time_table` |
| `pivot` | Pivot Table | cross-tab | `pivot_table_v2` |
| `pivot` | Pivot Table | period pivot | `time_pivot` |
| `template` | Custom Template | Handlebars | `handlebars` |
| `kpi` | KPI | single value | `big_number_total` |
| `kpi` | KPI | trend | `big_number` |
| `kpi` | KPI | period comparison | `pop_kpi` |
| `kpi` | KPI | measure comparison | `comparison_kpi` |
| `performance` | Performance Indicator | radial gauge | `gauge_chart` |
| `performance` | Performance Indicator | bullet | `bullet` |
| `metric_display` | Metric Display | ticker | `marquee_kpi` |
| `metric_display` | Metric Display | slideshow | `slideshow` |
| `metric_display` | Metric Display | summary | `summary` |
| `ranked_variance` | Ranked Variance | ranked variance | `ranked_variance` |
| `inventory` | Inventory Status | stock status | `stock_status` |
| `gantt` | Gantt | timeline | `gantt_chart` |
| `population` | Population Pyramid | age / sex | `age_sex_pyramid` |
| `small_multiples` | Small Multiples | faceted child charts | `small_multiples` |
| `time_analysis` | Time Series Analysis | period change | `compare` |
| `time_analysis` | Time Series Analysis | horizon bands | `horizon` |
| `map` | Map | organisation unit geography | `dhis2_map` |
| `map` | Map | administrative boundary geography | `ug_maps` |
| `map` | Map | multilayer | `vital_maps`, `deck_multi` |
| `map` | Map | chart overlay | `cartodiagram` |
| `map` | Map | country boundaries | `country_map` |
| `map` | Map | world boundaries | `world_map` |
| `map` | Map | point / cluster | `mapbox` |
| `map` | Map | arc | `deck_arc` |
| `map` | Map | GeoJSON | `deck_geojson` |
| `map` | Map | grid | `deck_grid` |
| `map` | Map | hexagon | `deck_hex` |
| `map` | Map | density heatmap | `deck_heatmap` |
| `map` | Map | path | `deck_path` |
| `map` | Map | polygon | `deck_polygon` |
| `map` | Map | scatter | `deck_scatter` |
| `map` | Map | screen grid | `deck_screengrid` |
| `map` | Map | contour | `deck_contour` |

Retired `dhis2_bar` and `dhis2_pie` resolve to Bar & Column and Pie & Polar via their established compatibility paths. They are alias tests, not extra active-chart coverage. Feature-gated AG Grid and period-over-period KPI retain their feature gates. Names of rendering providers (MapBox, deck.gl, ECharts) may appear in technical settings where useful, not as duplicate top-level chart types.

# Appendix A — Full chart catalogue and per-chart acceptance

## 5. Registered chart inventory and chart-by-chart review requirements

Registry evidence: `MainPreset.js` and deck.gl `preset.ts`. Earlier capability matrix counts 74 including two retired DHIS2-native keys; do not use that historical count as the active catalogue. The following inventory covers 72 potential chart keys (including two feature-gated keys), excluding five filter plugins. Literal keys follow the historical matrix where available; registration uses `VizType` enum for many native plugins, so validate the precise enum strings in automated inventory. Bar/column, donut and stacked variants are configurations, not separate registrations. Each row specifies a priority gap to inspect or acceptance requirement (**V**, unless linked to a confirmed CE finding). Prior documentation may already report partial support; do not duplicate working features.

### 5.1 Cartesian, distribution and statistics

| Chart / key | Correct role contract | Critical gaps / acceptance requirements |
|---|---|---|
| Generic ECharts Timeseries `echarts_timeseries` | category/time, values, series, facets | CE-01/03/04/18; arbitrary categorical X, typed time, measure pivot, independent series overrides and query reuse. |
| Bar / column `echarts_timeseries_bar` | category, values, series | CE-01; grouped/stacked/percent/horizontal; stable ordering, no phantom totals, negative baseline, swap category/series; labels and dual units. |
| Line `echarts_timeseries_line` | ordered category/time, values, series | CE-01; chronological vs nominal ordering, missing gaps, interpolation, markers, multiple axes, forecast only for time. |
| Smooth line `echarts_timeseries_smooth` | ordered X, values, series | Same as line; smoothing must not imply fabricated observations; prevent crossing impossible domains. |
| Stepped line `echarts_timeseries_step` | ordered X, values, series | Explicit before/after/mid step, missing intervals, stable sort and scale. |
| Area `echarts_area` | ordered X, values, series | Stack/percent semantics, zero baseline, opacity, negative data, unit compatibility, missing values. |
| Scatter `echarts_timeseries_scatter` | quantitative or temporal X, quantitative Y, entity, colour | Distinguish true XY scatter from category dots; regression on appropriate data, avoid implicit metric pivot; numeric X/Y independent formatting. |
| Mixed Timeseries `mixed_timeseries` | shared X; independent series A/B, marks and axes | Current Data Variables disabled; replace with explicit per-series roles; aligned query grain, no legacy series injection, independent filters/units, secondary axis and legend. |
| Waterfall `waterfall` | ordered category, signed delta, total/subtotal role | Explicit starting value, total semantics and order, no cumulative double application, negative changes, labels. |
| Heatmap `heatmap_v2` | X dimension, Y dimension, colour measure | CE-01/06; bridge must preserve two dimensional keys; distinct axes, bins, null cells, normalization scope, numeric legend and custom thresholds. |
| Histogram `histogram_v2` | raw observation field, optional group | Do not bin preaggregated counts as observations without intent; bin strategy, boundaries, weights, density/cumulative and missing observations. |
| Box plot `box_plot` | raw value, group, optional facet | Verify observation grain; quartile method, whisker/outliers, sample size, grouped measures and explicit handling of summary-stat input. |
| Violin `violin_distribution` | raw value, group, optional facet | KDE bandwidth/kernel, small sample warning, common vs independent density scaling, orientation, raw points and quantiles. |
| Bubble v2 `bubble_v2` | X/Y/size measures, entity, colour | Independent measure mappings, size by area not radius, zero/negative size, overlapping points, units and tooltip. |
| Legacy bubble `bubble` | X/Y/size/entity/series | Capability parity or migration to modern bubble; preserve legacy saved charts, no unsafe implicit pivot. |
| Parallel coordinates `para` | ordered quantitative axes, entity, colour | Per-axis units/scale/order, brushing, null gaps and high-cardinality sampling disclosure. |
| Radar `radar` | spokes = dimensions or measures; values, series | Independent scales and normalization disclosure, comparable units, minimum spoke count, no Cartesian axis controls. |
| Paired t-test `paired_ttest` | paired measures, observation ID, groups | Pair by stable ID, exclude incomplete pairs consistently, effect size/CI/sample size, assumptions and no inference from preaggregated pairs. |
| Control chart `control_chart` | ordered observation, metric, subgroup/baseline | Correct chart method (individuals/subgroups/rates), baseline window, control limits vs target, rule violations, sample sizes and missing periods. |

### 5.2 Composition, hierarchy and relationship charts

| Chart / key | Correct role contract | Critical gaps / acceptance requirements |
|---|---|---|
| Pie/donut `pie` | slice category, nonnegative size, optional facet | CE-01/06; metric-only slices, dimension slices, per-measure panels; no multi-dimension phantom categories; denominator, overlap warning, zero/negative policy, Other bucket and label format. |
| Funnel `funnel` | ordered stage, value, optional cohort | Stage order independent of sort by value; conversion baseline, increasing/non-nested cohort warning, metric-stage compatibility, comparison panels. |
| Treemap `treemap_v2` | hierarchy, nonnegative area, optional colour metric | Preserve hierarchy IDs, additive rollup, independent area/colour, drill path, small-node labels, null/negative policy. |
| Sunburst `sunburst_v2` | ordered hierarchy, size | Hierarchy preservation, parent totals, duplicate labels at different depths, depth/colour, drill and labels. |
| Tree `tree_chart` | hierarchy path or parent/child, optional size/colour | Stable node IDs, cycles/orphans/multiple roots, expansion state, label and relationship semantics. |
| Partition `partition` | hierarchy, metric | Validate legacy statistical and time options; hierarchy rollups, drill path, compatible migration to modern hierarchy renderer. |
| Sankey `sankey_v2` | source, target, flow weight, optional stage | Stable node/edge keys, aggregate duplicate edges, negative/cycle policy, stage identity, flow conservation warnings, tooltips. |
| Graph `graph_chart` | source/target, weight, node category/size | Separate edge and node attributes, duplicate links, directedness, self-links, layout/physics, node/edge selections. |
| Chord `chord` | source/target, weight | Direction and symmetric matrix semantics, ordering, duplicate flows, nonnegative validation, labels. |
| Rose `rose` | angular category, radial value, series | Separate angle/radius encoding; area vs radius semantics, nonnegative data, cyclic sort and denominator. |
| Word cloud `word_cloud` | term, weight | Aggregate duplicate terms, minimum/maximum font size, negative handling, deterministic layout, accessible ranked alternative. |
| Cohort cascade `cohort_cascade` | stage/measure names, value, cohort | Cohort identity and same denominator, preserve grouped rows, missing stages, conversion and cumulative drop-off, prevent invalid ordering. |

### 5.3 Tables, KPI and specialized charts

| Chart / key | Correct role contract | Critical gaps / acceptance requirements |
|---|---|---|
| Table `table` | raw/grouped fields, measures, optional rows | Typed per-column formatting, sorting/pagination, freeze/wrap, totals at full query scope, conditional formatting, row IDs and safe exports. |
| AG Grid `ag-grid-table` (feature gated) | raw/grouped fields and measures | Verify same query/format/permission contract as Table, server pagination, column state persistence, accessible keyboard and export. |
| Pivot `pivot_table_v2` | rows, columns, measures, measure names | Move measures across axes, transpose, correct non-additive subtotals, sparse cells, custom sort measure, full-data vs visible totals, truncation; prior docs note first-metric sort risk. |
| Time table `time_table` | temporal columns, row groups, measures | Ordered periods, relative/calendar grain, comparison/variance, full totals, styling and export. |
| Handlebars `handlebars` | named data fields, template | Stable context schema, typed helpers, sandbox/sanitization, permission-safe links/export, no universal axis controls. |
| Big Number `big_number_total` | one primary measure, optional comparison/target | Metric selection explicit, unit/format, missing vs zero, threshold classification, no implicit pivot. |
| Big Number trend `big_number` | measure, period, comparison | Define latest vs total, sparkline grain, missing periods, baseline, trend calculation and threshold. |
| Period-over-period KPI `pop_kpi` (feature gated) | measure, current/prior period | Comparison scope, unequal periods, zero denominator, absolute/relative delta and timezone. |
| Gauge `gauge_chart` | reading, optional target/group | Units, min/max, threshold overlap, legend set mapping, out-of-range warning and multiple readings as panels. |
| Bullet `bullet` | actual, target, qualitative ranges | Explicit ordered ranges and target role, units, baseline, grouped rows, accessible threshold labels. |
| Marquee `marquee_kpi` | measures/cards, optional delta and subtitle | Stable order, per-card format/colour, responsive wrapping, pause/reduced motion, no variable-axis pivot. |
| Slideshow `slideshow` | measures/slides, optional grouping | Slide identity, per-slide format, autoplay pause/reduced motion, export/static fallback. |
| Summary `summary` | measures, groups, optional temporal trend | Correct per-group trends, card ordering, independent format, no synthetic pivot on authored layout. |
| Comparison KPI `comparison_kpi` | current, reference, optional target | Explicit comparison formula, direction of improvement, units, denominator zero and missing baseline. |
| Ranked variance `ranked_variance` | entity, actual, target, optional group | Rank by selected variance, signed/absolute semantics, ties, top-N scope, target missing and zero. |
| Stock status `stock_status` | commodity, stock, consumption, incoming | Units/time alignment, months-of-stock formula, AMC zero, missing/negative stock, thresholds and status legend. |
| Gantt `gantt_chart` | task ID, start/end, group, progress | Invalid/reversed dates, milestones, timezone, overlap/dependencies where supported, timeline zoom and row sort. |
| Age-sex pyramid `age_sex_pyramid` | age band, sex/category, count, optional baseline | Age ordering, nonbinary/unknown handling, percentage denominator, symmetric scale, signed display not negative population. |
| Small multiples `small_multiples` | child chart roles, facet rows/columns | Shared/independent scales, facet order and limits, per-panel query grain, empty panels, consistent legends and export. |

### 5.4 Time-specialized charts

| Chart / key | Correct role contract | Critical gaps / acceptance requirements |
|---|---|---|
| Calendar heatmap `cal_heatmap` | date, colour measure | Date grain, week start/timezone, leap days, missing dates, colour bins and year panels. |
| Compare `compare` | time, measure(s), comparison baseline | Absolute vs percent/index, baseline definition, zero denominator, aligned periods and independent series style. |
| Horizon `horizon` | time, measure, series | Band count, positive/negative encoding, shared scale, missing intervals, legend and accessible alternative. |
| Time pivot `time_pivot` | time, measure, period alignment | Calendar/fiscal alignment, leap/week-53 policy, incomplete periods, series identity and comparison labels. |

### 5.5 Maps and geospatial charts

| Chart / key | Correct role contract | Critical gaps / acceptance requirements |
|---|---|---|
| DHIS2 Map `dhis2_map` | OU UID/geography, colour/size measure, period, optional layer | Verify legacy metric hydration and selected metric swap; no COUNT fallback unless explicit; boundary vintage/levels, custom legend set intervals, no-data colour, drill/filter, geometry join and period state. |
| UG Maps `ug_maps` | Uganda geography IDs, colour/size measure | Same classification contract; boundary pack vintage, name-vs-ID join, unknown regions, layer toggles, no-data and drill. |
| Vital Maps `vital_maps` | geometry/lat-lon, layer type, colour/size/category | Shared custom legend set parity, CRS/coordinate validation, layer-specific fields, source attribution, performance and permissions. |
| Cartodiagram `cartodiagram` | geometry, child chart roles, scale | Dedup geometry grain (prior fix documented), per-location child chart totals, legend consistency, zoom/overlap and accessible fallback. |
| Country map `country_map` | country-specific region key, value | Standard geographic IDs, boundary version, unknown joins, custom palette/classification, no-data semantics. |
| World map `world_map` | country ID, colour, optional bubble size | ISO variants and ambiguous names, size vs colour independent, missing territories, attribution and legend. |
| MapBox `mapbox` | lat/lon, optional size/colour/cluster | Coordinate validation, cluster aggregation, viewport persistence, access token handling and restricted basemap URL. |
| deck.gl Arc `deck_arc` | source/destination positions, weight | Valid endpoint coordinates, directional styling, duplicate links, width scaling, tooltip and picking. |
| deck.gl GeoJSON `deck_geojson` | geometry, feature ID, colour/size | CRS/geometry validation, feature properties, safe URL, geometry simplification, classification and missing values. |
| deck.gl Grid `deck_grid` | points, aggregation metric, cell size | Explicit spatial aggregation method, grid units, count vs sum, resolution and legend. |
| deck.gl Hex `deck_hex` | points, aggregation metric, hex radius | Same as Grid; consistent resolution/zoom behavior and weighted aggregation. |
| deck.gl Heatmap `deck_heatmap` | points, weight | Kernel radius/units, intensity normalization, weight validation, colour scale and legend. |
| deck.gl Multi `deck_multi` | independent layer specs | Per-layer schema, permissions, source query, ordering, legend, interactions and failure isolation. |
| deck.gl Path `deck_path` | ordered path geometry, colour/width | Path order, invalid geometry, line width/units, tooltip, timestamps and direction. |
| deck.gl Polygon `deck_polygon` | polygon geometry, feature metric | Geometry validation, holes, aggregation, extrusion units, colour and border controls. |
| deck.gl Scatter `deck_scatter` | points, radius, colour | Radius/area meaning, units, overlap/clustering, coordinate validation, picking. |
| deck.gl Screen grid `deck_screengrid` | points, weight, pixel cell | Viewport-dependent aggregation disclosure, cell size and stable legend, performance. |
| deck.gl Contour `deck_contour` | points/weight, thresholds | Contour thresholds and interpolation, aggregation mode, units, legend and sparse data handling. |

### 5.6 Non-chart filter plugins and retired keys

Five native filter plugins (Select, Range, Time, Time Column, Time Grain) are registered alongside chart plugins but must not receive chart style or variable-axis controls. Validate stable field identity, filter scope, cascading values, relative period resolution, reset and dashboard persistence separately. Historical `dhis2_bar` and `dhis2_pie` are retired registration keys per MainPreset comments; validate migration of saved charts to `echarts_timeseries_bar` and `pie` including data role, labels, colours, filters, dashboard position and export.

---

# Appendix D — Existing option acceptance register

## 6. Cross-cutting options acceptance register

| Option family | Required behavior | Validation |
|---|---|---|
| Data selection | Multiple measures/dims, metadata, reorder, aliases, search, accessible selectors | No field loss after change/switch/save; unique IDs |
| Aggregation | Per-measure default/override, weighted and nonadditive rollup | Compare source oracle, no SUM of rates |
| Filters | Single control owner, cascading dimension values, AND/OR, relative periods, null handling | Dashboard and Explore return same filtered grain |
| Layout | Drag/drop, role validation, swap, facets, independent axes | Same data yields expected categories/series; no invented period |
| Sorting/limits | Manual, natural period, value rank, top N, Other, tie policy | Deterministic order and disclosed truncation |
| Calculations | Percent, cumulative, moving average, difference, regression, forecast | Defined stage, partition, denominator and applicability |
| Axes | Scale, min/max, ticks, titles, format, rotation, grid, independent axes | Style changes actual intended axis, no invalid log |
| Series | Mark, axis assignment, line width, dash, marker, stack, opacity, visibility | Stable identity across labels/order/dashboard |
| Labels | Values, percentages, name, position, collision/overflow, format | Correct mark-specific percentage; Off actually hides |
| Legends | Placement, scroll, order, selection, title, palette and legend sets | Stable colours, classification boundaries, accessible contrasts |
| Tooltips | Field selection, order, units, formatting, missing states | Same data lineage and units as mark; escape untrusted text |
| Titles/frame | Title, subtitle, alignment, spacing, background, border, responsive density | No duplicate dashboard titles, clipping or overlap |
| Reference/annotations | Target, baseline, bands, event annotations | Bound to correct axis/facet; comparison data not mixed |
| Interactions | Cross-filter, zoom, drill, selections, hover, keyboard, reset | Original IDs, permissions, no state leakage |
| Export | CSV/JSON data and PNG/SVG where renderer supports; metadata/truncation | Export values match rendered result, protect sensitive data |
| Persistence | Save/edit/reload/duplicate/chart switch/dashboard export/import | Spec round trip, old chart compatibility, layout preservation |
| Performance | Limits, cache, cancellation, stale-response rejection | Measured p95 targets, memory budget, high-cardinality disclosure |
| Accessibility | Contrast, keyboard, screen-reader summary, reduced motion, noncolour cues | Automated and manual checks; table alternative |

---

## 13. UI acceptance and coverage register

For each discovered legacy plugin, every V2 family/variant, every applicable original option and every approved new option, maintain a machine-readable row with ID, source file/key, UI location, role/type constraint, default, validation, query-vs-render effect, implementation path, persistence path, accessibility test, renderer evidence, dashboard evidence, migration evidence, status and blocker. Statuses: NOT_STARTED, IN_PROGRESS, IMPLEMENTED_UNVERIFIED, VERIFIED, BLOCKED. N/A only with analytical rationale and review; never use it to exclude working legacy features. A visible control with no effect is a defect. Mapping, screenshots alone, code stubs and skipped tests do not count. Coverage denominator comes from actual HEAD inventory, never silently shrinks.

| ID | Mandatory executed UI scenario |
|---|---|
| UI01 | Legacy default remains unchanged, feature gates and permission boundaries verified. |
| UI02 | Search all original plugin names, resolve consolidated family/variant and preserve gates. |
| UI03 | Select multiple measures without a dimension; render measure names as categories and reorder. |
| UI04 | Swap region/measure names roles; query grain and stable colors remain correct. |
| UI05 | Switch period, region and measure roles with filter-only fields; no implicit grouping. |
| UI06 | Invalid combinations rejected with actionable errors; last valid preview visibly stale. |
| UI07 | Family/dataset switch retains recoverable draft, lists unresolved roles, no data loss. |
| UI08 | All applicable variant-specific controls produce correct query/visual effect, persist and reload. |
| UI09 | Chart style edits do not query unnecessarily; query edits cancel stale requests. |
| UI10 | Save, save-as, reopen, conflict, undo/redo, reset, navigation warning and draft recovery. |
| UI11 | Custom legend set creation/selection/update/deletion, threshold boundary, user isolation. |
| UI12 | All 18 geographic presets, layers, multiple sources, hierarchy drill, playback, metric switch and export. |
| UI13 | Map layer failure, invalid geometry, duplicate join, no-data and basemap failure recover visibly. |
| UI14 | Mixed legacy/V2 dashboards, tabs, resize, add/remove charts, native filters and cross-filter scope. |
| UI15 | Legacy migration preview, explicit conversion, rollback and unchanged saved chart IDs/layouts. |
| UI16 | Authorized raw/transformed/visual inspection, export, permissions and sensitive-data redaction. |
| UI17 | Keyboard-only workflows, screen-reader labels, focus order, contrast and reduced motion. |
| UI18 | Responsive viewport matrix, long labels, themes and localization; no unintended horizontal scrolling. |
| UI19 | High-cardinality catalogue, large datasets, cancellation, render/memory cleanup and repeated navigation. |
| UI20 | Embed/report/export parity, runtime flag shutdown and recoverable saved V2 states. |

Add UI01–UI20 to the existing CE/H/T traceability register; these supplement rather than replace master regression cases. For each family execute valid and invalid role permutations, each option change and round trip, visual effect assertions, data correctness assertions, accessibility checks and mixed dashboard tests. Use actual browser tests, not only snapshots or unit tests. Record exact commands, fixture IDs, commit, flags, screenshots, expected/actual data and failures under `07A_Family_and_Variant_Implementation/` and `11_Regression_and_Test_Evidence.md`. Baseline existing UI before changes. No approval of default activation or removal of legacy code is implied.

Discover exact control names/defaults and renderer consumers at HEAD; populate coverage/options.json. The option families below are not a substitute for individual controls.
