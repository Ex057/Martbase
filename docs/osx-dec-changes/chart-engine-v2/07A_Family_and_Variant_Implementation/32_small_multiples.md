# Small Multiples — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `small_multiples` | faceted child charts | NOT_STARTED |

## Role and control contract
child family/variant, facets, child roles

shared/independent scale, grid, panel limit, pagination

## Original chart requirements
- `small_multiples`: child chart roles, facet rows/columns — Shared/independent scales, facet order and limits, per-panel query grain, empty panels, consistent legends and export.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
