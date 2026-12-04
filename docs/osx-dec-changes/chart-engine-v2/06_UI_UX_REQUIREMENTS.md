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
