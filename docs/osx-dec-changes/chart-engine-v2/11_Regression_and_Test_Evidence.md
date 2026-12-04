# Regression and test evidence

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## F4. Regression protection: mandatory implementation protocol

**Non-negotiable:** current production charts must remain readable and operational. Existing implementations are the baseline, not disposable scaffolding. Fixes to incorrect calculations may intentionally change output, but only with an explicit defect record, independently calculated oracle and documented expected difference. Never silently redefine existing chart behavior.

### F4.1 Capture baseline before changing code

- Verify the local working tree, current branch `martbasev1`, origin URL and latest remote head. Preserve user changes. Use a normal fast-forward pull only after checking for divergence; do not reset or automatically import HISP Uganda changes.
- Record package lockfiles, Python dependencies, build configuration, feature flags, database migration heads and source engine versions. Do not introduce unrelated upgrades during the chart-engine migration.
- Establish a restorable backup of chart/dashboard metadata, datasets, custom legend sets and relevant configuration using approved non-production fixtures. Do not copy real health records or secrets into the repository.
- Export or synthesize representative legacy chart definitions for every registered visualization type and important historical variant. Include chart IDs and layout references in protected fixture manifests; anonymize data and labels where necessary.
- Record query payload, logical result, rendered series/marks, screenshot, dashboard placement, filter behavior, export and save/reopen results. Existing failures are recorded separately from new failures.
- Run baseline build, typecheck, lint, frontend unit and backend tests, migration checks and browser scenarios using the repository's actual package scripts. Confirm the real test commands rather than assuming every script exists. Preserve evidence and report blocked commands honestly.

### F4.2 Compatibility strategy

Use an additive versioned chart spec, with a legacy adapter. New reader understands both versions. Existing saved charts remain on their original renderer pathway by default. V2 authoring is feature-gated initially; V2 rendering is supported independently of the authoring flag. Retain original form data in a recoverable compatibility representation. Never overwrite old chart records simply because they were opened.

For legacy tri-state migration, reconstruct the effective original layout using the actual plugin behavior and saved roles, not the intended meaning of the label alone. If a historical configuration depended on a bug, preserve the old result until an explicit migration/correction is accepted. Introduce a separate fix notice where analytical correctness requires intervention. Test false, true, 'off', 'on', 'auto', null, missing, invalid strings, and layouts with/without an explicit category field for each applicable adapter. Do not migrate an unsupported variable-axis selection into an invented role.

Maintain legacy viz_type aliases and migrations for `dhis2_bar` and `dhis2_pie`; validate that chart ID, dashboard references and saved configuration remain valid. Keep read compatibility across API, Explore, dashboard, public/embedded chart, reports and import. Only enable V2 for a plugin after its entire option-effect and role contract passes. Fall back to the original adapter on unsupported legacy configurations, not on authorization or data correctness errors. An invalid V2 chart must report why it is invalid; do not display a different chart silently.

### F4.3 Migration and rollback requirements

- Prefer additive database changes and versioned JSON. No destructive removal of existing columns or chart configuration during introduction.
- Migrations are idempotent and resumable; verify fresh install and upgrade from supported deployed versions, and rollback in a disposable database.
- Maintain a chart-level opt-in and an audited migration preview with old/new data comparison. Preserve immutable original snapshots and record schema revision.
- Version custom legend sets and classify whether charts follow latest or pin a revision. Deleted/inactive definitions used by existing charts must remain reproducible where authorized.
- Release rollback must include compatible renderer, database schema, cached data and new-format chart behavior; disabling authoring alone must not hide previously saved V2 charts.
- Use the user's single-branch workflow: work on `martbasev1`, small reviewable commits, no additional branches or PRs without approval. Use feature flags, local fixtures and deployment isolation for safe incremental work. Do not force-push, rewrite published history, or delete references.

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

## Execution ledger
No tests executed by this documentation task. For each test record fixture, oracle, scope, command, HEAD, actual result, exit code, evidence path and defect ID. Skipped or blocked tests cannot pass.
