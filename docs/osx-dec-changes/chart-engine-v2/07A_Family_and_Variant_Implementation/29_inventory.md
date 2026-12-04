# Inventory Status — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `stock_status` | stock status | NOT_STARTED |

## Role and control contract
commodity, stock, consumption, incoming

consumption period, units, stockout/missing, thresholds

## Original chart requirements
- `stock_status`: commodity, stock, consumption, incoming — Units/time alignment, months-of-stock formula, AMC zero, missing/negative stock, thresholds and status legend.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
