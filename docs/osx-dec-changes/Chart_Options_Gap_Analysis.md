# Chart Options Control Surface Gap Analysis

**Status:** Current state audit of chart implementations vs. Excel/professional UX patterns  
**Scope:** 65+ registered viz_types, enhanced control panels, Selected-variables bridge  
**Recommendation:** 3-phase restructure to decouple data-selection from axis-assignment  

---

## 1. Current Chart Inventory

### Core Registered Viz Types
All registered plugins from `MainPreset.js:109–236` and their flagged families per `flagsByVizType.ts`:

| Viz Type | Plugin | Family | Flags |
|----------|--------|--------|-------|
| `echarts_timeseries_bar` | EchartsTimeseriesBar | Axis-Oriented (Bar) | isDualAxis, isMultiType, isLegendSetType, isColumnBased |
| `echarts_timeseries_line` | EchartsTimeseriesLine | Axis-Oriented (Line) | isDualAxis, isMultiType, isLegendSetType |
| `echarts_timeseries` | EchartsTimeseries | Axis-Oriented (Generic) | isDualAxis, isMultiType, isLegendSetType, isTwoCategoryChartType |
| `echarts_timeseries_smooth` | EchartsTimeseriesSmoothLine | Axis-Oriented (SmoothLine) | isDualAxis, isMultiType, isTwoCategoryChartType |
| `echarts_timeseries_step` | EchartsTimeseriesStep | Axis-Oriented (Step) | isDualAxis, isMultiType |
| `echarts_timeseries_scatter` | EchartsTimeseriesScatter | Axis-Oriented (Scatter) | isScatterType, isDualAxis |
| `echarts_area` | EchartsArea | Axis-Oriented (Area) | isDualAxis, isMultiType, isLegendSetType, isTwoCategoryChartType |
| `waterfall` | EchartsWaterfall | Axis-Oriented (Waterfall) | isColumnBased, isStacked |
| `mixed_timeseries` | EchartsMixedTimeseries | Axis-Oriented (Mixed) | isDualAxis, isMultiType, isMixedType |
| `heatmap_v2` | EchartsHeatmap | Axis-Oriented (Heatmap) | isTwoCategoryChartType |
| `histogram_v2` | EchartsHistogram | Distribution | isColumnBased |
| `box_plot` | EchartsBoxPlot | Distribution | isColumnBased |
| `pie` | EchartsPie | Part-of-Whole | isPartOfWhole |
| `funnel` | EchartsFunnel | Part-of-Whole | isPartOfWhole |
| `treemap_v2` | EchartsTreemap | Part-of-Whole | isPartOfWhole |
| `sunburst_v2` | EchartsSunburst | Part-of-Whole | isPartOfWhole |
| `sankey_v2` | EchartsSankey | Flow/Network | *(no flags)* |
| `graph_chart` | EchartsGraph | Flow/Network | *(no flags)* |
| `tree_chart` | EchartsTree | Flow/Network | *(no flags)* |
| `radar` | EchartsRadar | Radar/Polar | isRadar |
| `gauge_chart` | EchartsGauge | KPI | isSingleValue, isVertical, isLegendSetType |
| `big_number` | BigNumber | KPI | isSingleValue, isLegendSetType |
| `big_number_total` | BigNumberTotal | KPI | isSingleValue, isLegendSetType |
| `comparison_kpi` | ComparisonKPI (custom) | KPI | isSingleValue |
| `bullet` | BulletChart | KPI | isSingleValue |
| `marquee_kpi` | MarqueeChart (custom) | KPI/Presentational | isSingleValue, isPresentational |
| `summary` | SummaryChart (custom) | KPI/Presentational | isSingleValue, isPresentational |
| `slideshow` | SlideshowChart (custom) | Presentational | isPresentational |
| `table` | TableChart | Table | isPivotTable=false, isLegendSetType |
| `pivot_table_v2` | PivotTableChartV2 | Table | isPivotTable=true, isLegendSetType |
| `time_table` | TimeTableChart (custom) | Table | *(gated in dataSection but no flag defined)* |
| `dhis2_map` | DHIS2Map (custom) | Map | isMap |
| `ug_maps` | UGMaps (custom) | Map | isMap |
| `country_map` | CountryMap | Map | isMap |
| `world_map` | WorldMap | Map | isMap |
| `vital_maps` | VitalMaps | Map | *(no flags)* |
| `control_chart` | ControlChart (custom) | Statistical | *(no flags)* |
| `ranked_variance` | RankedVariance (custom) | Statistical | isColumnBased |
| `cohort_cascade` | CohortCascade (custom) | Statistical | isColumnBased, isStacked |
| `small_multiples` | SmallMultiples (custom) | Panel/Grid | isTwoCategoryChartType |
| `stock_status` | StockStatus (custom) | Operational | isSingleValue |
| `age_sex_pyramid` | AgeSexPyramid (custom) | Demographic | isColumnBased, isVertical |
| `violin_distribution` | ViolinDistribution (custom) | Distribution | *(no flags)* |
| *(Legacy NVD3)* | Bubble, Compare, TimePivot, etc. | Axis-Oriented | *(mixed legacies)* |
| *(Calendar, Chord, etc.)* | Various legacy plugins | Specialised | *(mixed legacies)* |

**Key observation:** 15+ custom DHIS2-specific viz types exist alongside 50+ Superset/ECharts generics. Each custom type has a hand-rolled `controlPanel.ts` with no shared structure.

---

## 2. Current Control Surface per Family

### Shared Enhancement Architecture

All plugins receive enhancements via three layers (from `applyGlobally.ts`, `optionsComposer.ts`):

1. **Global Advanced Section** (`withEnhancedControls.ts`): Per-metric formatters, per-metric colors, per-series axis + type override (if flags apply), reference lines, cumulative/regression, aggregation, completed-only, skip-rounding. Appended to every plugin's original config.

2. **Composed Tab Sections** (`optionsComposer.ts`, called per viz_type): Data | Axes | Legend | Series | Style | Limits | Outliers tabs, built conditionally based on flags.

3. **Data-Variables Tri-state** (`dataSection.ts:46–74`): SelectControl named `dhis2_use_variable_axis` with choices `['auto', 'on', 'off']`, visible only on axis-oriented types (bar, line, area, scatter, pie, sunburst, treemap, funnel, heatmap, box plot, histogram, waterfall, cohort cascade). Hidden on isSingleValue, isPivotTable, isMap, isPresentational, isMixedType.

### Shared Section Builders

| Section | Builder File | Applies To | Key Controls |
|---------|--------------|-----------|---|
| **Data** | `dataSection.ts` | !isSingleValue, !isPivotTable, !isMap, !isPresentational | Data Variables tri-state; Sort direction; Cumulative; Regression; Aggregation; Completed-only; Skip-rounding; (Pivot: hide empty, totals, sub-totals, dim labels) |
| **Axes** | `axesSection.ts` | !isPartOfWhole, !isSingleValue, !isPivotTable, !isOutlierType | Range axis title/min/max/steps/decimals; Log axis; Dual-axis enable; Target/base lines; Category axis title |
| **Legend** | `legendSection.ts` | isLegendSetType OR isSingleValue | Legend display strategy (by-data-item/fixed); display style (fill/text); responsive legend |
| **Series** | `seriesSection.ts` | !isSingleValue, !isOutlierType | Per-metric colors (reference); per-metric formatters (reference); [if isDualAxis] per-series axis (JSON); [if isMultiType] per-series type (JSON) |
| **Style** | `styleSection.ts` | All | Chart title; subtitle; title align; density; null display; color palette; font style; [if isColumnBased] no-space-between-columns; [if isPivotTable] display density, digit sep, fixed headers |
| **Limits** | `limitsSection.ts` | Conditionally | Outlier bound strategies, threshold bounds (depends on flags) |
| **Outliers** | `outliersSection.ts` | Specific statistical types | Outlier-specific analysis controls |

### Custom Control Panels (Hand-Rolled)

14+ DHIS2-specific and Superset charts define entirely custom `controlPanel.ts` with **no reference** to shared builders:

- **DHIS2Map** (`src/visualizations/DHIS2Map/controlPanel.ts`): boundary levels, legend set sync, shading mode.
- **UGMaps** (`src/visualizations/UGMaps/controlPanel.ts`): similar to DHIS2Map; legacy legend-set dropdown (now ghost).
- **Summary** (`src/visualizations/Summary/control.ts`): Variable Configuration (per-metric label/subtitle/formatting), Media/Image assets, Layout Mode (grid/horizontal/vertical) **buried in "Layout" tab, not Data-level tab**.
- **Marquee** (`src/visualizations/Marquee/controlPanel.ts`): marquee-specific slide config.
- **Slideshow** (`src/visualizations/Slideshow/controlPanel.ts`): slideshow-specific display timing.
- **TimeTable** (`src/visualizations/TimeTable/config/controlPanel/controlPanel.ts`): time-pivot-specific row/column layout.
- **CohortCascade** (`src/visualizations/CohortCascade/controlPanel.ts`): cascade stages (metrics), split dimension, orientation, bar gap, border radius.
- **ComparisonKPI** (`src/visualizations/ComparisonKPI/controlPanel.ts`): actual metric, target metric, comparison basis, variance mode.
- **RankedVariance** (`src/visualizations/RankedVariance/controlPanel.ts`): entity column, actual/target metrics, chart type (bar/dot/lollipop/diverging), comparison basis.
- **ControlChart** (`src/visualizations/ControlChart/controlPanel.ts`): x_axis (Time Dimension), single metric, threshold method, baseline periods.
- **SmallMultiples** (`src/visualizations/SmallMultiples/controlPanel.ts`): split preset (OU level, period, custom), column count, fill mode.
- **StockStatus** (`src/visualizations/StockStatus/controlPanel.ts`): commodity column, SOH/AMC metrics, groupby, incoming metric, MOS thresholds.
- **AgeSexPyramid** (`src/visualizations/AgeSexPyramid/controlPanel.ts`): male/female metrics, age dimension, groupby.
- **ViolinDistribution** (`src/visualizations/ViolinDistribution/controlPanel.ts`): dimension, metric, groupby.

**Gap:** No custom chart reads from `buildDataSection`, `buildAxesSection`, etc. Each reinvents Query / Customize tabs.

---

## 3. Data Variables Tri-State Audit

### Current Semantics

From `selectedVariables.ts:31–56`:

```typescript
// 'off' or false → never apply the bridge
// 'on' or true  → always apply (pivot metrics into rows)
// 'auto' or undefined → auto-trigger ONLY when:
//   - 2+ metrics selected AND
//   - x_axis NOT set (xAxisSet === false)
```

### Visibility & Correctness

| Chart Type | Visible? | Auto-Trigger When? | Known Issues |
|-----------|----------|-------------------|---|
| Bar, Line, Area, Smooth, Step | Yes | ✓ 2+ metrics, no x_axis | None documented |
| Scatter | Yes | ✓ 2+ metrics, no x_axis | None documented |
| Pie, Funnel, Sunburst, Treemap | Yes | ✓ 2+ metrics, no x_axis | None documented |
| Heatmap, Histogram, Box Plot | Yes | ✓ 2+ metrics, no x_axis | None documented |
| Waterfall | Yes | ✓ 2+ metrics, no x_axis | None documented |
| Cohort Cascade | Yes | ✓ 2+ metrics, no x_axis | None documented |
| Summary, Marquee KPI, Slideshow | No (isPresentational) | — | *(Layout-driven; tri-state irrelevant)* |
| Pivot Table | No (isPivotTable) | — | *(Has own row/col pivots)* |
| Maps | No (isMap) | — | *(Choropleth shading ≠ axis-mappable)* |
| KPI (Big Number, Gauge, Bullet) | No (isSingleValue) | — | *(Single-value semantics)* |
| Mixed Timeseries | No (isMixedType gate) | — | **BUG: Mixed never shows tri-state, so multi-metric mixed charts can't toggle it. Likely unintended.** |
| Radar | Visible (no isRadar gate in dataSection.ts) | ✓ 2+ metrics, no x_axis | *(Works but no isRadar exemption noted in comments)* |

### Undocumented Tri-State Shape Bugs

- **Period appearing as series when period set as x_axis:** Reported and acknowledged (see `selectedVariables.ts:37–42` comment). The bridge now checks `xAxisSet` to avoid hijacking explicit x_axis choices.
- **Mixed Timeseries gate (`!flags.isMixedType`):** Intentional (line 52 of `dataSection.ts`), but no comment explaining why. Per-series type override already lives in Series tab for mixed charts.

---

## 4. Gap vs. Excel-Style Explicit Axis Assignment

### Current State: Implicit / Tri-State

Authors cannot explicitly reassign which field becomes x-axis vs. series **after choosing metrics + dimensions**:

1. **Generic Axis-Oriented Plugins** (Bar, Line, etc.): Query section has `x_axis` control in Superset's core ECharts plugin config (from `@superset-ui/plugin-chart-echarts`). But:
   - `x_axis` is **static** at Query-tab level, not in a dedicated "Axes" section.
   - Toggling Data Variables tri-state **auto-reassigns** x_axis if auto-trigger fires (`preprocessForVariableAxis` patches `x_axis` to `VARIABLE_AXIS_COLUMN` when ON).
   - No UI lets you say "use Region as x-axis" or "split Region as series" after both metrics and Region are selected.

2. **Part-of-Whole (Pie, etc.)**: No x_axis. Data Variables route via `groupby` append (role `'slice'` in `selectedVariables.ts:138`). Again, no post-selection axis reassignment.

3. **Custom Charts** (Summary, CohortCascade, etc.): Hand-roll `groupby` and `metrics` assignments. E.g., CohortCascade has a "Cascade Stages" dropdown (the metrics) and "Split Dimension" (single groupby). No axis-assignment UI.

### What Excel Does

In Excel's Chart Designer (Chart Design → Select Data):
- Choose data series explicitly.
- Reassign individual series to x-axis vs. legend / stacked vs. floating.
- Pick "Categories" (x-axis labels) separately from data series.
- Live preview of shape.

### Implementation Gap

No plugin exposes an **Axes** tab with:
- Dropdown: "X-axis / Category field" → list of available columns
- Dropdown: "Series / Legend split" → list of available columns
- Dropdown: "Panel / Small-multiple split" → optional third dimension

Currently:
- x_axis is Superset's native Query-section control, not DHIS2-enhanced.
- Groupby (series split) is Query-section too.
- No co-occurrence logic (groupby + x_axis interaction).

**Result:** Authoring is "pick metrics, pick all dimensions as one groupby bucket, let Data Variables tri-state figure out the rest" — no fine-grained reassignment.

---

## 5. Top 10 Concrete Fixes/Features

### Priority 1 (High Impact, Low Risk)

**1. Move `x_axis` control into Axes section, label as "Category Axis" (Medium)**
- Current: Lives in ECharts plugin's Query section; un-editable post-query.
- Change: Extract x_axis from core control row, re-expose in `buildAxesSection` as first-class dropdown.
- Impact: Makes x-axis intention visible alongside range-axis config (title, min/max, log scale).
- Files: `src/dhis2/chartEnhancements/sections/axesSection.ts:40–52` (prepend x_axis control).
- Risk: ECharts plugins define x_axis in their native controlPanel; must override without duplicating.
- Workaround: Use `controlOverrides` or strip x_axis from Query section when composing.

**2. Rename Data Variables → "Categorical Dimension" with Metric vs. Dimension picker (Medium)**
- Current: Tri-state `dhis2_use_variable_axis` with label "Data Variables".
- Change: Replace tri-state with two dropdowns:
  1. "Category Axis source" → {Off, Auto, On}
  2. "Category field" → {metric names, available dimensions}
- Benefit: Explicit, discoverable; teaches users "metrics can be a dimension on the chart."
- Files: `src/dhis2/chartEnhancements/sections/dataSection.ts:54–74`.
- Risk: Adds UI density; must hide "Category field" dropdown when "Off" selected.

**3. Summary chart: Surface Layout Mode as first-class Data-tab control (Small)**
- Current: Layout Mode (grid/horizontal/vertical) is in "Layout" tab within Customize, not visible at edit time.
- Change: Move `layout_mode` to top of Summary's control panel, before "Variable Configuration."
- Impact: Users see layout choice at chart edit entry point, not buried.
- Files: `src/visualizations/Summary/control.ts:139–150`.
- Risk: None; Summary already has layout_mode control.

**4. Add explicit stack-by control to axis-oriented family (Medium)**
- Current: Stacking (yes/no/percent) is Superset's core echarts control, not in Data tab.
- Change: Promote `stack` to Axes section or Data section with label "Stacking" → {Off, Stacked, Stacked 100%}.
- Impact: Users see stacking grouped with other layout intentions (axes, legends).
- Files: `src/dhis2/chartEnhancements/sections/axesSection.ts` or `dataSection.ts`.
- Risk: Superset's core echarts plugins already have stack control; don't duplicate.

### Priority 2 (High Impact, Medium Risk)

**5. Build axis-reassignment UI for axis-oriented charts (Medium/High)**
- Current: No post-query axis reassignment.
- Change: In Axes section, add conditional block (if !isPartOfWhole && !isSingleValue):
  ```
  "X-axis / Category" → {Auto, Metric names, Dimension 1, Dimension 2, ...}
  "Series / Legend" → {Auto, Metric names, Dimension 1, Dimension 2, ...}
  "Panel / Small Multiple" → {None, Dimension 1, Dimension 2, ...}
  ```
- Benefit: Excel-like reassignment; unlocks small-multiples on existing charts.
- Files: `src/dhis2/chartEnhancements/sections/axesSection.ts` (new subsection).
- Risk: High refactor surface; must teach `transformProps` downstream to respect new assignments.
- Effort: ~40–60 hours (UI + ECharts pipeline changes).

**6. Unify custom chart control panels under shared builders (High)**
- Current: 14+ hand-rolled controlPanel.ts files; no reuse.
- Change: Refactor custom charts (Summary, CohortCascade, etc.) to call `buildDataSection`, `buildAxesSection`, etc. instead of hand-rolling.
- Benefit: Consistency; Data Variables tri-state works on every custom type.
- Files: All 14 custom controlPanel.ts files + their `transformProps` to consume ENHANCED_FORM_KEYS.
- Risk: High; custom charts have bespoke layouts (Cascade stages, StockStatus thresholds).
- Mitigation: Apply selectively (e.g., start with Cascade, StockStatus; skip layout-driven Summary).
- Effort: ~60–100 hours (audit + refactor + test).

### Priority 3 (Polish / Low Risk)

**7. Decouple Data-Variables tri-state from x_axis auto-reassignment (Small)**
- Current: Tri-state auto-triggers when 2+ metrics AND x_axis is NOT set (line 54, `selectedVariables.ts`).
- Change: Add a separate "Auto-trigger mode" checkbox in Data section (default: on).
- Benefit: Authors see the toggle explicitly; understand the auto behavior.
- Files: `src/dhis2/chartEnhancements/sections/dataSection.ts:54–74` (add checkbox below tri-state).
- Risk: Adds UI complexity.

**8. Hide Data Variables tri-state on mixed_timeseries, document rationale (Small)**
- Current: `isMixedType` gate exists (line 52, `dataSection.ts`) but no comment.
- Change: Add code comment explaining "mixed charts handle per-series type via Series tab; tri-state conflicts."
- Benefit: Clarity for future maintainers.
- Files: `src/dhis2/chartEnhancements/sections/dataSection.ts:52`.
- Risk: None.

**9. Build a Pivot Table "axes reassignment" UI (Medium)**
- Current: Pivot Table has row/col pivots but no way to reassign after query.
- Change: In Axes section for pivot tables, add UI to drag/drop row vs. column assignment.
- Benefit: Excel-like pivot manipulation.
- Files: `src/dhis2/chartEnhancements/sections/axesSection.ts` (new subsection for isPivotTable).
- Risk: Superset's PivotTable plugin owns row/col pivots; must override.
- Effort: ~30–40 hours.

**10. Create a shared "Chart Authoring Checklist" UI hint (Small)**
- Current: Authors land on Query tab with no guidance.
- Change: Add a collapsible "Authoring workflow" panel at top of control panel:
  ```
  1. Pick metrics (Indicators) ← you are here
  2. Pick dimensions (Disaggregate by)
  3. Pick chart type (Bar/Line/Pie/...)
  4. (Optional) Reassign axes (Axes tab)
  5. Customize look (Style tab)
  ```
- Benefit: Guides new users; makes axis-reassignment discovery inevitable.
- Files: New React component, integrated in `applyGlobally.ts` or `optionsComposer.ts`.
- Risk: Low.

---

## 6. Recommended Phased Rollout

### Phase 1: Foundation (3–4 weeks)
*Goals: Decouple data-selection from axis-assignment UX; make existing tri-state transparent.*

1. **Fix#2**: Rename Data Variables tri-state to "Categorical Dimension" dropdown (clear tri-state → auto/on/off).
2. **Fix#8**: Hide tri-state on mixed_timeseries; add comment.
3. **Fix#3**: Move Summary's Layout Mode to Query-level.
4. **Fix#10**: Add authoring checklist UI hint.
5. **Testing**: Verify all axis-oriented charts render Data section correctly.

**Deliverable:** Authors see Data Variables tri-state labeled as "Categorical Dimension" on 15 chart types; understand auto-trigger.

### Phase 2: Axis Reassignment (5–6 weeks)
*Goals: Implement Excel-style explicit axis reassignment; unify custom charts.*

1. **Fix#1**: Promote x_axis from Query to Axes section ("Category Axis").
2. **Fix#4**: Add "Stacking" dropdown to Data or Axes section.
3. **Fix#5**: Build axis-reassignment UI (x-axis / series / panel dropdowns).
4. **Fix#6**: Refactor CohortCascade + StockStatus control panels to use shared builders (selective).
5. **Testing**: Bar chart can reassign which metric / dimension drives x-axis; small-multiples work.

**Deliverable:** Authors can reassign axis after query; can toggle stacking; can enable small-multiples on 10+ chart types.

### Phase 3: Polish (2–3 weeks)
*Goals: Table reassignment; custom-chart unification complete; docs.*

1. **Fix#9**: Pivot Table axis reassignment UI.
2. **Fix#6** (completion): Refactor remaining 12 custom chart controlPanels.
3. **Fix#7**: Auto-trigger mode checkbox (optional).
4. **Documentation**: Update control-panel authoring guide; write Data → Axes → Style flow walkthrough.
5. **Testing**: All 65+ viz types render correctly; no regressions on legacy charts.

**Deliverable:** Complete Excel-like axis reassignment across all chart types; unified control-panel architecture.

---

## 7. Appendix: Specific Files to Touch

### Phase 1 Files
```
src/dhis2/chartEnhancements/sections/dataSection.ts
  - Lines 56–74: Rename dhis2_use_variable_axis → categorical_dimension_mode
  - Add conditional dropdown for dimension picker
  
src/dhis2/chartEnhancements/sections/dataSection.ts
  - Line 52: Add comment re: isMixedType gate
  
src/visualizations/Summary/control.ts
  - Lines 139–150: Move layout_mode to Query section or first item in Customize
  
src/dhis2/chartEnhancements/index.ts or applyGlobally.ts
  - New React component: ChartAuthoringChecklist (render at top of control panel)
```

### Phase 2 Files
```
src/dhis2/chartEnhancements/sections/axesSection.ts
  - Lines 40–52: Add x_axis dropdown re-expose as "Category Axis"
  - Lines 102–117: Add "Stacking" dropdown (if isColumnBased)
  - New subsection: Axis reassignment UI (category, series, panel)
  
src/dhis2/chartEnhancements/withEnhancedControls.ts
  - Modify logic to skip x_axis from core plugin if rewritten by Axes section
  
src/visualizations/CohortCascade/controlPanel.ts
  - Refactor Query section to use `buildDataSection`
  - Import and compose shared sections
  
src/visualizations/StockStatus/controlPanel.ts
  - Similar refactor
  
src/dhis2/chartCapability/selectedVariables.ts
  - Augment preprocessForVariableAxis to read new axis-reassignment form keys
```

### Phase 3 Files
```
src/dhis2/chartEnhancements/sections/axesSection.ts
  - Add subsection for isPivotTable (row/col reassignment UI)
  
src/visualizations/[12 remaining custom charts]/controlPanel.ts
  - Systematic refactor to use builders
  
docs/CHART_AUTHORING_GUIDE.md (new)
  - Walk through Data → Axes → Style flow
```

---

## Summary

**Current state:** 65+ viz types use a mix of hand-rolled (14 custom) and shared-enhanced (50+ generic) control panels. The Data Variables tri-state elegantly solves "metrics-as-axis" for multi-metric charts but conflates data-selection (Which fields?) with axis-assignment (What role does each field play?). No post-query axis-reassignment UI exists.

**Gap vs. Excel:** Excel's Chart Design lets authors reassign fields to x-axis / legend / panel after query. This codebase forces the choice during query time implicitly through tri-state magic.

**Recommendation:** 3-phase rollout (12–13 weeks total) to surface axis-reassignment as explicit Axes-tab UI, unify custom chart architectures, and make data-axis mapping discoverable. Phase 1 adds clarity ($); Phase 2 unlocks Excel-like flexibility ($$); Phase 3 completes the unification ($$$).

