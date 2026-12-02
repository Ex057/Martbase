# Superset Universal Charting Options and Flexibility Specification

**Target:** DHIS2–Superset and Apache Superset chart plugins  
**Status:** Proposed implementation requirements  
**Audience:** Product designers, frontend/backend engineers, chart plugin maintainers and QA engineers  
**Purpose:** Align chart configuration across all supported visualisations, remove artificial restrictions, preserve valid analytical constraints, and provide a consistent data-to-visual mapping framework.

## 1. Objective and scope

Users must be able to select data independently of its visual representation, then assign compatible fields to visual roles. Period, organisation unit, data item, category, indicator, metric name and other dimensions must be interchangeable wherever the visualisation permits. Selecting multiple related metrics must not force separate series: users must be able to represent them as categories, slices, rows, columns, facets or series.

This specification is a target architecture, not an audit of the current fork. Implementation must first inventory the actual registered plugins, versions, controls and backend query capabilities. Do not assume upstream master matches the fork. Preserve existing dashboards, security policies and source aggregation semantics.

## 2. Non-negotiable design principles

- No mandatory time field for non-temporal analysis; distinguish time filtering from time-axis mapping.
- No mandatory grouping dimension when selected metric names can provide valid categories or a scalar result is sufficient.
- No arbitrary single-metric limit where the chart can represent multiple compatible measures through folding, layers, facets or series.
- No implicit assignment of periods to X, metrics to Y, or organisation units to filters.
- No silent deletion of selections, forced metric substitutions, hidden grouping, arbitrary truncation or conversion of nulls into zero.
- Retain real constraints: field types, required semantic roles, source permissions, units, observation grain, denominator validity and renderer capabilities.
- Use shared controls and a capability registry; avoid independent implementations of identical logic in plugins.
- Preserve existing saved chart behavior unless the user explicitly changes it or a verified equivalent migration is possible.
- Support both standard SQL datasets and DHIS2-backed datasets; do not make DHIS2-specific behavior mandatory for other connectors.

## 3. Canonical terminology

| User-facing term | Meaning | Examples |
|---|---|---|
| Field | Any selectable physical or virtual data attribute | District, Date, Cases |
| Dimension | Field used to identify or group observations | Period, Sex, Facility |
| Variable | Selected analytical item, especially a DHIS2 data item | ANC1, Malaria cases |
| Measure | Numeric observation or quantity | Admissions, Population |
| Metric | Named calculation or aggregation | SUM(admissions), coverage |
| Category | Member displayed as a discrete visual item | District, metric name |
| Value | Numeric result bound to a visual role | 120, 85% |
| Series | Related set of observations distinguished in a chart | Male, 2025, ANC1 |
| Visual mapping | Assignment of fields to chart roles | X, Y, colour, size |
| Grain | Identity of one observation before/after aggregation | Facility × Month × Sex |
| Filter | Condition restricting data | Year = 2026 |
| Facet | Separate panel for a grouping member | One chart per district |
| Layer | Independently configured marks sharing a chart | Bars plus target line |

Avoid interchangeable labels such as Group By, Breakdown, Dimensions and Series when they mean different things. Use **Series** for the visual role and **Group By** for query grouping when an explicit grouping operation is genuinely needed. Keep existing serialized Superset keys compatible; user-facing labels do not require renaming storage keys.

## 4. Standard Explore configuration structure

| Tab / section | Controls | Visibility / behavior |
|---|---|---|
| Data / Source | Dataset, source, available fields, refresh metadata | All charts |
| Data / Selection | Dimensions, variables, measures, metrics, calculated fields | All charts; allow source-specific selectors |
| Data / Mapping | X, Y, Category, Values, Series, chart-specific roles | Capability-driven |
| Data / Filters | Field filters, metric filters, time range, dashboard context | Relevant fields only |
| Data / Aggregation | Raw/aggregate, per-measure aggregation, grain | Based on chart and source |
| Data / Sort and Limit | Sort field, direction, Top N, category/series/row limits | Relevant charts |
| Data / Transform | Fold, pivot, bin, window calculations, contribution | Progressive disclosure |
| Customize / Appearance | Axes, labels, legend, colours, layout, formatting | Relevant visual controls only |
| Customize / Interaction | Tooltip, drill-down, cross-filter, zoom, selections | Capability-driven |
| Advanced | Query inspection, missing data, performance, comparison, expressions | Collapsed by default |

Integrate into the existing Explore Data/Customize experience rather than creating a competing workflow. An optional advanced panel may be introduced after usability testing. Keep primary controls visible, show descriptive empty states, enable drag/drop and keyboard-accessible assignment, support searchable selectors and preserve selections when changing chart type.

## 5. Shared data control catalog

| Control ID (proposed) | Label | Cardinality / rules |
|---|---|---|
| source.dataset | Dataset | One primary dataset; additional sources only via supported joins |
| selection.dimensions | Dimensions | 0..N |
| selection.variables | Variables | 0..N; source-aware |
| selection.metrics | Metrics | 0..N; stable IDs; predefined or adhoc |
| selection.fields | Fields | 0..N; raw records and detail roles |
| query.mode | Data mode | Auto, Aggregate, Raw |
| query.grain | Data granularity | Derived by default; explicit advanced override validated |
| query.filters | Filters | 0..N; nested AND/OR where supported |
| query.metricFilters | Value filters | Post-aggregation / HAVING semantics |
| query.timeRange | Time range | Optional unless required by source or operation |
| query.timeGrain | Time granularity | Only applicable to temporal grouping |
| query.sort | Sort | Multiple keys; stable tie-breaker |
| query.rowLimit | Row limit | Bounded by server policy |
| query.categoryLimit | Category limit | Optional; explicit scope |
| query.seriesLimit | Series limit | Optional; independent of row limit |
| query.rank | Top / Bottom N | Specify metric, scope, ties, Other handling |
| transform.fold | Metrics as categories | Auto suggestion or explicit selection |
| transform.operations | Data transformations | Ordered, validated pipeline |
| mapping.* | Visual roles | Defined by capability registry |
| missing.policy | Missing data | Preserve by default; explicit replacement |
| comparison.* | Comparison | Baseline, previous period, target, shift |
| interaction.* | Interactions | Chart-level and dashboard-level configuration |

### 5.1 Field selector requirements

Show field type, source, unit, aggregation availability, semantic role and search aliases. Support multi-select, select all eligible items, clear, reorder, include/exclude, hierarchy selection, saved selections and dynamic relative periods. Do not use display names as identity. Distinguish physical columns, saved metrics, adhoc metrics, DHIS2 items and generated fields. Where a metric requires aggregation, do not offer it as a raw row-level field without a valid expression.

### 5.2 Data type system

Nominal, ordinal, quantitative, temporal, boolean, geographic, identifier, duration, currency, percentage and hierarchical fields. Store physical type separately from semantic type. Permit explicit safe casts and category conversion; never silently coerce incompatible values. Each field descriptor should include stable ID, label, source binding, data type, unit, aggregation semantics, grain, nullability, security classification and provenance.

## 6. Universal visual roles

| Role | Field compatibility | Cardinality guideline |
|---|---|---|
| X / Y | Category, numeric or time according to chart | 1..N where supported; nested categories or layered values |
| Category | Discrete field, binned value, metric name | 1..N for hierarchical categories |
| Values | Numeric measure/metric | 1..N or a single folded value field |
| Series | Discrete grouping, metric identity | 0..N |
| Colour | Discrete or continuous | 0..1 per layer |
| Size | Non-negative numeric | 0..1 |
| Shape | Discrete | 0..1 |
| Opacity | Numeric with appropriate scale | 0..1 |
| Stack | Discrete grouping | 0..N when renderer supports it |
| Detail | Additional observation identity | 0..N |
| Label / Tooltip | Compatible fields | 0..N |
| Order | Ordinal, temporal, numeric or custom order | 0..N |
| Facet rows / columns | Discrete or binned field | 0..N as supported |
| Angle / Radius | Numeric or discrete as chart requires | Per chart |
| Source / Target / Weight | Identifiers and numeric flow magnitude | Required for flow charts |
| Parent / ID | Hierarchy identifiers | Required for explicit hierarchy |
| Latitude / Longitude / Geometry | Geographic fields | Valid geographic representation required |
| Actual / Target / Bounds | Compatible numeric measures | Per KPI, gauge or interval chart |
| Start / End / Duration | Temporal or duration fields | Per interval chart |

Physical X and Y must remain distinct from logical Category and Values. Horizontal orientation may swap physical axes while preserving logical bindings. Do not expose unsupported roles as if they work.

## 7. Removing rigid requirements

| Restriction to audit | Replacement behavior | Legitimate exception |
|---|---|---|
| Time required on all charts | Optional temporal mapping | Time-series operation requires valid time field |
| X-axis accepts columns only | Accept generated metric identity and compatible fields | Continuous axes need numeric/time values |
| Metrics always become series | Allow metric identity as category, series, facet or layer | Renderer-specific single-value mark may need fold/layer |
| Pie requires exactly one selected metric | Fold compatible metrics into slices | Each slice must have one valid non-negative magnitude; meaningful part-to-whole interpretation |
| Group By always mandatory | Derive grouping from visual roles; allow scalar | Multiple observations need defined identity/aggregation |
| Organisation unit only filter | Allow category, series, facet, geographic role | Geographic encoding requires valid geographic identifiers |
| Period only X-axis | Allow series, category, facet, filter | Temporal functions require ordered time |
| Single field per category | Allow composite/hierarchical category where supported | Renderer capacity and cardinality limits |
| Mandatory aggregation | Raw mode for observations; source-default mode for preaggregated data | Chart inherently summarises distribution or totals |
| First metric automatically determines sorting | Explicit or documented deterministic default | Ranking requires a valid ranking value |
| Chart switch clears controls | Preserve canonical configuration; map compatible roles and retain dormant options | Incompatible active bindings need user resolution |
| Hidden Top N / row truncation | Explicit limits with warnings and query metadata | Enforce server resource ceilings |
| Mandatory nonempty filters | Permit no filters if authorized and safe | Source constraints and server governance |
| Forced null-to-zero | Preserve missingness; selectable policy | Explicitly selected and semantically valid fill |

## 8. Automatic measure folding and dimension flexibility

### 8.1 Wide-to-long transformation

Input:

| Period | District | Malaria | Pneumonia |
|---|---|---:|---:|
| Jan | Gulu | 120 | 80 |
| Feb | Gulu | 140 | 90 |

Output:

| Period | District | Metric ID | Metric name | Metric value |
|---|---|---|---|---:|
| Jan | Gulu | m1 | Malaria | 120 |
| Jan | Gulu | m2 | Pneumonia | 80 |
| Feb | Gulu | m1 | Malaria | 140 |
| Feb | Gulu | m2 | Pneumonia | 90 |

Expose virtual fields `__metric_id`, `__metric_name`, `__metric_value`, `__metric_unit` and, where appropriate, `__variable_id`, `__variable_name`, `__variable_value`. These are proposed reserved identifiers; implement collision detection and namespace mapping. If the source already provides a long-format data item dimension (e.g. DHIS2 dx), bind directly rather than folding it again.

### 8.2 Execution rules

1. Resolve stable metric definitions and source grain.
2. Determine required dimensions from visual mapping, filters, transformations and source semantics.
3. Compute each metric at the correct grain using its own aggregation definition. Do not SUM percentages or averages indiscriminately.
4. Fold compatible results while retaining metric ID, unit, dimensions and provenance.
5. Apply post-fold ranking, contributions and presentation transforms as required.
6. Map results to renderer roles. If reaggregation is necessary, recompute from sufficient statistics or source data; do not blindly aggregate previously aggregated values.

### 8.3 Supported examples

| Goal | Category / X | Value / Y | Series / other |
|---|---|---|---|
| Compare diseases | Metric name | Metric value | None |
| Compare diseases by month | Metric name | Metric value | Period |
| Trends | Period | Metric value | Metric name |
| District comparison | District | Metric value | Metric name |
| Pie of compatible counts | Metric name | Metric value | None |
| Pie per district | Metric name | Metric value | Facet: District |
| Heatmap of diseases by district | Metric name | District | Colour: Metric value |
| KPI per selected indicator | None | Metric value | Repeat: Metric name |
| Scatter of two metrics | Metric A | Metric B | Detail: District + Period |
| Pivot table | District rows | Metric value | Metric name columns |

Metric folding is not the same as scatter alignment: paired X/Y measures must be joined at a common observation grain, not stacked into unrelated rows.

## 9. Chart capability matrix

Inventory every actual registered visualization. The following matrix defines target behavior, not a claim that every listed type is installed. Implement supported chart families first; document unsupported types and explicit reasons.

| Chart family | Minimum required mapping | Optional mapping and flexibility | True constraints |
|---|---|---|---|
| Column / bar | Category + Values | Series, stack, facets, orientation, folded metrics | Valid category/value grain |
| Grouped / stacked / 100% bar | Category + Values + grouping (explicit or generated) | Nested grouping, metrics as series, normalization | Compatible units; valid denominator for percentages |
| Line / step / area | Ordered X + Y | Numeric, ordinal or temporal X; series, facets | Meaningful order; handle duplicate X per series |
| Mixed / dual-axis | Shared compatible X + layer values | Per-layer metric, chart type, scale, series | Explicit scale and alignment |
| Pie / donut / rose | Category + Value | Metric categories, facets, sort, labels | Non-negative finite values; meaningful composition; nonzero total |
| Scatter | Numeric X + numeric Y | Size, color, shape, detail, regression | Paired observations at common grain |
| Bubble | X + Y + Size | Color, animation, detail | Non-negative size |
| Heatmap | Two categorical/binned axes + numeric color | Labels, metric name, facets | Defined value per cell |
| Calendar heatmap | Date + Value | Calendar granularity, facets | Actual temporal field |
| Histogram | Numeric observations | Bins, count/density, series | Raw data or sufficient pre-binned frequencies |
| Box / violin | Numeric distribution | Category, series, facets | Raw distribution or supported sufficient statistics; violin needs density inputs |
| Treemap / sunburst | Category/hierarchy + Value | Parent, levels, color, metric identity | Valid hierarchy and non-negative size |
| Radar / polar | Category/angle + Value/radius | Multiple series, normalization | Comparable scales or explicit normalization |
| Funnel | Stage + Value | Explicit stage order, comparison series | Meaningful stage sequence; warn on non-cohort interpretation |
| Waterfall | Ordered category + signed value | Start/end totals, subtotals | Defined cumulative semantics |
| Sankey / chord | Source + Target + Weight | Node grouping, labels, color | Valid endpoints and weights; renderer cycle policy |
| Network graph | Source + Target or node/edge data | Node size, edge weight, color | Valid graph identifiers |
| KPI / big number | Value | Target, comparison, sparkline, repeat | Sparkline requires ordered data; scalar result per card |
| Gauge / bullet | Actual value | Min, max, target, bands, repeat | Valid range and comparable units |
| Choropleth / country map | Geographic region + Value | Color, tooltip, facets | Valid boundary join |
| Point / deck.gl map | Coordinates or geometry | Size, color, detail | Valid CRS/coordinates and geographic data |
| Flow map | Origin + Destination | Weight, direction, color | Valid endpoint geometry |
| Gantt / interval | Task + Start + End (or duration) | Progress, group, dependencies | Valid intervals |
| Candlestick | Ordered X + OHLC | Volume, series | Low ≤ open/close ≤ high; ordered observations |
| Error bar / range | Category + bounds | Center, series, facets | Lower ≤ upper; compatible units |
| Pareto | Category + Value | Cumulative percentage, ranking | Valid contribution denominator |
| Word cloud | Text + Weight | Color, labels | Valid text and non-negative weight |
| Table / AG Grid | Selected fields or grouped metrics | Raw/aggregate, sorting, totals, formatting | Respect row permissions and limits |
| Pivot table | Row/column dimensions + Values | Multiple metrics, metric identity, subtotals | Defined cell and total aggregation |
| Small multiples | Valid base chart + facet | Rows/columns, shared scales | Bound number of panels |
| Other installed plugins | Inventory-specific | Map to canonical roles or documented extension | Explicit capability declaration |

## 10. Aggregation and analytical options

Support None/raw, source default, SUM, AVG, weighted average, COUNT, COUNT DISTINCT, MIN, MAX, median, percentile, standard deviation, variance, first/last (with order), ratio, custom expression and other operations actually supported by the engine. Distinguish aggregate operations from window calculations (running totals, moving averages, rank), which execute at a later stage. For DHIS2 indicators, honor source-defined aggregation and numerator/denominator rules. A rate aggregated across facilities may require recomputation, not averaging facility rates.

Expose per-metric aggregation, grouping grain, denominator, weighting, total/subtotal policy and units. Do not expose an operation if the connector cannot execute it correctly. Use pushdown or an authorized bounded post-processing stage where feasible.

## 11. Transformation pipeline

| Operation | Configuration |
|---|---|
| Fold/unpivot | Selected fields, generated key/value IDs, units |
| Pivot | Index, columns, values, cell aggregation |
| Bin | Count/width/boundaries; underflow/overflow |
| Date grouping | Grain, timezone, calendar |
| Derived field | Typed expression, dependencies |
| Ratio/contribution | Numerator, denominator, scope |
| Window | Partition, order, frame, operation |
| Rank | Metric, direction, ties, partition |
| Comparison | Baseline, offset, alignment, difference mode |
| Normalize | Method, reference range, partition |
| Resample/interpolate | Frequency, fill method, gap policy |
| Join/union | Authorized sources, join keys, cardinality checks |
| Deduplicate | Identity keys and deterministic retention rule |

Execution stages must distinguish row filters, source aggregation, metric calculation, reshaping, post-aggregation filters, windows, sorting and limits. Ranking and contribution order must be explicit: percentage of all categories differs from percentage of displayed Top N. Maintain a dependency graph and reject invalid operations rather than silently changing semantics.

## 12. Filtering, sorting, time and limits

- Filters: categorical include/exclude, numeric comparisons/range, null, text search, temporal range, hierarchy, geographic, aggregated value and dashboard context. Preserve AND/OR semantics and distinguish pre-/post-aggregation filters.
- Time: optional fixed/relative period, time grain, timezone, fiscal/epidemiological calendar where supported, time shift, rolling windows and missing-period policy. Never auto-select a time column merely because one exists.
- Sort: by category, metric, chronological, custom, multiple keys; explicit tie handling and stable IDs.
- Limits: separate query rows, categories, series, facets and Top N. Provide warning when results are truncated; never imply a partial total is complete.
- Other category: combine only when aggregation is valid and source data is complete enough to calculate remainder.
- Dashboard filters: propagate by stable field identity and supported mappings; generated metric-name filters must translate to underlying metric selection or a valid post-fold predicate.

## 13. Data quality and analytical validation

Classify validation as error (cannot execute correctly), warning (potentially misleading) or suggestion (optional improvement). Show actionable messages near the relevant field. Preserve draft selections on failure.

| Case | Required handling |
|---|---|
| Missing required visual role | Error with available compatible choices |
| Missing dimension but multiple metrics selected | Suggest metric-name category; no artificial grouping requirement |
| Mixed units | Separate axes/facets or explicit conversion; reject invalid shared totals |
| Overlapping pie categories | Warn that composition may be misleading; require meaningful denominator for percentages |
| Negative or all-zero pie | Error; suggest bar chart |
| Null vs zero | Preserve distinction; configurable explicit fill |
| Duplicate grain | Show diagnostic and require valid aggregation or detail role |
| Non-additive metric | Recompute using source semantics or reject invalid rollup |
| Invalid log scale | Reject nonpositive values or offer alternative scale |
| Empty authorized result | Empty state, not fabricated zero values |
| High cardinality | Warn, offer grouping/limits, enforce resource policy |
| Suppressed or restricted values | Preserve suppression; never reconstruct via totals or tooltip |

## 14. Canonical chart specification

Proposed versioned internal model; adapt naming to repository conventions and keep legacy form data interoperable.

```json
{
  "schemaVersion": 1,
  "chartType": "bar",
  "dataset": { "id": 42, "type": "table" },
  "selection": {
    "dimensions": ["period", "district"],
    "metrics": [{"id":"m1","label":"Malaria","unit":"cases"}, {"id":"m2","label":"Pneumonia","unit":"cases"}]
  },
  "query": { "mode":"aggregate", "filters":[], "timeRange":null },
  "transforms": [{"type":"foldMetrics","metrics":["m1","m2"],"key":"__metric_name","value":"__metric_value"}],
  "mapping": {
    "category":[{"field":"__metric_name"}],
    "values":[{"field":"__metric_value"}],
    "series":[{"field":"period"}]
  },
  "sorting": [{"field":"__metric_name","direction":"asc"}],
  "missingData": {"policy":"preserve"},
  "appearance": {"orientation":"vertical"},
  "interactions": {"crossFilter":true},
  "extensions": {}
}
```

Metric IDs resolve to existing saved/adhoc definitions; labels are not executable metric definitions. The selected district is not automatically a grouping dimension: the planner derives grouping from active roles, transformation dependencies and source grain. Store inactive selections separately from active bindings. Do not send unrecognized fields to legacy query endpoints without adapter validation.

### 14.1 Capability declaration

```ts
interface ChartCapability {
  chartType: string;
  roles: Record<string, {
    min: number;
    max: number | null;
    acceptedTypes: string[];
    acceptsVirtualFields: boolean;
  }>;
  queryModes: ('raw' | 'aggregate')[];
  transforms: string[];
  supportsFacets: boolean;
  supportsCrossFilter: boolean;
  validate: (spec: ChartSpec, fields: FieldDescriptor[]) => ValidationIssue[];
}
```

The registry drives controls, validation, migration and tests. Dynamic exceptions belong in named validators, not repeated UI conditions. Unknown capabilities must fail safely and retain the legacy plugin behavior until migrated.

## 15. Superset integration architecture

```text
Explore controls / dataset metadata
               |
Canonical chart specification + legacy adapter
               |
Capability registry + semantic validation
               |
Query planner / buildQuery / query context
               |
Authorized datasource execution (SQL or DHIS2)
               |
Bounded transformation / post-processing pipeline
               |
Plugin transformProps / visual mapping adapter
               |
Renderer + interaction events + dashboard integration
```

| Integration surface | Required change |
|---|---|
| Shared chart-controls package | Standard controls, labels, selectors, capability-driven visibility and validation |
| Explore state and form data | Canonical mapping state, compatible chart switching, persistence and undo |
| Chart plugin registration | Declare capabilities and migration adapters |
| Plugin controlPanel | Compose standard sections; retain specialized controls only where justified |
| Plugin buildQuery | Compile roles into correct columns, metrics, filters and post-processing |
| Backend query context | Validate authorized fields, operation support, limits and cache identity |
| DHIS2 adapter | Preserve dx, pe, ou and dynamic dimensions; source-specific aggregation and filter semantics |
| Plugin transformProps | Consume prepared result and stable visual bindings; avoid semantic recomputation in renderer |
| Renderer adapters | Translate canonical roles to ECharts or other installed libraries |
| Dashboard state/persistence | Maintain chart identity, layout and filter scopes across edits |
| Test infrastructure | Shared contract fixtures, plugin-level tests, query and dashboard end-to-end tests |

Inspect the actual fork paths before modifying. Upstream reference surfaces include `superset-frontend/plugins/plugin-chart-echarts/src/`, `superset-frontend/packages/superset-ui-chart-controls/` (verify package path in checkout), and plugin-specific `controlPanel`, `buildQuery` and `transformProps` modules. Prefer incremental reuse of Superset query context and existing post-processing over a parallel chart platform.

## 16. DHIS2-specific alignment

| DHIS2 concept | Canonical representation | Rules |
|---|---|---|
| dx | Variable/data item dimension | Bind to category, series, facet or filter |
| pe | Temporal dimension | Bind to X, series, category, facet or filter |
| ou | Organisation hierarchy | Bind to categories, facets, geographic regions or filter |
| Category / dynamic dimensions | Categorical fields | Any compatible role; preserve IDs and combinations |
| Data element / indicator / program indicator | Variable or metric definition | Respect source semantics and units |
| Relative periods | Dynamic selections | Resolve at execution with calendar context |
| Org unit groups / levels | Hierarchical selectors | Resolve authorized members; avoid parent/child double count |
| Reporting rates | Non-additive metric | Preserve denominator and source calculation |
| Tracker/event data | Observation-level or aggregate fields | Respect permissions and dataset grain |

Do not require disaggregation fields to create a chart. Source requests may still require periods or organisation units for valid DHIS2 queries; these are source query constraints, not mandatory visual roles. A source default must be visible, editable where authorized, and persisted.

## 17. Chart switching and persistence

- Maintain canonical data selection and active visual mapping separately from chart-specific appearance.
- Map logical roles when switching chart type; e.g. bar category → pie category, bar values → pie value if valid.
- Preserve incompatible settings as dormant draft data; show what needs resolution. Never silently discard a selected metric.
- Save stable field IDs, metric definitions, transformation ordering, filter semantics and schema version. Preserve existing native form data via compatibility adapters.
- Round-trip saved charts and dashboard exports/imports. Unknown extension fields should not be silently removed.
- Migrate old charts lazily or through an explicit migration with rollback and comparison tests. Keep legacy behavior for unmigrated plugins.

### 17.1 Dashboard disappearing-chart regression

Investigate chart ID/layout reconciliation, normalized dashboard state, chart membership, save payload and stale/concurrent edits. This is a reported symptom, not a confirmed root cause. Adding a chart must merge the intended change without removing unrelated components, filter scopes, tabs or positions. Deletion must be explicit. Test add/edit/remove, cancel, reload, save, concurrent/stale version handling and dashboard import/export. Record before/after layout and chart ID sets. Do not replace an entire layout from an incomplete client snapshot.

## 18. Performance, security and reliability

- Reuse authenticated Superset query execution; enforce dataset permissions, RLS, source restrictions and dashboard access on every query.
- Validate identifiers, expressions and transforms server-side; never interpolate untrusted field labels into SQL.
- Push down supported aggregation/filtering to sources; bound client-side transforms by row count, memory and execution time.
- Cache keys must include query semantics, relevant mapping/transforms, user security context and source freshness; avoid cross-user data leakage.
- Support cancellation, debounced preview, stale-response protection, loading/empty/error states and deterministic ordering.
- Distinguish renderer-only updates from query-changing updates. Do not rerun a query for simple colour changes.
- Preserve source failure context without exposing credentials, restricted data or raw sensitive SQL to unauthorized users.
- Benchmark against representative small, medium and large datasets; record baseline and agreed performance budgets rather than inventing unsupported thresholds.

## 19. User experience requirements

Use a compact, soft, professional UI aligned with existing Superset styling: restrained colors, no decorative gradients, minimal borders and no unnecessary cards or AI-style badges. Use standard field chips only when they serve selection and drag/drop. Primary mapping controls must be immediately visible; advanced analytics should be collapsible. Provide a data preview with raw/aggregated/transformed result tabs as authorized, mapping summary, clear validation, chart preview and explicit run/update action. Provide accessible keyboard interactions and screen-reader labels. Preserve the chart's existing appearance options and expose only relevant controls. Do not duplicate the same control in multiple panels.

## 20. Implementation work packages

| Package | Priority | Deliverables / exit criteria |
|---|---|---|
| WP01 Inventory and baseline | P0 | Registered plugin list, control/query/renderer inventory, reproducible gaps, baseline snapshots |
| WP02 Semantic model and registry | P0 | Typed field descriptors, versioned spec, capability registry and shared validators |
| WP03 Shared Explore controls | P0 | Consistent labels, data mapping UI, compatible role selectors, keyboard support |
| WP04 Query planner and folding | P0 | Multiple metrics as categories, source-aware grouping and correct aggregate execution |
| WP05 Core chart families | P0 | Bar, line, area, pie/donut, table/pivot, KPI; validated query and visual output |
| WP06 Persistence/dashboard fixes | P0 | Backward-compatible save/load, chart switch and disappearing-chart regression tests |
| WP07 Remaining installed plugins | P1 | Migrate every inventoried plugin or document explicit blockers; specialized roles |
| WP08 Advanced analytics | P1 | Facets, layers, rank, comparison, transformations, missing-data options |
| WP09 Performance/security/accessibility | P1 | Benchmarks, permission tests, resource limits, keyboard/a11y checks |
| WP10 Documentation and release | P1 | User guide, migration/rollback notes, test evidence, final coverage report |

Execute incrementally; preserve working behavior between packages. No completion claim without actual implementation and test evidence. Changes to upstream-compatible contracts require explicit migration decisions.

## 21. Acceptance test catalog

| ID | Scenario | Expected result |
|---|---|---|
| AT01 | Select two count metrics, no group-by, bar | Two categories with correct independent totals |
| AT02 | Same metrics, pie | Two slices with correct total and proportion, if valid composition |
| AT03 | Swap period and metric name | X/series interchange without losing selections |
| AT04 | District as series, period as filter | No forced time axis |
| AT05 | Dataset with no temporal column | Non-temporal chart executes |
| AT06 | DHIS2 requires source period | Period selector filters query without forcing visual mapping |
| AT07 | Fold source already long format | No duplicate folding or duplicated counts |
| AT08 | Mix count and percent | Reject shared sum; offer separate scales/facets |
| AT09 | Non-additive rate across districts | Correct denominator recomputation or clear error |
| AT10 | Null and zero values | Distinct representation, no implicit fill |
| AT11 | Negative pie value | Actionable validation |
| AT12 | Scatter two measures | Correct paired observations at common grain |
| AT13 | Heatmap metric name × district | One valid value per cell |
| AT14 | Multiple dimensions in series | Stable composite identities and labels |
| AT15 | Top N and percentage of all | Correct denominator, visible truncation |
| AT16 | Chart type switch bar → pie → bar | Compatible state preserved; incompatible state recoverable |
| AT17 | Save/reopen new chart | Identical semantic configuration and result |
| AT18 | Open legacy chart | Existing query/result/layout unchanged or verified equivalent |
| AT19 | Add chart to dashboard | All unrelated chart IDs/layouts preserved |
| AT20 | Delete one dashboard chart | Only explicit target removed |
| AT21 | Dashboard cross-filter generated metric | Correct authorized underlying metric selection |
| AT22 | RLS restricted data | No exposure in preview, fold, cache, tooltip or export |
| AT23 | Large high-cardinality result | Bounded execution with visible limits/warnings |
| AT24 | Change color only | No unnecessary source query |
| AT25 | Fast consecutive chart updates | Latest valid response wins; stale results ignored |
| AT26 | Duplicate metric display names | Stable independent identities |
| AT27 | Hierarchical org units | No accidental double counting across levels |
| AT28 | Dashboard export/import | Chart mappings, layout and filter scopes preserved |
| AT29 | Keyboard-only chart configuration | All primary operations accessible |
| AT30 | Unsupported chart role | Clear error or hidden unavailable control; no silent no-op |

Add contract tests for every registered plugin and supported role, golden query/result fixtures for SQL and DHIS2, unit tests for transformations, integration tests for persistence and browser E2E tests for user flows. For AT01/02 use fixture totals Malaria=260 and Pneumonia=170 (total 430); percentages approximately 60.47% and 39.53% when the categories form a valid composition.

## 22. Coverage and definition of done

Maintain a live plugin matrix with plugin key, current controls, required roles, artificial restrictions, capability implementation, query tests, renderer tests, persistence tests, known exceptions and status. Report separate inventory coverage and implementation coverage. Implementation coverage = verified completed applicable requirement/plugin pairs divided by all applicable pairs in the agreed baseline; do not count documentation-only mapping as implementation. Exclusions require a documented technical reason and review.

A release is complete when all in-scope plugins have verified capability declarations or approved exceptions; P0 regression tests pass; no unauthorized data is exposed; legacy charts retain behavior; dashboard layout is preserved; documentation and migration rollback are available; and test evidence is linked to commits. Report remaining blockers explicitly.

## 23. Documentation requirements for implementation agent

Maintain implementation records under `docs/osx-nov-changes/` if that remains the fork's approved documentation location:

- `Chart_Options_Inventory.md` — actual plugin inventory and rigid controls.
- `Universal_Chart_Data_Model.md` — schema, roles, source adapters, examples.
- `Chart_Capability_Matrix.md` — per-plugin coverage and exceptions.
- `Chart_Query_and_Transformation_Design.md` — query compilation and aggregation semantics.
- `Chart_Explore_UI_Changes.md` — shared controls and user workflows.
- `Chart_Dashboard_Persistence_Fixes.md` — reproduced defect, root cause, fix and regression evidence.
- `Chart_Flexibility_Test_Report.md` — commands, fixtures, actual results and remaining failures.
- `Chart_Migration_and_Rollback.md` — compatibility decisions and recovery.

For each change record actual files, rationale, before/after behavior, tests run, results, limitations and commit reference. Do not claim tests passed if not executed. Do not push or create a PR without applicable authorization.

## 24. Reference implementation surfaces

These upstream links are reference points, not proof of the fork's current implementation:

- Apache Superset mixed time-series controls: https://github.com/apache/superset/blob/master/superset-frontend/plugins/plugin-chart-echarts/src/MixedTimeseries/controlPanel.tsx
- Apache Superset shared ECharts controls: https://github.com/apache/superset/blob/master/superset-frontend/plugins/plugin-chart-echarts/src/controls.tsx
- Apache Superset AG Grid query builder: https://github.com/apache/superset/blob/master/superset-frontend/plugins/plugin-chart-ag-grid-table/src/buildQuery.ts
- Target fork (previously identified by user): https://github.com/socaya/dhis2-superset

## 25. Final product requirement

Users should be able to choose the data they need, choose how it is calculated and grouped, assign it to any analytically compatible visual role, and change the visualisation without rebuilding their dataset. The engine must enforce only genuine source, statistical, security and rendering constraints—not accidental restrictions inherited from individual chart control implementations.
