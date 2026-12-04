# Map — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `dhis2_map` | organisation unit geography | NOT_STARTED |
| `ug_maps` | administrative boundary geography | NOT_STARTED |
| `vital_maps` | multilayer | NOT_STARTED |
| `deck_multi` | multilayer | NOT_STARTED |
| `cartodiagram` | chart overlay | NOT_STARTED |
| `country_map` | country boundaries | NOT_STARTED |
| `world_map` | world boundaries | NOT_STARTED |
| `mapbox` | point / cluster | NOT_STARTED |
| `deck_arc` | arc | NOT_STARTED |
| `deck_geojson` | GeoJSON | NOT_STARTED |
| `deck_grid` | grid | NOT_STARTED |
| `deck_hex` | hexagon | NOT_STARTED |
| `deck_heatmap` | density heatmap | NOT_STARTED |
| `deck_path` | path | NOT_STARTED |
| `deck_polygon` | polygon | NOT_STARTED |
| `deck_scatter` | scatter | NOT_STARTED |
| `deck_screengrid` | screen grid | NOT_STARTED |
| `deck_contour` | contour | NOT_STARTED |

## Role and control contract
all spatial modes and layers; geography/geometry, measures

full Map Studio in Section 8

## Original chart requirements
- `dhis2_map`: OU UID/geography, colour/size measure, period, optional layer — Verify legacy metric hydration and selected metric swap; no COUNT fallback unless explicit; boundary vintage/levels, custom legend set intervals, no-data colour, drill/filter, geometry join and period state.
- `ug_maps`: Uganda geography IDs, colour/size measure — Same classification contract; boundary pack vintage, name-vs-ID join, unknown regions, layer toggles, no-data and drill.
- `vital_maps`: geometry/lat-lon, layer type, colour/size/category — Shared custom legend set parity, CRS/coordinate validation, layer-specific fields, source attribution, performance and permissions.
- `deck_multi`: independent layer specs — Per-layer schema, permissions, source query, ordering, legend, interactions and failure isolation.
- `cartodiagram`: geometry, child chart roles, scale — Dedup geometry grain (prior fix documented), per-location child chart totals, legend consistency, zoom/overlap and accessible fallback.
- `country_map`: country-specific region key, value — Standard geographic IDs, boundary version, unknown joins, custom palette/classification, no-data semantics.
- `world_map`: country ID, colour, optional bubble size — ISO variants and ambiguous names, size vs colour independent, missing territories, attribution and legend.
- `mapbox`: lat/lon, optional size/colour/cluster — Coordinate validation, cluster aggregation, viewport persistence, access token handling and restricted basemap URL.
- `deck_arc`: source/destination positions, weight — Valid endpoint coordinates, directional styling, duplicate links, width scaling, tooltip and picking.
- `deck_geojson`: geometry, feature ID, colour/size — CRS/geometry validation, feature properties, safe URL, geometry simplification, classification and missing values.
- `deck_grid`: points, aggregation metric, cell size — Explicit spatial aggregation method, grid units, count vs sum, resolution and legend.
- `deck_hex`: points, aggregation metric, hex radius — Same as Grid; consistent resolution/zoom behavior and weighted aggregation.
- `deck_heatmap`: points, weight — Kernel radius/units, intensity normalization, weight validation, colour scale and legend.
- `deck_path`: ordered path geometry, colour/width — Path order, invalid geometry, line width/units, tooltip, timestamps and direction.
- `deck_polygon`: polygon geometry, feature metric — Geometry validation, holes, aggregation, extrusion units, colour and border controls.
- `deck_scatter`: points, radius, colour — Radius/area meaning, units, overlap/clustering, coordinate validation, picking.
- `deck_screengrid`: points, weight, pixel cell — Viewport-dependent aggregation disclosure, cell size and stable legend, performance.
- `deck_contour`: points/weight, thresholds — Contour thresholds and interpolation, aggregation mode, units, legend and sparse data handling.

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

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
