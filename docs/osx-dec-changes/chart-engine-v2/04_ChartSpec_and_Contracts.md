# ChartSpec and contracts

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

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

## Contract tests
Reject unknown versions safely; preserve unknown legacy fields; test JSON round trips, stable IDs, role cardinality, enum values, unit compatibility and version resolver. Never persist renderer-specific temporary columns as semantic fields.
