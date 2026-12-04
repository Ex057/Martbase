# Box Plot — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `box_plot` | box / whisker | NOT_STARTED |

## Role and control contract
observation, group, optional facets

quantiles, whiskers, outliers, sample count

## Original chart requirements
- `box_plot`: raw value, group, optional facet — Verify observation grain; quartile method, whisker/outliers, sample size, grouped measures and explicit handling of summary-stat input.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
