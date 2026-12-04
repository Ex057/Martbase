# Scatter & Bubble — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `echarts_timeseries_scatter` | scatter | NOT_STARTED |
| `bubble_v2` | bubble | NOT_STARTED |
| `bubble` | bubble | NOT_STARTED |

## Role and control contract
scatter/bubble/legacy parity; X numeric, Y numeric, entity, size, color

size domain, area proportionality, opacity, jitter, regression, sampling

## Original chart requirements
- `echarts_timeseries_scatter`: quantitative or temporal X, quantitative Y, entity, colour — Distinguish true XY scatter from category dots; regression on appropriate data, avoid implicit metric pivot; numeric X/Y independent formatting.
- `bubble_v2`: X/Y/size measures, entity, colour — Independent measure mappings, size by area not radius, zero/negative size, overlapping points, units and tooltip.
- `bubble`: X/Y/size/entity/series — Capability parity or migration to modern bubble; preserve legacy saved charts, no unsafe implicit pivot.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
