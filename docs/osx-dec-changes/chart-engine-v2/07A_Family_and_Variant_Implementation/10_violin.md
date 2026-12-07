# Violin Plot — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `violin_distribution` | violin | NOT_STARTED |

## Role and control contract
observation, grouping

kernel, bandwidth, density normalization, orientation

## Original chart requirements
- `violin_distribution`: raw value, group, optional facet — KDE bandwidth/kernel, small sample warning, common vs independent density scaling, orientation, raw points and quantiles.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
