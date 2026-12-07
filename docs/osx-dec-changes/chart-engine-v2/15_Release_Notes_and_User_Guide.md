# Release notes and user guide (planned)

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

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

## Release record
Not released. Document actual enabled variants, flags, limitations, migration instructions and tested behavior before publication. Legacy remains default.
