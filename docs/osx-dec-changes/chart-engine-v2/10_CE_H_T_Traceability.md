# Audit and acceptance traceability

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

# Appendix B — Architectural findings CE-01–CE-35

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

---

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

# Appendix E — Mandatory regression scenarios T01–T40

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

# Appendix F — Pinned source references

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

---

**Execution directive:** Begin WP00 immediately. Work through WP01–WP12 until all implementation and acceptance gates have evidence. The goal is full functional implementation, not documentation coverage. No default V2 cutover or production deployment is authorized by this plan.


---
