# Heatmap — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `heatmap_v2` | matrix | NOT_STARTED |
| `cal_heatmap` | calendar | NOT_STARTED |

## Role and control contract
matrix/calendar; X/Y or date, cell value

classification, normalization, calendar locale, missing tiles

## Original chart requirements
- `heatmap_v2`: X dimension, Y dimension, colour measure — CE-01/06; bridge must preserve two dimensional keys; distinct axes, bins, null cells, normalization scope, numeric legend and custom thresholds.
- `cal_heatmap`: date, colour measure — Date grain, week start/timezone, leap days, missing dates, colour bins and year panels.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
