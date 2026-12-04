# Combination Chart — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `echarts_timeseries` | generic | NOT_STARTED |
| `mixed_timeseries` | mixed / dual axis | NOT_STARTED |

## Role and control contract
generic/mixed; shared domain, value series, axis assignment

per-series mark, independent axes, unit, synchronized zoom

## Original chart requirements
- `echarts_timeseries`: category/time, values, series, facets — CE-01/03/04/18; arbitrary categorical X, typed time, measure pivot, independent series overrides and query reuse.
- `mixed_timeseries`: shared X; independent series A/B, marks and axes — Current Data Variables disabled; replace with explicit per-series roles; aligned query grain, no legacy series injection, independent filters/units, secondary axis and legend.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
