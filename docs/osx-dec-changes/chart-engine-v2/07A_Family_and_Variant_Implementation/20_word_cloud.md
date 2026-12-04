# Word Cloud — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `word_cloud` | word cloud | NOT_STARTED |

## Role and control contract
term, weight, optional color

token limits, font range, orientation, deterministic seed

## Original chart requirements
- `word_cloud`: term, weight — Aggregate duplicate terms, minimum/maximum font size, negative handling, deterministic layout, accessible ranked alternative.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
