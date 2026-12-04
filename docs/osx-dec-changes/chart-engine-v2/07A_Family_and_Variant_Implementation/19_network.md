# Network Graph — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `graph_chart` | graph | NOT_STARTED |

## Role and control contract
nodes/edges, weight, category

layout, force parameters, node/edge styles, dragging, roaming

## Original chart requirements
- `graph_chart`: source/target, weight, node category/size — Separate edge and node attributes, duplicate links, directedness, self-links, layout/physics, node/edge selections.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
