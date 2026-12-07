# Bar & Column — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `echarts_timeseries_bar` | standard | NOT_STARTED |

## Role and control contract
vertical/horizontal, grouped/stacked/100%; categories, values, series, facets

gap, stack policy, labels, order, negative handling, axis mapping

## Original chart requirements
- `echarts_timeseries_bar`: category, values, series — CE-01; grouped/stacked/percent/horizontal; stable ordering, no phantom totals, negative baseline, swap category/series; labels and dual units.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
