# Ranked Variance — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `ranked_variance` | ranked variance | NOT_STARTED |

## Role and control contract
entity, actual, target, optional group

variance type, rank, sort, positive/negative semantics

## Original chart requirements
- `ranked_variance`: entity, actual, target, optional group — Rank by selected variance, signed/absolute semantics, ties, top-N scope, target missing and zero.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
