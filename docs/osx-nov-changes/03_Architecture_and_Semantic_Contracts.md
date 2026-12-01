# Architecture and semantic contracts

**Head:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3`

## Role terminology

Terms as surfaced in Explore, the effective-layout preview and chart
customization. These mirror section 9 of the directive. Where a chart plugin
uses a chart-specific label (e.g. Funnel "Stages"), the label is retained and
documented in that plugin's control panel.

| Term | Meaning on this branch |
| --- | --- |
| **Chart type** | The saved visualization choice. `dhis2_bar` and `dhis2_pie` are the native DHIS2 keys; generic `echarts_timeseries_bar`, `pie` etc. remain for saved-chart compatibility. |
| **Chart plugin** | Superset integration — controls, `buildQuery`, `transformProps`, renderer. |
| **Renderer** | Drawing library (ECharts, deck.gl, Leaflet). The query engines are ClickHouse, DuckDB and PostgreSQL. |
| **Field** | Dataset column or declared analytic input. |
| **DHIS2 data item** | A data element or indicator in DHIS2. Labelled **Data items** in the DHIS2 pickers. |
| **Metric** | Numeric expression with unit and aggregation policy. |
| **Dimension** | Grouping field — period, OU, age, sex, category option, etc. A **disaggregation** is a breakdown applicable to a specific data item (as published in staging metadata). |
| **Selected variables** | The virtual "metric-names" dimension. Implemented in DHIS2 Bar and Pie through `dhis2_category_mode` and `dhis2_slice_mode` form-data keys that `plotData.ts` reshapes without creating a physical `variable` column. |
| **Roles** | Categories (X), Values (Y), Series, Slices, Rows, Columns, Panels, Layers. Horizontal Bar exposes the same Categories/Values labels with the actual axes reflected in orientation. |
| **Filters** | Scope restrictions. Independent of role placement. |
| **Aggregation and grain** | Aggregation = how observations combine (SUM, AVG, policy-driven). Grain = what one row represents (facility × month, district × quarter…). |
| **Effective layout** | Resolved roles + filters + aggregation actually used for query and render. Rendered in the DHIS2 charts validation banner. |
| **Chart definition / dashboard placement** | A chart is identified by chart ID; a placement by component ID in a dashboard layout. A layout row is a container with its own unique component ID. |

## Identity keys

| Concept | Key tuple | Code |
| --- | --- | --- |
| Category identity | `(source_kind, normalized_instance_id, category_id \| dimension_key \| sanitized_label)` | `superset/dhis2/analytical_serving.py:966-970` |
| Variable identity | `(source_instance, dhis2_variable_id)` | `analytical_serving.py:1710-1720` |
| Grouping tuple | `(metric_id, source_instance, ordered_option_ids)` | `DHIS2Charts/plotData.ts` |
| Dashboard placement | `component_id` | `superset-frontend/src/dashboard/util/gridstackConverter.ts:174-203` |
| Dashboard row | `ROW-gs-{gridId}-{rowIdx}-{suffix}` | same file |

Labels (DHIS2 display name, punctuation preserved) are stored alongside IDs
and bound separately to legend, tooltip and export.

## Query / transform flow

```
Selection → Capability check → Layout resolution → Build query →
Authorized Superset query pipeline (ClickHouse/DuckDB/PostgreSQL) →
transformProps → Effective-layout preview + Chart render + Export
```

1. **Selection** happens in the control panel (`DHIS2Charts/controlPanel.ts`
   or the generic chart's controls).
2. **Capability check** — for native DHIS2 charts, `DHIS2Charts/roles.ts`
   validates mode/role combinations and emits the effective layout with
   rejections surfaced in the renderer. Generic charts run their own control
   validators.
3. **Build query** — `buildQuery.ts` for the plugin resolves DHIS2 filters
   (`dhis2ColumnFilterClauses`), region-series (`dhis2RegionSeriesClause`) and
   monthly-only sentinel (`dhis2MonthlyPeriodsClause`).
4. **Serving** — DHIS2 datasets hit the ClickHouse mart (preferred) or the
   DuckDB staging DB. The legacy ClickHouse path uses `sumOrNull` /
   `avgOrNull` (see `clickhouse_build_service.py:586-725`).
5. **Transform** — plugin's `transformProps` (or `plotData.ts` for DHIS2
   charts) reshapes rows into chart points.
6. **Preview/export** — same effective layout feeds the data preview and the
   plotted-CSV exporter.

## Decision records

### DR-1: Keep generic plugins untouched for saved-chart compatibility

The audit asked for Visualizer-style DHIS2 layouts. Instead of mutating the
existing generic Bar/Pie, native `dhis2_bar` and `dhis2_pie` were added. This
preserves backwards compatibility for every saved chart and dashboard that
uses the generic keys, and lets the native charts evolve independently.

### DR-2: Ownership-scoped row-ID allocation (G27)

The dashboard converter now treats row reuse as owned by the target grid /
tab. The `usedRowIds` set is cleared per conversion. Collisions trigger a
new suffix.

### DR-3: Numeric vs dimension eligibility inside DHIS2Charts/roles.ts

`isDimensionOption()` excludes numeric columns tagged with `dhis2_variable_id`
to prevent accidental grouping by measure columns. The equivalent generic
filter is open work (G11).

### DR-4: Manifest v8 rebuild

Category identity change triggered a serving manifest version bump to v8.
Stale manifests are detected by the existing rebuild path; see `11_Release_Notes_and_Handover.md`.

## Migration / compatibility

- **Manifest v8** — rebuilt lazily by the stale-manifest path. Saved charts
  bound to an ambiguous pre-v8 category may now point at the first scoped
  category (a warning is produced during rebuild).
- **DHIS2Charts layout** — new form-data keys (`dhis2_category_mode`,
  `dhis2_slice_mode`, `dhis2_role_*`) are additive. Older generic payloads
  remain valid under their own plugins.
- **Dashboard positions** — converter accepts legacy single-tab positions and
  normalizes to owner-scoped row IDs on next save.
