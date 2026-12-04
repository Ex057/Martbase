# KPI — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `big_number_total` | single value | NOT_STARTED |
| `big_number` | trend | NOT_STARTED |
| `pop_kpi` | period comparison | NOT_STARTED |
| `comparison_kpi` | measure comparison | NOT_STARTED |

## Role and control contract
scalar/trend/period comparison/measure comparison

comparison baseline, target, units, sparkline, direction, thresholds

## Original chart requirements
- `big_number_total`: one primary measure, optional comparison/target — Metric selection explicit, unit/format, missing vs zero, threshold classification, no implicit pivot.
- `big_number`: measure, period, comparison — Define latest vs total, sparkline grain, missing periods, baseline, trend calculation and threshold.
- `pop_kpi`: measure, current/prior period — Comparison scope, unequal periods, zero denominator, absolute/relative delta and timezone.
- `comparison_kpi`: current, reference, optional target — Explicit comparison formula, direction of improvement, units, denominator zero and missing baseline.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
