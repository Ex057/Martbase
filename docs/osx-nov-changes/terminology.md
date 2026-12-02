# Analytics terminology — recommended vocabulary

**Purpose:** a single, consistent vocabulary for Metrics, Dimensions,
Filters, Roles and the DHIS2-specific additions. Use these terms in UI
labels, documentation, error messages and code identifiers.

The vocabulary blends industry best practice (Superset, Tableau,
Power BI, Looker, dbt) with DHIS2 conventions and the directive's
§9 contract.

## Core terms (industry standard)

| Term | Definition | Example |
| --- | --- | --- |
| **Field** | Any dataset column — the raw unit of selection. | `district_city`, `confirmed_cases` |
| **Dimension** | A categorical attribute used to group or filter data. The answer to "by what?". | District, Age band, Service channel |
| **Measure** | A quantitative column that can be aggregated. The answer to "how many / how much?". | `tests_performed`, `population` |
| **Metric** | A named measure + aggregation + formatting policy. A chart consumes metrics, not raw measures. Superset's canonical label. | `SUM(tests_performed) AS tests`, `Positivity rate` |
| **Filter** | A predicate that restricts the rows considered. Independent of role placement. | `period IN ('202601', '202602')` |
| **Aggregation** | How observations combine within a group — `sum`, `avg`, `min`, `max`, `count`, `weighted`, `none`. | `avg(positivity)` |
| **Grain** | What one result row represents, i.e. the set of dimensions after grouping. | One row per district × month |
| **Fact** | A row-level observation in the warehouse. (Data-warehouse term; expose to analysts only when debugging.) | A single reported value |

### Why "Metric" and not "Measure"?

Superset — the product this lives in — uses **Metric** for the
user-facing selector, reserving *measure* for the column type when
describing warehouse schema. Follow the same split:

- UI control label: **Metrics**.
- In docs/architecture when describing the underlying column: *measure column*.

## Roles (where a field is placed on the chart)

| Role | Shown as | Used on |
| --- | --- | --- |
| **Categories (X)** | Horizontal axis categories | Bar, Line, Area, Heatmap |
| **Values (Y)** | Vertical axis values | Bar, Line, Area, Bubble |
| **Series** | Within-chart colour breakdown | Bar, Line, Pie slices |
| **Slices** | Pie / Donut slices | Pie, Donut, Funnel stages |
| **Rows** | Row grouping | Table, Pivot, Heatmap |
| **Columns** | Column grouping | Pivot, Heatmap, Treemap |
| **Panels** | Repeated small-multiple charts | Small Multiples, DHIS2 Pie |
| **Layers** | Stacked spatial layers | Maps, deck.gl |
| **Stages** | Ordered steps | Funnel, Cohort Cascade |
| **Spokes** | Radial axes | Radar |
| **Size / Color** | Named analytical bindings | Bubble, Comparison KPI |
| **Filters** | Scope restriction (independent of role) | Every chart |

A **role** is a *purpose* a field plays on the chart. Each chart
declares which roles it supports, the field kinds (`dimension`,
`metric`, `temporal`, `geometry`) accepted, and how many
(`single` / `range` / `unbounded`). This is the capability contract
in `src/dhis2/chartCapability/registry.ts`.

## DHIS2-specific terms

| Term | Definition |
| --- | --- |
| **Data item** | The source variable the author picked from DHIS2. Covers data elements, indicators, program indicators. Label the picker **Data items**. |
| **Data element** | A raw DHIS2 measurement captured at reporting time. |
| **Indicator** | A DHIS2 calculated value (numerator / denominator). Non-additive. |
| **Program indicator** | Event-derived calculation. Non-additive. |
| **Category** | A DHIS2 disaggregation axis (age, sex, …). Rendered as **Dimension** in the UI. |
| **Category option** | A single value inside a category. |
| **Category option combo (COC)** | Intersection of category options on a data element. |
| **Attribute option combo (AOC)** | Attributes applied to the data value. |
| **Organisation unit (OU)** | Reporting location. |
| **OU hierarchy** | National → region → district → facility. |
| **Period** | Reporting period — day, week, month, quarter, year. |
| **Period grain** | The resolution one period represents. |
| **Source instance** | The DHIS2 server that produced a given data item. |

## Hybrid / virtual concepts

| Term | Definition |
| --- | --- |
| **Selected variables** | The virtual dimension that uses *selected metric names* as categories, slices, rows, stages or spokes. A chart may place Selected variables on the X-axis instead of a dataset column. In code: `__dhis2_variable` / `__dhis2_value`. |
| **Disaggregation** | A DHIS2 breakdown applicable to a particular data item. Label the control **Disaggregation** when the context is a single data item. |
| **Effective layout** | The resolved roles + filters + aggregation + grain that will actually execute. The author's intent after validation. |
| **Metric selector** | Where overflow metrics live on an intentionally single-metric chart (Big Number, Gauge, Map). One metric is active; the rest appear in a UI selector. |
| **Metric panels** | Where overflow metrics render as repeated panels when the chart supports a panel grid. |
| **Reference line** | A horizontal or vertical annotation at a fixed value (target, benchmark). |
| **Grain resolver** | Code path that determines the fact grain from form data + dataset metadata. |

## Labels that must stay consistent

Use **exactly** these capitalisations in UI copy:

- **Data items** (DHIS2 picker)
- **Metrics** (Superset standard)
- **Dimensions** (not "attributes", not "fields")
- **Filters**
- **Categories (X)** / **Values (Y)** / **Series** / **Slices** /
  **Rows** / **Columns** / **Panels** / **Layers** / **Stages** / **Spokes**
- **Selected variables** (not "Metric names", not "Variables")
- **Aggregation** (not "Aggregator", not "Reducer")
- **Grain** (shown only in effective-layout preview and advanced tooltips)
- **Period** (not "Date range" when a DHIS2 period column drives the chart)

## Terms to avoid

| Avoid | Use instead |
| --- | --- |
| Column, Attribute | Field or Dimension (depending on role) |
| Group-by | Categories / Rows / Series (whichever role the field occupies) |
| Measure | Metric (in UI); measure column (in architecture docs) |
| Chart engine | Renderer (for the drawing library) or Query engine (for ClickHouse / DuckDB) |
| Variable names | Selected variables (the virtual dimension); otherwise Metric names in generic charts |
| Breakdown | Disaggregation (DHIS2 context), Series or Panels (chart-role context) |
| Pivot column | Columns (role name) |
| Legend | Legend (keep); but the control that lists available fields is the **Field picker**, not "the legend" |
| Null, NaN | **Missing value** (shown with the configured display — dash / N/A / zero / empty) |
| Unknown | Use **Missing** for absent observations; reserve *Unknown* for "could not resolve metadata" |

## Mapping to code

| UI term | Form-data key | Capability role |
| --- | --- | --- |
| Categories (X) | `x_axis` (standard) or `dhis2_categories` (native) | `category_x` |
| Values (Y) | `metrics` | `size` or chart-specific metric role |
| Series | `groupby` or `series` | `series` |
| Slices | `groupby` (pie) or `dhis2_slices` (native) | `slice` |
| Panels | `dhis2_panels` | `panel` |
| Filters | `adhoc_filters` + `dhis2_column_filters` | `filter` |
| Selected variables | `__dhis2_variable` column + `dhis2_use_variable_axis` | role-dependent |
| Reference line | `dhis2_fx_reference_lines` | — |
| Metric selector | `dhis2_active_metric` | `metric_selector` |

## Style rules

1. Use title case for role labels in UI (`Categories`, `Series`,
   `Panels`). Lower case inside sentences.
2. One blank space around DHIS2 abbreviations: *OU* not *ou*; *COC*,
   not *coc*. In code identifiers keep the existing snake_case.
3. When in doubt between **data item** and **metric**: *data item* is
   what the author picks from DHIS2; *metric* is the chart-side
   selection with aggregation attached. The two map 1:1 for simple
   counts but diverge for indicators and weighted rollups.
4. Reserve **Effective layout** for the resolved intent shown in the
   validation banner — not for the author's in-progress selection.

## Why this matters

Inconsistent vocabulary is a silent tax. Authors who learn
"attributes" on one plugin and "dimensions" on another end up
distrusting the product. The terms above are already applied in the
`chartCapability` + `chartEnhancements` modules; a next pass will
sweep the remaining control panels to match.
