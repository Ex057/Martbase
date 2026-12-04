# Parallel Coordinates — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `para` | parallel | NOT_STARTED |

## Role and control contract
numeric axes, entity, color

axis order, scaling, brushing, missing values

## Original chart requirements
- `para`: ordered quantitative axes, entity, colour — Per-axis units/scale/order, brushing, null gaps and high-cardinality sampling disclosure.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
