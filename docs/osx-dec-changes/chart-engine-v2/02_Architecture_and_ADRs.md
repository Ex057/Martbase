# Architecture and decision records

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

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

## ADR register (proposed; validate in implementation)
| ADR | Decision | Verification |
|---|---|---|
| 001 | Legacy default and explicit V2 version | Mixed dashboard and kill-switch test |
| 002 | Family/variant contracts, stable legacy keys | All 72 mapping cases |
| 003 | Stable field IDs and typed result grain | T03–T08 |
| 004 | Reuse authorized query and renderer services | Security and parity gates |
| 005 | Additive versioned persistence | Round trip and rollback |
| 006 | Unified Map with layer strategies | All 18 geographic presets |
