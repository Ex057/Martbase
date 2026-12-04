# Area — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `echarts_area` | standard / stacked / percent | NOT_STARTED |

## Role and control contract
standard/stacked/percent; domain, values, series

fill opacity, stacking, baseline, gaps

## Original chart requirements
- `echarts_area`: ordered X, values, series — Stack/percent semantics, zero baseline, opacity, negative data, unit compatibility, missing values.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
