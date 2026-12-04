# Flow Diagram — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `sankey_v2` | sankey | NOT_STARTED |
| `chord` | chord | NOT_STARTED |

## Role and control contract
sankey/chord; source, target, weight

direction, edge grouping, flow scale, cycles, labels

## Original chart requirements
- `sankey_v2`: source, target, flow weight, optional stage — Stable node/edge keys, aggregate duplicate edges, negative/cycle policy, stage identity, flow conservation warnings, tooltips.
- `chord`: source/target, weight — Direction and symmetric matrix semantics, ordering, duplicate flows, nonnegative validation, labels.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
