# DHIS2 chart flexibility

## Authoring charts

Open a dataset in Explore and choose **DHIS2 Bar** or **DHIS2 Pie**. The two chart plugins share a role resolver and use the supplied dataset and Superset chart-data query API. Existing Bar and Pie configurations retain their chart types.

| Role | Use |
| --- | --- |
| Metrics | Select the values or expressions to evaluate, in display order. |
| Categories | In DHIS2 Bar, select **Selected variables** to put metric names on the X-axis. Select **Dataset dimensions** to use fields such as district, age band, ownership or period. |
| Series | Split bars by an ordered set of dataset dimensions. Use **Swap categories and series** to exchange their roles. When metric names were categories, they become series. |
| Slices | In DHIS2 Pie, choose categorical distributions, or choose **Selected variables** for related components with a common whole. **Auto** uses available slice dimensions first and otherwise considers multiple selected metrics for composition. |
| Panels | Repeat pies for each combination of panel dimensions. Category mode also creates a separate distribution per metric. |
| Filters | Restrict observations independently of their display roles. Use the standard ad hoc filters or staged DHIS2 Data Filters. |

For example, select **Facility deliveries** and **Community deliveries** and choose **Selected variables** as the Bar categories. Add District as Series to compare both values by district. For one Pie with no disaggregation, select those two metrics and confirm that they are mutually exclusive parts of the same whole. Values of 72 and 28 yield 72% and 28%. A total and one of its subsets overlap and cannot be confirmed as separate components.

Authors confirm composition because separate stored metric expressions do not establish a common denominator. Confirmation applies to the selected metric definitions. Replacing a component or changing its expression requires confirmation again. The chart applies all selected filters to the query before calculating shares. It rejects invalid, incomplete or non-positive totals. Zero observations remain distinct from missing values. By-design limits are 1,000 grouped rows, 60 Bar series, 200 Bar categories and 24 Pie panels. If the query returns the extra sentinel row, refine the filters rather than accepting truncated totals.

## Implementation

- A **chart type** is an entry in the chart gallery. A **chart plugin** integrates its controls, query and result transformation. ECharts is the **renderer**, while ClickHouse or DuckDB is the **query engine**. A **dimension** groups observations and a **metric** evaluates them. DHIS2 **data items** are the source variables from which measures are derived. **Selected variables** is a display role sourced from metric names.
- The native plugins persist role assignments through ordinary chart form data. Their builders request genuine dimensions and selected metric expressions. Transform code converts the wide result into the appropriate Bar series or Pie panels. Metric labels and numerical values remain distinct, and the query layer keeps dashboard and ad hoc filters. Staged dataset chart repair also rewrites category and panel column references when an alias changes and reports unresolved active fields. Superset query data and built-in CSV retain the wide result shape. For one row per rendered mark, use **Download plotted CSV**. See [the audit status](chart-audit-status.md#plotted-csv-and-dashboard-interactions).
- When serving metadata identifies a category breakdown's applicable data items, the new charts check selected metric bindings before plotting. Native charts flag identifiable SUM operations on indicators, duplicate metric result labels, and ambiguous or incomplete chart results. Select a dataset and aggregation appropriate to the intended period and organisation-unit grain.
- Shared **Compare regions** now retains its filter and grouping with multiple metrics, including ECharts Mixed Chart. Monthly-only selection filters the actual period field without rewriting unrelated filters. New settings carry monthly period values. Saved charts with older settings retain their annual exclusion until the control refreshes. Table shares the relative period filter expansion already used by Pivot Table.
- Age-Sex Pyramid, Stock Status and Violin Distribution explicitly project their named fields. Ranked Variance includes optional group fields in its entity query and labels. Cohort Cascade uses every returned group and keeps unknown values or undefined percentages separate. Stock Status differentiates recorded zero stock from missing observations or an undefined months-of-stock calculation.

## Rollout boundaries

The previous audit covered 72 registered chart types. This change adds dedicated role-based Bar and Pie, updates shared filters and fixes the specific chart paths above. It does not replace all existing plugins or introduce automatic role adapters for every chart. Remaining audit work includes persisted semantic component sets and automatic multi-set Pie planning, dataset-level aggregation and cross-instance category identity changes, broader layout-aware export, multi-selection cross-filter events and per-plugin role adaptation. Browser checks with a staged DHIS2 dataset, a live query engine and saved dashboard replay remain part of rollout.

## Verification

Thirteen focused Jest suites passed with 122 tests. These cover chart query and transform behavior, shared periods and filters, dashboard membership and layout conversion, and affected custom visualizations. The workspace used an install without lockfile changes because the baseline lockfile has a dependency version mismatch. The focused Jest run used temporary settings to transform ESM dependencies and load jest-dom matchers. The core and Table TypeScript projects built successfully. The backend chart repair files passed Python syntax checks. Backend unit tests, a full production build and live DHIS2 validation remain pending.
