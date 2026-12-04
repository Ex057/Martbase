# Implementation progress

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## 6. Coverage accounting and executable evidence

Generate `coverage/families.json`, `coverage/variants.json`, `coverage/legacy-mapping.json`, `coverage/feature-parity.json`, `coverage/registry.json`, `coverage/options.json`, `coverage/requirements.json`, `coverage/test-results.json` and Markdown reports using repository-native scripts. Recompute from actual registration on every relevant test run. Every chart record must specify feature flag, adapter path, role contract, supported sources, native option inventory, V2 option mapping, legacy aliases, query/result contracts, styles, interactions, persistence, export, performance and test evidence. Every option record must include applicability, type/default, legacy key, canonical key, UI path, actual consumer, query/visual/interaction effect, reset and save/reload tests, source constraints and evidence. Every existing supported option must be implemented or preserved by tested equivalent behavior. An intentionally impossible or inapplicable option is not an implementation gap if the capability restriction is verified; never mark an existing valid feature N/A to reduce the denominator.

| Metric | Numerator / denominator |
|---|---|
| Chart implementation | Original legacy keys whose mapped family/variant implements every applicable feature and passes implementation checks / actual all registered legacy chart types including gated configurations |
| Chart acceptance | Original legacy keys whose mapped variants pass all applicable semantic, rendering, persistence, interaction, security and regression gates / all original chart types |
| Family implementation | Fully implemented V2 families / final reconciled V2 families |
| Variant acceptance | Fully accepted V2 variants / final reconciled V2 variants |
| Mapping coverage (informational only) | Legacy keys with unique primary preset / original legacy keys |
| Feature parity | Original supported feature obligations passing implementation and verification / complete original feature obligations |
| Option coverage | Supported chart-option pairs with executed effect + persistence tests / complete supported chart-option inventory |
| Role coverage | Declared valid role scenarios and invalid boundary scenarios passing / generated and reviewed scenario register |
| Audit remediation | CE items verified fixed or proven already correct with evidence / 35 baseline CE IDs plus newly discovered issues tracked separately |
| Hidden-gap verification | H items passing or proven inapplicable with explicit evidence / 60 baseline H IDs |
| Acceptance scenarios | T groups with every applicable executable subcase passing / 40 baseline T groups |
| Legacy regression | Previously passing baseline checks still passing / all previously passing baseline checks |

Publish separate percentages for implementation, unit, integration, browser and release acceptance. Do not average them into a misleading global score. Mapping-only, stub, TODO, skipped, blocked, flaky or unexecuted tests do not count as complete. Existing features shown by tests to work are valid evidence, not required rewrites. Track `NOT_STARTED`, `IN_PROGRESS`, `IMPLEMENTED`, `UNIT_VERIFIED`, `INTEGRATION_VERIFIED`, `BROWSER_VERIFIED`, `ACCEPTED`, `BLOCKED`, `NOT_APPLICABLE` with reason/evidence; no 100% claim while a mandatory gate is unexecuted. Test valid combinations via boundary cases and reviewed pairwise/critical interaction coverage; do not claim exhaustive testing of an unbounded combinatorial space. Include actual denominator and date/HEAD in each report.

For every chart option: verify baseline, edit to distinct valid value, assert precise query/visual/interaction effect, save and reload, test dashboard/export as applicable, reset to baseline and test contradictory/invalid input. A rendered control or parsed key alone is not evidence. Use numeric/structural assertions and screenshots, with calibrated visual tolerances; do not replace expected values with whatever the current engine outputs. Preserve pre-existing valid behavior and separately test corrected defects against authoritative oracles.

## Initial ledger
| Package | Implementation | Verification |
|---|---|---|
| WP00 | NOT_STARTED | NOT_STARTED |
| WP01 | NOT_STARTED | NOT_STARTED |
| WP02 | NOT_STARTED | NOT_STARTED |
| WP03 | NOT_STARTED | NOT_STARTED |
| WP04 | NOT_STARTED | NOT_STARTED |
| WP05 | NOT_STARTED | NOT_STARTED |
| WP06 | NOT_STARTED | NOT_STARTED |
| WP07 | NOT_STARTED | NOT_STARTED |
| WP08 | NOT_STARTED | NOT_STARTED |
| WP09 | NOT_STARTED | NOT_STARTED |
| WP10 | NOT_STARTED | NOT_STARTED |
| WP11 | NOT_STARTED | NOT_STARTED |
| WP12 | NOT_STARTED | NOT_STARTED |

Reference catalogue 72 keys / 34 proposed families; verified implementation 0 by this task, actual repository coverage not assessed. Update after every batch. No commits or tests claimed.

## Chart Options audit ledger (OA-01..OA-47)

Session execution plan: `20_Chart_Options_Session_Plan.md`.

| Milestone | Status | Commit | Evidence |
|---|---|---|---|
| OA-01 | IMPLEMENTED | 0460208245 | `coverage/chart-option-coverage.json` (68 keys, 2938 files scanned); `tools/chart-engine-v2/inventory-check.mjs` returns `ok: true`. Summary: 15 WIRED / 2 SHARED_APPLY_ONLY / 6 READER_ONLY / 43 DECLARED_NO_CONSUMER / 2 UNDECLARED / 0 ORPHAN. 53 diagnostics queued for OA-02+. |
| OA-02 | IMPLEMENTED | 7d1e2babc4 | `coverage/chart-matrix.json` + `Chart_Options_Chart_By_Chart_Matrix.md` (40 families × 68 keys = 2720 cells). Roll-up: 75 WIRED / 74 SHARED_ONLY / 2293 GAP / 74 UNDECLARED. The 2293 GAP count combines true applicability gaps and NA cells — positive-capability declarations in OA-19 will separate them. |
| OA-03 | IMPLEMENTED | 32994b211d | FX-001 trend-line linear.  `regression/linear.ts` (OLS fit, no extrapolation, null-safe) + applier in `applyToECharts.ts` + `readRegressionType` in readers.  Picker reduced to None/Linear until OA-04 (polynomial) and OA-05 (LOESS) land.  Inventory: `dhis2_fx_regression_type` moved from DECLARED_NO_CONSUMER → SHARED_APPLY_ONLY.  20 new tests; 54/54 chartEnhancements + 147/147 src/dhis2 all green.  Idempotent (repeated enhancement doesn't duplicate overlays).  `derivedKind: 'regression_linear'` marker reserves the series for OA-15 feature-interaction audit. |
| OA-04 | IMPLEMENTED | 8f9b2f7cef | FX-001 polynomial (degree 2-4).  `regression/polynomial.ts` uses Vandermonde + modified Gram-Schmidt QR + back-substitution; rejects underdetermined systems and singular fits.  New key `dhis2_fx_regression_polynomial_degree` with gated visibility (only when algorithm=polynomial).  Picker re-enables Polynomial; LOESS still hidden until OA-05.  11 fit tests (incl. exact quadratic/cubic/quartic recovery + hand-computed normal-equations reference) + 4 applier tests (default degree, override, invalid falls back, algorithm switch replaces in place) = 15 added.  69/69 chartEnhancements green. |
| OA-05 | IMPLEMENTED | c9ccd29cf1 | FX-001 LOESS.  `regression/loess.ts` — k-nearest-neighbor select by \|x\|, tricube weights, weighted linear least-squares per query point, weighted-mean fallback on singular neighborhoods.  Span `[0.1, 1.0]`, default 0.5.  Min 3 neighbors (§5.3 adequate sample support).  New key `dhis2_fx_regression_loess_span` with gated visibility.  Picker now offers None/Linear/Polynomial/LOESS — all audit algorithms live.  Boundary behavior documented (one-sided tricube weighting at xMin/xMax).  11 fit tests (linear recovery, constant y, zigzag TV smoothing, span impact, invalid span, insufficient points, null filtering, duplicate x, unsorted input) + 5 applier tests (default, span override, invalid span, algorithm switch, sparse data) = 16 added.  84/84 chartEnhancements green. |
| OA-06 | IMPLEMENTED | 8519676c76 | FX-001 + FX-034 chart-family coverage.  Horizontal orientation detected via axis types (yAxis category/time + xAxis value → swap pair on both read and emit, so fit runs over authored category axis regardless of visual orientation).  Overlay carries `stack: undefined` explicitly to prevent participating in source stack group.  Forecast collision prevention: series whose names match `/__yhat(_upper\|_lower)?$/` (ForecastSeriesEnum from plugin-chart-echarts) are excluded from the fit — never fit a trend over a Prophet band.  Mixed-axis: overlay inherits `xAxisIndex`/`yAxisIndex` from source so dual-axis MixedTimeseries binds correctly.  4 new tests + regression-safe refactor of pair extractor (missing coord → NaN, not salvaged as index).  88/88 chartEnhancements + 181/181 src/dhis2 green. |
| OA-07 | IMPLEMENTED | 14908988a2 | FX-002 cumulative values.  `applyCumulativeValues` at shape stage rewrites each eligible bar/line series' data in place with running sums (per series, per panel — facet renderer calls the shared apply inside each panel's transformProps naturally).  Null preserves gap and holds accumulator.  Horizontal uses `datum[0]` as value slot.  Collision guards: skip native `rolling_type==='cumsum'` (server already produced it); skip `__dhis2DerivedKind` (trend overlays never accumulated); skip `__yhat*` forecast bands.  Idempotent via `__dhis2CumulativeApplied` marker.  Pipeline ordering: cumulative BEFORE regression so trend fits run against the running totals the author sees.  11 new tests incl. T06 canonical fixture (A=[10,20,30]→[10,30,60], B=[3,4,5]→[3,7,12]), horizontal, null gap, idempotency, native cumsum short-circuit, combined trend-line fit.  Inventory: `dhis2_fx_cumulative_values` moved DECLARED_NO_CONSUMER → SHARED_APPLY_ONLY.  99/99 chartEnhancements green. |
| OA-08 | IMPLEMENTED | 7e8e0bd49a | FX-003 aggregation override.  `aggregation/applyAggregationOverride` (pure) + `applyAggregationOverrideGlobally` (boot-time wrapper of the buildQuery registry, same pattern as the facet wrapper).  Overrides simple-metric `.aggregate` in-place (SUM/AVG/COUNT/MIN/MAX/STDDEV_SAMP/VAR_SAMP).  Saved metrics (strings) and adhoc SQL metrics emit typed diagnostics instead of being silently rewritten — the server-defined SQL stays authoritative.  Stddev/variance use SAMPLE population per Superset backend defaults.  Idempotent, order-preserving.  New `AggregationType` enum + `readAggregationType` reader.  MainPreset now calls `applyAggregationOverrideGlobally()` after the facet wrappers.  19 tests (14 pure + 5 integration) incl. T07 fixture (sum/avg/count/min/max mappings) and ratio/adhoc diagnostic emission.  Inventory: `dhis2_fx_aggregation_type` moved DECLARED_NO_CONSUMER → SHARED_APPLY_ONLY.  211/211 src/dhis2 green. |
| OA-09 | IMPLEMENTED | a1a27a49de | FX-004 completed-only.  `completion/completionMetadata.ts` — canonical column names (`completed`, `is_completed`), case-insensitive match, preserves actual casing for use in query filters.  `completion/applyCompletedOnly.ts` — pure helper + `applyCompletedOnlyGlobally` buildQuery wrapper.  Checkbox on + eligible dataset → filter `<col> == true` on every query.  Checkbox on + ineligible dataset → NO filter, typed diagnostic emitted (never silently filter against a dataset lacking the metadata, per audit §3 "never conflate statuses").  Checkbox off → pass-through.  UI: Data-section control uses `mapStateToProps` to disable + rewrite description when dataset lacks the column, so authors see the ineligibility reason instead of a dead option.  17 tests (10 metadata + 7 integration) incl. T08 happy-path and reject-path.  Inventory: `dhis2_fx_completed_only` moved DECLARED_NO_CONSUMER → SHARED_APPLY_ONLY.  226/226 src/dhis2 green. |
| OA-10 | IMPLEMENTED | TBD | FX-022 sort + series_limit + top_limit.  Shape-stage `limits/applySeriesLimitAndSort`: ranks each series by its finite-value total (nulls skipped), direction = `dhis2_fx_sort_direction` (default 'manual' = no-op matching the control), then trims to `dhis2_fx_series_limit`.  Stable sort preserves input order on ties.  Horizontal orientation uses `datum[0]`.  Derived overlays (`__dhis2DerivedKind`) and forecast bands (`__yhat*`) don't participate in ranking BUT follow their parent original — dropped series lose their trend/forecast too.  Orphan-derived input preserved verbatim.  Query-stage `limits/applyTopLimit`: boot-time wrapper of the buildQuery registry sets `row_limit` from `dhis2_fx_top_limit`; smaller of (authored row_limit, top_limit) wins so exports and chart render share identical scope.  `readSortDirection` default flipped to 'manual' to match control default (previous 'descending' default silently changed behavior).  19 new tests (12 shape + 7 query).  Inventory: `dhis2_fx_sort_direction` + `dhis2_fx_top_limit` moved DECLARED_NO_CONSUMER → SHARED_APPLY_ONLY; `dhis2_fx_series_limit` reached WIRED (also referenced in a plugin's buildQuery).  245/245 src/dhis2 green. |
| OA-11..OA-42 | NOT_STARTED | — | — |
| OA-43..OA-47 (Thresholds) | NOT_STARTED | — | — |

**OA-01 key findings surfaced by inventory:**
- `dhis2_fx_regression_type` → `DECLARED_NO_CONSUMER` (confirms FX-001 trend-line gap).
- 43 keys declared with zero consumers anywhere — matches the audit's broad-gap claim.
- `dhis2_fx_chart_title` wired through 34 transformProps (baseline sentinel verified).
- `dhis2_fx_force_axis_legend` + `dhis2_fx_nest_compound_series`: UNDECLARED — used only in shared_apply, no control. Likely internal; revisit in OA-02.
