# Chart Authoring Guide — Data → Axes → Style

Companion to the [Chart Options Gap Analysis](./Chart_Options_Gap_Analysis.md) and its three implementation phases. This guide documents the **author-facing** result of the Phase 1–3 restructure: how to use the DHIS2-enhanced chart options, what belongs where, and what the system does on your behalf.

Written for chart authors (not plugin maintainers). If you're editing `controlPanel.ts`, see the [Panel Unification Audit](./Fix_6_Custom_Panel_Unification_Audit.md) instead.

---

## 1. The Excel-style mental model

Every chart edit follows the same three-step flow, mirroring Excel's PivotChart experience:

| Step | Tab        | Question                                   | Example controls                                                |
| ---- | ---------- | ------------------------------------------ | --------------------------------------------------------------- |
| 1    | **Data**   | *Which fields does this chart care about?* | Metrics, dimensions, filters, time grain                        |
| 2    | **Data** (upper) | *Which field plays which chart role?* | Category Axis, Series / Legend, Panel / Small Multiples          |
| 3    | **Customize** | *How should it look?*                   | Colors, legend style, axis range, stacking, font size            |

Phase 1 renamed several controls and surfaced the implicit heuristics. Phase 2 split field-selection (Step 1) from field-to-role assignment (Step 2). Phase 3 explained the remaining auto-behaviour.

If you're ever unsure which tab a control belongs on, apply the test: **does this change *what data is drawn* (Data) or *how it looks* (Customize)?**

---

## 2. Walkthrough — authoring a bar chart from scratch

Assume you have a dataset with `period`, `region`, `facility_level`, and two metrics `tests_performed` and `tests_positive`. You want a bar chart showing both metrics per period, split by region, with one small-multiples panel per facility level.

### Step 1 — Pick the data (Data tab, Query section)

- **Metrics**: `tests_performed`, `tests_positive`
- **Dimensions / Group By**: `region`, `facility_level`
- **Filters**: any adhoc filters you need
- **Row limit**: leave default

You've now told the backend *what to fetch*. Role assignment comes next.

### Step 2 — Assign roles (Data tab, Category Axis section)

The **Category Axis** section sits directly under the chart-type picker, above Query. It contains three dropdowns:

| Control                     | What it does                                                                                     | Default            |
| --------------------------- | ------------------------------------------------------------------------------------------------ | ------------------ |
| **Category Axis**           | The field whose values become the X-axis categories.                                             | Whatever you set   |
| **Series / Legend**         | What splits the series / drives the legend.                                                      | `Auto`             |
| **Panel / Small Multiples** | The field (if any) that splits the chart into one facet per distinct value.                      | `None`             |

For our walkthrough:
- Category Axis → `period`
- Series / Legend → `region`
- Panel / Small Multiples → `facility_level`

The chart will fetch rows grouped by `facility_level × region × period`, then render one panel per facility level, each with regions as series and periods along the X axis.

#### Series dropdown — `Auto`, `Metric names`, or a column

| Choice               | Behaviour                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------ |
| `Auto`               | Follow the plugin's default. For most charts this means "use `groupby` as the series split."                |
| `Metric names`       | Turn each selected metric into its own series/legend entry. Equivalent to Data Variables = **On**.           |
| *(a column name)*    | Use that column as the series split. Suppresses the 2-metric auto-trigger heuristic.                         |

Dimension options are sourced live from your `groupby` + `columns` + `x_axis` picks — the dropdown excludes whichever column is already assigned to the sibling Panel role so Category / Series / Panel always carry three distinct values.

#### Panel dropdown — `None` or a column

Picking a column adds it to the backend `groupby` (so the data carries it) and the facet renderer splits the chart into one copy per distinct value.

> **Known limitation.** Cartesian plugins that set `x_axis` receive pre-pivoted rows where the panel column is baked into compound column keys like `"metric, dimvalue"`. The facet renderer detects that shape and passes through (no regression — but your Panel pick is visibly silent on those charts). Long-format families (pie, funnel, treemap, sunburst, non-x_axis bar) facet correctly. A follow-up PR will decode compound columns for the cartesian case.

### Step 3 — Style (Customize tab)

Everything cosmetic lives on Customize:

- **Title & Subtitle** — chart title, subtitle, colours, alignment.
- **Chart Orientation** — vertical / horizontal bars.
- **Axes** — range axis title/min/max/steps/decimals, log axis, target & base lines, **Stacking** (None / Stacked / Stacked 100%).
- **Legend** — display strategy and style.
- **Series** — per-series axis assignment, per-series chart-type override.
- **Style** — colour palette, font style, display density, font size, digit separator.
- **Limit values** — row / column limits.

The Axes section now owns **Stacking** (Phase 2 Fix #4) — previously hidden inside each plugin's bespoke Chart Options.

---

## 3. The Data Variables tri-state and its Auto-trigger checkbox

The **Data Variables** dropdown (Data tab) controls whether your metrics' *names* become the chart's category axis.

| Choice  | Meaning                                                                                                              |
| ------- | -------------------------------------------------------------------------------------------------------------------- |
| `Auto`  | Activate when 2+ metrics are selected AND no `x_axis` is set — the Phase 3 **Auto-trigger** checkbox controls this. |
| `On`    | Always use metric names as the category axis. Equivalent to Series / Legend = `Metric names`.                        |
| `Off`   | Never use metric names — metrics stay as series.                                                                    |

Beneath the dropdown — visible only when you choose `Auto` — is the **Auto-trigger on 2+ metrics** checkbox (Phase 3 Fix #7). Unchecking it suppresses the 2-metric heuristic without flipping the tri-state to Off (which would also block the explicit On path from running). Saved charts without the checkbox value preserve the pre-Phase-3 behaviour.

### Interaction with the Series / Legend role

The two controls are intentionally equivalent on the "Metric names" axis:

- Picking **Series / Legend = `Metric names`** is a shortcut for **Data Variables = On**.
- Picking **Series / Legend = `<a column>`** suppresses the Data Variables auto-trigger so the author's explicit column pick wins over the 2-metric heuristic.

Pick whichever reads more naturally for your chart. Both write into the same underlying reshape.

---

## 4. Chart families that work differently

Phase 1 surfaced several gates that hide controls when they'd be nonsensical:

| Family                                          | What's hidden               | Why                                                                                      |
| ----------------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------- |
| Big Number, Gauge, Bullet, Summary, Marquee KPI | Data Variables tri-state    | `isSingleValue` — no category axis to reassign.                                          |
| Pivot Table                                     | Data Variables tri-state    | Has its own row/column pivots (Fix #9 adds reassignment UI in a later PR).               |
| Outlier Analysis                                | Data Variables tri-state    | `isOutlierType` — the outlier UI owns the layout.                                        |
| Maps (choropleth, vector)                       | Data Variables tri-state    | `isMap` — shading isn't axis-mappable.                                                   |
| Summary, Marquee, Slideshow                     | Data Variables tri-state    | `isPresentational` — authored layout drives the render; setting "On" would break it.    |
| Mixed Timeseries                                | Data Variables tri-state    | `isMixedType` — two independent queries composed onto a shared X; pivoting each bifurcates the axis. |

The Category Axis section (Fix #1) only appears on plugins that actually declare an `x_axis` control, so it's a no-op for Summary/BigNumber/Gauge/etc. Stacking (Fix #4) is gated by `isColumnBased || isStacked`, so pie/funnel/scatter don't see it.

### Summary chart — Layout Mode is first-class

Phase 1 Fix #3 promoted the Summary chart's **Layout Mode** to the Data tab (previously buried under Customize → Layout). Choices: Grid, Horizontal Row, Vertical List, Split, Summary Row, Micro Cards, Compact KPI Matrix.

---

## 5. Troubleshooting

### "I picked a column in Series / Legend but the chart didn't change."
The pick currently only has an effect if the picked column is already in `groupby` (so the backend returned rows with it). If your chart was already driven by `groupby` alone, your pick is semantically equivalent to the existing behaviour. Full "swap series to this column" rewiring of plugins without that column in groupby is tracked for a follow-up PR.

### "My Panel pick had no visible effect on a bar chart."
Known limitation on cartesian plugins with `x_axis` set — the backend pre-pivots the rows and the panel column ends up baked into compound column names (`"metric, dimvalue"`). The facet renderer safely passes through. Workaround: switch to a long-format family (pie, funnel, treemap, non-x_axis bar) to see facets today. A follow-up PR will decode compound columns.

### "Stacking isn't showing up on my chart."
Stacking is gated by `isColumnBased || isStacked`. Pie, funnel, scatter, box plot, histogram etc. don't support stacking and intentionally hide the control. For bar/area/line charts it should appear under Customize → Axes.

### "The old 'Data Variables' label is gone — did the behaviour change?"
No. Phase 1 Fix #2 renamed the user-facing label. The form-data key is still `dhis2_use_variable_axis`, so saved charts are unaffected and the underlying reshape is identical.

### "The old 'X-AXIS' row disappeared from my Query section."
Phase 2 Fix #1 moved the `x_axis` control out of the plugin's Query section into the dedicated **Category Axis** section at the top of the Data tab. Same control, same form key (`x_axis`), same saved-chart data — just relocated.

### "Mixed Timeseries doesn't show Data Variables anywhere."
Intentional — see §4. The reshape doesn't produce a useful chart on Mixed Timeseries, so it's gated out with a comment in `dataSection.ts:52` explaining the rationale.

### "Summary chart's Chart Layout section is on the Data tab now."
Phase 1 Fix #3. The single most important layout choice (Grid / Horizontal / Vertical / …) was previously buried inside Customize → Layout; it's now first-class on the Data tab beside Query.

---

## 6. Where to make UI changes

| Change                                            | File                                                                              |
| ------------------------------------------------- | --------------------------------------------------------------------------------- |
| Promote a control from plugin Query to Data tab   | `src/dhis2/chartEnhancements/applyGlobally.ts` (strip helper) + a shared section  |
| Add / edit a shared Data-section row              | `src/dhis2/chartEnhancements/sections/dataSection.ts`                              |
| Add / edit a shared Customize row                 | `src/dhis2/chartEnhancements/sections/{axesSection,legendSection,seriesSection,styleSection,limitsSection,outliersSection}.ts` |
| Rename / relabel a shared control                 | Same section file; use `label: t(...)` and `description: t(...)`                    |
| Hide a control on a chart family                  | Add a flag to `VizFlags` in `types.ts`, gate the shared section by it              |
| Tweak the global enhancement pipeline order       | `src/dhis2/chartEnhancements/applyGlobally.ts` → `applyChartEnhancementsGlobally` |

The current pipeline order (all idempotent, applied once at `MainPreset` boot):

1. `withEnhancedControls` — Advanced-options baseline
2. `getOptionsByType` → runs `buildDataSection` / `buildAxesSection` / … and appends to the plugin's config
3. `stripAdhocFiltersFromSections` — merge filter UIs into one Filters section
4. `dropRemovedSections` — remove "Series breakdown" and friends
5. `moveXAxisToCategoryAxis` — Phase 2 Fix #1
6. `stripStackControlFromSections` — Phase 2 Fix #4 (dedupe `stack` after it's in the shared Axes section)

A separate pass wraps component renderers for small-multiples:

- `applyPanelFacetsGlobally` — wraps each eligible cartesian plugin's React component with the `withPanelFacets` HOC (Phase 2 Fix #5 PR C)

---

## 7. Phase status snapshot (as of PR #200)

| Phase | Fix                                                             | PR    | Status |
| ----- | --------------------------------------------------------------- | ----- | ------ |
| 1     | #2 Rename Data Variables + #8 Mixed Timeseries comment          | #193  | merged? |
| 1     | #3 Summary Layout Mode first-class                              | #193  |        |
| 1     | #10 Authoring hint on Data section header                       | #193  |        |
| 2     | #1 x_axis → Category Axis                                       | #194  |        |
| 2     | #5 PR A — Series / Panel role dropdowns                         | #195  |        |
| 2     | #5 PR B — usesVariableAxis honours Series pick                  | #196  |        |
| 2     | #5 PR C — Groupby patching + facet HOC                          | #197  |        |
| 2     | #4 Stacking promoted to Axes                                    | #198  |        |
| 2     | #6 Custom-panel unification audit (docs-only)                   | #199  |        |
| 3     | #7 Auto-trigger mode checkbox                                   | #200  |        |
| 3     | Authoring guide (this document)                                 | *this PR* | |
| 3     | #9 Pivot Table axis reassignment                                | —     | pending |
| 3     | #6 completion (12 remaining custom plugins)                     | —     | blocked on audit decisions |

See the [Gap Analysis](./Chart_Options_Gap_Analysis.md) for the original problem statement and prioritisation rationale.
