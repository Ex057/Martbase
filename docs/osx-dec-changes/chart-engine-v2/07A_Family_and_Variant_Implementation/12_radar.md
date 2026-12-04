# Radar — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `radar` | radar | NOT_STARTED |

## Role and control contract
spokes, values, series

spoke scale, normalization, shape, axis order

## Original chart requirements
- `radar`: spokes = dimensions or measures; values, series — Independent scales and normalization disclosure, comparable units, minimum spoke count, no Cartesian axis controls.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
