# Unified Map Engine

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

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

### WP08 — unified Map family and spatial layer strategies
- Implement the single Map family from Section 1A.3, mapping DHIS2 Map, UG Maps, Vital Maps, Cartodiagram, Country Map, World Map, MapBox and all 11 deck.gl registrations to geography presets, layer kinds and provider strategies. Build the common layer editor and shared viewport; certify all legacy presets plus mixed-layer compositions. Define layer-specific geometry, source joins, coordinate reference systems, classification, colour/size/weight, bounds, layer ordering, tooltips and selection events. Preserve legacy map metric hydration and active selection by stable IDs.
- Reject invalid geometry, expose unmatched/duplicate join counts, preserve boundary/hierarchy revision, apply privacy/permission policy to spatial detail. No implicit COUNT fallback. Test custom legend exact boundaries, null/out-of-range, map metric switch, period playback, layer scopes, attribution, safe URL/token handling, resource cleanup and GPU fallback diagnostics.
- Gate: each geospatial registration independently verified with synthetic points/polygons/flows, classification oracles, source authorization and dashboard interactions; no global rendering crash on failed layer.
