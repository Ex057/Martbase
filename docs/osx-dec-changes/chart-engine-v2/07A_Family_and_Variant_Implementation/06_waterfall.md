# Waterfall — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `waterfall` | waterfall | NOT_STARTED |

## Role and control contract
category/stage, delta, total/subtotal

running balance, start/end, sign colors and ordering

## Original chart requirements
- `waterfall`: ordered category, signed delta, total/subtotal role — Explicit starting value, total semantics and order, no cumulative double application, negative changes, labels.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
