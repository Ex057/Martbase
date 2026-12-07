# Pivot Table — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `pivot_table_v2` | cross-tab | NOT_STARTED |
| `time_pivot` | period pivot | NOT_STARTED |

## Role and control contract
cross-tab/period pivot; rows, columns, values

aggregation, subtotals, transpose, expand/collapse, measure placement

## Original chart requirements
- `pivot_table_v2`: rows, columns, measures, measure names — Move measures across axes, transpose, correct non-additive subtotals, sparse cells, custom sort measure, full-data vs visible totals, truncation; prior docs note first-metric sort risk.
- `time_pivot`: time, measure, period alignment — Calendar/fiscal alignment, leap/week-53 policy, incomplete periods, series identity and comparison labels.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
