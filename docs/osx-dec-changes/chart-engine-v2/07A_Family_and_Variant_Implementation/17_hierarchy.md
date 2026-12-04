# Hierarchy Chart — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `treemap_v2` | treemap | NOT_STARTED |
| `sunburst_v2` | sunburst | NOT_STARTED |
| `partition` | partition | NOT_STARTED |
| `tree_chart` | tree | NOT_STARTED |

## Role and control contract
treemap/sunburst/partition/tree; path or parent/child, weight, color

depth, traversal, layout, orphan/cycle validation, drill

## Original chart requirements
- `treemap_v2`: hierarchy, nonnegative area, optional colour metric — Preserve hierarchy IDs, additive rollup, independent area/colour, drill path, small-node labels, null/negative policy.
- `sunburst_v2`: ordered hierarchy, size — Hierarchy preservation, parent totals, duplicate labels at different depths, depth/colour, drill and labels.
- `partition`: hierarchy, metric — Validate legacy statistical and time options; hierarchy rollups, drill path, compatible migration to modern hierarchy renderer.
- `tree_chart`: hierarchy path or parent/child, optional size/colour — Stable node IDs, cycles/orphans/multiple roots, expansion state, label and relationship semantics.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
