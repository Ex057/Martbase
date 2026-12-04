# Performance Indicator — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `gauge_chart` | radial gauge | NOT_STARTED |
| `bullet` | bullet | NOT_STARTED |

## Role and control contract
gauge/bullet; actual, target, ranges

min/max, bands, angle, markers, threshold labels

## Original chart requirements
- `gauge_chart`: reading, optional target/group — Units, min/max, threshold overlap, legend set mapping, out-of-range warning and multiple readings as panels.
- `bullet`: actual, target, qualitative ranges — Explicit ordered ranges and target role, units, baseline, grouped rows, accessible threshold labels.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
