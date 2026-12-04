# Consolidation and feature parity

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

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

For each source option, record original key, source path, behavior, target variant/control, query/render implementation, test and executed evidence. Maintain separate legacy identifiers and do not count mapping as implementation.
