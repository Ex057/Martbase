# Semantic query and analysis

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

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

### WP03 — semantic query planner, filters and normalized results
- Compile grouping from role requirements, not all selected dimensions. Separate raw observation, grouped, multi-query, spatial, comparison and forecast plans; reuse existing authorized execution. No SQL injection, client-only permissions or synthetic columns in SQL.
- Implement aggregation policy for additive, nonadditive, semiadditive, distinct and weighted/ratio measures; use authoritative source metadata. Unsupported rollups produce a diagnostic, never guess. Test source parity and query grain against exact synthetic expected data and permitted DHIS2 comparisons.
- Implement typed null/zero/suppressed/unavailable states; duplicate detection, stable tuple keys, named channels, precision policy and result provenance. Do not infer series from arbitrary first-row keys. Prevent cardinality explosion before reshaping. Explicit top-N/Other and totals scope.
- Normalize filters across Explore, chart, dashboard, native, cross-filter, drill and report, retaining server security restrictions. Calendar/timezone/relative period anchor, period UID and hierarchy tests. Cache by query semantics, permissions, revisions and time anchor; cancel obsolete work, reject stale responses.
- Gate: H01–H28 and related H60 semantic tests, T01–T18 as applicable, source-specific integration tests and query plan/result schema snapshots. Do not call a renderer successful if its numbers are wrong.

### F1.2 Calculation stage order and policy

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

# Appendix C — Hidden gap register H01–H60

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

---
