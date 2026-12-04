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

---

# Part II — Hidden failure modes and regression-safe production engine specification

**Revision 2 | 3 December 2026 | Design and implementation requirements, not an implemented release**

This extension supersedes the implementation sequencing in Part I where they differ. It preserves the full original audit, adds an additional source inspection pass against the same pinned commit, and defines a production engine that does not require replacing every working chart. The primary objective is correct analytical results and predictable authoring, not merely more visible controls. No change to the repository is authorized by this document.

## 11. Additional source-grounded findings

The following findings supplement CE-01–CE-19. A confirmed code behavior is distinguished from its possible impact; the latter must be reproduced before declaring a runtime defect. References S01–S08 are in section 20.

| ID | Evidence and hidden limitation | Consequence / required remediation | Severity |
|---|---|---|---|
| CE-20 | C, S01: Custom legend cache reader accepts stored data without checking its timestamp, despite the writer persisting a timestamp. The ten-minute guard governs network synchronization, not cache freshness. | Stale schemes may paint immediately; enforce expiry and show verified stale fallback only when authorized. Test logout, offline and refresh. | P1 |
| CE-21 | C, S01: cache key is one fixed localStorage string; no user or tenant scope in that module. | Potential cross-session visibility of cached legend definitions; scope cache to authenticated context, clear on logout/permission change, do not cache private metadata without approval. Actual exposure depends on deployment and access model. | P0 review |
| CE-22 | C, S01: registration loops over incoming sets but has no reconciliation of removed/deactivated sets in this path. | Deleted palettes may remain registered in a running session; reconcile authoritative IDs and retain explicit versioned snapshots for existing charts. | P1 |
| CE-23 | C, S01: scheme fingerprint only includes ordered colors; name, type and interval boundaries are not part of the fingerprint. | Label-only changes may not update registry; threshold-only changes require a separate classification refresh. Version full semantic content. | P1 |
| CE-24 | C, S01: custom legend sets are registered as CategoricalScheme regardless of scheme type. | A continuous/threshold legend and a categorical palette are semantically different. Retain categorical projection when requested but provide distinct continuous scales and classification adapters. | P1 |
| CE-25 | C, S01: registry changes call global color reset, label refresh and synthetic window resize. | Risk of unrelated charts changing color or repeated expensive repaint; use scoped, revision-aware subscriptions and stable series identity. | P1 |
| CE-26 | C, S02: captured colors use display label keys from a shared namespace; authored entries override captured entries; capture skipped without sliceId. | Equal labels may denote different measures or groups; new charts and Save As need deterministic assignment. Stable field/series IDs with explicit dashboard palette-sharing policy. Verify whether surrounding namespace isolates collisions. | P1 |
| CE-27 | C, S03: Explore map migration deduplicates metric via label, optionName, column_name or SQL expression; it prepends legacy metric when key differs or is empty. | Different aggregations with same label/column may collapse, empty-key metrics may duplicate, active metric order can change. Use semantic identity and idempotent shared migration. | P0 |
| CE-28 | C, S03: migration shown is inside Explore hydration for two map types. | Dashboard, embedded rendering, import and API paths may not receive same normalization. Verify all entry points; centralize compatibility deserialization. | P1 |
| CE-29 | C, S04: relative period expansion handles array comparators under adhoc_filters only and IN/NOT IN operators. It recognizes REL:: tokens without a subject-type guard in this helper. | Tokens may be missed in other filter paths or expanded in a nonperiod field; validate dimension type, supported operators, shared execution clock and all effective filters. | P0 |
| CE-30 | C, S05: legend import accepts a list and silently skips malformed entries/bands; existing bands are cleared before individual valid bands are appended. | Partial import may report success while dropping invalid bands or replacing a previously valid legend with an incomplete one. Validate all data before mutation; dry-run and atomic import with row-level diagnostics. | P0 |
| CE-31 | C, S05: import upserts by UUID and reactivates soft-deleted rows; exported format includes version 1 but shown importer does not check version. | Unintended replacement/reactivation and future schema incompatibility. Require explicit collision policy, schema validation and revision history. | P1 |
| CE-32 | C, S05: export selects all active sets and import endpoints are protected by read/write permission declarations. | Verify object-level and tenant authorization where applicable, payload size, rate limits and audit logging; do not infer a confirmed authorization bypass. | P0 review |
| CE-33 | C, S06: dashboard effective form-data path has chart-specific caches and column identity collection from metric strings or physical columns. | Risk of stale queries or customization collisions across dataset changes; verify cache invalidation and distinction between metric IDs, column IDs, and display labels. | P0 review |
| CE-34 | C, S07: DHIS2 map transforms resolve metric legends and hierarchy using exact/sanitized column-name matching. | Sanitization can map distinct source identifiers to the same value; validate join keys, hierarchy identity and legend binding. | P0 review |
| CE-35 | C, S08: enhanced readers look up per-metric formatting and colors by metricKey and expose interaction/export options. | Reader existence is not proof of consumption; verify effective formatting, permissions and export output across each renderer. | P1 |

## 12. Hidden gap register: analytical correctness and cross-engine behavior

These are required verification scenarios (V) or inferred risks (R), not additional confirmed bugs. The engineer must reproduce, inspect, classify and record evidence for every item. A passing existing feature should be preserved, not reimplemented merely because it appears here.

| ID | Hidden gap / risk | Required production behavior and acceptance oracle | Priority |
|---|---|---|---|
| H01 | Grain mismatch | Declare one row per semantic grain; duplicates cause explicit diagnostic or declared aggregate, never silent overwrite. | P0 |
| H02 | Double aggregation | Already-aggregated indicator values cannot be summed again without permission; compare against authoritative DHIS2 result at same grain. | P0 |
| H03 | Ratios and percentages | Compute ratio from numerator/denominator where available; never average percentages as default. Example 1/2 and 9/10 combine to 10/12, not 70%. | P0 |
| H04 | Distinct counts | Distinct counts across overlapping facilities/periods require raw IDs or mergeable sketches, never sum counts by default. | P0 |
| H05 | Semi-additive measures | Stock balances use last valid observation over time when defined; additive across valid facilities only. | P0 |
| H06 | Unit incompatibility | Counts, rates, monetary amounts and durations cannot be combined into a single part-to-whole without explicit compatible semantics. | P0 |
| H07 | Missing vs zero | Distinguish no observation, unavailable, suppressed, invalid, actual zero; preserve through export and tooltips. | P0 |
| H08 | Numeric coercion | Empty string, boolean, nonfinite, decimal strings, large integers and negative values validated; no accidental zero or JS precision loss. | P0 |
| H09 | Period semantics | Sort DHIS2 periods by typed ordinal; distinguish ISO week, fiscal year, quarter and month; display labels not used as keys. | P0 |
| H10 | Relative clock | Resolve relative periods against explicit as-of/time zone and calendar; include resolved interval in cache identity. | P0 |
| H11 | Partial reporting | Distinguish incomplete period vs missing facility; completed-only uses actual source metadata; no fake approximation. | P0 |
| H12 | Org-unit aggregation | Prevent parent + child double count; use canonical UID and hierarchy revision; compare totals against authoritative hierarchy. | P0 |
| H13 | Disaggregation | Support category option combos, attributes and multiple dimensions without collapsing same display labels. | P0 |
| H14 | Filter scope | Separate dataset, chart, dashboard, cross-filter and security scope; define AND/OR and exclusion semantics. | P0 |
| H15 | Filter operators | Null-aware IN/NOT IN, ranges, relative tokens, empty selection, typed date/numeric comparators; no SQL injection. | P0 |
| H16 | Top N and Others | Apply ranking at declared grain; calculate Others only for aggregatable values; show truncated counts and denominator. | P0 |
| H17 | Sorting | Preserve manual metric order and typed dimension order; define stable tie-breakers and missing placement. | P1 |
| H18 | Totals and subtotals | Recompute with measure aggregation contract; avoid summing visible rates or paginated subsets. | P0 |
| H19 | Time comparison | Align previous periods and calendar offsets; handle missing counterpart and division by zero explicitly. | P0 |
| H20 | Time zones and locale | Preserve source period identities while formatting dates for user locale; DST and fiscal tests. | P0 |
| H21 | Query parity | PostgreSQL, ClickHouse and supported DHIS2 paths produce equivalent logical results or disclose capability differences. | P0 |
| H22 | Multiple result sets | Named channels for main values, baseline, forecast, intervals, bounds and annotations; verify alignment by keys. | P0 |
| H23 | Dimension cardinality | Estimate marks and rows before reshaping; bound M x N x facets; require visible truncation/aggregation choice. | P1 |
| H24 | Sampling | Explicit sampling metadata and reproducible seed where applicable; never sample exact KPI silently. | P0 |
| H25 | Query races | Abort obsolete requests; last valid request wins; never mix configuration revision with stale result. | P0 |
| H26 | Cache identity | Include dataset version, effective permissions, canonical query, filters, time resolution, engine and relevant settings. | P0 |
| H27 | Cache invalidation | Dataset sync, metadata edit, permission change, legend change and chart edit invalidate appropriate layers. | P0 |
| H28 | Error boundaries | Chart failure isolated to tile; distinguish no data, unsupported layout, authorization, timeout and partial result. | P1 |
| H29 | Chart switching | Preserve common roles and style; incompatible settings retained in per-type memory or explicitly reset, never silently lost. | P1 |
| H30 | Datasource switching | Match by stable identity and compatible type; prompt on ambiguous mapping; retain unmapped fields as recoverable draft. | P1 |
| H31 | Cross-filter | Emit actual dimension values, not display labels or synthetic metric-name columns; receiving chart validates mapping. | P0 |
| H32 | Drill | Drilldown, drill-through and detail retain all applicable filters and RLS; never expose raw restricted fields. | P0 |
| H33 | Dashboard edits | Add/remove/move charts across tabs without dropping chart IDs or layout nodes; test save/reload and concurrent edits. | P0 |
| H34 | Save As / duplicate | Preserve specification, roles, styles, custom legend references and permissions; avoid unintended shared mutable state. | P1 |
| H35 | Export/import | Round trip chart, dataset dependencies and legend revisions; reject unsupported schema versions and unauthorized objects. | P0 |
| H36 | Export correctness | Raw data vs displayed data clearly selectable; exact scope, totals, format, metadata, pagination and redaction. | P0 |
| H37 | Scheduled reports | Server/headless output matches dashboard/Explore filters, time zone, formatting and selected legend revision. | P1 |
| H38 | Embedded charts | Honor guest tokens, row-level security and feature restrictions; no cache leakage or unintended authoring controls. | P0 |
| H39 | Color continuity | Stable colors across filtering, ordering, refresh, device and chart switching; scope overrides by stable semantic IDs. | P1 |
| H40 | Color semantics | Categorical, sequential, diverging and threshold scales distinct; explicit center, min/max and out-of-range handling. | P0 |
| H41 | Legend thresholds | Validate ordered nonoverlapping bands, exact boundary ownership, gaps, open ends and no-data color. | P0 |
| H42 | Accessibility | Keyboard-operable controls, focus, accessible chart summary/table, non-color encodings, contrast and reduced motion. | P1 |
| H43 | Responsive rendering | Resize observer, no zero-size initialization, correct hidden-tab recovery, print and mobile behavior. | P1 |
| H44 | Tooltips and labels | Escape untrusted strings; show units, actual filter context, null state and percent denominator. | P0 |
| H45 | Axis honesty | Zero baseline for bars by default, logarithmic positive-only validation, independent axes labeled, no misleading clipping. | P0 |
| H46 | Chart styles | Every displayed style setting changes intended target; off actually disables; native/shared precedence deterministic. | P1 |
| H47 | Statistical validity | Define samples, weights, confidence, bins, quantiles, pairing, missing policy and sample size. | P0 |
| H48 | Geospatial validity | CRS, coordinate order, geometry validation, joins, unmatched counts, duplicate locations and privacy thresholds. | P0 |
| H49 | SQL expression security | Enforce server-side dataset/column permission, SQL policy, RLS and query complexity; no client-only authorization. | P0 |
| H50 | Template and HTML safety | Sanitize Handlebars outputs, custom labels, links, SVG, tooltips and conditional-format markup. | P0 |
| H51 | Export security | CSV formula injection protection, safe filenames, sanitized SVG/HTML, row limits and authorization. | P0 |
| H52 | Resource lifecycle | Dispose chart instances, map layers, listeners, timers, subscriptions and workers; measure repeated navigation memory. | P1 |
| H53 | Offline/degraded sources | Explicit stale timestamps and partial sync status; avoid presenting cached data as live. | P1 |
| H54 | Observability | Trace spec revision, query plan hash, renderer, latency, row/mark counts, warnings and error class without logging sensitive values. | P1 |
| H55 | Concurrent authoring | Optimistic revision checks; prevent overwriting another user's chart edits or dashboard layout. | P1 |
| H56 | Feature flags | Evaluate separately for authoring and rendering; disabling V2 does not make saved V2 charts unreadable. | P0 |
| H57 | Backward compatibility | Legacy boolean/string tri-state, retired DHIS2 Bar/Pie keys, old metric/groupby aliases and color maps retain original output. | P0 |
| H58 | Auditability | Explain how each displayed result was aggregated, filtered, transformed and formatted; include provenance in data inspection. | P1 |
| H59 | Multi-panel scales | Shared vs independent scales explicitly selected and labeled; comparable panels use common range where requested. | P1 |
| H60 | Data revisions | Late reporting, corrections and refreshes show data-as-of and invalidate affected cached results without changing saved spec. | P0 |

## 13. Production engine: composable modules and boundaries

Retain Superset query APIs, visualization registry, ECharts, deck.gl, native maps, existing custom chart components, permissions and saved chart model. Introduce a compatible orchestration layer. The following module names are proposed, not existing directories.

| Module | Responsibility | Must not do |
|---|---|---|
| Metadata catalogue | Stable field and metric IDs, types, source aliases, units, aggregation rules, hierarchy, date/period types, permission-aware discovery. | Guess identity from user-facing label. |
| Chart capability registry | Positive declarative roles, cardinality, mark/scale support, query modes, renderer adapter, option consumers and interaction/export support for every key. | Enable every option for unknown keys. |
| Chart specification codec | Versioned schema, validation, migrations, legacy projection, preservation of unknown fields and revision checks. | Rewrite saved charts on read without approval. |
| Layout resolver | Explicit role assignment, compatible suggested defaults, deterministic role swap, layout-specific validation. | Infer series from arbitrary result columns. |
| Semantic query planner | Determine required dimensions, grain, aggregations, effective filter context, named channels, sort/limit stages. | Treat render-only field changes as always query-free. |
| Source adapter | Translate logical plan to Superset query objects and supported engine dialects; server validates permissions and resources. | Bypass existing security or inject untrusted SQL. |
| Result normalizer | Typed rows, channel schema, provenance, missing states, exact numeric semantics and collision-safe keys. | Overwrite duplicates or convert null to zero. |
| Analytical transform engine | Explicit aggregation/pivot/unpivot, calculations, statistics, ranking, totals, time comparison, windowing and facet partitions. | Apply calculations in unspecified order or across incompatible units. |
| Visual encoder | Compile normalized rows into marks, series, categories, scales, facets, legend items and tooltips. | Modify persisted form data or query result in place. |
| Renderer adapters | Translate visual model into plugin-specific options/props; use legacy renderer when unsupported. | Add generic fields unsupported by the renderer. |
| Style resolver | Merge theme, chart, axis, series, point and conditional overrides by stable identity; accessibility constraints. | Let implicit defaults override explicit choices. |
| Interaction coordinator | Cross-filter, brush, drill, hover, zoom, selection, metric switch and dashboard scope. | Treat virtual fields as database columns. |
| Persistence and portability | Save, edit, import/export, duplicate, undo/redo, legacy migration and versioned legend references. | Persist transient preview state as authored configuration. |
| Execution and cache coordinator | Query cancellation, deduplication, priority, cache keys, memory budgets and stale-result guards. | Reuse data across incompatible authorization contexts. |
| Verification and telemetry | Option-effect evidence, oracle tests, compatibility fixtures, renderer errors and performance metrics. | Equate mapped requirements with completed implementation. |

Pipeline: metadata + user specification -> normalize/validate -> resolve layout -> effective filter context -> logical query plan -> authorized execution -> normalized named results -> analytical transforms -> visual encoding -> style resolution -> renderer -> interactions/export. Query plan and visual plan have separate fingerprints. Changes in style never trigger unnecessary server queries; changes in grain must trigger a new query unless sufficient, authorized results are already cached.

### 13.1 Canonical model (illustrative contract)

```ts
type FieldId = string; // stable semantic identifier, not a display name
interface MeasureRef {
  id: FieldId; sourceId: string; expressionId: string;
  aggregation: 'sum' | 'count' | 'distinct' | 'mean' | 'weighted_mean' | 'min' | 'max' | 'last' | 'ratio' | 'source_defined';
  unit?: string; additiveOver: FieldId[]; numeratorId?: FieldId;
  denominatorId?: FieldId; weightId?: FieldId;
}
type RoleBinding = { kind: 'field'; id: FieldId } | { kind: 'measure_names' } | { kind: 'measure_values'; ids: FieldId[] };
interface ChartSpecV2 {
  version: 2; vizType: string; datasetId: string; revision: string;
  data: { measures: MeasureRef[]; dimensions: FieldId[]; filters: unknown[]; asOf?: string };
  layout: { roles: Record<string, RoleBinding[]>; orientation?: 'vertical' | 'horizontal'; facets?: unknown; sort?: unknown };
  analysis: { operations: unknown[]; missingPolicy: string; limitPolicy: unknown };
  style: { axes: Record<string, unknown>; series: Record<string, unknown>; legend: unknown; labels: unknown; tooltip: unknown; theme: unknown };
  interactions: unknown; exports: unknown;
  compatibility: { originalVizType?: string; legacyFormData?: unknown; migrationVersion?: number };
}
```

Replace illustrative unknowns with discriminated validated types in implementation. Persist neither executable callbacks nor raw trusted HTML. Create typed tuple keys through canonical serialization (including null/type tags) or stable ID arrays, not concatenated display strings. Maintain data provenance per measure and mark. Distinguish configured spec from effective dashboard execution spec, renderer options and transient UI state.

### 13.2 Calculation stage order and policy

1. Server authorization and source scope; row-level security is non-overridable.
2. Source filters and valid period expansion; determine query grain and required channels.
3. Source aggregation with measure contract; retain sufficient statistics for subsequent rollups.
4. Normalize missing data, schema, keys and data revision; validate uniqueness.
5. Derived measures and safe aggregation at requested visual grain; compute ratios from components.
6. Time comparison and window calculations using ordered keys and explicit missing policy.
7. Rank/limit, compute Others and totals under declared full-result vs visible-result scope.
8. Unpivot measures to virtual IDs, pivot only for renderer, then encode marks and facets.
9. Apply display formats, thresholds, colors, labels and interactions without mutating values.

Some operations require different stage ordering (e.g. top N before a running total versus after); expose that difference in the analytical operation specification rather than silently choosing a result. Validate dependencies and reject cyclic operations.

## 14. Comprehensive authoring workspace

Use a compact professional Explore interface; preserve existing Superset toolbar and saved chart workflow. No gradient, decorative AI badges or unnecessary cards. User can select any compatible dimension or measure without rigid period requirements. Keep preview always visible on desktop; offer collapsible configuration and accessible data inspection.

| Workspace | Essential controls |
|---|---|
| Data | Source, measure list and aggregation per measure, dimensions, filters with cascade and scope, query settings, temporal grain, data preview, freshness and validation. No compulsory X-axis here. |
| Layout | Chart type, category/value roles, series/color, size/shape, facets, hierarchy, source/target, geometry, table rows/columns, orientation, swap/transpose, sorting and role validation. Only applicable controls. |
| Analysis | Calculated measures, percent of total, cumulative, moving averages, comparisons, ranking, totals, bins, statistics, forecasting where supported; clear denominator and calculation order. |
| Style | Chart frame, axis scales and titles, per-series style, markers, labels, number formats, color/legend sets, conditional rules, tooltip, grid, reference lines, responsive behavior. |
| Interaction | Hover, selection, cross-filter, brush, zoom, drill, active metric selector, dashboard filter scope, interaction preview. |
| Inspect | Effective filters, query preview (permission controlled), raw/normalized/visual data tables, warning and truncation details, provenance, render errors, performance. |

UX rules: role suggestions are applied only on new charts or explicit Reset layout; persisted choices are never overridden by selecting a second measure. Drag/drop also has keyboard and menu alternatives. A measure can be moved between roles without losing formatting. Keep separate query-affecting dirty state and render-only dirty state. Apply and Save must have distinct meanings. Preserve undo/redo and last valid preview on invalid edits, with a visible stale-preview indication. Do not block charts without X axes. Do not show advanced controls that are no-ops. Every control has concise help, unit, validation and an explicit reset.

### 14.1 Examples of required flexible layouts

| Data selection | Layout | Expected behavior |
|---|---|---|
| Two ANC counts, no dimensions | Measure names -> categories, values -> height | Two bars, one for each selected measure, in selected order. |
| Same counts + Region | Measure names -> categories, Region -> series | Grouped bars per region, not phantom Period series. |
| Same counts + Period + Region | Period -> category, Measure names -> series, Region -> facets | Time plot, one panel per region; no hidden grouping. |
| Same counts + Period + Region | Region -> category, Measure names -> series, Period -> filter | Grouped region bars at chosen periods with valid aggregation. |
| Two comparable counts | Measure names -> slices, values -> size | Pie only when the measures are meaningful disjoint parts of a whole; otherwise suggest bar. |
| ANC1 and ANC4 | Measure names -> categories | Bar allowed; pie warns that overlapping indicators do not represent mutually exclusive parts. |
| Count + coverage rate | Separate series and axes, or facets | No stacked sum; units displayed. |
| Facility-level observations | X and Y numeric measures, facility -> entity | Scatter retains paired observations, not metric-name pivot. |
| Three measures + geography | Measure selector controls color metric, independent size metric | Map legend, tooltip and classification update atomically; no unintended COUNT fallback. |
| Multiple measures + rows/columns | Pivot rows/columns assigned, measure names as row or column | Correct subtotals, units and export regardless of orientation. |

## 15. Per-family production requirements beyond the original matrix

These complement every individual key listed in Part I, including all 11 deck.gl layers and feature-gated charts. Each adapter must publish its own manifest and tests; family similarity never proves a plugin is complete.

| Family | Hidden requirements to certify |
|---|---|
| Bar/column, generic timeseries | Horizontal physical axis mapping; grouped/stacked/100% stack; negative and mixed signs; category order; per-series mark, axis and unit; baseline; multiple facets. |
| Line/smooth/step/area | Temporal ordering, gap handling, discontinuities, interpolation semantics, stacked negative areas, irregular time spacing, confidence bands, dual axis; smooth lines must not imply observed values. |
| Mixed timeseries | Independent A/B metrics and aggregation, aligned categories, sparse series, reference lines attached to correct axis, independent style and shared zoom; no generic measure pivot. |
| Scatter and bubble (both variants) | Paired observations, independent numeric axes, size scale area proportionality, zero/negative size policy, outliers, sampling, regression, entity identity, brushing. |
| Waterfall | Running balance, explicit subtotal/total items, sign semantics, order dependency, reference baseline; no automatic pivot without valid stage semantics. |
| Histogram | Raw observation or valid weighted frequency source, explicit bin edges, equal/unequal bins, count/density distinction, overflow and reproducibility. |
| Box and violin | Quantile algorithm, whiskers/outliers, sample count, kernel bandwidth, density normalization, grouped observations and missing handling; no distribution from aggregated means. |
| Paired t-test / control chart | Pair keys, complete pairs, sample size, assumptions, degrees of freedom, confidence and method; control limit baseline and phase changes. |
| Heatmap/calendar | Explicit cell grain, missing tiles, duplicate handling, discrete vs continuous palette, meaningful denominators for normalize, calendar gaps, locale, time zone. |
| Pie/donut/funnel/rose | One valid denominator, nonnegative values, zero-total state, sort and Others, stage order and conversion base; reject overlapping measures where part-to-whole false. |
| Treemap/sunburst/tree/partition | Hierarchy paths by IDs, duplicate labels at different depths, orphan/cycle handling, parent totals and leaf semantics, drill state, color independent of area. |
| Sankey/chord/graph | Source/target IDs, edge aggregation, loops and negative weight policy, node identity, disconnected components, direction, cycles and layout stability. |
| Radar/parallel coordinates | Spoke dimensions, units, per-axis scale and normalization, missing spokes, ordering, no unfair comparison across unlike scales. |
| Word cloud | Token identity, weights, language and escaping, deterministic placement, accessible table fallback. |
| Table/AG Grid/time table/pivot | Stable row and column identities, pagination and server sorting, total scope, raw vs formatted values, row-level security, virtualized rendering, copy/export, preserved column layout. |
| Handlebars | Safe template execution, escaped fields, controlled link schemes, no arbitrary scripts, preview sandbox, export fallback. |
| KPI/bullet/gauge/summary/marquee/slideshow | Explicit scalar or grouped semantics, time/target baseline, zero denominator, thresholds, no-data state, selected metric identity, autoplay accessibility and responsive cards. |
| Cohort/cascade/ranked variance/stock status/age-sex pyramid | Domain-specific denominators and stage semantics, target zero, consumption units, stockout vs missing, age order and unknown sex/category, negative presentation distinct from actual counts. |
| Gantt | Task IDs, start/end validity, open-ended tasks, duration and dependencies, overlap, timezone and milestone semantics. |
| Small multiples | Panel identity, shared vs independent scales, pagination, synchronization of selected metric and filter scope, bounded panel count. |
| Compare/horizon/time pivot | Period alignment, baseline normalization, missing counterparts, time frequency, correct relative change and denominator. |
| DHIS2/UG/Vital/Country/World/MapBox/Cartodiagram | Explicit geometry and metric roles, join cardinality, map hierarchy and boundaries, unmatched count, classification, layer ordering, legend revisions, privacy, basemap fallback and map exports. |
| deck.gl Arc/Path/Polygon/GeoJSON | Source/target or geometry schema, CRS, feature IDs, invalid geometry recovery, layer-specific tooltip, no arbitrary metric axis. |
| deck.gl Grid/Hex/Heatmap/Contour/Screengrid | Spatial aggregation resolution, projection, weighted counts, density semantics, viewport dependence disclosure, GPU budgets. |
| deck.gl Scatter | Coordinate validation, size units, color, opacity, clustering/sampling, selection and hover. |
| deck.gl Multi | Independent layer specifications and permissions, filter scoping, shared viewport, compatible legends, per-layer errors and export behavior. |

## 16. Regression protection: mandatory implementation protocol

**Non-negotiable:** current production charts must remain readable and operational. Existing implementations are the baseline, not disposable scaffolding. Fixes to incorrect calculations may intentionally change output, but only with an explicit defect record, independently calculated oracle and documented expected difference. Never silently redefine existing chart behavior.

### 16.1 Capture baseline before changing code

- Verify the local working tree, current branch `martbasev1`, origin URL and latest remote head. Preserve user changes. Use a normal fast-forward pull only after checking for divergence; do not reset or automatically import HISP Uganda changes.
- Record package lockfiles, Python dependencies, build configuration, feature flags, database migration heads and source engine versions. Do not introduce unrelated upgrades during the chart-engine migration.
- Establish a restorable backup of chart/dashboard metadata, datasets, custom legend sets and relevant configuration using approved non-production fixtures. Do not copy real health records or secrets into the repository.
- Export or synthesize representative legacy chart definitions for every registered visualization type and important historical variant. Include chart IDs and layout references in protected fixture manifests; anonymize data and labels where necessary.
- Record query payload, logical result, rendered series/marks, screenshot, dashboard placement, filter behavior, export and save/reopen results. Existing failures are recorded separately from new failures.
- Run baseline build, typecheck, lint, frontend unit and backend tests, migration checks and browser scenarios using the repository's actual package scripts. Confirm the real test commands rather than assuming every script exists. Preserve evidence and report blocked commands honestly.

### 16.2 Compatibility strategy

Use an additive versioned chart spec, with a legacy adapter. New reader understands both versions. Existing saved charts remain on their original renderer pathway by default. V2 authoring is feature-gated initially; V2 rendering is supported independently of the authoring flag. Retain original form data in a recoverable compatibility representation. Never overwrite old chart records simply because they were opened.

For legacy tri-state migration, reconstruct the effective original layout using the actual plugin behavior and saved roles, not the intended meaning of the label alone. If a historical configuration depended on a bug, preserve the old result until an explicit migration/correction is accepted. Introduce a separate fix notice where analytical correctness requires intervention. Test false, true, 'off', 'on', 'auto', null, missing, invalid strings, and layouts with/without an explicit category field for each applicable adapter. Do not migrate an unsupported variable-axis selection into an invented role.

Maintain legacy viz_type aliases and migrations for `dhis2_bar` and `dhis2_pie`; validate that chart ID, dashboard references and saved configuration remain valid. Keep read compatibility across API, Explore, dashboard, public/embedded chart, reports and import. Only enable V2 for a plugin after its entire option-effect and role contract passes. Fall back to the original adapter on unsupported legacy configurations, not on authorization or data correctness errors. An invalid V2 chart must report why it is invalid; do not display a different chart silently.

### 16.3 Migration and rollback requirements

- Prefer additive database changes and versioned JSON. No destructive removal of existing columns or chart configuration during introduction.
- Migrations are idempotent and resumable; verify fresh install and upgrade from supported deployed versions, and rollback in a disposable database.
- Maintain a chart-level opt-in and an audited migration preview with old/new data comparison. Preserve immutable original snapshots and record schema revision.
- Version custom legend sets and classify whether charts follow latest or pin a revision. Deleted/inactive definitions used by existing charts must remain reproducible where authorized.
- Release rollback must include compatible renderer, database schema, cached data and new-format chart behavior; disabling authoring alone must not hide previously saved V2 charts.
- Use the user's single-branch workflow: work on `martbasev1`, small reviewable commits, no additional branches or PRs without approval. Use feature flags, local fixtures and deployment isolation for safe incremental work. Do not force-push, rewrite published history, or delete references.

## 17. Mandatory acceptance and regression test matrix

The following synthetic examples are exact oracles; they must be translated into executable tests in the appropriate layer and run against both legacy and V2 where behavior is supported. Expected values below are synthetic, not actual Ugandan reporting data.

| Test ID | Fixture / scenario | Expected outcome |
|---|---|---|
| T01 | ANC1 120, ANC4 80, no dimensions | Two bars ordered ANC1 then ANC4; no phantom categories or requirement for Period. |
| T02 | North: ANC1 120/ANC4 80; South: ANC1 90/ANC4 60 | Measure names as categories: two categories, two series; values 120/90 and 80/60. Swap roles: two regions, two measure series; same four values. |
| T03 | Groups [A - B,C] and [A,B - C]; null and empty | Four distinct typed identities; no merged labels or overwritten cells. |
| T04 | Real columns named Metric and Value; two metrics with same display name | All physical and virtual fields remain distinct, format/color scoped by ID. |
| T05 | Duplicate rows at declared unique grain | Explicit duplicate diagnostic or configured correct aggregation; never last row wins. |
| T06 | Coverage 1/2 and 9/10 | Overall coverage 83.333...%, not average of percentages (70%). |
| T07 | Null, zero, suppression, empty string, invalid number | Distinct states and export semantics; actual zero remains visible. |
| T08 | Stock balances 10 then 6 across consecutive periods | Latest-stock measure returns 6, not 16. |
| T09 | Parent total 100; children 60 and 40 | Total at parent grain is 100, not 200. |
| T10 | Periods 202601, 202602, 202610 | Chronological order January, February, October; labels may be localized without changing identity. |
| T11 | Relative Last 12 months, frozen as-of 2026-12-03 in Africa/Kampala | Exact period set matches documented completed/current-period semantics, with same result in Explore, dashboard and export. |
| T12 | 40/60 in mutually exclusive categories | Pie 40% and 60%; zero total -> explicit empty composition. |
| T13 | ANC1 and ANC4 as overlapping cohorts; count and percentage stacked | Warn/reject mathematically invalid part-to-whole or stacked combination; offer valid layout. |
| T14 | Values [-2, 0, 5], log scale | No silent omissions; reject invalid range or use explicitly selected alternative. |
| T15 | Horizontal bars with value-axis range [0, 100] | Bounds affect physical X value axis, not category Y axis. |
| T16 | Mixed chart count and percentage on separate axes | Correct units and matching series/target line for each axis; no unwanted pivot. |
| T17 | Multiple query channels with sparse comparison data | Join by stable IDs, no positional misalignment; missing comparison remains missing. |
| T18 | Slow query A, fast query B after filter edit | B remains displayed; A cannot overwrite it. |
| T19 | Dashboard has charts across three tabs, edit one and save | All unrelated chart IDs/layout nodes remain intact, including hidden tabs. |
| T20 | Same series names from two datasets, different colors | No accidental shared colors unless policy explicitly links them. |
| T21 | Change palette thresholds without changing colors | Classification changes at correct boundary and all affected charts refresh only as needed. |
| T22 | Legend import contains invalid band and valid set | Atomic rejection with clear row errors or explicit reviewed partial mode; existing valid sets unchanged in default mode. |
| T23 | User A logs out, B logs in with different legend permissions | No cached private legend or chart data crosses security context. |
| T24 | Restricted chart export, drill, embedded and native filters | All pathways enforce original authorization and RLS; denied records never appear. |
| T25 | Legacy map metric and metrics[] with same label, distinct aggregates | Both semantic metrics survive hydration, save, reload and dashboard rendering. |
| T26 | New chart, Save As, rename series, reorder metrics, refresh | Stable IDs and colors; original chart unchanged; no lost options. |
| T27 | Disable V2 authoring after saving V2 charts | Existing V2 charts remain readable; original legacy charts unchanged. |
| T28 | Change chart type bar -> pie -> bar | Compatible role mapping preserved, incompatible settings retained or reset explicitly. |
| T29 | Chart configuration imported from older version | Schema validated; migration deterministic; original recoverable; unsupported version rejected visibly. |
| T30 | Table server pagination with totals and export | Global totals from full filtered query, not page totals unless requested; export scope clearly indicated. |
| T31 | Map with missing, duplicate and unmatched OU IDs | Explicit unmatched/duplicate counts; no bogus join or zero shading. |
| T32 | One dashboard chart fails due to timeout | Other charts continue; tile shows retry and clear error category. |
| T33 | Keyboard only, screen reader, reduced motion | All role placements and critical controls operable; chart data alternative available. |
| T34 | Resize hidden tab, print, mobile and repeated mount/unmount | No blank chart, clipping, duplicated listener or unbounded memory growth. |
| T35 | 100 repeated query/filter changes | No obsolete results accepted; resource usage within recorded budgets. |
| T36 | CSV value beginning with formula marker, HTML label and malicious URL | Export and renderer safely escape or reject; no code execution. |
| T37 | Feature-gated AG Grid and PoP KPI disabled/enabled | Registry inventory matches flags; unsupported keys still have documented legacy handling. |
| T38 | Full chart option inventory | Every visible control has consumer, correct scope and meaningful tested effect; disabled state honored. |
| T39 | Each of 11 deck.gl types and all custom visualizations | Required roles and data validation, filter scope, responsive behavior and export limitations verified individually. |
| T40 | PostgreSQL/ClickHouse and DHIS2 serving fixtures | Equivalent supported measure queries produce same typed logical result; dialect differences disclosed. |

### 17.1 Generated coverage and evidence manifest

Produce a machine-readable registry with one record for every actual runtime visualization key. Every record must include family, feature flag, original control panel, accepted roles, role cardinality, supported query modes, query builder, result schema, renderer, option IDs, persisted keys, option effect, source/renderer capabilities, legacy migration route, cross-filter/drill/export policy, tests and execution evidence. Generate coverage reports from it. Do not hard-code a historical count as the denominator; Part I's 72-key inventory is a source-derived expected maximum, not a runtime observation.

For each option test: change it from baseline to a distinct valid value; assert expected query change OR visual change OR interaction change; save/reload; assert the changed effect persists; reset and confirm baseline returns. If unsupported, ensure the control is absent or disabled with a meaningful reason. Test relevant option combinations and contradictions (e.g. 100% stack with mixed units, log with zero, smoothing categorical axes, reference lines without a value axis).

For each chart, compare both semantic outputs and screenshots; screenshots alone cannot prove analytical correctness. Use deterministic data, dates, fonts, viewport, browser, palette and animation settings. Allow calibrated image tolerance only for anti-aliasing/non-semantic differences; unexpected visual changes need review. Backend tests assert permissions and exact query results. Record pre-existing failures separately, and block any newly failing baseline tests.

## 18. Performance, reliability and security gates

Set initial budgets using measured baseline in the actual supported deployment; the following are proposed review targets, not measured claims. Collect p50/p95 query and rendering latency, browser heap, chart initialization time, CPU/GPU use, request count, payload bytes and error rates on fixed fixtures. Establish small (1k rows), medium (10k), large (100k) and stress scenarios adjusted to chart type. Prefer server aggregation, pagination, streaming where supported, virtualization and worker-based expensive transformations; do not render 100k marks merely to meet an arbitrary row count.

- For representative legacy workflows, target no more than 10% p95 regression in query/render time and memory against comparable baseline; negotiate chart-specific budgets after measurement. No unexpected increase in request count for style-only edits.
- Set configurable limits for query rows, cardinality, series, facets, geometry, layer count, export bytes and client transformation memory. Show meaningful limit diagnostics and cancellation. Never silently truncate exact indicators.
- Use server-side authorization, row-level filters, safe SQL generation, secure cache scoping, export authorization and safe HTML rendering. Treat imports and custom style payloads as untrusted. Validate schema and payload sizes on both client and server.
- Protect sensitive health data: synthetic fixtures, no individual records in screenshots or debug logs, no unauthorized drill-through. Use suppression rules when data governance requires them; do not impose arbitrary suppression without policy.
- Implement structured diagnostics by chart/spec/query revision, source type, warning/error category and performance, without sensitive query parameters or values. Alert on query failures, renderer crashes, migration failures and abnormal memory growth.
- A security/data correctness failure blocks rollout regardless of screenshot appearance or feature completion percentage.

## 19. Implementation work packages and release gates

Execute in dependency order. A package is done only when code, tests, documentation and evidence are committed and the applicable gate passes. Preserve existing features even if migration to V2 is deferred.

| Package | Scope | Mandatory exit evidence |
|---|---|---|
| WP00 | Baseline inventory and regression fixtures | Actual registry and option manifest, baseline build/test results, backup/restore proof. |
| WP01 | Critical existing defects CE-01–CE-19 and hidden findings | Reproductions, corrected oracle results, no new baseline failures; no broad UI rewrite. |
| WP02 | Stable IDs, metadata and canonical spec codec | Schema validation, migration and round-trip fixtures, compatibility tests. |
| WP03 | Semantic query planner and normalized results | Grain, aggregation, missing values, source parity, filters and named-channel tests. |
| WP04 | Layout/role model and authoring UI | Data vs Layout vs Style separation; role assignment, swaps, preview, undo and validation. |
| WP05 | Cartesian and composition adapters | All respective keys and option effects, chart switching and exact result tests. |
| WP06 | Statistical, hierarchy, flow and temporal adapters | Statistical oracles, hierarchy and relationship identity, temporal semantics. |
| WP07 | Tables, KPI and specialized DHIS2 charts | Totals, pagination, domain semantics, persistence and export coverage. |
| WP08 | Map and deck.gl adapters | Geometry joins, classification, layers, legends, privacy and performance. |
| WP09 | Formatting and custom legends | Versioned schemes, import validation, stable colors, labels, scales and option-effect coverage. |
| WP10 | Dashboard, filters, interaction and persistence | Cross-filter/drill/RLS, layout preservation, embeds, reports and round-trip tests. |
| WP11 | Performance, accessibility, security and deployment | Measured budgets, security regression tests, accessible interaction, upgrade/rollback drill. |
| WP12 | Production acceptance and documentation | All chart manifests complete, executed coverage evidence, accepted exceptions, release notes and operator guide. |

Release gates: G0 baseline frozen; G1 no unaddressed P0 defect introduced or knowingly released; G2 legacy compatibility for each enabled adapter; G3 all exposed options verified; G4 save/reopen/dashboard/export parity; G5 security and performance thresholds; G6 staged opt-in and rollback rehearsal. Any blocked gate must be disclosed with an owner, reason and risk; do not report 100% implementation simply because requirements are documented.

Suggested documentation under `docs/osx-dec-changes/chart-engine-v2/`: baseline, capability manifest, hidden-gap register, ADRs, specification, migration, per-adapter worklogs, option-effect matrix, regression evidence, performance/security evidence, release notes and rollback guide. Use precise status categories: identified, reproduced, implemented, unit-verified, integration-verified, browser-verified, accepted, blocked. Preserve the existing `docs/osx-nov-changes` and December documentation as historical evidence.

## 20. Additional pinned source references and verification scope

- S01: [Custom legend cache and registration](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/utils/customLegendColorSchemes.ts#L85-L219).
- S02: [Chart color capture during save](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/explore/actions/saveModalActions.ts#L35-L65).
- S03: [Map metric migration in Explore hydration](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/explore/actions/hydrateExplore.ts#L102-L142).
- S04: [Relative period expansion](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartCapability/expandRelativePeriods.ts#L25-L69).
- S05: [Legend set bundle export/import](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset/dhis2/custom_legend_set_api.py#L288-L410).
- S06: [Dashboard effective form data and filter cache](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dashboard/util/charts/getFormDataWithExtraFilters.ts).
- S07: [DHIS2 map transform and legend resolution](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/visualizations/DHIS2Map/transformProps.ts).
- S08: [Shared enhanced option readers](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartEnhancements/readers.ts).

The additional inspection used selected functions and excerpts from these source files, not a full runtime audit. The combined CE register contains 35 findings, some confirmed behaviors with inferred effects and some explicitly marked review risks. The H register contains 60 verification requirements and is not a count of confirmed existing bugs. The 40 scenario groups are proposed test requirements, not executed results. No local repository, database, live DHIS2 instance, browser environment or actual test execution was available in this review. No commits, branches, pull requests or code changes were made. Before implementation, re-pin against the actual latest trusted local/origin head and recheck each finding, because subsequent development can supersede this baseline.

**Recommended approval:** adopt the unified role-based architecture incrementally, first securing current chart behavior and correctness. The acceptance objective is all supported charts operating seamlessly under their valid data, layout and style contracts, with no unapproved regression in working features. A production guarantee requires execution of the gates above; this document is the comprehensive engineering specification for that work, not a claim that the new engine has already been implemented.
