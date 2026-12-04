# Execution work packages

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## 5. Implementation work packages (execute in order, repeat tests at every gate)

The following work packages operationalize the audit. Every task requires actual code, tests, documentation and evidence. A package is incomplete while its required gate is blocked. Shared fixes must not change unrelated working behavior.

### WP00 — discovery, baseline and protection
- Generate registry inventory and option manifests, including all conditional feature flags, legacy aliases, filter plugins and source restrictions. Enumerate existing saved-chart shapes and variants from synthetic or sanitized fixtures.
- Freeze baseline legacy build, unit/integration/browser tests, semantic oracle outputs and screenshots; preserve exact source HEAD as immutable reference in documentation. Record pre-existing failures, test environment, resource limits and restore rehearsal.
- Establish machine-readable coverage ledger and CI or local equivalent checks. Assign every CE/H/T ID and chart/option to a package and test. No percentage credit for identification alone.
- Gate: baseline manifest complete; build/test commands reproducible; approved non-destructive workflow and rollback documented.

### WP01 — parallel runtime shell and compatibility
- Add flags, version resolver, per-adapter gating, V2 authoring route/toggle, safe preview and dispatch from all entry points. Keep legacy path default and unchanged. Add negative tests for flags off, unknown version, unauthorized user and failed adapter.
- Introduce validated schema codec, legacy snapshot envelope and diagnostics. Verify legacy chart payload round trip without changes. Start compatibility fix work only after a reproducer and test exist; no mass legacy refactor.
- Gate: flag-off behavior equals baseline; V2 can preview an isolated fixture without writing legacy metadata; old charts render with unchanged IDs and parameters.

### WP02 — semantic metadata, capability registry and stable identities
- Build metadata adapter for DHIS2 staged/serving datasets and ordinary SQL datasets: physical field ID, semantic measure ID, label, units, source grain, aggregations, temporal/calendar, spatial metadata, numerator/denominator, hierarchy and permissions.
- Replace implicit negative capability gating with positive declarations. Every exposed option has stable semantic ID, applicable role/source, value schema, default, effect stage, consumer and tests. Unknown plugin fails closed for optional controls, while legacy remains available.
- Resolve CE-01–CE-12, CE-19 and CE-27/28 identity/compatibility requirements in the appropriate path; preserve stable field identities even when labels collide or localization changes.
- Gate: registry count reconciled with actual runtime; no duplicate option IDs, no unregistered adapter or variant, no unmapped legacy key, no option without consumer contract, migration fixtures pass.

### WP03 — semantic query planner, filters and normalized results
- Compile grouping from role requirements, not all selected dimensions. Separate raw observation, grouped, multi-query, spatial, comparison and forecast plans; reuse existing authorized execution. No SQL injection, client-only permissions or synthetic columns in SQL.
- Implement aggregation policy for additive, nonadditive, semiadditive, distinct and weighted/ratio measures; use authoritative source metadata. Unsupported rollups produce a diagnostic, never guess. Test source parity and query grain against exact synthetic expected data and permitted DHIS2 comparisons.
- Implement typed null/zero/suppressed/unavailable states; duplicate detection, stable tuple keys, named channels, precision policy and result provenance. Do not infer series from arbitrary first-row keys. Prevent cardinality explosion before reshaping. Explicit top-N/Other and totals scope.
- Normalize filters across Explore, chart, dashboard, native, cross-filter, drill and report, retaining server security restrictions. Calendar/timezone/relative period anchor, period UID and hierarchy tests. Cache by query semantics, permissions, revisions and time anchor; cancel obsolete work, reject stale responses.
- Gate: H01–H28 and related H60 semantic tests, T01–T18 as applicable, source-specific integration tests and query plan/result schema snapshots. Do not call a renderer successful if its numbers are wrong.

### WP04 — authoring and visual encoding
- Implement Data/Layout/Analysis/Style/Interactions/Inspect, role drop zones, keyboard assignments, swap, orientation, facets, typed validation, meaningful empty states and data preview. One semantic source of truth with controlled updates; no raw/normalized split mutating both at render time.
- Implement normalized long form with explicit measure identities; use adapter-specific pivot only when proven necessary. Handle one or many measures, multiple dimensions, duplicate display labels, filters and missing cells. Preserve order. Distinguish render-only from query-changing changes using compiler dependency fingerprints.
- Implement chart switching and datasource remapping with reversible drafts and explicit warnings. Save/Save As integration initially test-only until runtime gates pass.
- Gate: complete authoring journey tests, no duplicate control, no unsupported role shown as valid, correct query/visual updates and no style-only query.

### WP05 — Cartesian and composition families and variants
- Implement all Timeseries variants, bar/column, line/smooth/step, area, scatter, mixed, waterfall and pie/funnel/treemap/sunburst. Use dedicated adapter contracts where specialized behavior differs; retain shared low-level helpers. Complete grouped/stacked/percent, horizontal, axis assignment, dual-axis, per-series mark, measure names/values, sorting, labels, tooltip, legends, valid composition and hierarchy handling.
- For pie/treemap/funnel, do not reuse Cartesian pivot blindly. Define denominator, nonnegative/zero handling, stage order, hierarchy rollup and facet behavior. Mixed charts use named channels and independent series bindings, never the old generic variable-axis mutation.
- Gate: each family variant passes role/option tests and every originating legacy key passes baseline screenshots + semantic comparisons; certify parity individually, not by family inheritance.

### WP06 — statistics, relationships and time families and variants
- Implement heatmap, histogram, boxplot, violin, modern/legacy bubble, parallel coordinates, radar, paired t-test, control chart, tree, partition, Sankey, graph, chord, rose, word cloud and all temporal specialized charts. Follow individual contracts in Appendix A.
- Require raw observations or valid summary-stat inputs with declared methods. Test bin inclusion, quantiles, KDE, paired sample IDs, time alignment, confidence intervals, graph cycles/orphans, duplicate edge aggregation and node identity. Never represent a generic pivot as statistical validity.
- Gate: analytical oracle fixtures (independent reference calculations), per-type render/option tests, migration/interaction/export tests and performance bounds.

### WP07 — tables, cards and specialized DHIS2 charts
- Implement Table, AG Grid, Pivot, Time Table, Handlebars, all KPI variants, gauge, bullet, marquee, slideshow, summary, comparison KPI, ranked variance, stock status, Gantt, age-sex pyramid, cohort cascade and small multiples. Preserve feature flags and existing domain-specific functionality.
- Implement exact totals across full filtered data, pagination, typed sorting, conditional formatting, column states, safe templates and exports; KPI missing/zero/threshold semantics and period comparison; grouped trends and multi-panel scales; stock and cohort formulas, target/variance rules, demographic ordering and Gantt date validation.
- Gate: exact outputs, persistence, responsive and accessibility tests for each registration; feature-gated charts tested enabled and disabled.

### WP08 — unified Map family and spatial layer strategies
- Implement the single Map family from Section 1A.3, mapping DHIS2 Map, UG Maps, Vital Maps, Cartodiagram, Country Map, World Map, MapBox and all 11 deck.gl registrations to geography presets, layer kinds and provider strategies. Build the common layer editor and shared viewport; certify all legacy presets plus mixed-layer compositions. Define layer-specific geometry, source joins, coordinate reference systems, classification, colour/size/weight, bounds, layer ordering, tooltips and selection events. Preserve legacy map metric hydration and active selection by stable IDs.
- Reject invalid geometry, expose unmatched/duplicate join counts, preserve boundary/hierarchy revision, apply privacy/permission policy to spatial detail. No implicit COUNT fallback. Test custom legend exact boundaries, null/out-of-range, map metric switch, period playback, layer scopes, attribution, safe URL/token handling, resource cleanup and GPU fallback diagnostics.
- Gate: each geospatial registration independently verified with synthetic points/polygons/flows, classification oracles, source authorization and dashboard interactions; no global rendering crash on failed layer.

### WP09 — unified style and custom legend sets
- Implement stable style precedence: explicit chart/series overrides, documented dashboard policy, palette/legend definition, theme then renderer defaults. Persist per-measure and per-series IDs; reconcile legacy label-colour maps without losing authored colours. Apply actual option consumers for each chart, including non-ECharts. Validate scale, bounds, units, orientation, reference lines, labels/percent denominator, tooltip escaping, font/legend layout, density, responsive, light/dark and print.
- Fix CE-13–CE-16 and CE-20–CE-26, CE-30–CE-32, CE-34/35 in supported paths: categorical/linear/diverging/threshold distinction, stable version/fingerprint, stale cache expiry and session scoping, removal/reconciliation, bounded targeted refresh, atomic validated import and explicit collision/reactivation policy. Preserve custom legend API, UI and bundle compatibility; version migrations if needed.
- Gate: every option effect tested; save/reload/export verified; threshold-only updates and logout/session tests; no unrelated colour changes.

### WP10 — persistence, dashboard and end-to-end integration
- Integrate V2 save/reopen/Save As, chart list, dashboard add/edit/delete/reorder/tab switching, filter scopes, per-chart customization, native filter options, cross-filter, drill, embed, reports and exports. Keep chart IDs and dashboard positions. Legacy charts must coexist with V2 in the same dashboard. Preserve existing API consumers and legacy import/export contracts.
- Add versioned import/export and migration preview, validate dependencies/permissions, reversible snapshot, optimistic revision handling and atomic metadata operations. Ensure V2 configuration survives all surfaces, not just Explore. Distinguish raw/display export, formula escaping, redaction and full/page totals. Support PNG/SVG/CSV/JSON only where renderer and permissions allow; otherwise meaningful disabled state.
- Gate: mixed dashboard end-to-end tests including hidden tabs, concurrent edits, filter reset/cascade, error isolation, permission tests, migration/revert and runtime/authoring flag permutations.

### WP11 — reliability, security, accessibility and performance
- Benchmark representative legacy/V2 queries and rendering with fixed fixtures; proposed no more than 10% p95 regression in comparable legacy flows, establish chart-specific V2 budgets before enabling. Measure heap, network, query count, cache hits, CPU/GPU, payload, render times and repeated mount/unmount. Bound cardinality, geometry, exports and work queues; cancellation and stale response protection; no query storm or global repaint.
- Enforce server-side auth/RLS on all paths, safe expressions, sanitized tooltips/templates/exports, cache isolation, no sensitive logs. Test guest tokens and denied access. Use synthetic health data only.
- Keyboard and screen reader navigation, non-colour signals, contrast, reduced motion, responsive/print/mobile, accessible data table and appropriate error states. Record deviations with evidence; do not weaken checks.
- Gate: security and performance gates, resource leak tests, accessibility checks and full legacy regression suite pass.

### WP12 — complete catalogue verification and rollout readiness
- Re-run full inventory and per-option effect checks, all CE/H/T registers, all source modes and feature flags, full build and end-to-end workflows. Verify 100% coverage by evidence, not code counts. Remove no legacy engine code. Run additive migration/rollback rehearsal in isolated staging.
- Deliver user/operator/developer guides, ADRs, test manifests, coverage report, release notes, deployment/runbook, rollback and migration playbook. Keep default legacy; V2 pilot activation only for certified allowlisted adapters. Do not promote to production or default V2 without explicit approval.
- Gate: zero unapproved regressions, zero unresolved critical correctness/security defects, no incomplete mandatory adapters/options/tests, all production prerequisites executed or clearly BLOCKED. Report final status with honest percentages.


### 5.1 Family delivery sequence and dependency discipline

For every family: (1) baseline original variants and options; (2) approve typed role/option contracts in the ADR and parity ledger; (3) implement query plan and result normalization; (4) implement encoding and renderer strategy; (5) integrate actual controls; (6) exercise options and interactions; (7) implement migration and save/reload; (8) verify all entry points and legacy presets; (9) measure performance and accessibility; (10) commit verified code and evidence. WP05–WP08 may overlap where independent, but shared contracts are required before claiming integration. Build at least one end-to-end vertical slice (Bar & Column) after WP04 before mass adapter work. Follow with Line, Pie, Table and Map vertical slices to prove categorical, temporal, composition, tabular and spatial semantics before scaling. Do not use this ordering to defer the remaining families indefinitely.

For each migration preset test original legacy read → preview V2 → compare source/query and semantic output → explicit save in test environment → reopen and dashboard render → export → revert; repeat with renamed labels, missing fields, custom colors, filters and disabled feature flags. Require same chart ID for in-place migration and new ID for Save As. A family is only accepted when all variants and original feature obligations pass.
