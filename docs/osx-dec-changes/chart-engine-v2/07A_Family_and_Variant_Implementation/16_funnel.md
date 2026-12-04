# Funnel — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `funnel` | funnel | NOT_STARTED |

## Role and control contract
ordered stage, value, group

conversion denominator, direction, stage order, label positions

## Original chart requirements
- `funnel`: ordered stage, value, optional cohort — Stage order independent of sort by value; conversion baseline, increasing/non-nested cohort warning, metric-stage compatibility, comparison panels.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
