# DHIS2 Superset — Chart Engine V2
## Autonomous Claude implementation plan and production acceptance contract

**Repository:** https://github.com/socaya/dhis2-superset  
**Permanent development branch:** `martbasev1`  
**Reference audit baseline:** `1962d14b55abbaf1e22ad369b5436d83d3479d21` (3 December 2026; refresh against actual HEAD before implementation)  
**Status:** revised master implementation instructions with mandatory UI/UX specification; not implementation evidence. Full feature parity and mandatory consolidation into unified families are governed by Section 1A.  
**Destination in repository:** `docs/osx-dec-changes/chart-engine-v2/00_CLAUDE_IMPLEMENTATION_PLAN.md`

## 0. Binding UI/UX companion and execution amendment

This revision incorporates the complete production authoring specification in `06_UI_UX_REQUIREMENTS.md`, located alongside this plan. Read both files before implementation. The UI specification is mandatory and its complete text is embedded in Appendix H for self-contained execution. It supplements all original CE/H/T findings, family mappings and acceptance requirements. Where UI presentation differs, use the newer UI specification; the master plan's analytical correctness, full feature parity, security and parallel legacy-runtime safeguards always prevail.

Implement the modern Explore V2 shell, six workspaces, explicit role assignment, family/variant catalogue, unified Map Studio, complete applicable controls, preview state machine, persistence, accessibility, responsive design and all UI01–UI20 scenario groups. Do not merely build a visual prototype. Keep the existing legacy authoring path as default and do not change existing saved charts. Count UI control implementation and executed verification independently of family mapping. Add UI scenario IDs and per-control evidence to the coverage manifests and report after every batch. WP04 owns the common authoring workspace; WP05–WP08 own variant-specific controls; WP09 owns style; WP10 owns integration; WP11–WP12 own production UI gates. No package is complete while its applicable UI acceptance requirements are unverified.

## 1. Mission and non-negotiable execution rules

Act as principal software architect, senior Superset and DHIS2 engineer, data engineer, visualization specialist, UX engineer, security engineer and QA lead. Implement a complete, production-grade, role-based Chart Engine V2 **alongside** the current chart engine. Deliver functioning code, integration, tests, migration tooling and documentation for every unified family and variant, with independently verified parity for every original registered chart and supported option. Do not stop after a prototype, a registry, a control panel, an adapter stub, a feature flag or a mapping exercise. Continue through all packages without asking for routine approvals. Never misrepresent a blocked test as passed or a planned feature as implemented.

The approved target is full coverage of the existing chart catalogue, including both feature-gated registrations, plus every supported option and valid role combination defined by the capability contracts. The audit expects at least 72 potential chart keys; reconcile actual registry at the latest HEAD and include every additional supported registration found, including custom and feature-gated types. Do not add arbitrary new chart types or count chart variants as separate legacy registrations to inflate coverage. Consolidate overlapping charts according to Section 1A. Maintain compatibility for retired keys and all five dashboard filter plugins. Existing functionality is the minimum baseline, not a ceiling. Invalid analytical combinations must be rejected clearly, not fabricated to obtain a coverage score.

- Work only on `martbasev1` in the trusted `socaya/dhis2-superset` repository. No new development branches, PRs, upstream merge/rebase, force push or destructive reset. Preserve user changes and coordinate with other terminal sessions. If the working tree is dirty, inspect and avoid overwriting; stop only the conflicting operation and document the blocker.
- Fetch only the intended branch from origin; verify remote and fast-forward only when safe. Do not fetch all upstream branches unnecessarily. Use `git status --short --branch`, `git remote -v`, `git branch --show-current`, `git fetch origin martbasev1`, then `git pull --ff-only origin martbasev1` on a clean synchronized branch. If divergence exists, do not reset/rebase; diagnose and report.
- Commit verified coherent increments on `martbasev1`; push normally to `origin martbasev1` after package tests pass. Never include credentials, production health records, build artifacts, local virtual environments or automated co-author trailers. Preserve historical authorship and do not rewrite published commits.
- Implement additively, behind flags, and preserve the current engine as the default. No bulk migration of saved charts, dashboard IDs, datasets, filters or styles. No production deployment or automatic default switch in this plan.
- Use existing libraries, Superset authorization/query execution, design tokens, components and build tooling unless an ADR establishes a necessary change. Avoid dependency upgrades and unrelated UI changes. No global monkey patches, no duplicate renderer code, no hidden fallback producing misleading results.
- Before each commit run relevant checks; before release run all baseline and V2 gates. Keep evidence under the documentation directory. If infrastructure is unavailable, execute all possible local/synthetic tests, mark the missing gate BLOCKED and continue unrelated work. Do not invent passing test results or claim 100% release readiness.

## 1A. Binding consolidation and full feature parity policy

This section supersedes all previous instructions requiring one distinct V2 chart per legacy registration. **Implement 100% of existing functionality, not 72 duplicate chart applications.** Consolidate equivalent analytical uses into generic families, variants, presets, layer types and renderer strategies; preserve every supported legacy capability and identifier. The original 72-key inventory (including both gated keys) is a reference denominator, not a cap. Discover the current actual catalogue in WP00; include any additional keys and options. Maintain the five native filter plugins and retired aliases as integration obligations. A family is not complete merely because one of its variants works.

### 1A.1 Canonical family and variant register

The following 34 proposed families map all 72 reference keys exactly once. Names and IDs are proposed V2 identifiers, not a request to rename persisted legacy `viz_type` values. A variant can require a different role schema, query compiler, analysis method or renderer; shared presentation does not imply shared mathematics. The picker presents generic families with searchable variants and legacy-name aliases, not separate duplicate entries. Preserve each feature-gated variant's authorization/availability and all existing chart titles. If source verification demonstrates an unsafe consolidation, retain the separate specialized implementation within the family or document a justified separate family; do not omit functionality. Keep all original legacy registrations operational in parallel.

| V2 family ID (proposed) | Display name | Variant / preset | Legacy key(s) |
|---|---|---|---|
| `bar` | Bar & Column | standard | `echarts_timeseries_bar` |
| `line` | Line | straight | `echarts_timeseries_line` |
| `line` | Line | smooth | `echarts_timeseries_smooth` |
| `line` | Line | step | `echarts_timeseries_step` |
| `area` | Area | standard / stacked / percent | `echarts_area` |
| `combination` | Combination Chart | generic | `echarts_timeseries` |
| `combination` | Combination Chart | mixed / dual axis | `mixed_timeseries` |
| `scatter` | Scatter & Bubble | scatter | `echarts_timeseries_scatter` |
| `scatter` | Scatter & Bubble | bubble | `bubble_v2`, `bubble` |
| `waterfall` | Waterfall | waterfall | `waterfall` |
| `heatmap` | Heatmap | matrix | `heatmap_v2` |
| `heatmap` | Heatmap | calendar | `cal_heatmap` |
| `histogram` | Histogram | histogram | `histogram_v2` |
| `box` | Box Plot | box / whisker | `box_plot` |
| `violin` | Violin Plot | violin | `violin_distribution` |
| `parallel` | Parallel Coordinates | parallel | `para` |
| `radar` | Radar | radar | `radar` |
| `statistical_test` | Statistical Test | paired t-test | `paired_ttest` |
| `control` | Control Chart | control chart | `control_chart` |
| `pie` | Pie & Polar | pie / donut | `pie` |
| `pie` | Pie & Polar | rose / radial area | `rose` |
| `funnel` | Funnel | funnel | `funnel` |
| `hierarchy` | Hierarchy Chart | treemap | `treemap_v2` |
| `hierarchy` | Hierarchy Chart | sunburst | `sunburst_v2` |
| `hierarchy` | Hierarchy Chart | partition | `partition` |
| `hierarchy` | Hierarchy Chart | tree | `tree_chart` |
| `flow` | Flow Diagram | sankey | `sankey_v2` |
| `flow` | Flow Diagram | chord | `chord` |
| `network` | Network Graph | graph | `graph_chart` |
| `word_cloud` | Word Cloud | word cloud | `word_cloud` |
| `cohort` | Cohort Cascade | cohort cascade | `cohort_cascade` |
| `table` | Table | standard | `table` |
| `table` | Table | advanced grid | `ag-grid-table` |
| `table` | Table | time-oriented | `time_table` |
| `pivot` | Pivot Table | cross-tab | `pivot_table_v2` |
| `pivot` | Pivot Table | period pivot | `time_pivot` |
| `template` | Custom Template | Handlebars | `handlebars` |
| `kpi` | KPI | single value | `big_number_total` |
| `kpi` | KPI | trend | `big_number` |
| `kpi` | KPI | period comparison | `pop_kpi` |
| `kpi` | KPI | measure comparison | `comparison_kpi` |
| `performance` | Performance Indicator | radial gauge | `gauge_chart` |
| `performance` | Performance Indicator | bullet | `bullet` |
| `metric_display` | Metric Display | ticker | `marquee_kpi` |
| `metric_display` | Metric Display | slideshow | `slideshow` |
| `metric_display` | Metric Display | summary | `summary` |
| `ranked_variance` | Ranked Variance | ranked variance | `ranked_variance` |
| `inventory` | Inventory Status | stock status | `stock_status` |
| `gantt` | Gantt | timeline | `gantt_chart` |
| `population` | Population Pyramid | age / sex | `age_sex_pyramid` |
| `small_multiples` | Small Multiples | faceted child charts | `small_multiples` |
| `time_analysis` | Time Series Analysis | period change | `compare` |
| `time_analysis` | Time Series Analysis | horizon bands | `horizon` |
| `map` | Map | organisation unit geography | `dhis2_map` |
| `map` | Map | administrative boundary geography | `ug_maps` |
| `map` | Map | multilayer | `vital_maps`, `deck_multi` |
| `map` | Map | chart overlay | `cartodiagram` |
| `map` | Map | country boundaries | `country_map` |
| `map` | Map | world boundaries | `world_map` |
| `map` | Map | point / cluster | `mapbox` |
| `map` | Map | arc | `deck_arc` |
| `map` | Map | GeoJSON | `deck_geojson` |
| `map` | Map | grid | `deck_grid` |
| `map` | Map | hexagon | `deck_hex` |
| `map` | Map | density heatmap | `deck_heatmap` |
| `map` | Map | path | `deck_path` |
| `map` | Map | polygon | `deck_polygon` |
| `map` | Map | scatter | `deck_scatter` |
| `map` | Map | screen grid | `deck_screengrid` |
| `map` | Map | contour | `deck_contour` |

Retired `dhis2_bar` and `dhis2_pie` resolve to Bar & Column and Pie & Polar via their established compatibility paths. They are alias tests, not extra active-chart coverage. Feature-gated AG Grid and period-over-period KPI retain their feature gates. Names of rendering providers (MapBox, deck.gl, ECharts) may appear in technical settings where useful, not as duplicate top-level chart types.

### 1A.2 Consolidation mechanics and family safety rules

- One family capability descriptor with a discriminated variant contract; variant-specific role cardinalities, source requirements, calculation stages, option schemas, interactions and export contracts. Build composable shared query/encoding/style services; retain renderer-specific strategies when needed. Never force incompatible charts into a single generic `x_axis` / `groupby` schema.
- Separate legacy plugin key, V2 family ID, variant ID, preset ID, renderer ID and source adapter ID. A preset selects initial configuration only; a variant selects actual behavior. A renderer is an implementation detail and never determines analytical meaning. Persist resolved roles and chosen strategy; no heuristics based on labels or metric count after save.
- One deterministic mapping function per legacy key plus historical form-data variants. Preserve unknown fields in the compatibility envelope. Map each legacy control to a canonical option or a variant extension with tests; document intentional semantic corrections separately. No silent legacy fallback for a saved V2 chart; reuse a renderer only through a functioning V2 contract.
- Variant changes retain compatible bindings, style and filters; keep incompatible settings in recoverable draft state, explain required remapping, support undo and prevent invalid save. Changing Line interpolation or Bar orientation must not refetch data unless the actual query changes. Switching statistical or spatial strategies can change query requirements and must make this explicit.
- Family/preset search includes old names (DHIS2 Map, UG Maps, Vital Maps, etc.). Existing legacy chart picker and existing edit flows remain unchanged while V2 is opt-in. Do not create duplicate V2 entries for every legacy key. Do not retire legacy registrations as part of this project.
- Preserve specialized distinctions: rose uses angular/radial area semantics, not ordinary pie percentages; scatter uses paired numeric observations; calendar heatmap uses date geometry; tree uses topology rather than required additive area; chord and Sankey differ in cycle and direction semantics; period pivot differs from generic cross-tab; gauge and bullet differ in range/target roles; KPI comparison modes retain independent reference queries; table/grid/time modes retain their own pagination and layout behavior. Feature parity must be proved per originating key, not inferred from family membership.

### 1A.3 Unified Map family — mandatory architectural design

Map is one user-facing family with one layer editor, one shared viewport and one consistent map style/interaction system. Consolidate all 18 identified geographic keys without reducing any to a generic choropleth. Geography, layers and providers are independent dimensions of the specification.

| Subsystem | Required behavior |
|---|---|
| Geography catalogue | DHIS2 organisation unit hierarchy and UIDs, Uganda bundled boundary packs, other administrative boundaries, country/world ISO joins, custom GeoJSON/WKT or supported geometry, coordinate fields. Stable IDs, geometry revision, CRS, provenance, hierarchy and attribution. |
| Boundary service | Preserve existing boundary source selection, level and masking options, cache revision, permission restrictions, geometry simplification and missing/unmatched/ambiguous joins. Support parent-child navigation without summing duplicates. |
| Layer system | Choropleth, point, bubble, arc, path, polygon, GeoJSON, grid, hexagon, screen grid, density heatmap, contour, cartodiagram overlays, multi/composite layers and existing raster/WMS/base layer functionality where supported. Separate analytic overlay from basemap. |
| Source and roles | Each layer independently binds dataset, geography/geometry, feature ID, period, colour, size, weight, category, label, tooltip, source and destination or child-chart roles as appropriate. Explicit aggregation, no hidden COUNT fallback. |
| Composition | Add/remove/reorder/duplicate layers, visibility, opacity, z-order, filters, per-layer legends, selected metric, independent queries and error states. Composite is an ordered collection of layers, not a recursive map; constrain depth and resource budgets. |
| Styling | Shared categorical/continuous/threshold legend classification, manual breaks, equal interval, quantile and natural breaks where supported, null colour, borders, labels, size scales, extrusion and provider-specific settings. Preserve custom legend sets and exact boundary inclusion. |
| View and navigation | Pan/zoom, fit bounds, drill up/down, period playback, basemap selector, compass, scale bar, clustering, camera/3D where supported, saved viewport, layer control and chart overlay sizing. Preserve per-provider capabilities. |
| Security and reliability | Authorized geometry and data per layer; scoped caches; safe provider URLs/tokens; resource cleanup and GPU/WebGL error states; permission-safe picking/export; layer failures do not crash other layers. |

Illustrative map contract (adapt to repository conventions):

```ts
interface MapLayoutV2 {
  family: 'map';
  variant: 'map';
  viewport: ViewportSpec;
  basemap: BasemapSpec;
  layers: MapLayerSpec[];
  playback?: PeriodPlaybackSpec;
  interactions: MapInteractionSpec;
}
// MapLayerSpec is a discriminated union keyed by layer kind.
// Each entry owns a stable layer ID, source binding, geometry binding,
// roles, query channel, filters, style, classification and interaction policy.
```

Use provider adapters, not a forced renderer rewrite: preserve native map and deck.gl strategies as needed behind the same specification. If combining providers is technically constrained, define explicit compatibility rules and actionable validation; all original standalone configurations must remain supported. Do not silently drop a layer when mixing providers. Chart overlays reuse the V2 child chart encoder with a whitelist of supported child families and explicit size/aggregation; no unbounded nested query fan-out. Map layer selection and drill events must carry original feature IDs rather than labels. Query scheduling must cap concurrency and cancel obsolete playback/viewport requests; style-only changes cannot issue redundant queries. Test the original 18 presets independently plus mixed-layer compositions, independent sources, conflicting legends, layer visibility/order, cross-filter scopes, boundary revisions, exports and partial failures.

### 1A.4 Executable parity and consolidation gates

Produce a generated family/variant registry, legacy-key-to-variant mapping, source/renderer capability register and a feature-level parity matrix. For every original chart key record each data option, analytical method, visual style, interaction, export and persistence feature and the exact V2 consumer, with evidence. Every legacy key maps to one primary migration preset (additional aliases allowed). Every supported feature maps to at least one valid V2 variant. Fail CI on missing/duplicate primary mapping, lost capability, unresolved role, unconsumed option, dangling dependency or unverified feature-gate state. Include variant-switch and cross-family switch tests. Shared tests count toward a legacy key only when the key's actual migration preset and consumer are exercised. Record new V2-only features separately; never inflate parity coverage with them.

A family may be certified only once all of its variants and all originating legacy features pass mandatory gates. Maintain original-key parity as an independent denominator even if the number of user-facing families changes. Existing charts remain on the original engine by default; explicit preview/migration only. No destructive schema changes, plugin deletion, automatic bulk migration or production default switch.

## 2. Source-of-truth and initial repository discovery

Read the prior comprehensive audit and expanded specification in full. If they have not been committed, locate the supplied Markdown files and copy them unchanged into `docs/osx-dec-changes/chart-engine-v2/references/`. This plan embeds the core CE/H/T registers and chart inventory in appendices so implementation can start even if the separate source is unavailable. Also read `docs/osx-nov-changes/` and December UI/legend documents, current repository instructions, test scripts, package manifests, feature flags, chart migrations and dashboard recovery notes. Re-pin all references against the current trusted head. Record discrepancies from the older audit rather than blindly applying old fixes.

First produce an executable inventory of `MainPreset.js`, deck.gl preset, `VizType` enum, runtime control-panel/renderer registries, feature-flag combinations, legacy aliases and filters. Identify all plugin entrypoints, `controlPanel`, `buildQuery`, `transformProps`, renderer, datasource contracts, persisted form keys and option consumers. Enumerate all existing controls including hidden conditional controls, defaults and dependency conditions. Inspect the actual implementation of every plugin rather than just its historical documentation. Classify existing behavior as working, defective, unsupported by design or not verified. Reproduce confirmed findings on the new baseline before modifying code.

Baseline evidence: exact HEAD, branch/remotes, supported Node/Python/runtime versions, lockfile digests, flags, database migrations, chart registry snapshots, test counts, build outputs, fixture dataset schemas, sanitized saved-chart/dashboard configurations, query results and screenshots. Record pre-existing failures with reproduction and owner; do not weaken tests. Create a local disposable test database or isolated test services using synthetic data, never production writes. Record backup and restore steps for chart metadata; test on disposable environment. Establish performance baseline with deterministic clock, locale, fonts, viewport and data. If real integration environment is unavailable, document it as a release blocker.

## 3. Parallel execution architecture (mandatory)

Implement a versioned orchestration layer, not another universal mutation of legacy `formData`. Keep chart IDs, dashboard layout IDs, public URL contracts and existing plugin keys stable. V2 shares existing query and rendering infrastructure through explicit typed adapters. Existing renderer behavior remains untouched unless a separately justified backward-compatible fix is tested. Implement a V2 editor using the existing Explore shell and a V2 runtime dispatcher for Explore, dashboards, embedded charts, reports and exports. Do not register duplicate public chart types merely to distinguish engine versions. Use a separate V2 family catalogue and resolver; keep the original legacy registry intact.

Proposed flags (names may be adjusted to repository conventions; document final names):

| Flag / policy | Initial state | Effect |
|---|---|---|
| `CHART_ENGINE_V2_AUTHORING` | false | Allow authorized users to create or preview V2 charts. |
| `CHART_ENGINE_V2_RUNTIME` | false before first V2 save; enable before pilot | Allow runtime to resolve persisted V2 specifications in all supported surfaces. |
| `CHART_ENGINE_V2_SHADOW` | false | Optional sampled read-only comparison in test/staging, with bounded query load. |
| Per-adapter allowlist | empty | Authoring/activation only for adapters passing their gates. |
| Default new-chart engine | legacy | Remain legacy until explicit rollout approval after all gates. |

Persist engine version per chart. Resolve missing marker as legacy, not based on current flag or selected visualization. Once a V2 chart can be saved, disabling authoring must not prevent reading that chart. Emergency runtime shutdown must use a previously validated equivalent legacy projection where available; otherwise retain the chart configuration and show an explicit recoverable unavailable state, never render silently incorrect data. Keep a read-compatible runtime during rollback whenever possible. Do not automatically rewrite V2 chart specifications into legacy forms. Persist old spec/configuration on explicit migrations so revert is possible. Runtime must reject unknown future versions safely. Keep legacy and V2 query cache namespaces and spec revisions separate where results differ. Avoid duplicate queries for normal views; shadow mode uses equivalent read-only requests only where permitted, rate limited and cancellable, and never changes production data.

```mermaid
flowchart TD
 A[Explore / Dashboard / Embed / Report / Export] --> B[Version resolver]
 B -->|Legacy or missing version| L[Existing engine unchanged]
 B -->|Explicit V2| V[Validated ChartSpecV2]
 V --> C[Capability and semantic query compiler]
 C --> Q[Existing authorized query execution]
 Q --> N[Typed results and analytical transforms]
 N --> E[Visual encoding and styles]
 E --> R[Chart-specific renderer adapters]
 L --> P[Existing rendering infrastructure]
 R --> P
 V --> S[Versioned save / import / migration]
```

### 3.1 Proposed module boundaries

Use a dedicated `superset-frontend/src/chartEngineV2/` (or equivalent documented path), with `spec`, `metadata`, `capabilities`, `compatibility`, `query`, `results`, `analysis`, `encoding`, `style`, `interactions`, `persistence`, `runtime`, `authoring`, `diagnostics`, `adapters`, and `testing` submodules. Backend additions belong in narrowly scoped existing Superset services or a new `superset/chart_engine_v2/` package if justified by an ADR. Do not create an alternative authentication or SQL execution stack. Avoid import cycles from plugin packages into application internals: use shared package contracts or dependency injection following existing build boundaries. Use a typed adapter interface with registration, validation, compile, normalize, encode, render, event mapping, option consumption, migration and export behavior. Each adapter can delegate to an existing renderer where it preserves semantics.

### 3.2 Canonical contracts

Implement runtime-validated, versioned schemas for field metadata, measure, dimension, filter expression, visual role bindings, layout, axes, calculations, style, interaction, named query plan, result channel, visual model, diagnostics and export. Model measure IDs and physical fields independently of labels; virtual Measure names / Measure values are typed references, not SQL column names. Use stable tuple keys for series/facets and explicit query grain. Retain source revision, units, aggregation and missing-data semantics. Type role cardinality, domain, accepted field types, required/optional state, ordering and source capability. Define deterministic serialization and schema upgrades; preserve unknown legacy metadata in a compatibility envelope, never interpret unknown fields as executable expressions.

Illustrative TypeScript contract (adapt actual project types):

```ts
interface ChartSpecV2 {
  version: 2;
  familyId: string; // stable canonical family
  variantId: string; // discriminated analytical/rendering mode
  presetId?: string; // initial configuration provenance
  legacyVizType?: string; // compatibility provenance, never an analytical role
  dataset: DatasetRef;
  data: { measures: MeasureRef[]; dimensions: DimensionRef[];
    filters: FilterExpression[]; time?: TimeSpec; limits: LimitSpec;
    calculations: CalculationSpec[] };
  layout: ChartFamilyLayout; // discriminated union, not unchecked role strings
  style: ChartStyle;
  interactions: InteractionSpec;
  compatibility?: { legacyFormData: unknown; migrationVersion: number };
}
interface ChartAdapter {
  capability: ChartCapability;
  validate(spec: ChartSpecV2, meta: DatasetMetadata): Diagnostic[];
  compile(spec: ChartSpecV2, context: QueryContext): QueryPlan;
  encode(spec: ChartSpecV2, result: NormalizedResult): VisualModel;
  render(model: VisualModel, context: RenderContext): RenderProps;
  mapEvent(event: unknown, model: VisualModel): SemanticEvent;
  migrate(input: LegacyChart): MigrationResult;
}
```

## 4. Mandatory professional authoring workflow

Preserve Superset's Explore, dashboard and navigation conventions. Use compact, flat layouts, consistent controls and neutral typography; avoid gradients, decorative AI chips, excessive cards, heavy borders and gratuitous rounding. Provide a responsive canvas, live validation, undo/redo and recoverable drafts. Provide keyboard alternatives to drag-and-drop and accessible status messages.

| Workspace | Required functionality |
|---|---|
| Data | Dataset, selected measures with aggregation and units, dimensions, filters, time, query limits, calculated field selection and metadata. No mandatory X axis. |
| Layout | Chart family, field roles, orientation, measure names/values, categories, series, facets, chart-specific role assignments, layout presets, swap category/series, reorder, independent axes assignment. |
| Analysis | Derived measures, reference period, ranking, top-N/Other, running totals, percent of total, normalization, comparisons, forecasting/statistics only where valid. |
| Style | Axis formatting, scales, series overrides, colours, palette/legend classification, labels, titles, tooltip, reference lines, theme and responsive behavior. |
| Interactions | Cross-filtering, drilldown, zoom, selection, metric switcher, links and layer/filter scope. |
| Inspect | Query plan, authorized raw data, transformed data, result grain, warnings, query/renderer timing, truncation and provenance. |

Do not expose legacy Data Variables tri-state in V2. Keep it working for legacy charts, fix a confirmed defect only with legacy regression evidence, and translate valid saved states explicitly on migration. Off means preserve existing role assignment (not automatically period); Auto resolves once from the original compatible layout; On maps Measure names to a supported role, subject to valid inputs. If ambiguous, keep legacy or present preview/review rather than silently change chart semantics. Defaults for new V2 charts must be transparent and editable, not re-evaluated every time the metric count changes. Provide chart-aware empty state and suggest valid roles; no silent forced X axis. Change orientation independently of logical category/series roles. Preserve unused data selections and per-chart-type settings in a draft when switching types. Never allow incompatible units to be presented as a meaningful composition without explicit justified semantics.

Required examples: choose ANC1 and ANC4 only, create bars by measure names with no period; add Region and map it to series; swap Region to categories and measure names to series; add Period as categories or facets; use measure names for pie slices only if additive/nonoverlapping; choose Region slices and a single measure; use separate panels for incompatible measures. Scatter/bubble require real quantitative roles, maps require geography, statistical charts require observation grain, KPI cards use reading/comparison/target, tables use rows/columns. Do not force generic X/Y on all charts.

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

## 7. Release and regression guardrails

| Gate | Mandatory evidence |
|---|---|
| G0 | Baseline frozen, real registry/option inventory and source HEAD recorded. |
| G1 | Legacy remains default; flag-off baseline identical except explicitly tested fixes. |
| G2 | Each adapter passes semantic and valid/invalid role contracts. |
| G3 | All exposed options have executed effect and persistence tests. |
| G4 | Explore/dashboard/embedded/report/export and migration/revert behavior verified. |
| G5 | Security, RLS, accessibility, performance and resource lifecycle verified. |
| G6 | Full build/tests, mixed dashboards, staging opt-in and rollback rehearsal passed. |
| G7 | Final release approval external to this implementation task; no automatic default switch. |

Regression baseline must cover existing chart creation, editing, filtering, dashboard chart placements across tabs, chart picker, chart colours, saved legend sets, metric switching, native filters, relative periods, chart type switching, staged datasets, ClickHouse/PostgreSQL integration, reports/export and feature flags. Keep original screenshots and saved JSON; distinguish legitimate approved corrections from regressions. Do not update snapshots to hide unexpected differences. Add tests at compiler, adapter, backend, integration and browser layers. Use repository test runners and scripts discovered in WP00 rather than assuming tool versions. Never disable tests or relax security to get green builds.

Rollout sequence: development flag-off → isolated preview and automated fixtures → staging allowlist and sampled shadow comparison → explicit opt-in migration preview for selected charts → monitored pilot → separate production decision. The entire V2 catalogue must be implemented and certified even if pilot allowlist starts small. Legacy remains supported throughout. Backout: disable authoring/shadow, retain reader for saved V2, revert scoped chart migrations from snapshots only with revision checks, disable specific faulty adapters, revert deployment via tested release mechanism, preserve data and chart IDs. Never blindly downgrade database migrations or delete saved V2 specs. No claim of zero regression without evidence; security and analytical correctness failures block release regardless of percentage.

## 8. Required documentation, commits and progress reporting

Create and maintain these files under `docs/osx-dec-changes/chart-engine-v2/`:

| File | Contents |
|---|---|
| `00_CLAUDE_IMPLEMENTATION_PLAN.md` | This plan |
| `01_Baseline_and_Environment.md` | HEAD, registry, flags, commands, baseline evidence |
| `02_Architecture_and_ADRs.md` | Boundaries, versioning, adapters, query/cache, flag and migration decisions |
| `03_Chart_Capability_and_Option_Register.md` | Every chart, role and option; generated from manifests |
| `04_ChartSpec_and_Contracts.md` | Schemas, identities, sample payloads, validation |
| `05_Semantic_Query_and_Analysis.md` | Source adapters, grain, aggregation, periods, security |
| `06_Authoring_and_Style.md` | UX, role assignment, controls, style precedence, legends |
| `07_Per_Chart_Implementation/` | One evidence file per original registered key; no family-only substitutes |
| `07A_Family_and_Variant_Implementation/` | Family architecture, variant contracts, layer capabilities and integration evidence |
| `07B_Consolidation_and_Parity.md` | Complete legacy mapping, feature-level traceability, variant switching, compatibility decisions |
| `08_Compatibility_and_Migration.md` | Legacy snapshots, aliases, upgrade/revert, save/import/export |
| `09_Dashboard_and_Interactions.md` | All surfaces, filters, layout and permissions |
| `10_CE_H_T_Traceability.md` | All audit requirements and tests, reproduction and disposition |
| `11_Regression_and_Test_Evidence.md` | Commands, results, screenshots, numerical oracles and failures |
| `12_Performance_Security_Accessibility.md` | Budgets, measurements, review and blockers |
| `13_Rollout_and_Rollback.md` | Feature flags, operator controls, staging/pilot and rollback rehearsal |
| `14_Implementation_Progress.md` | Package status, exact coverage, current commit, next steps |
| `15_Release_Notes_and_User_Guide.md` | Usage, supported roles/options, limitations, release notes |
| `coverage/` | Machine-readable registers and test evidence, no private data |

Use small commits named `chart-engine-v2(WPxx): ...`; include evidence and update the progress ledger in each commit. Use a normal push to `origin martbasev1` only after verifying the branch and tests. At each batch report: HEAD, completed code changes, tests executed and passed/failed/blocked, chart counts and option coverage, CE/H/T counts, legacy regression status, remaining work, commit/push status. Continue automatically to the next independent task until all gates pass or a genuine external blocker prevents further work. Do not wait for individual approvals. If context is exhausted, persist exact remaining tasks and resume from the ledger. No claims of autonomous background work beyond the actual execution environment.

## 9. Final delivery checklist

- [ ] All original registered charts including feature-gated variants map to functioning unified V2 families/variants; all original features independently verified; aliases and filter integrations verified.
- [ ] Every valid existing feature and option preserved, each supported V2 option actually consumed and tested.
- [ ] Data Variables tri-state absent from V2 authoring; explicit semantic role assignments implemented, legacy behavior preserved.
- [ ] Correct query grain, typed results, DHIS2 aggregation, filters, period and hierarchy semantics verified.
- [ ] Style, legends, maps, statistics, tables, KPI and specialized charts work with their own valid contracts.
- [ ] Legacy and V2 coexist in Explore, dashboard, embed, report and export, with permissions intact.
- [ ] Migration and rollback tested, chart IDs/dashboard placements preserved, no automatic bulk upgrade.
- [ ] All CE/H/T requirements and chart/option evidence traceable; no unapproved new regression, critical defect or unexecuted mandatory acceptance gate.
- [ ] All changes committed and normally pushed to `origin/martbasev1`; clean working tree; documentation complete.
- [ ] Legacy remains default; production/default V2 activation reserved for explicit approval.

## 10. Baseline audit appendices

These appendices reproduce the substantive prior audit registers to make this plan self-contained. Confirm every finding against current HEAD. They include confirmed code behavior, inferred risk and verification requirements; they are not a list of independently proven runtime bugs. Original section headings and IDs are retained for traceability. The implementation packages above govern execution where prior audit recommendations differ (in particular, parallel runtime and no default switch).


---

# Appendix A — Full chart catalogue and per-chart acceptance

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

---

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

# Appendix D — Existing option acceptance register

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

# Appendix G — Supplementary production contracts and regression protocol

These retained audit requirements complement the binding family architecture in Section 1A and the work packages. Historical plugin terminology means parity against the originating legacy key, not a separate public V2 chart.

## F1. Production engine: composable modules and boundaries

Retain Superset query APIs, visualization registry, ECharts, deck.gl, native maps, existing custom chart components, permissions and saved chart model. Introduce a compatible orchestration layer. The following module names are proposed, not existing directories.

| Module | Responsibility | Must not do |
|---|---|---|
| Metadata catalogue | Stable field and metric IDs, types, source aliases, units, aggregation rules, hierarchy, date/period types, permission-aware discovery. | Guess identity from user-facing label. |
| Chart capability registry | Positive declarative roles, cardinality, mark/scale support, query modes, renderer adapter, option consumers and interaction/export support for every family/variant and originating legacy key. | Enable every option for unknown keys. |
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

### F1.1 Canonical model (illustrative contract)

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

## F2. Comprehensive authoring workspace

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

### F2.1 Examples of required flexible layouts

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

## F3. Per-family production requirements beyond the original matrix

These complement every individual key listed in Part I, including all 11 deck.gl layers and feature-gated charts. Each family/variant and each originating legacy key must have traceable manifest and tests; family similarity never proves feature parity.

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

## F5. Performance, reliability and security gates

Set initial budgets using measured baseline in the actual supported deployment; the following are proposed review targets, not measured claims. Collect p50/p95 query and rendering latency, browser heap, chart initialization time, CPU/GPU use, request count, payload bytes and error rates on fixed fixtures. Establish small (1k rows), medium (10k), large (100k) and stress scenarios adjusted to chart type. Prefer server aggregation, pagination, streaming where supported, virtualization and worker-based expensive transformations; do not render 100k marks merely to meet an arbitrary row count.

- For representative legacy workflows, target no more than 10% p95 regression in query/render time and memory against comparable baseline; negotiate chart-specific budgets after measurement. No unexpected increase in request count for style-only edits.
- Set configurable limits for query rows, cardinality, series, facets, geometry, layer count, export bytes and client transformation memory. Show meaningful limit diagnostics and cancellation. Never silently truncate exact indicators.
- Use server-side authorization, row-level filters, safe SQL generation, secure cache scoping, export authorization and safe HTML rendering. Treat imports and custom style payloads as untrusted. Validate schema and payload sizes on both client and server.
- Protect sensitive health data: synthetic fixtures, no individual records in screenshots or debug logs, no unauthorized drill-through. Use suppression rules when data governance requires them; do not impose arbitrary suppression without policy.
- Implement structured diagnostics by chart/spec/query revision, source type, warning/error category and performance, without sensitive query parameters or values. Alert on query failures, renderer crashes, migration failures and abnormal memory growth.
- A security/data correctness failure blocks rollout regardless of screenshot appearance or feature completion percentage.



# Appendix H — Binding modern UI/UX requirements (complete companion specification)

# Chart Engine V2 — Modern authoring UI/UX specification

**Repository:** `socaya/dhis2-superset` · **Branch:** `martbasev1`  
**Status:** mandatory design and implementation requirements; not a working UI or verified implementation.  
**Companion:** `00_CLAUDE_IMPLEMENTATION_PLAN.md` (master contract).  
**Scope:** every discovered existing chart capability, consolidated into the master plan's 34 proposed families and variants; all 18 reference map plugins consolidated into Map. Reconcile catalogue against actual HEAD. No legacy redesign or automatic migration.

## 1. Design objective and principles

Build a professional analytics authoring workspace comparable in flexibility to advanced spreadsheet and BI tools, using the existing Superset Explore shell, permissions, theme and navigation. A user selects data once, assigns it to visual roles independently, and formats the result without reselecting data. Do not expose the legacy Data Variables tri-state in V2. Provide explicit Measure names and Measure values virtual fields. Do not require a period or X axis when the selected variant does not need one. Preserve every existing applicable option, including conditional and specialized options. No dummy controls, hidden hard-coded role assumptions, decorative AI badges, gradients, excessive cards or duplicate settings. Use progressive disclosure, not removal of functionality.

The six workspaces are Data, Layout, Analysis, Style, Interactions and Inspect. These are tabs within one configuration inspector, not separate pages or duplicate settings stores. Assignment of an axis field belongs to Layout; axis scale, tick labels and formatting belong to Style. The data query planner derives grain and required fields from roles, calculations and filters. Selecting an available dimension does not automatically add it to GROUP BY. Maintain a visible distinction between available, selected, assigned and filter-only fields.

## 2. Desktop workspace and visual structure

```text
Existing Superset global navigation (unchanged)
Explore / Charts / Maternal health comparison                     Help
[Chart title editable] [Engine: V2] [Dataset name] [Undo] [Redo] [Run query] [Save ▾]
+----------------------+--------------------------------------+-------------------------+
| DATA FIELDS          | PREVIEW                              | CONFIGURATION           |
| Search fields        | [Chart type: Bar & Column ▾]          | Data Layout Analysis   |
| Measures             | [Variant: Grouped ▾] [Fit] [Expand]   | Style Interact Inspect |
|   ANC first visit    |                                      |                         |
|   ANC fourth visit   |             Chart canvas             | Category                |
| Dimensions           |                                      | [Measure names     x]   |
|   Period             |                                      | Values                  |
|   Region             |                                      | [Measure values    x]   |
|   Facility           |                                      | Series / colour         |
| Virtual fields       |                                      | [Region            x]   |
|   Measure names      |                                      | Facet rows [Add field]  |
|   Measure values     |                                      | Facet cols [Add field]  |
|                      | [Chart] [Data] [Diagnostics]         | [Swap roles]            |
+----------------------+--------------------------------------+-------------------------+
| Status: Last successful query | Effective grain | Rows | Warnings | Preview freshness |
+---------------------------------------------------------------------------------------+
```

Use the existing topbar and breadcrumbs. V2 engine marker is functional status text, not a promotional chip. Desktop: resizable field rail (initial 240px, range 200–320), central canvas (flex, min 320), inspector (initial 360px, range 300–460). At narrower widths collapse the field rail into a drawer and then the inspector into a full-width panel; preserve a preview toggle and run/save access. At 768px and below offer a single-column workflow with sticky primary actions and accessible panel navigation; no viewport-wide horizontal scrolling except intentional data-grid or map canvas scrolling. Persist panel widths per user, not per chart. Design for 1440, 1280, 1024, 768 and 375px; test browser zoom 200%. Do not force fixed chart heights on dashboards.

### 2.1 Design tokens and components

Use existing Superset semantic tokens, dark/light theme, icon set, typography and localization. Proposed density: 4px spacing unit, 8/12/16/24px section gaps, 32–36px compact controls, minimum accessible target size 24px with spacing and 44px touch targets where practical. Use 12–14px labels and 14px normal UI text, 16–18px section headings, clear focus outlines, subtle separators, flat surfaces and little or no corner rounding consistent with host theme. No arbitrary gradients or hard-coded light backgrounds. Respect theme contrast and color-blind palettes. Use normal case labels; never encode meaning only through color. Reuse existing buttons, popovers, selects, tooltips, dialogs, drawers, form errors and tables. No new UI framework without ADR.

### 2.2 Action and state model

| Action | Required result |
|---|---|
| Run query | Validate draft, compile current spec, execute authorized query, cancel/supersede older request, display latest matching result only. |
| Render-only edit | Recompute visual model/style from current compatible result without requery; if query grain changes mark stale. |
| Save | Persist validated versioned spec, retain chart ID for edit, honor permission and optimistic concurrency. Warn if preview is stale or invalid; never silently save an invalid spec. |
| Save as | Create a new chart with independent ID and preserved configuration; do not overwrite legacy source. |
| Undo/redo | Restore semantic edits, including role moves, variants, layer changes and styles, with atomic transactions. Do not undo persisted server writes. |
| Reset section | Reset only that section after confirmation for destructive changes; keep data and roles otherwise. |
| Switch family | Show compatibility preview of retained/mapped/unassigned/incompatible fields and controls; keep recoverable draft per family. |
| Leave page | Warn for unsaved changes, support safe draft recovery subject to user/session scope; never persist health data in local storage. |

Toolbar and status must differentiate clean draft, unsaved render edits, unsaved query edits, running, cancelled, error, stale preview, no data, partial/truncated results, permission denied, unavailable adapter, and saved. Show last successful query metadata without suggesting stale preview is current. Retry must use the same immutable request spec or explicitly current draft. Protect drafts against delayed responses and navigation.

## 3. Chart catalogue and creation flow

Keep the existing legacy chart creation flow as default. When authorized and V2 authoring is enabled, expose an explicit engine choice; V2 family catalogue lists generic families with searchable legacy names, purpose, thumbnail, compatible variants and data requirements. Show availability and genuine incompatibility reasons; never present a gated feature as available without its original permissions. Search for DHIS2 Map, UG Maps or Vital Maps resolves to Map presets, not separate duplicate chart apps. A legacy chart edit opens legacy UI unless an explicit migration preview is requested. Never rename existing chart titles or persisted legacy keys.

Creation: choose dataset → choose family/variant (or reverse order) → select measures/dimensions → assign roles → preview validation → Run query → style → Save or add to dashboard. Allow safe initial layout suggestion only when new or explicitly requested. Do not silently override user roles when measures change. Picker supports category filters, keyboard navigation, searchable presets, favorite/recent only if stored safely, no duplicate registrations. Incompatible family selection explains exactly which role or source is missing and offers remediation. Presets initialize draft configuration; do not hard-code query logic or drop fields.

## 4. Field rail and Data workspace

### 4.1 Field catalogue

Search by field label, alias, ID and type. Group into measures, dimensions, temporal, geographic, calculated fields and virtual fields as supported. Show field type icon, semantic unit, aggregation, description and source lineage on demand. Support datasets with thousands of fields through virtualized lists, debounce and lazy metadata. Provide add/remove, multi-select, keyboard move, drag and drop, reorder, rename display alias, inspect metadata. Use stable IDs for binding, not labels. Distinguish identical names using source/definition context. Do not use display labels as SQL identifiers or synthetic reserved columns.

### 4.2 Data inspector sections

| Section | Required controls and behavior |
|---|---|
| Source | Dataset selector, dataset schema/version, refresh metadata, permission-aware dataset replacement with explicit field remap; source freshness and query context. |
| Measures | Ordered selection, saved/ad hoc metrics, allowed aggregation per measure, units, alias, format metadata, numerator/denominator provenance, calculation eligibility. No global SUM override for ratios. |
| Dimensions | Ordered availability, type and hierarchy level, labels vs IDs, selection scope; assignment remains in Layout. |
| Filters | Dimension/measure filters, operators by type, relative/absolute periods, AND/OR only where supported, search, cascade, include/exclude, null handling, filter-only fields, dashboard scope preview. Separate query-time from post-aggregation filters. |
| Time | Time column where relevant, grain, interval, calendar, timezone, relative period anchor, fiscal periods, compare window; never inject a default period axis. |
| Query settings | Row/series limits, order and pagination semantics, server vs client processing, sampling where allowed, truncation disclosure and data refresh. |
| Calculated fields | Create/select permitted expressions, dependencies, units, validation and safe query preview; no arbitrary executable client code. |

Filter editor must distinguish empty selection (no filter vs match none explicitly), null vs blank, values vs labels, temporal ranges and relative tokens. Do not turn invalid filter input into an unfiltered query. Support DHIS2 hierarchy and period controls without forcing those controls on generic SQL datasets. Show effective filters from dashboard separately as read-only inherited context where appropriate. Permission-sensitive metadata cannot leak through field suggestions or Inspect.

## 5. Layout workspace — universal role assignment

Each family/variant supplies typed required and optional roles, cardinality, accepted types, unit and semantic constraints, dependencies and defaults. Role slots provide click-to-select, drag/drop, keyboard assign/move, clear, reorder and a visible error for invalid combinations. Show only applicable controls; an unavailable role explains why when discoverable. Category and series swap is an atomic validated operation. Physical X/Y mapping changes with orientation without changing logical category/value assignment. Scatter numeric axes remain independent and are not category/value aliases. Support multiple value axes and per-series assignment only where meaningful. Preserve per-field and per-series formatting using stable identities across sorting and role changes. Never synthesize a SQL field called Measure names or Measure values.

| Example | Category / role assignment | Required preview |
|---|---|---|
| Two measures only | Measure names → category; Measure values → value | Two bars in selected order, no forced period. |
| Two measures + region | Measure names → category; Region → series | Two groups, one bar per region per group. |
| Same source + period | Period → category; Measure names → series; Region → facets | Time chart per region; no phantom series. |
| Region comparison | Region → category; Measure names → series; Period → filter | Correct aggregate at region grain. |
| Pie | Measure names or a dimension → slices; valid comparable values → size | One explicit denominator; warn or reject overlapping/negative/non-additive parts. |
| Scatter | Numeric X, numeric Y, entity, optional size and color | Paired observations, no metric-name pivot. |
| Pivot | Rows, columns, values, measure names on either axis | Correct subtotal scope and data export. |
| Map | Geography, color measure, size measure, optional period/metric selectors | Layer-specific legend and correct geography joins. |

### 5.1 Complete family-specific authoring catalogue

The following is the minimum V2 UI contract for all 34 proposed families. Reconcile names and variant IDs with the master registry. Each row supplements, never replaces, the complete original control inventory.

| Family | Variants and role slots | Specialized controls |
|---|---|---|
| Bar & Column | vertical/horizontal, grouped/stacked/100%; categories, values, series, facets | gap, stack policy, labels, order, negative handling, axis mapping |
| Line | straight/smooth/step; domain, values, series, facets | interpolation, step position, marker, gaps, time spacing, confidence bands |
| Area | standard/stacked/percent; domain, values, series | fill opacity, stacking, baseline, gaps |
| Combination Chart | generic/mixed; shared domain, value series, axis assignment | per-series mark, independent axes, unit, synchronized zoom |
| Scatter & Bubble | scatter/bubble/legacy parity; X numeric, Y numeric, entity, size, color | size domain, area proportionality, opacity, jitter, regression, sampling |
| Waterfall | category/stage, delta, total/subtotal | running balance, start/end, sign colors and ordering |
| Heatmap | matrix/calendar; X/Y or date, cell value | classification, normalization, calendar locale, missing tiles |
| Histogram | raw observation/weighted frequencies, grouping | bins, edges, density vs count, cumulative, overflow |
| Box Plot | observation, group, optional facets | quantiles, whiskers, outliers, sample count |
| Violin Plot | observation, grouping | kernel, bandwidth, density normalization, orientation |
| Parallel Coordinates | numeric axes, entity, color | axis order, scaling, brushing, missing values |
| Radar | spokes, values, series | spoke scale, normalization, shape, axis order |
| Statistical Test | paired t-test; pair key, observations A/B, grouping | method, significance, confidence interval, assumptions, complete pairs |
| Control Chart | ordered domain, observation, phase | baseline, control limit method, bands, phase changes |
| Pie & Polar | pie/donut/rose; slice, value, color, facet | inner radius, angle, order, Other, percent denominator, radial sizing |
| Funnel | ordered stage, value, group | conversion denominator, direction, stage order, label positions |
| Hierarchy Chart | treemap/sunburst/partition/tree; path or parent/child, weight, color | depth, traversal, layout, orphan/cycle validation, drill |
| Flow Diagram | sankey/chord; source, target, weight | direction, edge grouping, flow scale, cycles, labels |
| Network Graph | nodes/edges, weight, category | layout, force parameters, node/edge styles, dragging, roaming |
| Word Cloud | term, weight, optional color | token limits, font range, orientation, deterministic seed |
| Cohort Cascade | ordered measures/stages, cohort/group | stage denominator, orientation, cohort selection, missing stages |
| Table | standard/advanced grid/time-oriented; raw columns or dimensions/metrics | sorting, paging, totals, freeze, resize/reorder, cell rules, export |
| Pivot Table | cross-tab/period pivot; rows, columns, values | aggregation, subtotals, transpose, expand/collapse, measure placement |
| Custom Template | Handlebars; authorized fields/metrics | sandboxed template editor, escaping, preview, valid export fallback |
| KPI | scalar/trend/period comparison/measure comparison | comparison baseline, target, units, sparkline, direction, thresholds |
| Performance Indicator | gauge/bullet; actual, target, ranges | min/max, bands, angle, markers, threshold labels |
| Metric Display | ticker/slideshow/summary; measures, optional group/time | card arrangement, trend, interval, playback, pause, accessible navigation |
| Ranked Variance | entity, actual, target, optional group | variance type, rank, sort, positive/negative semantics |
| Inventory Status | commodity, stock, consumption, incoming | consumption period, units, stockout/missing, thresholds |
| Gantt | task, start, end, series, optional milestone | date range, overlap, duration, timezone, task grouping |
| Population Pyramid | age, sex/category, count, baseline | age ordering, mirrored values, unknown categories, percent scope |
| Small Multiples | child family/variant, facets, child roles | shared/independent scale, grid, panel limit, pagination |
| Time Series Analysis | period change/horizon; temporal domain, values, series | baseline, frequency, alignment, bands, missing periods |
| Map | all spatial modes and layers; geography/geometry, measures | full Map Studio in Section 8 |

## 6. Analysis workspace

Use a calculation pipeline with ordered steps, explicit input/output measure identity, unit, grain, denominator, scope and stage. Provide searchable operations applicable to the active roles: arithmetic, ratios, percent of total, running sum, moving average, rank, top-N/Other, period comparison, normalization, forecasting, binning, statistics, reference/target calculations. Respect existing feature scope and backend capabilities. Show formula or method, preview before/after, warnings for incompatible units, incomplete observations, division by zero, invalid distributions and double aggregation. Explain percent denominator and totals scope. Distinguish missing, zero, suppressed and nonfinite data. Do not offer unsupported transformations as functional controls; inventory and implement all mandatory applicable operations before certification. Editing analysis must update query dirty state if grain/source changes. Show stage order and dependencies; prevent cyclic calculations. No silent reduction of multiple queries to the first result.

## 7. Style workspace

Organize into compact collapsible sections with consistent control labels. Provide chart defaults and per-series/per-axis/per-layer overrides, explicit inherit vs override, reset and preview. Style changes are renderer-only when safe; no redundant query. All options must be consumed by the renderer or a validated analytical stage, not just serialized.

| Section | Controls |
|---|---|
| Chart frame | Title/subtitle, align, typography, background, spacing, padding, density, responsive behavior |
| Axes | Logical/physical axis selection, title/unit, linear/log where valid, bounds, ticks, grid lines, rotation, wrap, number/date format, scale inversion, secondary axis |
| Series | Stable series selector, mark type where valid, fill/stroke, color, opacity, line style/width, symbols, stacking, axis assignment link to Layout |
| Colors and legend sets | Categorical, sequential, diverging, custom thresholds, DHIS2 and admin custom sets, no-data color, per-series overrides, palette reversal, explicit precedence |
| Legend | Show, orientation, position, alignment, wrapping/scroll, title, font, order, selection and overflow |
| Data labels | Show, value/percent/name, precision, position, collision handling, rotation, font, formatter, threshold |
| Tooltip | Fields/order, labels, units, value/percent scope, shared vs item, safe formatting, accessible equivalent |
| Reference/target | Axis/series association, value or calculation, line/band, label, style, threshold validity |
| Conditional formatting | Rule editor, value/range condition, priority, target, preview, null and conflict handling; use chart family capability |
| Variant styling | Variant-specific controls from Section 5.1 and all existing applicable options |

Define precedence in typed style engine: renderer defaults < theme < chart palette/style < explicit per-role/per-series overrides, with semantic classifications on their own assigned channel; any dashboard override is scoped and visibly disclosed. Preserve existing effective behavior for legacy projections. Distinguish categorical colors from numeric threshold legends; validate interval boundaries and handle missing/out-of-range values. Use the same formatter semantics for axis, label, tooltip, accessible table and export where appropriate, with raw values retained separately. No false percentages for non-composition charts. Support zero and negative values explicitly; invalid log scale must show actionable error. Palette changes must not mutate unrelated chart colors. Map legend revisions and deletion behavior must be explicit; no stale user/tenant cache leaks.

## 8. Unified Map Studio

Use the same Explore shell and six workspaces; Map-specific Layout provides a layer rail, central map canvas and selected-layer inspector. Do not create independent chart applications for DHIS2 Map, UG Maps, Vital Maps, country/world, MapBox, Cartodiagram or deck.gl. Keep every old internal key in compatibility registry; presets set geography and layer strategy. Multiple sources are permitted only through authorized existing source adapters; no unrestricted joins or credentials in specs.

```text
[Map | Add layer ▾ | Basemap ▾ | Fit bounds | Zoom | Fullscreen]
+-------------------+-----------------------------------+-----------------------+
| Layers            | Map canvas                        | Selected layer        |
| [eye] Districts   |   district choropleth             | Geography: districts  |
| [eye] Facilities  |   facility bubbles                | Join: org unit ID     |
| [eye] Service mix |   chart overlays                  | Colour: coverage      |
| [+ Add layer]     |                                   | Classification: bands |
| Drag reorder      | [Legend] [Scale] [Attribution]    | Legend set [Select]   |
+-------------------+-----------------------------------+-----------------------+
| Period playback [prev] [play] [next] [period] | Active metric | Data quality |
```

### 8.1 Map workflow and controls

| Area | Requirements |
|---|---|
| Geography | Organisation unit hierarchy and drill levels, Uganda boundary pack, other authorized administrative boundaries, country/world IDs, coordinates, custom GeoJSON/geometry, boundary version and CRS; join by stable IDs and show unmatched/duplicate counts. |
| Layer collection | Add, duplicate, rename, reorder, show/hide, remove with undo, select, lock editing if supported, per-layer status and error; preserve stable layer IDs. |
| Layer types | Choropleth, point, bubble, cluster, polygon, GeoJSON, arc, path, grid, hexagon, screen grid, heatmap, contour, chart overlay, composite; raster/vector/WMS basemap support where existing or explicitly approved. |
| Data binding | Authorized source and fields per layer, geography join, color and size metrics independently, filters, periods, metric switcher, explicit aggregation and grain. |
| Classification | Equal interval, quantile, natural breaks, manual, existing methods, custom legend sets, band boundaries, no-data and out-of-range behavior; numeric vs categorical distinction. |
| Appearance | Basemap provider, attribution, opacity, border, labels, symbol, radius/size, color, z-order, layer-specific legend, scale/compass and camera where supported. |
| Navigation | Zoom, pan, fit, bounds, drill up/down, hierarchy breadcrumb, layer visibility, period playback with cancellation, viewport persistence and reset. |
| Interaction | Feature selection, tooltip, cross-filter scope, metric switching, linked layer behavior, dashboard filters and drill; stable feature IDs and no unintended filter propagation. |
| Inspect | Query/results per layer, geometry validation, join match rate, invalid coordinates, sample/aggregation warnings, tile/basemap failure, render timing. |
| Export | Supported map image/data and configuration exports with attribution and permission checks; preserve layer semantics and explain unavailable formats. |

Map layers must support independent loading/empty/error states without silently removing layers. Show explicit partial-map status if a layer fails; do not render a misleading aggregate. Protect GPU/memory budgets and clean resources on unmount. Basemap failures must not erase authorized data layers. Period playback pauses on hidden dashboard tabs and on reduced-motion preferences; stale requests cannot overwrite current period. Preserve existing hierarchy, boundary, metric, filtering and legend behavior in legacy charts. Multi-layer config must survive save/reopen, duplication, import/export and dashboard rendering. Test all 18 reference source keys separately even though the new picker exposes only Map.

## 9. Interactions and Inspect workspaces

Interactions: enable only supported tooltip, click selection, cross-filter, brush, zoom, drill, active metric, drill-through and links. Provide target/filter scope, field mapping and selection mode; preview event payload with authorized semantic IDs. Distinguish selection clearing from chart filter reset. Prevent loops, stale interaction state and cross-chart leakage; support dashboard navigation and native filters. Validate safe URL schemes and permissions. Dashboard authoring controls remain in existing dashboard editor; chart controls never overwrite dashboard layout.

Inspect: tabular views for authorized raw query results, normalized rows, transformed data and visual encoding; distinguish result channels and query grain. Expose effective query plan and SQL only if user authorized; redact sensitive values. Show row/series limits, truncation, null counts, missing periods, warnings, source freshness, runtime version, query/render durations and correlation ID. Provide accessible alternative data representation for charts/maps. Export current authorized data using existing permissions, not debug bypass. Inspect is diagnostic, not an alternative query executor.

## 10. Dialogs, states and workflow continuity

| Surface | Required behavior |
|---|---|
| Create/edit chart | Distinct legacy/V2 entry; retain existing chart ownership, title and routes. |
| Family switch | Compare role compatibility, keep unassigned fields, preserve draft, explicit destructive reset only. |
| Dataset switch | Match by stable IDs/metadata, list unresolved fields and filters, no silent drops. |
| Metric/calculation editor | Typed validation, dependencies, units, permission checks and error localization. |
| Save/Save as | Existing permissions, conflict handling, chart ID continuity, dashboard selection and clear status. |
| Legacy conversion | Read-only preview, parity diagnostics, side-by-side comparison, explicit save-as or authorized migration, reversible snapshot. |
| Dashboard tile | Same renderer as Explore, responsive dimensions, native filter support, resize, refresh, export, error recovery; no editor chrome. |
| Import/export | Versioned spec, dependency validation, unknown-key handling, permissions, preview and reversible migration. |
| Empty/error | Explain cause and corrective action; distinguish missing data, filtered data, invalid spec, permission, network, timeout, render error and disabled feature. |

Loading skeletons must not resemble real data. Maintain previous valid chart only with clear stale notice. No silent fallback to legacy in V2 preview or certification. For saved V2 with runtime disabled, follow master resolver and validated projection policy; otherwise show recoverable unavailable state. Error messages contain no secrets or raw sensitive records.

## 11. Component and state architecture

Suggested components (adapt to existing repo): `V2ExploreShell`, `EngineSelector`, `FamilyPicker`, `VariantPicker`, `FieldCatalogue`, `WorkspaceTabs`, `RoleSlot`, `RoleAssignmentEditor`, `FilterEditor`, `CalculationPipeline`, `StyleInspector`, `SeriesStyleEditor`, `LegendSetEditor`, `LayerManager`, `MapLayerInspector`, `PreviewCanvas`, `DataInspector`, `DiagnosticsPanel`, `MigrationPreview`, `ChartSaveActions`. Use a typed state model with persisted spec, immutable draft, last successful result keyed by query fingerprint, local view state and interaction state. Single source of truth for each control; no parallel uncontrolled form state or global mutation of legacy registry. Schema-driven controls bind to adapter capability and validation; variant-specific editors remain explicit and typed. Serialize only chart configuration, not UI transient state or result rows. Test control dependency visibility, reset and undo, serialization and hydration. Lazy-load heavy renderer modules and virtualize data tables.

## 12. Accessibility, responsive behavior and performance

Target WCAG 2.2 AA as an implementation and testing goal. All actions keyboard accessible, including drag equivalents, role assignment, layer order and series selection. Visible focus, semantic labels, screen reader announcements for validation/loading/save, dialog focus trap and restoration, meaningful alternative data views. Do not rely on color only. Respect reduced motion and pause autoplay. Test dark/light, long labels, localization, decimal separators, RTL where host supports it, narrow panels, zoom 200%, empty/high cardinality data and dashboard resizing. Measure UI latency, query count, render duration and memory on representative baseline fixtures; style-only changes must not issue queries unless documented. Use deterministic fixtures and screenshot baselines; do not trade analytical correctness for speed. No sensitive data in telemetry, browser cache or exported diagnostics.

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

## 14. Delivery sequence and definition of done

WP00 inventory existing UI/control consumers and capture baseline; WP01 gated shell; WP02 schema and capability-driven controls; WP03 data/validation/query state; WP04 field rail, picker, six workspaces and role editor; WP05–WP07 full family variants and specialist editors; WP08 unified Map Studio; WP09 style/legend controls; WP10 persistence, dashboard, embed/report/export; WP11 responsive/accessibility/security/performance; WP12 final browser and semantic verification. Keep each increment buildable and default legacy. Use existing repository commands and verify actual scripts before execution. Report functional implementation and executed verification separately, including UI01–UI20 and original option coverage. Do not claim 100% while any mandatory item is blocked or unverified.

Deliver source, tests, screenshots and evidence, not merely static HTML, a design mockup or a registry. This document is an implementation specification: layout dimensions, component names and example field labels are proposed design defaults, not existing source facts. Confirm against current application tokens, repository conventions and actual chart capabilities before implementation; document deviations and retain all working behavior.
