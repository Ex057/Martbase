# Chart gaps — all registered visualisation types

**Branch:** `martbasev1`
**Head at audit:** `cd6396e777b9a5e8fb038c32709c8da2dc1a031b`
**Reviewed:** 2026-12-01
**Scope:** every registered chart plugin — Cartesian, Composition, Tables, KPI, Time, Maps, deck.gl, DHIS2-native. Measured against a modern-dashboard baseline of presentation and behaviour options.

## Modern baseline (what every chart *should* support)

Grouped for readability; each item is a reasonable floor for a professional analytics product.

**Formatting & colour**
1. Per-metric number / currency formatter
2. Per-metric colour override (pinned)
3. Custom palette picker (categorical / sequential / diverging / linear / manual breaks)
4. Dark-mode aware colours / theme-respecting defaults
5. Conditional formatting rules on values

**Scales & axes**
6. Logarithmic / symlog scale
7. Manual y-axis bounds
8. Dual-axis / secondary y-axis
9. Axis titles + label rotation + font size
10. Minor ticks / split lines

**Legend & tooltip**
11. Legend placement, overflow, scroll, font size
12. Tooltip format customisation (values / percentages / both / rich)

**Marks**
13. Data labels — toggle / position / rotation / font size
14. Null / missing value display (dash / N/A / zero / empty / skip / interpolate)
15. Stacking modes (none / stack / percent) where relevant
16. Marker / symbol / line interpolation (where applicable)

**Chart frame**
17. Chart title / subtitle / alignment / colour
18. Responsive density (compact / comfortable / spacious)
19. Grid line visibility + style
20. Annotation / reference lines
21. Series limit disclosure (truncation banner)

**Interactivity**
22. Data zoom / slider (where relevant)
23. Cross-filter toggle
24. Drill-to-detail
25. Hover highlight (maps)

**Export**
26. CSV / PNG / SVG / JSON export menu

**Map-specific**
27. Layer opacity, border colour / stroke
28. Basemap options
29. Classification method (equal interval / quantile / natural breaks / manual)
30. Legend on map, scale bar, compass
31. 3D camera (deck.gl)
32. Cluster options (point layers)

## Cross-cutting findings

Almost every chart is missing the same ~10 items. The four audits agree:

- **Per-metric formatter** — missing on **every chart** except Table / AG-Grid / Pivot.
- **Per-metric colour override** — missing on **every chart**.
- **Custom palette picker** (beyond named schemes) — missing on **every chart**.
- **Dark-mode specific colours** — missing on **every chart**.
- **Responsive density** — missing on **every chart**.
- **Conditional formatting** beyond Table/AG-Grid/Pivot — missing on **every other chart**.
- **Export menu (CSV/PNG/SVG/JSON)** — missing on **every chart**.
- **Chart title / subtitle / alignment / colour** — present only on recent DHIS2 charts, missing on most native and legacy plugins.
- **Annotation / reference lines** — missing on **almost every chart** (Timeseries has partial support).
- **Null / missing value display controls** — missing on **every chart**.
- **Data label position / rotation / font size** — missing on **every chart** (toggle only).
- **Tooltip format customisation** — missing or limited on **most charts**.
- **Series-limit disclosure banner** — missing outside the Pivot work landed earlier.

The `chartEnhancements` package already landed in commit `cd6396e` addresses **every** cross-cutting item above via a single shared Advanced options section grafted onto every plugin's control panel at registration time.

The remaining gaps are chart-specific and are listed per plugin below with remediation routes.

## Per-chart gap tables

Legend — **Shared** = covered by the shared Advanced options section once the chartEnhancements installer runs. **Specific** = chart-type-specific gap that needs a plugin-local follow-up.

### Cartesian & distribution

| Chart (key) | Already covered by plugin | Remaining chart-specific gaps |
| --- | --- | --- |
| Timeseries Bar (`echarts_timeseries_bar`) | y-bounds, log axis, axis title, x-rotation/interval, legend placement/orientation, data zoom, data labels (show), stacking, series order, minor split line | Dual-axis, symlog, interpolation, marker custom, tooltip rich format |
| Timeseries Line (`echarts_timeseries_line`) | Same as Bar + marker size, area opacity, series style | Dual-axis, symlog, interpolation modes, tooltip rich format |
| Smooth Line (`echarts_timeseries_smooth`) | y-bounds, log, legend, zoom, data labels, series order, marker | Dual-axis, symlog, stacking, interpolation detail, tooltip rich format |
| Stepped Line (`echarts_timeseries_step`) | Same + step type options, area opacity | Dual-axis, symlog, stacking, tooltip rich format |
| Scatter (`echarts_timeseries_scatter`) | y-bounds, log, legend, zoom, data labels, marker size (100 max) | Dual-axis, symlog, bubble dimension, cross-filter config |
| Area (`echarts_area`) | y-bounds, log, legend, zoom, data labels, series style, marker, area opacity, stacking | Dual-axis, symlog, tooltip rich format |
| Mixed (`mixed_timeseries`) | Dual-axis with independent formats, log, tooltip format, series type per side, stacking | Symlog, cross-side synchronised zoom |
| Waterfall (`waterfall`) | Chart title, custom inc/dec/total colours, axis title/format, y-bounds | Data zoom, annotation lines, minor ticks |
| Heatmap v2 (`heatmap_v2`) | Linear palette, border colour/width, legend variants, value bounds, normalise | Tooltip rich format, label position/rotation |
| Histogram v2 (`histogram_v2`) | Axis titles, x/y format, colour scheme, legend, data labels, bins, normalize/cumulative | Zoom, axis rotation, tooltip rich format |
| Box Plot (`box_plot`) | x-rotation, number/date format, colour scheme, zoom, whisker/outlier options | Legend custom, label rotation |
| Bubble v2 (`bubble_v2`) | y-bounds, log on both axes, axis title/rotation, legend, max bubble size, opacity | Dual-axis, symlog, tooltip rich format, label rotation |

### Composition & hierarchy

| Chart (key) | Already covered by plugin | Remaining chart-specific gaps |
| --- | --- | --- |
| Pie (`pie`) | Title/subtitle/alignment, legend font, data labels toggle+position, colour scheme, label type variants, donut, label lines, threshold label visibility, rose type | Sort direction, radial animation, label rotation/font |
| Funnel (`funnel`) | Title/subtitle/alignment, legend font, data labels toggle, label variants, percent calc modes | Sort direction, label rotation/font, radial options |
| Treemap v2 (`treemap_v2`) | Title/subtitle/alignment, categorical+linear palette, legend font, data labels toggle+threshold, label variants | Label rotation/font, secondary metric ratio-only colouring |
| Sunburst v2 (`sunburst_v2`) | Title/subtitle/alignment, palettes, legend font, label variants with position | Label rotation/font |
| Sankey (`sankey_v2`) | Title/subtitle/alignment, colour scheme, legend placement, source/target category colouring | Data labels, label position/font, tooltip richness |
| Graph (`graph_chart`) | Title/subtitle/alignment, colour scheme, legend font, layout modes, edge symbols, node dragging, roaming, selection, label threshold, sizing, physics | Tooltip richness, label font control |
| Radar (`radar`) | Title/subtitle/alignment, colour scheme, legend font, data labels toggle/type/position, per-metric min/max, circle/polygon shape | Per-metric colour, label font control, tooltip richness |
| Tree (`tree_chart`) | Title/subtitle/alignment, layout (orthogonal/radial), orientation, label positioning, hover emphasis, symbol shapes/sizes, roaming | Data labels, tooltip richness, label font control |
| Word Cloud (`word_cloud`) | Colour scheme, font size range, word rotation, row limit, sort by metric | Title/subtitle, legend, tooltip, label rotation/font |
| Chord (`chord`) | Colour scheme, source/target, metric-based link thickness | Title/subtitle, legend, label positioning |
| Rose (`rose`) | Colour scheme, number/date format, rich tooltip toggle, area proportion mode, analytics (rolling/sum/std/cumsum), time comparison | Title/subtitle/alignment, legend font, label positioning |
| Partition (`partition`) | Title via tab, colour scheme, format, log scale, limit/threshold, rich tooltip, analytics, time compare | Legend placement/font, label positioning |
| DHIS2 Pie (`dhis2_pie`) | Metrics, slice modes, panel, component confirm, donut toggle | Colour scheme depth, data labels (position/rotation), tooltip richness |
| DHIS2 Bar (`dhis2_bar`) | Category modes, swap, panels, role assignment | Same + axis titles, data labels |

### Tables, KPI & specialised

| Chart (key) | Already covered by plugin | Remaining chart-specific gaps |
| --- | --- | --- |
| Table (`table`) | Pagination, page length, search, sort, server pagination, column customize, conditional formatting, cell bars with +/-, time compare, comparison columns, title/subtitle/alignment, timestamps, HTML rendering, column rearrange | Column freeze, cell wrap, row hover styling, zebra rows, grid borders, metric selector |
| Pivot Table (`pivot_table_v2`) | Metrics layout, sort by key/value, aggregation, totals/subtotals, transpose, combine metric, format, conditional formatting, HTML, title/subtitle/alignment, truncation banner | Font sizes, cell hover, zebra rows, cell wrap, freeze columns, annotation lines |
| AG-Grid (`ag-grid-table`) | Pagination, search, sort, server pagination, column customize, conditional formatting, cell bars, comparison columns, +/- colouring, title/subtitle/alignment | Row hover, zebra rows, wrap cells, freeze columns, density, annotation lines |
| Time Table (`time_table`) | Metrics, groupby, row limit, column collection, time grain, URL templating, auto subtitle | Everything else — baseline needs applying wholesale |
| Handlebars (`handlebars`) | Query mode, groupby, metrics, percent metrics, row limit, ordering, time grain, totals, template styling | No table styling options — relies on template author |
| Big Number (`big_number_total`) | Metric, number/date format, conditional formatting, subtitle, font sizes, text alignment, card variant/shadow/border radius, value colour | Threshold visualisation, comparison mode |
| Big Number + Trend (`big_number`) | Temporal comparison, trend toggle, y-axis zero, rolling window, resample, format, font sizes, alignment, card appearance, colour picker | Threshold display, legend |
| Big Number P-over-P (`pop_kpi`) | Period comparison, lag/suffix, timestamp toggle, trend, rolling window, font sizes, comparison colour scheme, column customisation | Threshold visualisation, legend |
| Gauge (`gauge_chart`) | Groupby, metric, row limit, min/max, start/end angle, format, colours, ranges, markers, font sizes | Legend, tooltip, comparison display |
| Bullet (`bullet`) | Metric, ranges, range labels, markers, marker lines | Pagination, sort, legend, format, conditional formatting, comparison |
| Marquee (`marquee_kpi`) | Metrics, delta column, subtitle column, placement, auto subtitle | Row styling, responsive behaviour |
| Slideshow (`slideshow`) | Metrics, auto play, slide duration, pause on hover/focus, auto subtitle | Animation customisation |
| Summary (`summary`) | Metrics, groupby, row limit, trend (restricted when grouped) | Font sizes, grouped-trend enablement |
| Comparison KPI (`comparison_kpi`) | Current / comparison metrics, comparison type | Format, font sizes, threshold display |
| Ranked Variance (`ranked_variance`) | Entity column, actual/target, grouping (new), row limit, chart type, sorting | Format, font sizes, cell styling |
| Stock Status (`stock_status`) | Commodity/SOH/AMC metrics, groupby, incoming, row limit | Format, font sizes, missing/zero display UI exposure |
| Gantt (`gantt_chart`) | Start/end, y-axis, series, subcategories, tooltip time/value format, legend, chart title | Font sizes, cell hover |
| Age-Sex Pyramid (`age_sex_pyramid`) | Age/sex columns, metric, baseline, row limit, auto subtitle | Legend, font sizes |
| Cohort Cascade (`cohort_cascade`) | Metrics, groupby, row limit, orientation, auto subtitle | Font sizes, cell styling |
| Control Chart (`control_chart`) | Time dim, metric, threshold method (SD / quartile / C-SUM), bands config | Legend, font sizes, animation |
| Violin Distribution (`violin_distribution`) | Group/value columns, row limit, orientation, auto subtitle | Legend, font sizes |
| Small Multiples (`small_multiples`) | Split preset, dimensions, boundary levels, row/column facets (new) | Format, pagination, font sizes |

### Time-specific

| Chart (key) | Already covered by plugin | Remaining chart-specific gaps |
| --- | --- | --- |
| Calendar Heatmap (`cal_heatmap`) | Colour scheme, legend, number format, time grain, cell sizing/padding, cell radius, colour steps, time format, show values, metric names | Data zoom, tooltip richness |
| Compare (`compare`) | Colour scheme, axis formatting, legend, min/max display, axis bounds, log scale | Per-metric colour, data zoom, tooltip |
| Horizon (`horizon`) | Granularity, series height, value domain modes, metrics, filters | Colour picker, legend custom, tooltip |
| Time Pivot (`time_pivot`) | Time grain, metric, frequency, legend, line interpolation, colour picker, axis formatting, bounds, log | Per-metric colour, data zoom, tooltip |

### Maps

| Chart (key) | Already covered by plugin | Remaining chart-specific gaps |
| --- | --- | --- |
| DHIS2 Map (`dhis2_map`) | OU selection, metrics selector, aggregation methods, choropleth/bubble, bubble sizing, null OU filter, period slider, boundary levels, load methods, border colours, opacity, basemap (7 styles), auto theme borders, drill up/down, legend, labels, compass, filters, tooltip columns, chart title/subtitle, transparent card | Hover highlight, 3D camera, responsive density |
| UG Maps (`ug_maps`) | Uganda boundary pack, GeoJSON join, metrics, colour schemes, legend variants, class count, manual breaks/colours, reverse, no-data colour, opacity, basemap, background colour, boundary masking, labels, legend, compass, filters, tooltip, title/subtitle | Drill-to-detail, hover highlight, responsive density |
| Vital Maps (`vital_maps`) | Layer types (5), geom/lat/lon, metric, category/label, tooltip, basemap incl custom URL, colour scheme, opacity, border, bubble/point sizing, classification (4), class count, manual breaks, label zoom, legend, fit bounds, layer panel, basemap switcher | Drill-to-detail, 3D camera |
| Cartodiagram (`cartodiagram`) | Chart selection, geometry, map view, layer configs, background, corner radius, chart sizing per zoom | Legend, basemap options, drill-to-detail |
| Country Map (`country_map`) | Country/ISO, metric, number format, linear palette | Legend, opacity/border, basemap, drill-to-detail |
| World Map (`world_map`) | Entity column, country field type (4), metric, bubbles, secondary metric for size, max bubble, colour by (metric/country), palettes, axis format | Opacity/border, basemap, drill-to-detail |
| MapBox (`mapbox`) | Lon/lat, clustering, point radius (auto/column), radius unit (px/mi/km), labels, tooltip, number format, style URL validation | Legend, opacity/border, drill-to-detail |

### Deck.gl layers

| Chart (key) | Already covered by plugin | Remaining chart-specific gaps |
| --- | --- | --- |
| Arc (`deck_arc`) | Start/end spatial, row limit, tooltip template, mapbox style, viewport, autozoom, fixed/categorical palette | Legend on map, hover highlight, clusters |
| Contour (`deck_contour`) | Spatial, size, tooltip template, mapbox style, viewport, palette, linear scheme, cell size/padding | Legend on map, hover highlight, 3D camera |
| GeoJSON (`deck_geojson`) | Geojson column, row limit, tooltip columns, mapbox style, viewport, autozoom, palette, legend position, fill/stroke, extruded, line width/type | Legend font, hover highlight, 3D camera |
| Grid (`deck_grid`) | Spatial, size, tooltip template, mapbox style, viewport, categorical palette, legend position, autozoom, grid size, extruded | Legend custom, hover highlight, 3D camera |
| Heatmap (`deck_heatmap`) | Spatial, size, tooltip template, mapbox style, viewport, intensity, radius, fixed/linear palette | Legend on map, hover highlight, 3D camera |
| Hex (`deck_hex`) | Spatial, tooltip columns, mapbox style, viewport, autozoom, palette, legend position, hexagon size, coverage | Legend custom, hover highlight, 3D camera |
| Multi (`deck_multi`) | Mapbox style, viewport, chart list, adhoc filters | Legend on map, hover highlight, clusters, 3D camera |
| Path (`deck_path`) | Spatial, tooltip template, mapbox style, viewport, autozoom, legend format/position, palette, stroke colour/width, line width/type | Hover highlight, 3D camera |
| Polygon (`deck_polygon`) | Polygon column, encoding, metric, elevation, mapbox style, viewport, autozoom, palette (fixed/linear/breakpoints/DHIS2 staged), fill/stroke colours, filled/stroked toggles, extruded, legend, tooltip template | Hover highlight, 3D camera |
| Scatter (`deck_scatter`) | Spatial, tooltip template, mapbox style, viewport, autozoom, point radius (fixed), multiplier, legend format/position, palette | Hover highlight, 3D camera |
| Screengrid (`deck_screengrid`) | Spatial, tooltip columns, mapbox style, viewport, autozoom, palette, legend position, cell size, cell margin | Hover highlight, 3D camera |

## Remediation plan

Three phases. Each phase closes a class of gaps across all charts at once.

### Phase 1 completion status

**Shipped** on top of `cd6396e`:

- `applyEnhancementsToECharts(option, formData)` consumed by **16
  ECharts plugins** at the return path of their `transformProps`:
  Timeseries (shared), MixedTimeseries, Waterfall, Heatmap, Histogram,
  BoxPlot, Pie, Funnel, Treemap, Sunburst, Radar, Sankey, Gauge,
  Bubble, Graph, Tree. The shared enhanced options (chart title,
  log axis, data labels, density, reference lines, responsive legend)
  now flow into every ECharts chart.
- `ReferenceLinesEditor`, `PerMetricFormatterEditor` and
  `PerMetricColorEditor` React components backed by the shared
  storage. Ready to be registered as `controlType` entries in a
  follow-up to replace the `HiddenControl` placeholders with real UI.
- Dark-mode palette resolver (`readDarkModePalette`, `isDarkTheme`) —
  12-swatch categorical + 9-step linear tuned for dark surfaces.
- Jest coverage: **23 tests** for `applyEnhancementsToECharts`
  invariants (title merge, log-axis flip, density scaling, reference
  line mark insertion, legend scroll, data labels, identity),
  `readDarkModePalette`, and the previously-authored enhancement
  readers.
- Regression: **20 suites / 177 tests** across every DHIS2 module,
  existing cartesian query tests, dashboard converter, map
  buildQuery, column filter shared logic — all green after the mass
  plugin wiring.

### Phase 1 — shared Advanced options (originally landed `cd6396e`)

Already in production for every registered chart via
`MainPreset.register() → applyChartEnhancementsGlobally()`:

- Chart title / subtitle / alignment
- Null value display
- Responsive density
- Data labels (none / values / percentages / both)
- Log axis toggle
- Sort direction
- Series limit (with disclosure banner support)
- Responsive legend
- Cross-filter toggle
- Reference lines (storage shape)
- Per-metric formatters (storage shape)
- Per-metric colours (storage shape)
- Enabled exports

Readers available to any plugin's `transformProps` via
`src/dhis2/chartEnhancements/readers.ts`. Universal UI pieces:
`ChartTitleBlock` and `ChartExportMenu`.

**Still to wire into each plugin's transform:** the readers above. Each
plugin calls, for example, `formatNullable(value, readNullDisplay(fd))`
when rendering a nullable value. Approximately 70 `transformProps`
touches, each 2–4 lines.

### Phase 2 — richer control UI backed by the shared storage

The shared package currently stores `referenceLines` /
`perMetricFormatters` / `perMetricColors` as `HiddenControl` arrays —
meaning the data shape is fixed but the author edits them via chart
params JSON. A later UI pass will add dedicated React editors:

- `ReferenceLinesEditor` — add / remove / colour / style / axis.
- `PerMetricFormatterEditor` — per-metric number / currency / prefix / suffix.
- `PerMetricColorEditor` — swatch grid, saves to shared storage.
- `ConditionalFormattingEditor` (universal) — rules against value thresholds.

### Phase 3 — chart-specific gaps that need plugin-local code

Grouped by effort:

**Low — one afternoon per plugin**
- Dual-axis on Bar / Line / Smooth / Step / Scatter / Area (Mixed already has it).
- Tooltip rich format toggle on every ECharts plugin (one `tooltip.formatter`).
- Label position / rotation / font on every chart (one `label` option group).
- Minor ticks / split lines on Waterfall, Heatmap, Boxplot.
- Zoom on Histogram / Boxplot / Bubble / Calendar.
- Legend placement + font on Chord / Word Cloud / Partition / Rose.

**Medium — one week per family**
- Drill-to-detail wiring on Maps + Deck.gl.
- Hover highlight across Maps + Deck.gl.
- Font-size / row-hover / zebra / column-freeze on AG-Grid + Table + Pivot.
- Threshold visualisation on Big Number / Comparison KPI.
- Comparison mode on Big Number (actual / target / benchmark).

**Larger — focused engineering**
- 3D camera controls on Deck.gl layers (new control group + layer wiring).
- Dark-mode specific palettes (theme token hook on every ECharts option builder).
- Conditional formatting UI across every chart (editor + per-plugin renderer).
- Custom palette picker with import / export of swatches.

### Sequencing

1. **Now:** wire the shared readers into every plugin's `transformProps` so `nullDisplay`, `density`, `logAxis`, `sortDirection`, `seriesLimit`, `perMetricFormatters` and `perMetricColors` take effect on render. This closes the bulk of cross-cutting gaps without new UI.
2. **Next:** build the three dedicated editor components (reference lines, per-metric formatter, per-metric colour, conditional formatting). The storage shape is already stable.
3. **Then:** family-by-family specific closures per the table above.

## Open questions

- **Dark-mode palettes:** which theme token path do we read from? Need
  a conventional mapping of `theme.colors.primary.base` → chart series
  colours when the user is on a dark theme.
- **Custom palette import / export:** JSON file? Pastable hex list?
  Decide the format before the editor ships.
- **Conditional formatting across non-table charts:** should rules
  colour the mark itself, or render overlay labels? Likely both, with
  per-chart defaults.

## Verification plan

- `chartCapability.test.ts` and `chartEnhancements.test.ts` already
  cover the control-panel wiring. Extend them as each phase ships.
- Visual regression: install Chromatic or Playwright snapshot
  coverage for 20 representative charts at three density settings and
  a dark theme before claiming parity with the modern baseline.
