# DHIS2 Superset: Chart Options Functionality Audit and Claude Remediation Instructions

**Repository:** https://github.com/socaya/dhis2-superset  
**Reviewed branch:** `martbasev1`  
**Reviewed commit:** `df814b9fbae2be3207b2ebee46e43af13c359b85`  
**Date:** 4 December 2026  
**Companion:** `DHIS2_Superset_Chart_Data_Options_Claude_Instructions.md`  
**Recommended location:** `docs/osx-dec-changes/chart-engine-v2/`

## 1. Executive findings

A chart option is not implemented merely because its control is visible, its value is saved, or its TypeScript key exists. Every supported option must produce the advertised change in the query, transformed data, chart configuration, rendered output, interaction, or export. The shared DHIS2 options composer adds controls to registered plugins, but its shared readers and ECharts application layer cover only a subset of these controls. Native plugins and custom visualizations have different consumers and lifecycle contracts.

The reported Trend line issue is supported by a concrete source-level wiring gap: the Data section exposes Linear, Polynomial and LOESS under `dhis2_fx_regression_type`, but neither the inspected shared enhancement pipeline nor the inspected Timeseries query builder invokes a regression operation for this key. The Timeseries transform calls that enhancement pipeline. Native forecasting and rolling windows are not equivalent to regression. The same architectural gap puts numerous other Data and Customize options at risk of being inert or only partially applied.

This audit is static, not a completed browser or exhaustive repository-wide consumer scan. Confirmed findings below describe inspected code paths; a missing shared consumer does not prove no independent consumer exists anywhere. All candidate gaps and per-plugin behavior must be verified on the active development branch. No repository changes or runtime tests were performed. The chart-ux-phase-1 branch was not listed remotely; use the active local branch without discarding work.

## 2. Evidence and source map

All paths below are relative to `superset-frontend/`. Open a source at the audited commit using `https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/<path>#L<line>`.

| Ref | Source | Evidence |
|---|---|---|
| E01 | [Data section](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/sections/dataSection.ts#L143-L225) | Cumulative, regression, aggregation, completed-only, skip rounding controls and gates. |
| E02 | [Option keys](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/types.ts#L78-L145) | 56 shared form keys; declaration is not implementation. |
| E03 | [Readers](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/readers.ts#L200-L228) | Shared reader returns baseline controls, omits parity keys added after seriesLimit. |
| E04 | [ECharts enhancement pipeline](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/applyToECharts.ts#L411-L427) | Invokes title, density, log axis, data labels, reference lines, responsive legend, nested grouping, axis/legend defaults and dark mode. |
| E05 | [Timeseries query](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/buildQuery.ts#L48-L171) | Normalization, role grouping, pivot, rolling, time comparison, resample, contribution, sort, flatten, Prophet. No regression or cumulative parity key in inspected builder. |
| E06 | [Timeseries transform](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/transformProps.ts#L933) | Calls shared enhancement with formData; other code uses rawFormData. |
| E07 | [Composer](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/optionsComposer.ts#L63-L105) | Composes sections using flags, appends to original controls. |
| E08 | [Global registration](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/applyGlobally.ts#L365-L401) | Applies to registry keys; strips/moves native controls. |
| E09 | [Flags](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartCapability/flagsByVizType.ts#L138-L141) | Unlisted type receives empty flags. |
| E10 | [Axes controls](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/sections/axesSection.ts#L26-L210) | Axis ranges, steps, decimals, titles, stacking, dual axis, target/base lines. |
| E11 | [Series controls](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/sections/seriesSection.ts#L26-L80) | Metric colors/formatters, per-series axis/type JSON. |
| E12 | [Style controls](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/sections/styleSection.ts#L27-L225) | Palette, font, spacing, table display, duplicate title/density surfaces. |
| E13 | [Limits](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/sections/limitsSection.ts#L20-L61) | Ignores flags; universally exposes series limit, top N and measure criteria. |
| E14 | [Outliers](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/sections/outliersSection.ts#L20-L65) | IQR, Z-score, MAD, None; single threshold default 1.5. |
| E15 | [Preset](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/visualizations/presets/MainPreset.js#L119-L255) | Registered native, legacy, custom and conditional plugins. |
| E16 | [Pivot axes](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/sections/pivotAxisSection.ts#L65-L119) | Recreates native rows/columns/metrics/metricsLayout controls. |
| E17 | [Legend section](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/sections/legendSection.ts) | Legend display strategy/style and responsive legend. |
| E18 | [Stock Status](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/visualizations/StockStatus/transformProps.ts#L44-L72) / [Cohort Cascade](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/visualizations/CohortCascade/transformProps.ts#L56-L87) | Explicit custom consumers exist for selected shared formatting options; do not blanket-classify as broken. |

## 3. Confirmed source-level defects and candidate gaps

Status definitions: **C** = confirmed source-level defect or limitation in cited path; **G** = shared implementation gap, independent consumers or runtime effects must be checked; **V** = verification required; **N/A** = genuinely unsupported for that chart, with explanation. Priorities P0 correctness/data integrity, P1 visible functionality, P2 usability/coverage.

| ID | Status | Priority | Finding and correction |
|---|---|---|---|
| FX-001 | C | P0 | Trend line declared but no regression stage in E04/E05; implement deterministic fitted series or hide unsupported algorithms until implemented. |
| FX-002 | G | P0 | Cumulative values shared flag not consumed by inspected reader/query/enhancement. Connect to running totals; prevent double execution with native rolling/cumulative. |
| FX-003 | G | P0 | Aggregation selector not mapped in inspected shared pipeline; resolve at metric/query grain, preserve explicit metrics and ratio semantics. |
| FX-004 | G | P0 | Completed-only offered universally without dataset completion eligibility in section. Validate actual completion/approval semantics; require authoritative metadata, never conflate statuses. |
| FX-005 | G | P1 | Skip rounding not read by shared reader; use correct display precision policy, not query value mutation. |
| FX-006 | C | P1 | Regression/cumulative negative gating omits part-of-whole, map, presentational and unknown flags (E01/E09); chart type can receive nonsensical controls. Replace with positive capability checks. |
| FX-007 | C | P1 | Axes section excludes only selected families; ordinary table/map/presentational/unknown types may receive axes (E10). Gate by actual axes. |
| FX-008 | C | P1 | Limits ignores flags and always creates all controls (E13). Gate limits by actual grain and implementation. |
| FX-009 | G | P1 | Range title/min/max/steps/decimals/domain title absent from common reader and enhancement pipeline; map to native axis options with explicit precedence. |
| FX-010 | G | P1 | Enable secondary axis, per-series axis and type overrides are declared but not executed by common pipeline. Implement axis creation, stable IDs and valid types. |
| FX-011 | G | P1 | Target/base lines use separate keys from generic reference lines; shared renderer reads only referenceLines. Normalize all to one line model. |
| FX-012 | C | P1 | Log axis modifies yAxis only and all non-category y axes (E04 lines 90–103). Horizontal bars and mixed/temporal axes need actual logical value-axis routing and positive-domain validation. |
| FX-013 | C | P1 | Data labels None returns early, rather than explicitly disabling labels (105–121). Later defaulting may enable unspecified labels (383–403). Distinguish unset/explicit off/native preference. |
| FX-014 | C | P1 | Generic percentage labels use `{d}%` regardless of series type; not a valid universal Cartesian percentage contract. Compute denominator explicitly by chart semantics. |
| FX-015 | C | P1 | Reference lines attached to first series only (123–151). Multi-axis and multi-panel lines may bind wrong axis; no duplicate append on repeated enhancement. |
| FX-016 | C | P1 | Responsive legend only sets scroll when existing legend type is unset; explicit plain survives, and false only returns early. Define off/on/auto and preserve explicit native choices. |
| FX-017 | C | P1 | Axis-label defaults change native auto interval to 0 and disable hideOverlap (320–367), potentially defeating intentional automatic density. Honor authored settings; test responsive behavior. |
| FX-018 | V | P1 | Nested compound-series grouping rewrites display names/legend/tooltip (215–309); verify stable identity, duplicate labels, legend toggles, cross-filter, exports. |
| FX-019 | G | P1 | Per-metric colors/formatters read by shared reader but not applied by common ECharts pipeline. Find per-plugin consumers and ensure labels, axes, tooltip and exports use correct metric identity. |
| FX-020 | G | P1 | Palette, font style, column spacing absent from common reader/application. Bind to native palette/font/barGap options where applicable. |
| FX-021 | G | P1 | Legend display strategy/style absent from common reader/application. Resolve categorical legend vs DHIS2 value legend; avoid duplicate legends. |
| FX-022 | G | P0 | Sort direction, series limit read but not executed by common enhancement. Top N/measure criteria not read; ensure query or post-query semantics, correct order and consistent exports. |
| FX-023 | G | P1 | Pivot-specific hide empty, totals, subtotals, hierarchy, density, headers, separators use shared keys but inspected pivot transform does not directly read those keys. Trace native aliases/render component. |
| FX-024 | G | P1 | Outlier algorithm and threshold declared but not applied in shared pipeline; validate each algorithm and threshold separately; no arbitrary highlight. |
| FX-025 | C | P1 | Options composer appends shared sections to original sections; Series repeats advanced metric editor keys, Style repeats title/density. Global dedupe is selective. Establish exactly one control owner per key. |
| FX-026 | V | P0 | Global movement of x_axis/stack/pivot rows may discard plugin-local defaults, validation, visibility, dependencies or overrides. Preserve native config contracts while relocating controls. |
| FX-027 | V | P0 | Shared transform calls pass formData, while chart runtime may strip undeclared keys or camelize properties. Audit raw, normalized, serialized and transformed forms and all dashboard entry points. |
| FX-028 | V | P0 | Data/Customize renderTrigger values may not reflect required query invalidation; explicit query vs transform vs presentation change contract needed. |
| FX-029 | G | P1 | Faceting docs acknowledge pre-pivoted Cartesian limitations; ensure enhancements apply independently within panels and not only outer chart. |
| FX-030 | V | P1 | Native and shared labels, number formats, colors, title, legend, null display and density may conflict; make precedence explicit. |
| FX-031 | V | P1 | Interaction/export declarations read but require actual host hooks; verify tooltip, cross-filter, drill, zoom, export menu and authorization. |
| FX-032 | V | P0 | Non-ECharts, legacy and custom renderers may receive controls with no consumer; do not use ECharts success as evidence for those plugins. |
| FX-033 | V | P1 | Repeated chart edits, reset, saved reload, dashboard resize, cache and chart switching may leave stale options; test removal and restoration. |
| FX-034 | V | P0 | Native forecasting, annotations, time comparison, rolling windows, contribution and regression can conflict; define ordering and distinct derived-series metadata. |
| FX-035 | C | P1 | Unknown chart flags default to empty object, while negative conditions admit many controls; opt-in capability required, including filter plugins. |
| FX-036 | V | P1 | Shared outlier default 1.5 is suitable as an IQR multiplier but not a universal default for Z-score/MAD; define algorithm-specific defaults. |

## 4. Full shared-key audit inventory

The following inventory covers all 56 names declared in E02 (prefix `dhis2_fx_`). It records the observed shared wiring, not a runtime pass. R = common reader; A = shared ECharts application; D = dedicated reader/consumer must be traced; G = no common parity consumer observed; P = partial or incorrect shared application. Every row needs a per-plugin evidence record.

| Suffix | Stage | Observed | Required observable effect |
|---|---|---|---|
| chart_title | Render | R/A | Title changes or clears; no duplicate dashboard title |
| chart_subtitle | Render | R/A | Subtitle changes or clears |
| chart_title_align | Render | R/A | Actual title alignment |
| chart_title_color | Render | R/A | Title color respects theme and explicit selection |
| null_display | Render/export | R/D | Null presentation without replacing analytical null |
| density | Render | R/A/P | Grid/spacing changes; custom and table adapters |
| reference_lines | Render | R/A/P | Correct axis, panel, line count, label, removal |
| per_metric_formatters | Render/export | R/D | Per-metric precision/format in labels/tooltips/cells |
| per_metric_colors | Render | R/D | Stable color per metric and relevant series |
| enabled_interactions | Interaction | R/D | Real interaction behavior and permissions |
| enabled_exports | Export | R/D | Enabled formats only; correct exported result |
| responsive_legend | Render | R/A/P | Plain/scroll/auto behavior as selected |
| data_labels | Render | R/A/P | None, values, percentages, both, correct denominator |
| log_axis | Render | R/A/P | Logical numeric axis, positive values, orientation |
| sort_direction | Query/shape | R/G | Stable category/order semantics |
| series_limit | Query/shape | R/G | Exactly N ranked series without category loss |
| cumulative_values | Shape | G | Running totals independently per series/panel |
| regression_type | Shape/render | G | Linear, polynomial, LOESS overlays |
| aggregation_type | Query | G | Correct metric aggregation at source grain |
| hide_empty_rows | Shape | G | Empty pivot rows removed, zero retained |
| hide_empty_columns | Shape | G | Empty pivot columns removed, zero retained |
| show_column_totals | Shape/render | G | Correct totals by column |
| show_row_totals | Shape/render | G | Correct totals by row |
| show_column_subtotals | Shape/render | G | Correct hierarchy-level subtotals |
| show_row_subtotals | Shape/render | G | Correct hierarchy-level subtotals |
| completed_only | Query | G | Actual eligible completed records only |
| skip_rounding | Render/export | G | Preserve precision per documented scope |
| range_axis_min | Render | G | Correct logical range minimum, including zero |
| range_axis_max | Render | G | Correct logical range maximum |
| range_axis_steps | Render | G | Documented tick count/interval semantics |
| range_axis_decimals | Render | G | Axis tick precision |
| range_axis_title | Render | G | Logical value-axis title |
| range_axis_title_mode | Render | G | Auto/custom/hidden behavior if exposed |
| range_axis_secondary_enabled | Render | G | Actual secondary numeric axis |
| domain_axis_title | Render | G | Logical category/domain title |
| target_line_value | Render | G | Target line on selected logical axis |
| target_line_label | Render | G | Target label, including empty clearing |
| base_line_value | Render | G | Baseline at specified value, including zero |
| base_line_label | Render | G | Baseline label |
| per_series_axis | Render | G | Correct stable series-to-axis assignment |
| per_series_type | Render | G | Valid independent bar/line/area type |
| color_set | Render | G | Palette changes actual colors |
| font_style | Render | G | Actual text style changes |
| no_space_between_columns | Render | G | Correct bar/category spacing |
| legend_set | Query/render | D | Verify intentionally retired control vs native legend mapping |
| legend_display_strategy | Render | G | Correct categorical/value legend strategy |
| legend_display_style | Render | G | Correct legend visual style |
| display_density | Render | G | Table cell density |
| font_size | Render | D | Pivot and opt-in plugins; custom consumers exist in Cohort Cascade |
| digit_group_separator | Render/export | G | Selected digit grouping, locale-aware |
| fix_column_headers | Render | G | Header remains visible while scrolling |
| fix_row_headers | Render | G | Row headers remain fixed |
| show_hierarchy | Shape/render | G | Real organisation-unit hierarchy, not name guessing |
| show_dimension_labels | Render | G | Dimension labels toggle |
| measure_criteria | Query/shape | G | Validated predicates at intended aggregate grain |
| top_limit | Query/shape | G | Top N rows after specified ranking |
| outlier_analysis | Shape/render | G | Algorithm-specific outlier identification |
| outlier_threshold | Shape/render | G | Threshold affects result with documented units |

Also audit non-prefixed and role keys (`x_axis`, `metrics`, `metric`, `groupby`, `columns`, `stack`, `orientation`, `value_format`, `dhis2_series_dimension`, `dhis2_panel_dimension`, `dhis2_use_variable_axis`, `dhis2_fx_force_axis_legend`, `dhis2_fx_nest_compound_series`, `groupbyRows`, `groupbyColumns`, `metricsLayout`). Inventory all other native controls automatically; do not restrict coverage to the shared list.

## 5. P0 remediation: Trend line

### Reproduction and required behavior

Use an ordinary bar chart with Period as categories, A and B as metrics, breakdown None. Supply Jan–May values A=[10,20,30,40,50], B=[50,40,30,20,10]. Enable Linear under Data > Trend line. Expected original two bar series plus two independently fitted line overlays aligned to the five existing periods. Turning it off removes only the fitted lines. The category axis and original values remain unchanged. Repeat with line, area, horizontal bar and faceted charts. Test actual options and browser output, not only checkbox state.

### Implementation contract

1. Resolve `dhis2_fx_regression_type` to none/linear/polynomial/loess in canonical settings. Normalize raw snake_case and any camelized form consistently. Preserve explicit null/false.
2. Fit each eligible numeric series independently using ordered domain coordinates; use actual elapsed time for irregular periods and documented ordinal coordinates for ordered categorical axes. Reject unordered nominal categories unless user explicitly chooses ordinal fitting.
3. Linear least squares: at least two distinct finite x coordinates. Verify coefficients on known datasets. Polynomial: explicit degree, safe defaults, minimum degree+1 distinct points, numerically stable fitting and bounded degree. LOESS: explicit span, adequate sample support, stable local regression, handling of singular fits. Do not silently substitute another algorithm.
4. Preserve missing observations, zero and negative values. Exclude null/nonfinite points from fit; document whether predicted values at missing positions are shown. No extrapolation beyond observed domain unless a separate explicit forecasting feature is enabled.
5. Add a deterministic derived-series ID, legend label (e.g. Metric A — Linear trend), stable source color, distinct dashed line, source axis and panel, appropriate tooltip. Do not stack fitted lines, count them as original measures, use them for totals or send synthetic values as filter categories. Keep forecast and fitted regression distinct.
6. For horizontal charts swap coordinates via the adapter, not by changing authored roles. For logarithmic axes define fit on original or transformed scale and clearly identify it; reject invalid domains.
7. On insufficient or invalid data, show an explanatory message; never silently do nothing. Unsupported chart families must not expose active regression controls.
8. Switching method, toggling off, filtering, changing metric/period, saving/reloading, cross-filtering and dashboard resize must recompute/remove correctly. Derived overlays must not accumulate after repeated transform calls.

Acceptance: linear fit on A and B matches original values within floating tolerance; noisy data produces expected coefficients verified independently; irregular intervals, constant y, duplicate x, sparse/null data and invalid methods have deterministic outcomes. Test polynomial and LOESS independently against trusted fixtures. Add browser visual evidence for each supported algorithm and each supported chart family.

## 6. Chart-by-chart option audit matrix

The following are registered families observed in MainPreset.js, plus conditional and nested registrations that must be enumerated dynamically. The rows describe mandatory verification scope, not claims that every native option is broken. ECharts shared pipeline calls were individually observed in Timeseries, MixedTimeseries, Pie, Heatmap, Waterfall and BoxPlot transforms. Table, Pivot, Summary, StockStatus and CohortCascade transforms were sampled separately. Other families are pending detailed runtime/consumer verification.

| Chart family / plugin | Data options to verify | Customize options to verify | Priority gap / acceptance |
|---|---|---|---|
| Timeseries Bar / horizontal | category, metrics, breakdown, aggregation, sort, limits, cumulative, trend, time grain, filters | stack, 100%, orientation, gap, axis titles/bounds, log, labels, legend, reference lines, color, formatter | FX-001–022; preserve categories and source series |
| Timeseries Line / smooth / step | temporal order, missing periods, rolling, time compare, regression, forecast, contribution | line style, markers, smoothing, step position, opacity, axes, labels, zoom | Distinct derived overlays; preserve step/smooth semantics |
| Timeseries Area | same as line, cumulative, contribution | stack, area opacity, boundaries, dual axis, labels | Correct area baseline and percentages |
| Generic ECharts Timeseries | all applicable role, temporal and post-processing keys | native and shared options | Inspect registered viz alias and transform reuse |
| Mixed Timeseries | both query groups, metrics, dimensions, time offsets, filters, independent limits | chart type A/B, dual axes, axis assignment, stack, legends, line style | Keep per-query identity; no axis mixing |
| ECharts Scatter | x/y metrics, dimensions, row limit, nulls, outliers, eligible regression | point size, opacity, labels, axes, color, legend | Fit only numeric axes; correct outlier flags |
| ECharts Bubble / legacy Bubble | x/y/size, grouping, metric grain, filters | size range, scale, opacity, legend, tooltip | Preserve size metric; distinguish legacy adapter |
| Waterfall | ordered contributions, subtotal/total, signs, nulls | positive/negative/total colors, labels, axis, connector | Do not sum derived totals twice; gate trend |
| Box Plot | sample grain, grouping, quartile method, whiskers, limits | whiskers, outlier markers, box style, axes | Correct statistical results; no generic stack |
| Histogram | raw numeric observations, bins, normalization, filters | bin width/count, opacity, axes, legend | Preserve bin boundary semantics; no arbitrary stack |
| Violin Distribution | sample distribution, categories, bandwidth | violin width, quartiles, points, color, axis | Correct density and bandwidth; gate unsupported options |
| Control Chart | observed sequence, center line, control limits, rules | limit styling, flags, annotations, axes | Distinguish control limits, regression and reference lines |
| Pie / Donut | metrics-as-slices, dimension slices, facets, sorting, limits, filters | inner/outer radius, labels, percent, legend, colors | No Cartesian controls; valid whole and denominator |
| Funnel | ordered stages, metrics, filters, limits | orientation, sort, gap, labels, colors | Preserve stage order and denominator; no automatic regression |
| Treemap | hierarchy, size metric, optional color metric, limits | color scale, labels, border, drill | Hierarchy and size preserved |
| Sunburst | hierarchy levels, measure, filtering | radial layout, labels, colors, drill | No loss of parent/child totals |
| Radar | spokes, metrics, dimensions, normalization | scale, fill, line, legend, labels | Metric units and spoke scales validated |
| Heatmap | row/column roles, metric, aggregation, sort, missing cells | color scale/range, labels, cell gap, axes, legend | Distinguish zero and null, correct color domain |
| Calendar Heatmap | date grain, metric, missing dates, filters | calendar layout, week start, color domain, labels | Correct calendar cells, not generic regression |
| Sankey | source/target, weight, aggregation, filters | node/link color, width, layout, labels | Correct edge weights and cycle handling |
| Graph | nodes/edges, weights, dimensions | layout, sizes, force parameters, labels | Graph-specific capability only |
| Tree | hierarchy, value, depth | orientation, collapse, labels, node size | Tree hierarchy and expansion |
| Gantt | task, start/end, grouping, progress | timeline, colors, labels, zoom | Validate date intervals; no generic cumulative |
| Chord / Partition / Rose | relationships or categories, weights, aggregation | radial layout, labels, colors, legend | Native-specific roles and rendering; no shared unsupported axis options |
| Horizon / Compare / Time Pivot | time grain, grouping, comparison, filters | band/line styles, axes, labels, legend | Legacy query and renderer contracts |
| Parallel Coordinates | numeric dimensions, grouping, filters | axes ordering, brushing, color, opacity | Each dimension retains its own scale |
| Paired T-test | paired samples, grouping, test semantics | result display, precision | Statistical correctness; no generic trend/stack |
| Big Number / Total / Period-over-period | primary metric, comparison period, aggregation, filters | number format, sparkline where supported, thresholds, font, title | Distinguish sparkline, comparison and regression; conditional registration |
| Gauge / Bullet | value, target, min/max, thresholds | segments, colors, number format, needle/target | Correct target and range; no generic chart axes |
| Comparison KPI | primary/comparator, time context, aggregation | delta direction, colors, units, precision | Absolute/relative comparison and zero denominator |
| Summary | multiple metrics, grouping, comparison, trends, filters | layout, font, units, number format, trend indicators | Inspect grouped-trend suppression and state gates |
| Marquee KPI / Slideshow | metric content, query filters, slide sources | animation, timing, font, layout, title | Presentation controls only; no unrelated analytics controls |
| Ranked Variance | ranking metric, comparator, top N, sort | variance colors, zero axis, labels | Correct sign and ranking |
| Cohort Cascade | stages, denominators, ordering, aggregation | colors, font, density, value format, labels | Existing custom font consumer; confirm no regressions |
| Stock Status | thresholds, stock values, aggregation, grouping | status colors, null display, density, font, format | Existing custom null/density/value formatter; verify all states |
| Age-Sex Pyramid | age group, sex, measure, ordering | mirrored axes, percent, colors, legend | Preserve logical positive values and mirrored display |
| Small Multiples | panel roles, child type, metrics, filters, limits | shared/free scales, layout, labels, per-panel options | No loss of pre-pivoted Cartesian panels |
| Table / AG Grid (conditional) | aggregate/raw mode, metrics, dimensions, sort, pagination, limits | column format, conditional colors, totals, search, nulls, headers | Query and server pagination consistency; no chart axes |
| Pivot Table v2 | rows, columns, values, position, aggregation, totals, filters | hide empty, subtotals, hierarchy, density, font, sticky headers | Verify native aliases and total semantics |
| Time Table | time roles, comparisons, aggregation | formatting, conditional styles, labels | Correct chronological columns and comparison |
| Word Cloud | word/category, weight, limits, filters | font scale, rotation, color | Real font and orientation effects |
| Handlebars | template, query results, fields | template formatting, escaping, sanitization | Prevent injection; no unrelated chart controls |
| DHIS2 Map / UG Maps / Vital Maps | boundary level, org-unit IDs, metric, period, filters, joins | choropleth, bubbles, labels, legend, basemap, zoom, layer visibility, animation | Real spatial joins and metric color domain; no Cartesian controls |
| Country Map / World Map / MapBox / Cartodiagram | geographic keys, metric, grouping, filters | color/size scales, labels, legend, projection | Distinct adapters; validate unmatched locations |
| DeckGL preset (all child plugins) | spatial coordinates, geometry, metric, layer, filters | viewport, scale, opacity, layer styles, tooltip | Enumerate every registered child viz; verify independently |
| Dashboard filter plugins | filter fields, default, dependencies, scope | applicable display options only | Never expose analytical chart controls on filters |
| Custom DHIS2Charts implementation | legacy category mode, dimensions, metrics, swap, panels | custom renderer labels, colors, legend, titles | Verify actual registration; align with role resolver without assuming active plugin |

## 7. Canonical option execution contract

Extend existing chart capability architecture; do not introduce a competing parallel engine. Each option descriptor must define stable key, aliases, value schema, default/unset behavior, allowed chart types, dataset eligibility, dependencies, execution stage, consumer, conflict policy and test IDs. Use positive capabilities (e.g. supportsRegression, supportsNumericAxis, supportsCompletionFilter), not broad negative conditions. Distinguish supported, unsupported, and temporarily unavailable with reason. Never expose a selectable no-op as supported.

Execution stages:

- Query: roles, filters, completion, aggregation, query-grain limits, time grain; regenerate query context and cache identity when required.
- Shape: ordering, pivot/unpivot, series ranking, cumulative, measure predicates, statistical overlays; retain stable identities and original values.
- Presentation: chart type, axis, color, formatting, labels, legend, spacing, annotations; no unnecessary query when source data is sufficient.
- Interaction/export: apply real event handlers, scope, permissions, export policy and data contracts.

Resolve raw authored state once. Preserve false, zero, empty string and explicit null; do not use truthiness for meaningful values. Never let shared defaults override explicit native settings. Migrate existing saved chart aliases deterministically; when conflicting explicit values exist, use documented precedence and surface conflicts. Retain settings per chart family when switching; don't silently reapply incompatible options. Ensure current query and chart render are synchronized after asynchronous requests. Apply transforms immutably and idempotently.

## 8. Claude: autonomous implementation instructions

Act as principal software engineer, visualization engineer and QA lead. Work in the user's active development branch. Preserve all existing changes and parallel terminal sessions. Fetch remote references safely; do not reset, force-checkout, discard, merge or open a PR without authorization. Read existing chart-engine-v2 documents and the companion Data Options audit. Revalidate all findings against current code; report changed paths and branch SHA. Do not claim runtime failures based solely on missing strings.

### Phase A — Exhaustive inventory and baseline

Generate an inventory from the *effective* chart control registry after MainPreset and global enhancement registration, covering feature flags, DeckGL child plugins, native filters and custom registrations. Expand every control row including shared-control references, overrides, dynamic choices, conditional visibility and renderTrigger. Record duplicates, orphaned keys, missing defaults, invalid choices, conflicting aliases and unsupported capabilities. Trace each key from declaration through state, serialization, buildQuery, backend query schema, postprocessing, transformProps, component/rendering, dashboard, exports. Search snake_case, camelCase, constants, aliases and native keys; do not equate a test or declaration hit with a consumer.

Suggested local commands (adapt to actual workspace tooling):

```bash
cd superset-frontend
rg -n 'dhis2_fx_regression_type|regressionType|cumulativeValues|aggregationType|completedOnly' src plugins packages
rg -n 'ENHANCED_FORM_KEYS|dhis2_fx_|applyEnhancementsToECharts|readEnhancedOptions' src plugins packages
rg -n 'controlPanelSections|controlOverrides|formDataOverrides|renderTrigger|visibility|mapStateToProps' src/visualizations plugins
rg -n 'applyChartEnhancementsGlobally|applyPanelFacetsGlobally|getChartControlPanelRegistry' src packages
```

Include backend query models, processors and cache paths in inventory. Generate `chart-option-coverage.json` with one row per chart × effective control × meaningful state. Required fields: vizType, renderer, tab, section, key, value schema, aliases, native defaults, control source, visibility, capabilities, renderTrigger, query consumer, shape consumer, render consumer, persistence, test IDs, expected effect, actual effect, status, evidence and defect ID. Count unique applicable options, not duplicated rows. Derive reports from this inventory.

### Phase B — Correct P0 analytical behavior

Fix trend lines as specified; then cumulative, aggregation, completed-only, sorting, limits, criteria and role resolution. Map aliases to native controls where semantics match. Running totals are per series/panel after chronological ordering; prevent cumulative of cumulative or ratios without valid policy. Apply aggregate predicates at the intended grain, not raw rows by mistake. Distinguish top N categories, top N series and row limits. Rank deterministically with null/tie policy. Apply row/series limit before or after pivot according to documented semantics. Ensure dashboard filters and exports use identical data scope. Avoid changing the source dataset or underlying saved metric definitions.

### Phase C — Correct Customize behavior

Implement logical axes and explicit precedence; support min/max zero, negative, log validation, tick count/interval, title, decimals, dual axes, reference lines, palette, per-metric colors and format, font, bar spacing, labels and legend. Use series IDs rather than display text. Ensure native and shared controls cannot contradict one another. Support explicit off and clearing. Replace raw JSON user controls with validated structured editors for axis/type/criteria if appropriate, retaining backward-compatible stored form. Preserve annotations and native chart-specific options.

### Phase D — All chart-family adapters

For each registered visualization, prove the complete option inventory using actual data, not only code. Custom React, legacy NVD3, tables, maps and DeckGL need appropriate consumers; no universal ECharts-only fix. Remove or disable unsupported choices only with a clear reason and migration handling; do not hide an option simply because implementation is missing when the feature is intended and feasible. Preserve all native working options. Ensure no filter plugin receives generic analytical controls. Verify query-affecting changes actually requery, and render-only changes update without stale cache or unnecessary network requests.

### Phase E — Regression and evidence

Add test layers for descriptors, visibility, serialization, query context, backend query integration, transformations, renderer options, browser interaction, dashboard, save/reload and exports. Run repository-prescribed lint/type checks and relevant test suites; use the actual package manager and commands documented in the checked-out repository. Record exact commands, outcomes, counts and failures. No blanket test skipping, arbitrary hardcoded values or dummy handlers. Where a browser or database is unavailable, mark runtime coverage blocked rather than passed.

## 9. Acceptance test catalog

| Test | Fixture/action | Required assertion |
|---|---|---|
| T01 | A/B monotonic periods; Linear | Two original bars + two fitted lines; exact fitted values |
| T02 | Enable Polynomial then LOESS | Correct independent algorithms and no stale series |
| T03 | Turn trend None; save/reload | Derived series removed; original roles and values unchanged |
| T04 | Sparse, negative, constant, irregular time | Defined fit behavior; no crash or silent fallback |
| T05 | Horizontal, dual axis, facets | Correct coordinate, axis and panel for every fitted line |
| T06 | A=[10,20,30], B=[3,4,5]; cumulative | A=[10,30,60], B=[3,7,12]; panel reset |
| T07 | Aggregate [2,4,9] | Sum 15, avg 5, count 3, min 2, max 9; explicit stddev/variance convention |
| T08 | Completed/incomplete/unknown metadata | Correct eligible record filtering; unsupported message otherwise |
| T09 | Decimal 1.234567, null, zero | Precision policy; source untouched; null not zero |
| T10 | Period ordering across years | Chronological order, no metric loss |
| T11 | Top N, series limit, criteria | Correct ranked keys, category domain, tie/null policy |
| T12 | Axis min=0, max=100, steps, decimals | Exact logical axis properties and visible ticks |
| T13 | Log on horizontal/mixed chart | Correct numeric axis; invalid domains explained |
| T14 | Target/base zero and dual axes | Correct markLine(s), labels, no duplicates |
| T15 | Secondary axis and per-series type | Correct y/xAxisIndex and series type after reload |
| T16 | Data labels none/value/percent/both | Explicit off; correct text/denominator |
| T17 | Legend responsive on/off, label interval | Actual behavior at narrow/wide sizes; native explicit choices preserved |
| T18 | Palette/font/gap/per-metric colors | Actual renderer style and stable metric identity |
| T19 | Duplicate verbose labels and multi-dimension series | Unique IDs, correct values, legend and cross-filter |
| T20 | Pivot rows/columns, values position | Correct pivot layout and saved configuration |
| T21 | Pivot empty/null/zero and totals | Only genuinely empty rows/columns removed; correct totals/subtotals |
| T22 | Pivot scroll, hierarchy, font, separator | Actual DOM scrolling, correct hierarchy and number text |
| T23 | Outlier IQR/Z/MAD, threshold | Matches algorithm-specific fixture; none clears markers |
| T24 | Pie metrics as slices, donut, percent | Correct whole, labels, palette and radius |
| T25 | Scatter/box/histogram/violin | Correct stats, points, bins, capability-specific styles |
| T26 | Maps and DeckGL | Correct spatial joins, color domain, layer and tooltip state |
| T27 | KPI/summary/custom React | Each offered format, comparison, trend and layout works |
| T28 | All native plugins | Every meaningful control state changes intended output or explained unsupported |
| T29 | Query vs render trigger | Correct request count, cache invalidation and updated chart |
| T30 | Save/reload/dashboard/chart switch | Explicit values preserved; no stale options |
| T31 | Reset/default/off/clear/repeated transforms | Reversible, idempotent; no duplicate overlays |
| T32 | Export and cross-filter/drill | Same source scope, correct identities, permissions |
| T33 | Unknown type, filter plugins | No unsupported analytical controls |
| T34 | Old saved charts with aliases | Deterministic migration, no unintended visual change |
| T35 | Multiple options together | Regression+stack+facet+filter+reference; correct independent behaviors |

## 10. Documentation and completion gates

Maintain the following under `docs/osx-dec-changes/chart-engine-v2/`:

- `Chart_Options_Functionality_Audit.md` (this audit, updated with verified causes)
- `Chart_Options_Registry_Inventory.json` and a readable chart-by-chart matrix
- `Chart_Options_Execution_Contract.md`
- `Trend_Line_Implementation_and_Validation.md`
- `Chart_Options_Regression_Results.md`
- `Chart_Options_Change_Log.md`
- evidence folder with dated screenshots, query contexts, result fixtures and test output (no secrets or identifiable health records).

Report separate percentages: inventory coverage = inventoried controls / discovered controls; implementation coverage = verified implemented applicable control contracts / total applicable contracts; runtime coverage = passed runtime cases / required runtime cases. Report blocked, failed and unsupported separately with rationale. A control counts as implemented only when its advertised effect is wired and verified at the relevant stage. No mapped-only completion. Do not claim 100% until all mandatory applicable cases have evidence, existing chart behavior is preserved and blockers resolved. Prioritize fixing actual behavior over rearranging UI. Keep the interface compact, consistent with the existing design, without unnecessary decorative controls.
