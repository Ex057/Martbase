# DHIS2 Superset — Chart Data Options and Role Resolution

## Claude implementation instructions and source review

**Repository:** https://github.com/socaya/dhis2-superset  
**Reviewed branch:** `martbasev1`  
**Reviewed commit:** `df814b9fbae2be3207b2ebee46e43af13c359b85`  
**Documentation destination:** `docs/osx-dec-changes/chart-engine-v2/`  
**Priority:** P0 — chart correctness and configuration flexibility

## 1. Objective

Act as a Principal Software Engineer, Senior Data Visualization Engineer and Quality Assurance Lead. Audit, correct and consolidate the DHIS2 Superset chart engine so users can independently assign metrics, categories, series, dimensions, filters and panels. Correct the underlying architecture rather than introducing a Period-specific or Bar-specific workaround. Apply the resulting contract consistently across all applicable chart families.

## 2. Protect the development environment

- Inspect the active branch, working tree, worktrees and recent commits. Fetch remote references safely.
- Preserve all existing user changes and work from other active development sessions. Do not reset, force-checkout, stash another session's changes or overwrite unrelated work.
- Review existing documentation and implementation under `docs/osx-dec-changes/chart-engine-v2/` and related chart-engine files before introducing new abstractions.
- Revalidate the findings in this document against the actual current branch. The remote `chart-ux-phase-1` branch was not available during the preliminary review.
- Do not create a pull request, merge branches or push without authorization. Keep changes focused and report their status.

## 3. Mandatory reproduction scenario

Configure a vertical grouped Bar Chart:

| Data option | Selection |
|---|---|
| Category Axis | Period |
| Metrics | Metric A, Metric B |
| Break down by | Each metric as its own series (no split) |
| Facet by | None |

Expected: Period remains the category axis; Metric A and Metric B remain two independent series; each selected period retains the corresponding values; both legend entries appear; no additional dimensional breakdown is introduced. No Split means no *additional dimension grouping*, not no series or no category axis.

Use this deterministic fixture:

| Period | Metric A | Metric B |
|---|---:|---:|
| 202601 | 120 | 80 |
| 202602 | 150 | 110 |
| 202603 | 180 | 140 |

Expected logical chart output:

```json
{
  "categories": ["202601", "202602", "202603"],
  "series": [
    {"name": "Metric A", "data": [120, 150, 180]},
    {"name": "Metric B", "data": [80, 110, 140]}
  ]
}
```

Reproduce before modifying implementation. Capture authored form data, effective form data, chart type, query context, query columns, generated SQL where available, response metadata and rows, post-processing, transformed dataset, final ECharts options and rendered result. Identify the first stage at which the actual output diverges from the expected output.

## 4. Source review findings

The findings below are based on static inspection of the pinned remote commit. A confirmed code defect does not establish that it is the sole cause of the reported runtime symptom. Verify each causal path on the current branch.

| ID | Finding | Priority | Evidence status |
|---|---|---|---|
| CE-001 | `pickedSeriesDimension()` accepts `__no_split__` as a physical dimension | P0 | Confirmed helper defect; downstream impact requires tracing |
| CE-002 | Breakdown selector can override the category axis | P0 | Confirmed control design |
| CE-003 | Series choices are restricted to previously selected dimensions | P1 | Confirmed discovery implementation |
| CE-004 | Native ECharts and custom DHIS2 charts have competing role models | P1 | Confirmed source differences |
| CE-005 | Raw and effective form data are mixed across query and rendering stages | P0 | Confirmed pattern; runtime impact to verify |
| CE-006 | Host-plugin control declarations can affect property retention | P0 | Documented in source; verify current pipeline |
| CE-007 | Custom DHIS2 bar defaults to metric names as categories | P1 | Confirmed default |
| CE-008 | Cartesian facets have documented pre-pivot limitations | P1 | Documented limitation |
| CE-009 | Legacy variable-axis flags influence automatic configuration | P1 | Confirmed precedence pattern |
| CE-010 | Conditional control visibility can restrict discoverability | P1 | Confirmed conditional controls; audit actual missing options |

### CE-001 — Correct No Split sentinel handling

File: `superset-frontend/src/dhis2/chartCapability/selectedVariables.ts`, lines 115–123 in reviewed commit.

[Source](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartCapability/selectedVariables.ts#L115-L123)

Current helper excludes Auto and Metric Names, but not No Split:

```typescript
if (seriesDim === SERIES_DIM_AUTO) return null;
if (seriesDim === SERIES_DIM_METRIC_NAMES) return null;
return seriesDim;
```

Immediate correction:

```typescript
if (seriesDim === SERIES_DIM_AUTO) return null;
if (seriesDim === SERIES_DIM_METRIC_NAMES) return null;
if (seriesDim === SERIES_DIM_NO_SPLIT) return null;
return seriesDim;
```

Audit every consumer. Centralize reserved-role validation, including `__auto__`, `__metric_names__`, `__no_split__` and `__none__`. These are not physical dataset columns and must never leak into SQL, groupings, pivot keys or legend entries. Note that `usesVariableAxis()` already returns false for No Split; reconcile the inconsistent helper behavior rather than assuming the existing query builder always fails.

### CE-002 — Separate category placement from series breakdown

File: `superset-frontend/src/dhis2/chartEnhancements/sections/categoryAxisSection.ts`.

[Source](https://github.com/socaya/dhis2-superset/blob/df814b9fbae2be3207b2ebee46e43af13c359b85/superset-frontend/src/dhis2/chartEnhancements/sections/categoryAxisSection.ts)

The existing Breakdown selector contains Auto, Metrics as category axis (overrides Category Axis), Each metric as its own series (no split), and Split by dimension. Move metric-name placement into the Category Axis selector. Changing the series role must never override an explicitly selected category role. Maintain a compatibility adapter for existing saved payloads.

### CE-003 — Discover options from dataset metadata

In the same file, `listAvailableDimensions()` obtains candidates only from `formData.groupby` and `formData.columns` (reviewed lines 69–88). Consequently, eligible dimensions not previously selected may not appear in Breakdown or Facet controls.

Use dataset metadata and eligible calculated fields as the source of role choices. Supplement with valid selected adhoc fields. Apply role-specific eligibility and capability rules; do not require a separate Dimensions selection before role assignment. Use stable field identities rather than labels. Audit the shared `x_axis` control separately: the series discovery defect is confirmed, but the exact cause of every missing X-axis option still requires tracing.

### CE-004 and CE-007 — Reconcile competing role models

Native ECharts integration uses `x_axis`, `dhis2_series_dimension`, legacy `dhis2_use_variable_axis` and panel configuration. Custom DHIS2 charts use `dhis2_category_mode`, `dhis2_categories`, `groupby`, `dhis2_swap_roles` and `dhis2_panels`.

`src/visualizations/DHIS2Charts/roles.ts` currently evaluates `formData.dhis2_category_mode !== 'dimension'`, making selected variables the default categories. Review this and the custom control panel's conditional visibility. Resolve both engines through one canonical layout and adapters; do not create a third independent role system.

### CE-005 — Align query, post-processing and renderer

Inspect `plugins/plugin-chart-echarts/src/Timeseries/buildQuery.ts` and `transformProps.ts` (paths relative to `superset-frontend/`). The query builder already attempts to preserve `x_axis` while removing additional groupings for No Split, but uses both raw and effective form data. The renderer resolves axis labels from raw form data and handles verbose names and compound series labels. Source comments document phantom-series and duplicate-label failure modes.

Use consistent resolved roles at all stages. Preserve original authored form data independently. Trace column identities across physical names, labels, aliases and result metadata. Verify that valid metrics are not removed by axis-column filtering or deduplicated by legend formatting.

### CE-006 — Preserve role properties throughout the lifecycle

Trace control declaration, visibility, Explore state, serialization, query context, saved chart persistence, ChartProps construction, transformation, dashboard rendering and editing. Confirm custom role keys survive plugins that do not declare native controls for them. Avoid relying on mutable or inconsistent raw/effective form-data fallbacks.

### CE-008 — Fix panel and series shaping

Review `src/dhis2/chartCapability/panelAndSeriesShaping.ts`, panel facet wrappers and selected-variable bridges. Correct pre-pivoted Cartesian response handling, compound columns and multiple metrics. Panels must partition chart data independently of the category and series roles.

### CE-009 and CE-010 — Legacy precedence and missing controls

Audit all visibility callbacks, capability flags, choice providers, memoization keys, state dependencies, plugin overrides and chart switching logic. Inspect `dhis2_use_variable_axis`, `dhis2_category_mode`, `dhis2_categories`, `dhis2_series_dimension`, `dhis2_swap_roles`, `groupby`, `x_axis` and panel keys. Explicit current choices must take precedence over inferred defaults and legacy flags. Preserve saved chart semantics through deterministic migration.

## 5. Standard Data Options contract

| Control | Responsibility | Required behavior |
|---|---|---|
| Metrics | Numeric measures | One or more compatible metrics; retain configured aggregations |
| Category Axis | Category domain | Auto, metric names, eligible dataset dimensions, temporal/calculated fields, composite categories where supported |
| Break down by | Additional within-chart grouping | Auto, None, eligible dimension(s); never overrides category axis |
| Facet by | Independent panels | None or eligible dimension(s) where supported |
| Filters | Restrict data | Must not implicitly become categories, series or panels |
| Arrangement | Visual grouping/stacking | Grouped, stacked, percentage-stacked where meaningful |
| Orientation | Physical direction | Vertical/horizontal; does not change logical data roles |

Preferred layout: Metrics → Category Axis → Break down by → Facet by → Filters. Keep presentation controls separate. Use searchable selectors and understandable names. Do not hide valid combinations simply because the metric count changes or a field is not already in groupby. Explain genuinely unsupported combinations and provide explicit reassignment for conflicts.

## 6. Canonical architecture

Extend the existing chart capability architecture. The following is a conceptual contract; reuse existing types where possible:

```typescript
interface ChartDataLayout {
  metrics: MetricReference[];
  category: {
    source: 'auto' | 'metric_names' | 'dimensions';
    fields: FieldReference[];
  };
  series: {
    mode: 'auto' | 'none' | 'dimensions';
    fields: FieldReference[];
  };
  panels: FieldReference[];
  filters: FilterReference[];
  orientation: 'vertical' | 'horizontal';
  arrangement: string;
}
```

Separate authored and resolved configurations. Establish a deterministic, testable resolver shared by option discovery, validation, query generation, post-processing, transformation, chart switching, dashboard rendering, saved-chart restoration and data export.

```mermaid
flowchart TD
    A[Chart Data Options] --> R[Canonical Role Resolver]
    D[Dataset Metadata and Field Discovery] --> R
    C[Chart Capability Registry] --> R
    R --> L[Resolved Chart Layout]
    L --> Q[Query Planning and Execution]
    Q --> S[Data Shaping and Series Identity]
    S --> V[Chart-specific Visualization Adapter]
    V --> B[Bar / Line / Area]
    V --> P[Pie / Radar / Other Charts]
    V --> T[Table / Pivot]
```

### 6.1 Precedence rules

1. Explicit current user choices.
2. Compatible authored saved configuration.
3. Deterministically migrated legacy configuration.
4. Chart-specific defaults for unspecified roles only.

Selecting additional metrics must not reset explicit categories. Selecting No Split must not remove categories. Assigning a dimension as series must not replace categories. Do not silently move conflicting roles or reset valid selections. If a role is incompatible, explain the conflict and allow explicit reassignment.

### 6.2 Logical role semantics

- Dimension categories + No Split: one series per metric.
- Dimension categories + dimensional breakdown: one series per metric and observed dimension tuple.
- Metric-name categories + No Split: metric names as categories and one value series, where analytically valid.
- Metric-name categories + dimensional breakdown: metric names as categories and one series per observed dimension tuple.
- Panels: apply the above rules independently within each panel.
- Auto: infer only unspecified roles, never overwrite explicit choices.

## 7. Query and shaping contract

For the primary scenario the logical query is:

```sql
SELECT period,
       AGG_A(metric_a) AS metric_a,
       AGG_B(metric_b) AS metric_b
FROM dataset
GROUP BY period;
```

`AGG_A` and `AGG_B` are placeholders for each metric's actual aggregation/expression, not necessarily SUM. Preserve filters, permissions, temporal restrictions and configured aggregation semantics.

```json
[
  {"period":"202601","metric_a":120,"metric_b":80},
  {"period":"202602","metric_a":150,"metric_b":110},
  {"period":"202603","metric_a":180,"metric_b":140}
]
```

- Include required physical category, series and panel fields in the query exactly once.
- Do not select synthetic metric-name axes or sentinel values as physical columns.
- Keep query grouping grain aligned with authored roles; avoid unintended aggregation across periods or other selected categories.
- Preserve metric-specific aggregation, filters and ordering. Do not double-aggregate ratios or non-additive indicators.
- Preserve nulls and distinguish missing values from zero; use zero-fill only under an explicit, supported policy.
- Maintain chronological DHIS2 period ordering and correct period label formatting.
- Support wide and long response shapes, including pivoted data, using explicit schema metadata where possible.
- Apply series and row limits deliberately; explain truncation rather than silently dropping data.

## 8. Stable series identity and renderer correctness

Use stable metric IDs and dimension-value tuples as internal series identities. Display labels must not be the sole keys. Avoid reconstructing identities by splitting compound display labels on commas. Support duplicate metric display names, verbose-name collisions, labels containing separators, null dimensions and sparse category domains. Where necessary, use unique renderer-facing legend names with user-friendly formatting.

Align every series to the category domain; keep tooltips, legend state, metric units and color assignments stable. Reordering metrics, changing filters, switching orientation or arrangement, and restoring saved charts must not silently lose series or change roles. Validate stacking and shared-whole charts against metric units and semantics.

## 9. Mandatory acceptance matrix

| ID | Category | Metrics | Breakdown | Panels | Expected result |
|---|---|---|---|---|---|
| S01 | Period | A, B | None | None | Two metric series across periods |
| S02 | Region | A, B | None | None | Two metric series across regions |
| S03 | Gender | A, B | None | None | Two metric series across gender |
| S04 | Metric names | A, B, C | None | None | Three metric categories, one value series |
| S05 | Metric names | A, B | Period | None | One series per observed period |
| S06 | Metric names | A, B | Region | None | One series per observed region |
| S07 | Period | A | Gender | None | One series per observed gender |
| S08 | Period | A, B | Gender | None | Metric × gender series |
| S09 | Region | A, B | Period | None | Metric × period series |
| S10 | Period | A, B | None | Region | Two metric series per region panel |
| S11 | Period | A, B | Gender | Region | Metric × gender series per panel |
| S12 | Metric names | A, B | Gender | Region | Metric categories per panel |
| S13 | District | A, B | None | None | Eligible field selectable without prior groupby |
| S14 | Period | A | None | None | One independent metric series |
| S15 | Period | A, B | Auto | None | Explicit category preserved |
| S16 | Period | A, B | None | None | Roles preserved after horizontal orientation |
| S17 | Period | A, B | None | None | Roles and values preserved after save/reload |
| S18 | Period | A, B | None | None | Same configuration on dashboard |
| S19 | Period | A, B | None | None | Correct null and missing-period handling |
| S20 | Period | A, B | None | None | Duplicate metric labels remain distinct |

Also test multiple dimensions, calculated fields, saved metrics, adhoc metrics, incompatible metrics, relative periods, filters, chart switching, legacy configurations, explicit role conflicts, zero metrics, empty results, changed dataset metadata, series limits and non-DHIS2 datasets. Verify both transitions between configurations and initial loading.

### 9.1 Additional deterministic fixture

For Period categories and Gender breakdown, use the following long/wide-compatible fixture:

| Period | Gender | A | B |
|---|---|---:|---:|
| 202601 | Female | 70 | 45 |
| 202601 | Male | 50 | 35 |
| 202602 | Female | 90 | 60 |
| 202602 | Male | 60 | 50 |
| 202603 | Female | 100 | 80 |
| 202603 | Male | 80 | 60 |

For additive fixture metrics, No Split must return A=[120,150,180], B=[80,110,140]. Gender breakdown must return four independently identifiable series with values [70,90,100], [50,60,80], [45,60,80], [35,50,60] respectively. Switching Breakdown from Gender to None and back must preserve Period as the category axis. Metric-name categories with Period breakdown must yield three period series aligned to A and B. Test these assertions at query, transform and renderer levels.

## 10. Apply consistently across chart families

Inventory every registered visualization, then establish a capability matrix describing category, value, series, panel, filter and additional encoding roles. Review:

- Bar, horizontal bar, grouped and stacked bar.
- Line, smooth line, area, stacked area, step and mixed charts.
- Scatter and bubble charts, including independent numeric axes.
- Pie, donut, radar, heatmap, treemap, sunburst and funnel.
- Box plot, histogram and waterfall.
- Tables, pivot tables, Summary and Big Number.
- DHIS2 maps and all other registered plugins.

Apply equivalent roles where meaningful; do not impose Cartesian axes on non-Cartesian charts. Pie charts should support metric names as slices without requiring an unrelated grouping dimension when metrics represent compatible, mutually exclusive components of a whole. Preserve native chart-specific controls and non-DHIS2 compatibility.

## 11. Files and implementation trace

All paths below are relative to `superset-frontend/`. Inspect additional callers and tests discovered in the current branch.

| File or directory | Review focus |
|---|---|
| `src/dhis2/chartCapability/selectedVariables.ts` | Sentinel handling, metric-name bridge, raw/effective properties |
| `src/dhis2/chartCapability/layout.ts` | Extend canonical role model |
| `src/dhis2/chartCapability/optionDiscovery.ts` | Reuse metadata discovery |
| `src/dhis2/chartCapability/registry.ts` | Chart capabilities |
| `src/dhis2/chartCapability/flagsByVizType.ts` | Capability restrictions |
| `src/dhis2/chartCapability/controlPanelExtensions.tsx` | Plugin control integration |
| `src/dhis2/chartCapability/panelAndSeriesShaping.ts` | Query grouping and panel splitting |
| `src/dhis2/chartCapability/switchChart.ts` | Role preservation when switching |
| `src/dhis2/chartEnhancements/sections/categoryAxisSection.ts` | Independent roles, discovery, dynamic choices |
| `src/dhis2/chartEnhancements/sections/dataSection.ts` | Remove competing data controls |
| `src/dhis2/chartEnhancements/withEnhancedControls.ts` | Control registration and deduplication |
| `src/dhis2/chartEnhancements/applyFacetedTransformProps.ts` | Facet rendering |
| `src/dhis2/chartEnhancements/applyGlobally.ts` | Shared integration |
| `src/visualizations/DHIS2Charts/roles.ts` | Custom bar/pie role semantics |
| `src/visualizations/DHIS2Charts/effectiveLayout.ts` | Shared resolution integration |
| `src/visualizations/DHIS2Charts/controlPanel.ts` | Visibility and selection defaults |
| `src/visualizations/DHIS2Charts/buildQuery.ts` | Custom query generation |
| `src/visualizations/DHIS2Charts/plotData.ts` | Data shaping |
| `src/visualizations/DHIS2Charts/transformProps.ts` | Rendering adapter |
| `plugins/plugin-chart-echarts/src/Timeseries/buildQuery.ts` | Effective query layout |
| `plugins/plugin-chart-echarts/src/Timeseries/transformProps.ts` | Axis and series resolution |
| `plugins/plugin-chart-echarts/src/Timeseries/Regular/Bar/controlPanel.tsx` | Bar-specific controls |
| `packages/superset-ui-core/src/query/getXAxis.ts` | Axis field identity |

## 12. UI requirements

Maintain a professional, compact, soft UI consistent with the existing platform. Separate data roles from style; remove duplicate or contradictory controls; use searchable field pickers, concise labels and stable selections. Present a compact resolved-layout summary (category, metric count, series, panels). Use helpful validation instead of unexplained disappearing options. Avoid gradients, decorative cards, unnecessary borders and AI-style badges. Make controls keyboard-accessible and preserve accessible labels.

## 13. Test and verification requirements

Use existing repository test infrastructure. Add role-resolution, option-discovery, visibility, normalization, migration, query-generation, post-processing, transformation, series-identity, renderer, Explore interaction, saved-chart, dashboard and chart-switching regression tests. Run relevant TypeScript checks, linting and backend query tests when affected. Verify actual category values, query columns, series counts and values, legend entries, null handling and panel counts; successful rendering alone is insufficient.

Capture before/after query contexts and final chart options, screenshots where browser testing is available, test command outputs and pass/fail counts. Do not report an unexecuted test as passing. Record environment blockers explicitly.

## 14. Implementation sequence

| Priority | Work package | Exit criterion |
|---|---|---|
| P0 | Reproduce and trace S01 | First failing stage identified with evidence |
| P0 | Sentinel fix and query/render consistency | Period and two series verified end-to-end |
| P0 | Separate category and series semantics | Changing Breakdown preserves explicit categories |
| P1 | Metadata-driven discovery and visibility | All eligible fields selectable without preselection |
| P1 | Consolidate role resolution and legacy migration | Both engines consume consistent roles |
| P1 | Stable series identity | No collisions, phantom or disappearing series |
| P2 | Panels, composite dimensions and chart-family adapters | Applicable acceptance matrix passes |
| P2 | UI cleanup and complete regression evidence | Production-quality controls and documented results |

Work systematically through the phases without unnecessary approval checkpoints. Preserve unrelated work and avoid expanding the scope into unrelated UI or backend rewrites.

## 15. Documentation and reporting

Update the existing `docs/osx-dec-changes/chart-engine-v2/` documentation rather than duplicating equivalent documents. Cover:

- Chart Data Options Root Cause Analysis.
- Canonical Chart Role Architecture and Resolution Rules.
- Chart Capability and Compatibility Matrix.
- Query and Transformation Contract.
- Implementation Change Log.
- Regression Test Results and evidence.
- Legacy Compatibility and Migration.
- Outstanding Issues and Limitations.

For each defect record its ID, source file and function, reproduction, root cause, actual changes, tests and status. Report implemented and verified coverage separately from planned or mapped coverage. Use explicit denominators and counts for acceptance scenarios and chart-family coverage. Do not claim 100% if required scenarios remain unimplemented, untested or blocked.

## 16. Definition of done

- [ ] Primary scenario reproduced and corrected with end-to-end evidence.
- [ ] Explicit category axes remain stable across metric and breakdown changes.
- [ ] No Split produces independent metric series without additional dimension grouping.
- [ ] Metric names are a first-class category source where supported.
- [ ] All eligible dataset fields are discoverable in appropriate role selectors.
- [ ] Category, series, panels and filters have independent, consistent semantics.
- [ ] Reserved role sentinels never become physical query columns.
- [ ] Native and custom chart engines share resolved-role semantics.
- [ ] Series values, identities, labels and category alignment are verified.
- [ ] Legacy saved charts preserve valid semantics; migration is tested.
- [ ] Explore, save/reload, dashboards and chart switching preserve roles.
- [ ] Applicable chart-family tests and relevant quality checks pass.
- [ ] Documentation includes actual evidence and any remaining blockers.

## 17. Preliminary review limitations

The source review was performed against the accessible remote `martbasev1` commit cited above. It did not execute the application, reproduce the issue in a browser, inspect a live dataset or verify generated SQL. The `chart-ux-phase-1` branch was not present in the remote branch listing. No repository files were modified during that review. The proposed canonical layout and UI are implementation recommendations, not claims about already completed functionality. Claude must revalidate the current local branch and distinguish confirmed runtime root causes from static code findings before marking any issue resolved.
