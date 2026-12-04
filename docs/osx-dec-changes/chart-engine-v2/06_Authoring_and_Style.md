# Authoring and style implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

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

### WP04 — authoring and visual encoding
- Implement Data/Layout/Analysis/Style/Interactions/Inspect, role drop zones, keyboard assignments, swap, orientation, facets, typed validation, meaningful empty states and data preview. One semantic source of truth with controlled updates; no raw/normalized split mutating both at render time.
- Implement normalized long form with explicit measure identities; use adapter-specific pivot only when proven necessary. Handle one or many measures, multiple dimensions, duplicate display labels, filters and missing cells. Preserve order. Distinguish render-only from query-changing changes using compiler dependency fingerprints.
- Implement chart switching and datasource remapping with reversible drafts and explicit warnings. Save/Save As integration initially test-only until runtime gates pass.
- Gate: complete authoring journey tests, no duplicate control, no unsupported role shown as valid, correct query/visual updates and no style-only query.

### WP09 — unified style and custom legend sets
- Implement stable style precedence: explicit chart/series overrides, documented dashboard policy, palette/legend definition, theme then renderer defaults. Persist per-measure and per-series IDs; reconcile legacy label-colour maps without losing authored colours. Apply actual option consumers for each chart, including non-ECharts. Validate scale, bounds, units, orientation, reference lines, labels/percent denominator, tooltip escaping, font/legend layout, density, responsive, light/dark and print.
- Fix CE-13–CE-16 and CE-20–CE-26, CE-30–CE-32, CE-34/35 in supported paths: categorical/linear/diverging/threshold distinction, stable version/fingerprint, stale cache expiry and session scoping, removal/reconciliation, bounded targeted refresh, atomic validated import and explicit collision/reactivation policy. Preserve custom legend API, UI and bundle compatibility; version migrations if needed.
- Gate: every option effect tested; save/reload/export verified; threshold-only updates and logout/session tests; no unrelated colour changes.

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

Read the full [UI requirements](06_UI_UX_REQUIREMENTS.md).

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
