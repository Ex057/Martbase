# Category Axis · Series/Legend · Panel · Dimensions · Metrics — Semantics & Combination Matrix

Scope: freeze the intended behaviour of the five chart-authoring controls introduced across Phases 1–3, document every meaningful combination, and highlight the failure modes we're seeing on slice 165 today.

Status: **design document** — no code changes in this commit. The implementation plan in §6 waits on sign-off.

---

## 1. Terminology — what each control means in isolation

| Control                | Form key(s)                                       | What it controls                                                                                              |
| ---------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Metrics**            | `metrics` (also legacy `metric`)                  | The numeric values the chart draws. 1+ required.                                                               |
| **Dimensions**         | `groupby` (per-plugin: `groupby_rows`, `groupby_columns`) | Columns the backend groups by, producing one data point per unique combination. Drives the *series split* at render time.       |
| **Category Axis**      | `x_axis` (promoted to its own section in Fix #1)  | The single column whose values become the chart's X-axis ticks. Also added to the backend `GROUP BY`.         |
| **Series / Legend**    | `dhis2_series_dimension` (Fix #5 PR A)            | Role-assignment of what drives the legend chip + series colour groups. 4 sentinel values + any dimension.      |
| **Panel / Small Multiples** | `dhis2_panel_dimension` (Fix #5 PR A)         | Column that splits the chart into one facet per distinct value. 1 sentinel (`__none__`) + any dimension.       |

### Series / Legend sentinel values (post-migration)

| Sentinel               | UI label                                              | Behaviour                                                                                                                              |
| ---------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `'__auto__'`           | Auto (metric names on 2+ metrics & no x-axis)         | Fires variable-axis reshape ONLY when 2+ metrics AND no Category Axis is set. Otherwise metrics become the series via the plugin default. |
| `'__metric_names__'`   | Metric names                                          | Always fire variable-axis reshape. Metrics become legend entries. The current Category Axis is replaced by a synthetic "Metric" column.   |
| `'__no_split__'`       | No split (metrics stay as series)                     | Never fire variable-axis. Metrics are rendered as distinct series regardless of count.                                                 |
| `<column name>`        | (the column name)                                     | Suppress variable-axis. The named column should drive the series split (requires backend `GROUP BY` on that column — see §4).            |

### Panel / Small Multiples sentinel values

| Sentinel      | UI label              | Behaviour                                                                                                                      |
| ------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `'__none__'`  | None (single chart)   | One chart rendered.                                                                                                             |
| `<column>`    | (the column name)     | `withPanelFacets` HOC splits the queried rows by that column into facets; prepended to `groupby` so the backend returns rows carrying that column. |

---

## 2. What the backend does with each control

Simplified pipeline for ECharts cartesian plugins (Timeseries, Waterfall, Heatmap, Histogram, BoxPlot):

```
┌────────────┐   ┌──────────────┐   ┌────────────┐   ┌──────────────┐   ┌─────────────┐
│ form_data  │ → │ buildQuery   │ → │  backend   │ → │ pivotOperator│ → │transformProps│
└────────────┘   └──────────────┘   └────────────┘   └──────────────┘   └─────────────┘
```

`buildQuery` emits SQL:
```sql
SELECT <x_axis>, <...groupby>, SUM(metric1), SUM(metric2), ...
FROM <datasource>
WHERE <adhoc_filters> AND <dhis2 hierarchy filters>
GROUP BY <x_axis>, <...groupby>
ORDER BY ...
LIMIT <row_limit>
```

The DHIS2 enhancement layer sits between `form_data` and `buildQuery`:

```
form_data
   ↓
expandRelativePeriodsInAdhocFilters  ─── resolve REL::LAST_12_MONTHS → concrete codes
   ↓
applyPanelAndSeriesToGroupby         ─── prepend Series pick + Panel pick to groupby
   ↓
normalizeFormDataMetricAggregates    ─── promote NONE agg → column's natural agg
   ↓
plugin buildQuery
```

`pivotOperator` (Superset Python backend) reshapes the SQL result:

- If `x_axis` is set and `groupby` has entries → pivot into wide format: one row per `x_axis` value, one column per `(metric, <groupby combo>)` pair with compound names like `"metric_a, region_1"`.
- If `x_axis` is set and `groupby` is empty → one row per `x_axis` value, one column per metric (long format).
- If `x_axis` is NOT set → one row per `groupby` combination.

`transformProps` consumes the pivoted data. For cartesian ECharts plugins:

1. `preprocessForVariableAxis(chartProps, role)` optionally reshapes again when `usesVariableAxis(formData)` returns `true` (triggered by Series/Legend = Metric names, or legacy tri-state).
2. Plugin builds the ECharts option: `xAxis.data` from the `x_axis` column values, one `series` per non-`x_axis` column.
3. `applyEnhancementsToECharts` post-processes — including `applyNestedSeriesGrouping` which collapses `"metric, dim"` compound series into grouped legend chips.

---

## 3. Combination matrix — what SHOULD happen for every meaningful configuration

Columns: author's picks. Rows: a scenario label. Cells: expected render.

Shorthand:
- **M** = count of metrics
- **Cat** = Category Axis pick (empty | column)
- **Dim** = `groupby` dimensions picked (0+ columns)
- **Ser** = Series / Legend (`A`=Auto, `MN`=Metric names, `NS`=No split, `<col>`=column)
- **Pan** = Panel / Small Multiples (`N`=None, `<col>`=column)

| # | M | Cat    | Dim   | Ser | Pan   | Expected render                                                                                            |
| - | - | ------ | ----- | --- | ----- | ---------------------------------------------------------------------------------------------------------- |
| 1 | 1 | ✗      | ✗     | A   | N     | 1 bar.                                                                                                       |
| 2 | 1 | period | ✗     | A   | N     | N periods on X, 1 series = the metric.                                                                      |
| 3 | 2 | ✗      | ✗     | A   | N     | Variable-axis fires (2+ metrics, no Cat). 2 x-ticks = metric names.                                         |
| 4 | 2 | period | ✗     | A   | N     | N periods on X, 2 series = metrics.                                                                         |
| 5 | 2 | period | ✗     | MN  | N     | Variable-axis fires explicitly. 2 x-ticks = metric names. (Overrides the Category Axis pick.)               |
| 6 | 2 | period | ✗     | NS  | N     | Same as #4 (metrics as series, periods on X). `__no_split__` prevents auto-trigger from firing.             |
| 7 | 2 | period | region| A   | N     | N periods on X, 2×|regions| compound series (`metric, region`). The nested-series grouping collapses legend chips to 2 metric-level chips. |
| 8 | 2 | period | ✗     | region | N  | Should be: periods on X, regions as series split. **Requires region to be in `groupby` at query time** — see §4. |
| 9 | 2 | period | region| A   | district | N periods on X, per-district facet chart; within each facet, 2×|regions| series via nested grouping.    |
| 10| 2 | ✗      | region| A   | N     | Variable-axis fires (2+ metrics, no Cat). 2 x-ticks = metric names, |regions| series (one per region).       |
| 11| 2 | period | period| A   | N     | **Illegal** — same column is both Cat and Dim. Backend may dedupe; UI should prevent this.                  |
| 12| 2 | period | region| A   | region| **Illegal** — same column is Panel and Dim. UI already dedupes via `listAvailableDimensions`.               |

Rows 11 and 12 are the failure modes the user is hitting: the UI doesn't prevent (11) and the facet renderer can't partition if (12) collides.

---

## 4. The Series = `<column>` resolution — current gap

When the author picks a specific column in Series / Legend, there are two independent expectations:

1. **Query-time**: that column must be in the backend `GROUP BY`. `applyPanelAndSeriesToGroupby` already handles this — it prepends the Series pick to `groupby` if not present.
2. **Render-time**: the plugin must treat that column as the series split. For most ECharts cartesian plugins this happens automatically because `groupby` IS the series split — so once (1) is done, (2) follows.

**The gap:** `applyPanelAndSeriesToGroupby` only runs INSIDE each plugin's `buildQuery`. If the author picks Series = region but region was never in groupby, the query gets region added — but the Category Axis section's `listAvailableDimensions` helper derives its choices from `groupby + columns + x_axis` BEFORE the backend fetch. So the dropdown wouldn't offer `region` until the author also added it to the Dimensions picker.

Current UX: author must ALSO add region to Dimensions for it to show up in the Series dropdown. That's redundant and confusing.

---

## 5. Slice 165 — what's happening today

Captured state (post-user-edits):

```json
{
  "x_axis": "period",
  "metrics": ["Malaria Microscopy - Positive", "Confirmed Malaria cases treated Total"],
  "groupby": ["region", "period"],
  "dhis2_use_variable_axis": "off",
  "dhis2_series_dimension": "__auto__",
  "dhis2_panel_dimension": "region"
}
```

UI state:
- Category Axis: (empty read from scrape — likely the dnd slot's chip wasn't matched by the label scraper)
- Series / Legend: **"No split (metrics stay as series)"** (migrated from the saved `dhis2_use_variable_axis='off'`)
- Panel / Small Multiples: **region**

Problems the author sees:
- "Data error: Referenced columns not available in DataFrame" — the backend returned no rows.
- Some categories / series not displayed.

### Why the DataFrame error

The `groupby` has **both `region` AND `period`**, while `x_axis='period'`. Period is therefore in two slots. `pivotOperator` tries to pivot the result by `x_axis`, then also expects compound columns for every `(metric, groupby_combo)` pair. With period in both roles, the reshape resolves to columns like `"metric, <period_value>, <region_value>"` — which the pivot code either can't produce or the downstream plugin can't find.

Additionally, our `applyPanelAndSeriesToGroupby` prepends the Panel pick (`region`) to `groupby` — but region is already there, so it correctly de-dupes. The duplication came from somewhere else; see below.

### Where the duplication came from

Looking at my `applyPanelAndSeriesToGroupby` carefully, prepend-logic preserves order: `[panelCol, seriesCol, ...originalGroupby]`. On a chart that previously had `groupby=["region"]` and the author picks Panel = region, the result stays `["region"]` (dedup). The `period` in groupby was introduced by something else — likely a prior author action, or the `moveXAxisToCategoryAxis` helper mistakenly leaving `period` in both slots during an earlier edit.

Need to verify in a second repro whether this is `applyPanelAndSeriesToGroupby` or an unrelated source.

### Why "No split" but Panel = region

The migration (last PR commit) translated the saved `dhis2_use_variable_axis='off'` into `dhis2_series_dimension='__no_split__'`. That's correct. The Panel = region pick was separate.

---

## 6. Implementation plan (to execute after sign-off)

### P0 — unblock chart 165 and prevent the same bug on new charts

1. **In `applyPanelAndSeriesToGroupby`**, strip the current `x_axis` column name from `groupby` after the prepend. Reason: `x_axis` is implicitly in the backend `GROUP BY` already; having it also in `groupby` creates the compound-column explosion.
2. **In `moveXAxisToCategoryAxis`** (applyGlobally), when promoting `x_axis` to the Category Axis section, also strip that column from any `groupby` row that still carries it. One-time cleanup at hydrate time.

### P1 — make Series = `<column>` discoverable without requiring Dimensions pre-add

3. **In `listAvailableDimensions`**, source choices from `datasource.columns` (filtered to categorical dtypes) instead of only the already-picked slots. The dropdown then lets authors pick any dimension; `applyPanelAndSeriesToGroupby` handles the backend wiring.
4. **Visibility rule**: hide Series / Legend dropdown when there are no metrics selected (prevents the empty-state confusion).

### P2 — prevent illegal combinations

5. **Mutual exclusion in `mapStateToProps`**: filter out whichever column is currently assigned to Category Axis from the Series / Panel choice lists (mirrors the existing Series ↔ Panel exclusion).
6. **Save-time validation**: reject save (toast) if Category Axis column also appears in `groupby` — explains why and auto-strips.

### P3 — surface the current effective behaviour to the author

7. **Help-text tooltip** on Series / Legend summarising which of the §3 matrix cells the current picks resolve to ("You're in scenario #4: N periods on X, 2 series = metrics").
8. **Chart Authoring Guide** update with the §3 matrix verbatim.

### Out of scope here
- Rendering-side fix for the Timeseries bar plugin's single-period / string-x_axis collapse (upstream Superset behaviour).
- Pivot-table version of the matrix (Fix #9's Pivot Axes section has its own semantics; separate doc warranted).

---

## 7. Open questions for the author

1. On scenarios #5 vs #4 — when author sets **both** Category Axis = period AND Series / Legend = Metric names, should Metric names win (current behaviour) or should we warn that Category Axis is being overridden?
2. On scenario #8 — if the author picks Series = a column NOT in Dimensions, should we auto-add it to Dimensions (visible to author) OR silently inject it only at query time?
3. On scenario #11 — same column in Cat and Dim. Prevent in UI (dropdown dedup) or allow with warning?

Answer these three questions before starting the implementation in §6.
