# Time Series Analysis — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `compare` | period change | NOT_STARTED |
| `horizon` | horizon bands | NOT_STARTED |

## Role and control contract
period change/horizon; temporal domain, values, series

baseline, frequency, alignment, bands, missing periods

## Original chart requirements
- `compare`: time, measure(s), comparison baseline — Absolute vs percent/index, baseline definition, zero denominator, aligned periods and independent series style.
- `horizon`: time, measure, series — Band count, positive/negative encoding, shared scale, missing intervals, legend and accessible alternative.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
