# DHIS2 chart audit continuation

This page tracks every numbered finding from the chart flexibility audit. The 72 registered chart types include single-purpose maps, statistical charts and KPI cards. Extending an assignment to an existing chart requires its query and renderer to represent that assignment without misleading viewers.

| Finding | Status | Implemented behavior or remaining work |
| --- | --- | --- |
| G01 | Implemented | Compare regions keeps its organisation-unit filter and grouping with multiple metrics. |
| G02 | Implemented | Monthly-only filters apply to the configured period field. Other dimensions retain their own filters. |
| G03 | Implemented | Mixed Chart retains region scope across its two metric sets. |
| G04 | Implemented for native charts | DHIS2 Bar and Pie expose explicit roles. Existing chart types retain their own editing controls. |
| G05 | Partial | Native charts validate physical category assignments and filters against known per-item applicability. Context-sensitive pickers across the existing gallery remain open. |
| G06 | Partial | Serving manifest v8 namespaces known category identities by source instance and category UID. Structured option lookup rejects an unrelated category. Persisted option IDs, explicit cross-instance mappings and aliases stable across source renames remain open. |
| G07 | Partial | Serving metadata preserves the source aggregation type. Non-additive fields receive no default SUM hint, and native charts reject an identifiable SUM on a non-additive data element or indicator. Authoritative weighted indicator rollups and consistent SQL policies across engines remain open. |
| G08 | Partial | Native Pie rejects known totals mixed with their own category-option components, and duplicate slice observations. Reconciliation of raw total and component observations in both serving engines remains open. |
| G09 | Partial | Region and month scopes are explicit, and filters are retained when assigning roles. Verification against national, facility, period hierarchy and mixed-grain serving data remains open. |
| G10 | Implemented for native Pie | Multiple metrics can produce independent pies or a confirmed composition. Stock Pie retains one value metric. |
| G11 | Partial | Native chart pickers exclude known numeric DHIS2 measures and internal columns while retaining ordinary numeric dimensions. A common eligibility model for the other chart pickers remains open. |
| G12 | Partial | Table and Pivot share relative-period expansion. Option discovery and field capability normalization across the full chart gallery remain open. |
| G13 | Partial | Native chart categories and panels are persisted, and staged dataset repair rewrites renamed columns. Stable IDs and lossless role conversion for every chart pair remain open. |
| G14 | Partial | Native charts return explicit validation when requested assignments cannot be plotted. Their plotted CSV exposes effective marks and share. A common requested-versus-effective role report for all chart types remains open. |
| G15 | Partial | Mini-map Small Multiples can select a saved map metric. Missing map observations stay unclassified and reported zero stays a value. Independent multi-column panel roles and missing-value parity for other panel modes remain open. |
| G16 | Open | Verify missing metric behavior and explicit single-metric limits on DHIS2 Map and UG Maps. |
| G17 | Partial | Fixed Stock Status, Ranked Variance and Cohort Cascade assignment paths. Other KPI and statistical charts still need individual review of cardinality and availability messages. |
| G18 | Partial | Tables and Pivot preserve multi-variable behavior and share period filtering. Shared role switching and explicit Top-N semantics remain open. |
| G19 | Implemented for native Bar | Selected variables can form the category axis, or move to series when roles are swapped. |
| G20 | Partial | Native Pie supports one author-confirmed component set per slice configuration, including distributions across panels. Automatic discovery and saved definitions of multiple disjoint sets require authoritative semantic metadata. |
| G21 | Implemented | Cohort Cascade renders all split groups and preserves unavailable values. |
| G22 | Implemented | Age-Sex Pyramid, Stock Status and Violin explicitly project custom dimensions and metrics. |
| G23 | Implemented | Ranked Variance includes entity grouping in its query and labels. |
| G24 | Implemented | Stock Status distinguishes missing inputs and undefined consumption ratios from recorded stockouts. |
| G25 | Partial | Native charts share a category, series, slice and panel model. A per-type role adapter rollout across the existing gallery remains open. |
| G26 | Open | Review Gantt, Vital Maps and Cartodiagram auxiliary fields at the intended mark grain before allowing arbitrary extra dimensions. |
| G27 | Implemented at converter level | Generated rows cannot collide across tabs. Reachability, async metadata and stale layout guards are unit-tested. Deployed browser replay and recovery of previously damaged layouts remain open. |

## Plotted CSV and dashboard interactions

**Download plotted CSV** exports the Bar and Pie marks produced by the same transformation used for the chart. Export rows identify the metric, value, category, series and panel, with raw physical dimension columns and a share fraction for valid Pie panels. Undefined values remain empty, and spreadsheet formula-like text is exported as text. Superset's built-in data export continues to provide the wide query result.

In a dashboard with chart cross-filtering enabled, a Bar or Pie mark can filter by its complete physical dimension tuple, including panel fields and null dimension values. Selecting the same tuple again or clicking **Clear chart filter** clears the chart filter. A metric name alone has no dataset column to filter. Dashboard scope and compatible columns determine which other charts receive the filters.

## Serving rollout

Manifest v8 is picked up by the existing stale-manifest rebuild path. Review staged datasets with same-named categories from multiple source instances and confirm saved chart bindings after a rebuild. The original physical name may now refer to the first scoped category, with additional names for other scopes. Review any saved chart that previously used an ambiguous shared category, and compare values with the source before publishing an updated dashboard.

## Verification scope

Fourteen focused frontend suites passed 159 tests, covering the plotted CSV, composite filter assignment, Pie overlap checks, map data and dashboard layout. The analytical serving, staged dataset service, staged chart repair and ClickHouse engine/build suites passed 113 tests. Several stale assertions were updated to account for the existing Period Variant column and the existing no-change behavior of correctly bound charts. The tests use a local Python environment with NumPy 1.x to match the pinned Pandas ABI. No live DHIS2 endpoint or production dashboards were changed. The full live replay needs a staged test dataset, representative OU and period hierarchies, and a multi-tab dashboard with cross-filter scopes.
