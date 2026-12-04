# DHIS2 Superset — Chart engine audit and unified chart authoring architecture

**Review draft | 3 December 2026**  
**Repository:** [socaya/dhis2-superset](https://github.com/socaya/dhis2-superset/tree/martbasev1)  
**Branch:** `martbasev1`  
**Reviewed commit:** [`1962d14b55abbaf1e22ad369b5436d83d3479d21`](https://github.com/socaya/dhis2-superset/tree/1962d14b55abbaf1e22ad369b5436d83d3479d21)  
**Purpose:** design review before implementation; no repository changes authorized or made.

## 1. Executive assessment

The engine has progressed significantly: unified chart options, DHIS2 default aggregation, metric-name pivoting, custom legend sets, chart colour persistence, and DHIS2-style controls are present in the reviewed branch. However, the current architecture still treats flexible chart layouts as modifications to legacy plugin contracts rather than a first-class visual encoding model. That explains why a change to an axis or variable selection can require changes across query builders, response reshaping, control panels and chart-specific transformations.

**Recommendation:** replace the user-facing Data Variables Off/Auto/On switch with explicit field placement. Select measures and dimensions once, then assign them to chart-specific visual roles. For Cartesian charts, a virtual **Measure names** field should be available in Categories (X), Series, and Facets; **Measure values** should be available in Values (Y). For a pie, the equivalent roles are Slice and Size; for a map, Geography and Colour/Size; for a pivot, Rows, Columns and Values. No universal X-axis should be forced onto every chart.

The proposed architecture is not a rewrite of Superset's rendering libraries. Retain working plugins, introduce a typed chart specification, compile it into validated query and render contracts, and gradually replace the scattered compatibility shims. Excel's Select Data and Switch Row/Column are useful interaction models; DHIS2's dimension layout and modern visual encoding systems offer additional guidance. The key is separating data availability, visual assignment, analytical calculation and formatting.

### Evidence and limitations

This is a source-grounded architectural audit of the pinned remote commit. Current registry, shared capability flags, variable bridge, global option composer, axes controls, ECharts enhancement helper, Timeseries query/transform, Pie and Heatmap transforms were inspected directly. The repository's earlier chart-gap and capability documents were also read. Every registered chart family is included in the review matrix below, but individual control panels, queries, transforms and renderer implementations for every plugin have not all been independently inspected in this session. The matrix therefore contains explicit **verification requirements**, not a claim that every listed potential gap is a confirmed defect. No builds, live DHIS2 queries, browser tests, migrations or regression tests were executed. Current local unpushed work and Ex057 repositories are outside scope. Do not treat this document as production acceptance or an exhaustive proven bug count.

Evidence classes: **C** = directly confirmed from current source; **D** = documented in earlier repository audit (may be superseded); **R** = architectural risk inferred from inspected source; **V** = chart-specific verification/acceptance requirement, not a proven existing defect. Priorities: P0 data correctness/security, P1 core authoring/persistence, P2 advanced capabilities, P3 refinement.

## 2. Confirmed architectural findings

| ID | Evidence / finding | Impact | Priority | Required change |
|---|---|---|---|---|
| CE-01 | C: `selectedVariables.ts`, `usesVariableAxis` correctly distinguishes off/on and checks X selection for Auto; `preprocessForVariableAxis` with `autoTrigger:false` instead checks `if (!explicit)`. Nonempty strings `off` and `auto` are truthy. Timeseries, Pie and Heatmap call that branch. | Explicit Off may still pivot; Auto may ignore an assigned X field; boolean and string representations differ. User's observed success is not proof across adapters. | P0 | Central enum decoder, eligibility and one resolver; exhaustive tests for missing/null/boolean/string states. |
| CE-02 | C: bridge returns unchanged for fewer than two metrics even when On is selected. | UI wording “Always” does not match implementation; single measure cannot become a labelled category through that route. | P1 | Explicit Measure names role supports one or more compatible measures. |
| CE-03 | C: `preprocessForVariableAxis` infers series columns from all keys of first returned row except metric labels. | Period, helper columns, identifiers, annotations or extra metadata can become phantom series; missing first-row keys alter inferred schema. | P0 | Use declared query schema and assigned dimension IDs, never infer roles from arbitrary row keys. |
| CE-04 | C: wide reshape joins dimension values with ` - ` and maps null to empty; writes cells by group key. | Composite key collisions, null/empty collisions and silent last-row-wins on duplicate groups. | P0 | Typed tuple keys, explicit grain validation, duplicate detection and declared aggregation. |
| CE-05 | C: synthetic column names are literal `Metric` and `Value`; metric labels and group labels are used as object keys. | Collision with real fields, repeated metric labels, group named Metric/Value; ambiguous identities. | P0 | Stable opaque IDs, separate display names, collision-safe normalized result model. |
| CE-06 | C: wide output contains one column per group but synthetic metric still references `Value`; groupby is retained/appended depending on role; Pie and Heatmap use different contracts. | Required columns may not exist after reshaping; chart-specific compatibility risk. | P0 | Typed per-role adapters; long result shape with deliberate renderer-specific pivot, no generic form-data mutation. |
| CE-07 | C: only `queriesData[0]` is reshaped, while other responses are retained. | Comparisons, confidence intervals, annotations or multi-query charts can become misaligned. | P0 | Named result channels and explicit multi-query contract. |
| CE-08 | C: bridge merges raw form data over normalized form data and patches both; synthetic label map and column types rebuilt. | Two competing sources of truth, possible snake/camel mismatch and metadata loss. | P1 | Normalize once at deserialize boundary; separate persisted spec, query schema and render schema. |
| CE-09 | C: `flagsByVizType.ts` returns `{}` for unlisted types; `dataSection.ts` uses negative exclusions and `axesSection.ts` excludes only a few families. | Unknown or axisless plugins can receive irrelevant controls; Radar/map/graph controls may leak Cartesian concepts. | P1 | Positive capability declarations for every registry key; unknown capability means no optional control. |
| CE-10 | C: `applyGlobally.ts` defines eligible chart set including Mixed Timeseries and presentational charts while newer flags exclude them; global installer does not consult that set in the shown pipeline. | Eligibility drift; registry list and actual control exposure can disagree. | P1 | Single capability registry shared by UI, query compiler, migration and renderer. |
| CE-11 | C: `optionsComposer.ts` appends shared sections to original sections; global dedupe targets only selected filter keys and labels. | Multiple controls for same semantic feature; plugin-native and shared defaults can conflict. | P1 | Deduplicate by semantic option ID; one canonical control per option and deterministic override precedence. |
| CE-12 | C: filter dedupe relies on section label `Filters`, removed sections on English display strings. | Localization or renamed sections may leave duplicate filters or remove wrong controls. | P1 | Stable section identifiers, not translated labels. |
| CE-13 | C: `applyToECharts.ts` log helper modifies Y axes except categories; horizontal value axis may be X; time axes are not excluded. | Incorrect scale assignment and misleading display. | P0 | Apply scale to declared quantitative axis only; validate values/domain and orientation. |
| CE-14 | C: shared data-label helper uses `{d}%` for percentages on arbitrary series; `none` returns without clearing native labels. | Percent semantics unsupported for many marks; disabling shared labels may not disable plugin-native labels. | P1 | Typed mark-specific labels and explicit off/auto/override precedence; calculate percentages with defined denominator. |
| CE-15 | C: reference lines attach to first series only; secondary axis association absent in shared helper. | Wrong axis/panel for targets and thresholds. | P1 | Reference lines bound to axis/measure/facet IDs. |
| CE-16 | C: shared ECharts helper applies title, density, log, labels, reference lines, responsive legend and theme colours only. Shared control existence does not establish renderer consumption of every enhanced field. | Options can appear functional but be ignored or inconsistently applied. | P1 | Option-to-consumer traceability and change-effect tests for every exposed control, including non-ECharts plugins. |
| CE-17 | C: `dataSection.ts` offers universal aggregation/completed-only and broad cumulative/regression choices. | Invalid options for maps, nominal axes or unsupported source types; possible no-op control. Runtime consumer coverage not established. | P0/P1 | Source-aware and chart-aware eligibility; explicit operation stage and effect. |
| CE-18 | R: Timeseries query builds existing groupby/pivot contract while variable bridge acts after query; switching roles may require different query grain but be treated as render-only. | Inappropriate aggregation, stale query response and silent data loss. | P0 | Determine query grain from roles before request; render-only only when the existing result proves sufficient. |
| CE-19 | C/D: `MainPreset.js` now folds native DHIS2 Bar/Pie into core, whereas earlier matrix counts both. | Outdated inventory and acceptance tests may count retired plugins. | P1 | Derive inventory from registry at CI time; validate migrated saved charts. |

## 3. Proposed authoring experience

### 3.1 Terminology and responsibility

| Term | Meaning |
|---|---|
| Data source | Dataset, DHIS2 connection or serving table, with metadata and permissions. |
| Measure | Quantitative field/expression with aggregation, unit, format and stable ID. |
| Dimension | Categorical, temporal, spatial or ordered field used for grouping, filtering or identification. |
| Measure names | Virtual categorical field representing the selected measure IDs; display label resolved separately. |
| Measure values | Virtual numeric field representing the corresponding selected measure values, with measure metadata retained. |
| Visual role | Placement of a field or expression in category, value, colour, size, shape, facet, hierarchy, etc. |
| Series | Identified group of marks, not a synonym for metric or dimension. |
| Axis | Coordinate scale and display configuration; may be categorical, quantitative, temporal or ordinal. |
| Filter | Restriction of input or aggregate results, never automatically a series. |
| Facet | Independent chart panel sharing a spec with optional independent scales. |
| Legend set | Named classification or palette with stable ID/version, explicit interval and missing-value semantics. |

### 3.2 Recommended Explore layout

Keep the existing Explore shell and dashboard integration. Use one compact authoring panel and live canvas; no duplicate controls in separate tabs. A proposed outline:

```text
Chart type / dataset / Save / Run / Undo / Redo
+---------------------------+----------------------------------------+
| Data | Layout | Style     | Live chart                             |
|                           |                                        |
| DATA                      |    [preview]                           |
| Measures                  |                                        |
|   + ANC1                  |    Clear axis titles and legend        |
|   + ANC4                  |                                        |
| Dimensions                |                                        |
|   + Period                |                                        |
|   + Region                |                                        |
| Filters / parameters      | Data preview | Query | Diagnostics     |
+---------------------------+----------------------------------------+
```

**Data:** source, selected measures, dimensions, source grain, temporal grain, filters, parameters, calculations and limits. Each measure supports aggregate, label, unit and number format with metadata defaults. Selection makes fields available, not automatically grouped. Distinguish available fields from active query fields to avoid unnecessary groupby.

**Layout** (may be called Axes & Layout for Cartesian): assignment shelves with drag/drop and accessible keyboard/select alternatives. Category (X), Value (Y), Series/Colour, Secondary value axis, Facet rows/columns, Tooltip. Each shelf validates type, cardinality and statistical suitability. For horizontal bars use category/value terminology and map to screen Y/X. Provide Swap categories and series, Move measures to categories, Transpose table, and suggested layouts as explicit actions, not hidden rules.

**Style:** chart title/subtitle, axes formatting, series styling, labels, legend, palette/legend sets, grid, padding, background, annotations, tooltip, interaction and export. Subsections adapt to mark type. Preserve native unique options. Add a clear reset per section; distinguish inherited default and explicit override. Never let formatting change query grain implicitly.

**Advanced:** calculations, comparison, sorting, missing data, ranking, normalization, forecasting, statistical parameters and performance limits should appear under the appropriate semantic section, rather than one catch-all panel. Indicate whether change requires querying or is instant. No options that silently do nothing.

### 3.3 Replace Off/Auto/On with actual assignments

| Legacy setting | Equivalent explicit layout | Migration caveat |
|---|---|---|
| Off with Period X | Category = Period; Values = selected measures; Series = Measure names (+ explicit grouping) | Off does not inherently mean Period; preserve any selected dimension or actual legacy default. |
| Auto with X selected | Category = selected X; Values = measures; Series = Measure names (+ grouping) | Resolve once using chart-specific historical behavior, not a persistent heuristic. |
| Auto with empty X, multiple metrics | Category = Measure names; Values = Measure values; Series = assigned dimension(s) | Only where the mark and measure units permit; otherwise request explicit mapping. |
| On | Measure names in category/slice/appropriate role; Measure values in quantitative role | One measure is valid if the mark supports it; unsupported historical states require warning. |

Do not simply hide `x_axis` in the Data tab and move the exact same control to Style. The field is an analytical role; style is formatting. Move its authoring ownership into Layout, retaining compatibility with native `x_axis` in serialization adapters. Keep the old switch as a read/migration compatibility field, not a second source of truth. Provide a migration preview and do not silently reinterpret existing charts that currently render incorrectly.

### 3.4 Worked examples

Use illustrative data only:

| Period | Region | ANC1 | ANC4 |
|---|---|---:|---:|
| Jan | North | 120 | 80 |
| Jan | South | 100 | 60 |
| Feb | North | 130 | 90 |
| Feb | South | 110 | 70 |

Assuming additive counts, with all periods/regions included:

| Desired result | Category / primary role | Value | Series / other role | Correct output |
|---|---|---|---|---|
| Compare metrics | Measure names | Measure values | None | ANC1=460, ANC4=300 |
| Compare metrics by region | Measure names | Measure values | Region | North: 250/170; South: 210/130 |
| Compare regions by metric | Region | Selected measures | Measure names | North: 250/170; South: 210/130 |
| Monthly trends | Period | Selected measures | Measure names | Jan: 220/140; Feb: 240/160 |
| Monthly trend by region | Period | Selected measures | Region + Measure names | Four distinct series, two months |
| Small multiples | Period | Measure values | Facet = Measure names; Series = Region | Two panels with regional trends |
| Heatmap | Region (X), Period (Y) | Colour = ANC1 | Tooltip = ANC4 | Four cells; tooltip from same grain |
| Pie | Slice = Region | Size = ANC1 | None | North 250; South 210 |
| Pivot | Rows = Region, Columns = Period + Measure names | Values = selected measures | Totals declared | Four metric/period columns |

ANC1 and ANC4 are overlapping service counts; they should not automatically become pie slices representing a meaningful whole. A separate example of mutually exclusive categories (male/female counts within a defined population, or mutually exclusive outcome counts) can use Measure names as slices if the user confirms the denominator. A rate plus a count must not be stacked or summed. When units differ, use independent axes/facets or separate charts.

## 4. Target technical architecture

```text
Dataset metadata + permissions + saved chart
                |
        Schema normalization / migration
                |
       ChartSpec v2 (single source of truth)
                |
        Capability & semantic validator
                |
       Query planner / aggregation planner
                |
       Existing Superset/DHIS2 query adapters
                |
       Typed results + schema + lineage
                |
       Explicit analytical transforms / role projection
                |
       Renderer adapter + style compiler
                |
       ECharts / legacy / table / map / custom view
                |
       Selection events, tooltips, exports, dashboard
```

### 4.1 Illustrative versioned contract (proposal, not existing API)

```ts
interface ChartSpecV2 {
  version: 2;
  vizType: string;
  dataset: { id: string; type: string; schemaVersion?: string };
  data: {
    measures: MeasureRef[];
    dimensions: DimensionRef[];
    filters: FilterExpression[];
    time?: TimeSpec;
    calculations: CalculationSpec[];
    limits: LimitSpec;
  };
  layout: {
    roles: Record<string, FieldBinding[]>;
    orientation?: 'vertical' | 'horizontal';
    axes?: AxisBinding[];
    facets?: FacetSpec;
  };
  style: { axes: Record<string, AxisStyle>; series: SeriesStyleRule[];
    legend: LegendStyle; labels: LabelStyle; tooltip: TooltipStyle;
    palette?: PaletteRef; referenceLines: ReferenceLine[] };
  interactions: InteractionSpec;
  compatibility?: { legacyFormData: Record<string, unknown> };
}
// Proposed field bindings: physical IDs, measure IDs, virtual measure names/values.
// MeasureRef includes expression or field identity, aggregate, unit, format and order.
// Axis IDs and series IDs are durable; labels may change independently.
```

Define discriminated unions for mark-specific layouts, not arbitrary role strings at runtime. Use stable IDs independent of display labels and translated names. Preserve raw legacy fields until migration is verified. Validate at frontend and backend trust boundaries; never execute arbitrary user expressions as SQL without existing Superset authorization and sanitization.

### 4.2 Capability registry

Every registered key declares required and optional roles; type and cardinality; support for virtual measures; query mode (raw/grouped/multi-query/spatial); supported transforms; actual style options and renderer consumers; interaction/export capabilities; defaults and migration. Unknown plugins must fail closed for optional features. Feature-gated plugins have conditional availability. Expose one canonical option ID per concept; assert registry coverage and duplicate controls in CI. Chart type switching must map compatible roles, retain unused assignments in a reversible draft, and warn on incompatibility rather than discard data silently.

### 4.3 Query and result correctness

- Compile grouping from roles, not every selected field. Tooltip-only dimensions require an explicit grain or aggregation policy; reject accidental query expansion.
- Resolve DHIS2 metadata aggregation (SUM, AVERAGE, COUNT, LAST, numerator/denominator, etc.) and source grain. Respect user overrides where meaningful. Do not sum averages/rates; weighted and non-additive indicators require correct rollup or explicit unavailable status.
- Preserve period IDs, calendar ordering, fiscal/custom periods, relative period evaluation anchor and timezone; keep period label separate from value. Filters must use real IDs.
- Resolve organisation unit UID/hierarchy, boundary levels, category option combos and disaggregation without double counting parent/child totals or ALL categories.
- Distinguish raw observations, aggregated values, null, zero, suppressed, unavailable and not applicable. Default missing data to null; zero-fill/interpolation only explicit and permitted.
- Return named result channels (primary, comparison, annotations, auxiliary), field metadata, query grain, stable series tuples, lineage, truncation and warnings.
- Reshape wide/long only after validating grain. Do not silently overwrite duplicates. Avoid label-key collisions by typed field IDs and tuple maps.
- Preserve ordering of measures and dimension sort semantics; visual orientation does not reverse the underlying semantic order.
- Limit cardinality, series count, rows, cells and facets before memory expansion; disclose truncation and partial results. Cache by normalized query, permissions, data revision and period anchor, not styling.
- Requery when aggregation, filters, grouping, time grain, metric expression or required result fields change. Reuse result for style or compatible layout only if schema/grain proves sufficient.

### 4.4 Style and interaction contract

A renderer adapter should declare each supported style and its actual output mapping. Explicit author override wins over plugin defaults, inherited theme, then system fallback; native and new options must reconcile through one canonical setting. Per-measure number format must apply to tooltip, data label, axis (when compatible), table and export. Per-series styling binds to stable series IDs with measure/group fallback. Use deterministic colour assignment, preserve saved colours across reload/dashboard, distinguish categorical palette from numeric classification, and define custom legend precedence, interval inclusion, null/out-of-range style, accessibility and versioning. Do not expose logarithmic scale for nonpositive values without explicit handling. Percent labels require defined denominators. Dual axes require independent units/scales and clear labelling. Reference lines bind to correct axis and panel. Cross-filter events emit original dimension IDs, not virtual labels; clicking a measure name should not filter unrelated datasets as if it were a physical field. Drill-down and exports must use the same permissions and grain as the chart.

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

## 7. Implementation plan and priorities

### Phase 0 — protect the baseline

Work on the existing `socaya/martbasev1` only, following the user's single-branch policy. Pull with fast-forward only after confirming working tree status. Record pinned baseline and test results. Do not automatically merge upstream or create PRs. Build current registry inventory and enumerate every native and shared option with owner, semantic ID, type, default, visibility predicate, persistence key, query consumer, transform consumer, renderer consumer and test. Identify unsupported/no-op/duplicate options by actual code and runtime tests. Preserve current functioning charts and custom legend sets. No code changes are part of this review draft.

### Phase 1 — correctness hotfixes (P0)

Unify tri-state decoding and eligibility; stop using truthiness; fix stale/unknown roles; add collision-safe identity and duplicate-grain validation; explicitly exclude unassigned metadata; prevent invalid log/percentage/aggregation; fix unsupported option exposure. Test all existing legacy states and preserve saved charts. Do not broaden metric pivots to specialized charts just to claim coverage.

### Phase 2 — chart specification and compiler (P0/P1)

Introduce versioned schema, normalized field metadata, capability manifest and query planning adapter; typed result schema; explicit transforms and stable series IDs; legacy serialization. Unit-test planner independently of ECharts. Add schema validation on imports and saved chart APIs. Gate migration with a feature flag and reversible compatibility path.

### Phase 3 — primary authoring UX (P1)

Implement Data, Layout and Style sections. Begin with core bar/line/area/scatter/pie/table/pivot; implement explicit measure-name/value roles, swap, sorting, faceting and role suggestions. Keep legacy UI available until migration and parity tests pass. One control per semantic option. No hidden X-axis selection, no duplicated style panels, no AI-generated decorative badges.

### Phase 4 — complete adapter coverage (P1/P2)

Migrate remaining ECharts distributions/composition/relationships; KPI and custom health charts; time-specialized and legacy renderers; maps and all deck.gl layers; filter plugins. Each adapter must declare only supported roles/options and retain specialized capabilities. For legacy plugins, choose parity adapter or supported migration; do not remove saved chart keys without migration validation.

### Phase 5 — full styling, interaction, persistence and performance (P1/P2)

Canonical style compiler, deterministic series colours, custom legend set integration across applicable renderers, responsive labels, exports, cross-filter and drill, accessibility. Validate dashboard layout persistence including add/edit/remove charts across tabs. Verify cache behavior and high-cardinality budgets. Publish release notes and migration/rollback instructions.

## 8. Test strategy and acceptance gates

Use deterministic fixtures with two measures/two dimensions, one measure, duplicate labels, field names Metric/Value, composite-key collision, null/empty values, duplicated grain, mixed units, rates and weights, multiple periods/fiscal order, missing cells, geographic unmatched IDs, multichannel results and large cardinality. A query oracle must establish expected aggregates before testing rendered options. Include DHIS2 aggregate, tracker/event staging and ordinary SQL datasets where supported; source-specific availability must be explicit.

| Test ID | Scenario | Expected |
|---|---|---|
| T01 | Off/Auto/On with booleans, strings, missing values and X set/unset | Correct deterministic legacy migration; no truthiness error |
| T02 | Measures as categories, no dimension | One mark per measure, ordered values |
| T03 | Measures as categories, Region series | Correct two-axis/group grid, no phantom period |
| T04 | Period category, metrics as series | Chronological order and correct aggregate |
| T05 | Swap region and measure roles | Correct same values, different layout; requery only if needed |
| T06 | Duplicate label, Metric/Value collision, delimiter/null collision | Distinct stable identities, no overwrite |
| T07 | Duplicate result grain | Explicit reject/aggregate policy, never last-row-wins |
| T08 | Pie with incompatible units/overlap/negative values | Warning or reject with remediation, no misleading percentage |
| T09 | Heatmap with measure role + dimension | Correct cell coordinates, no missing axis field |
| T10 | Raw statistical charts vs aggregated data | Correct observation semantics or actionable validation |
| T11 | Horizontal chart + log scale, nonpositive values | Correct quantitative axis and validation |
| T12 | Multiple query channels and comparison | Correct alignment, labels, annotations and no lost responses |
| T13 | Every visible control toggled individually | Observable declared query/render effect; no no-op |
| T14 | Save/reload, duplicate, import/export and chart switching | Stable spec, colour, filters, style and roles |
| T15 | Dashboard add/edit/remove chart across tabs | No unrelated chart disappearance or relocation |
| T16 | Custom legend sets import/export/classification | Correct intervals, permissions, missing values, colours |
| T17 | Filter and drill events | Physical field IDs, accurate scope, permissions enforced |
| T18 | Large result and excessive series/facets | Limits and clear warnings, cancellation and no stale updates |
| T19 | All registry keys under feature-flag combinations | Exactly one manifest each, valid controls, render smoke test |
| T20 | Legacy DHIS2 Bar/Pie migration and rollback | Equivalent content and saved dashboard layout |

For every registered plugin, execute at least: valid minimal chart; one advanced role configuration; invalid role validation; applicable option-effect tests; save/reload; dashboard rendering; filter interaction where supported; export where supported; responsive/accessibility checks. Record unsupported cases as intentional with rationale, not as passed tests. Execute query unit tests, adapter tests, component tests, backend integration, browser E2E and production build. Add performance and security regression coverage. Use actual test results, not previous documentation assertions.

### Definition of done

- 100% of actual runtime registered keys inventoried, including conditional keys; filter keys separate.
- 100% of exposed controls have a declared, tested consumer and visibility rules; no duplicate semantic controls or silent no-op.
- All supported role combinations have oracle-backed correctness tests; invalid combinations fail with useful messages.
- Existing saved charts and dashboard layouts survive migration and round trip; no loss of custom legend sets or colours.
- No P0 defects open; P1 exceptions explicitly accepted with evidence; full test/build report published.
- Coverage denominator is the actual registry and option inventory, not documentation mapping. No claim of 100% implementation without executed evidence.

## 9. Decisions requested before implementation

1. Approve explicit Layout roles (recommended) versus retaining a tri-state as the visible UI. Keep legacy migration regardless.
2. Approve Data / Layout / Style as the top-level organization; use Axes as a contextual subsection within Layout and axes formatting within Style.
3. Approve measure names/values as virtual fields with immutable internal IDs and visible friendly labels.
4. Approve strict unit/aggregation and statistical validation, with warnings for semantically uncertain comparisons.
5. Approve staged migration with compatibility flag rather than an immediate replacement across every plugin.
6. Approve a separate implementation specification and test register after the source audit is extended to every per-plugin file and runtime behavior.

## 10. Source references and verification worklist

All code references are pinned to the reviewed commit; prior repository documents are evidence of prior assessments, not independent runtime proof.

- [MainPreset.js — primary registry and retired keys](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/visualizations/presets/MainPreset.js)
- [deck.gl preset — 11 registered layers](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/plugins/legacy-preset-chart-deckgl/src/preset.ts)
- [selectedVariables.ts — tri-state and reshape](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartCapability/selectedVariables.ts)
- [flagsByVizType.ts — capability declarations](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartCapability/flagsByVizType.ts)
- [dataSection.ts — variable and analytical controls](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartEnhancements/sections/dataSection.ts)
- [axesSection.ts — shared axis options](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartEnhancements/sections/axesSection.ts)
- [optionsComposer.ts — appended option sections](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartEnhancements/optionsComposer.ts)
- [applyGlobally.ts — registry extension and dedupe](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartEnhancements/applyGlobally.ts)
- [applyToECharts.ts — renderer enhancement helper](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartEnhancements/applyToECharts.ts)
- [Timeseries buildQuery](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/buildQuery.ts) and [transformProps](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/transformProps.ts)
- [Pie transformProps](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/plugins/plugin-chart-echarts/src/Pie/transformProps.ts)
- [Heatmap transformProps](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/plugins/plugin-chart-echarts/src/Heatmap/transformProps.ts)
- [Previous chart-gap audit](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/docs/osx-nov-changes/chart-gaps.md) and [previous capability matrix](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/docs/osx-nov-changes/02_Chart_Capability_Matrix.md)

Next inspection pass: each registry entry's controlPanel, buildQuery, transformProps, renderer, default form data, saved chart migration and tests; shared chart enhancements readers and consumers; native filter controls; dashboard hydration/save/export paths; backend aggregation and datasource query security; custom legend API/models and renderer adapters. Build a machine-readable option-effect manifest and attach runtime evidence before declaring individual chart-specific gaps verified or closed.
