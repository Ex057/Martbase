# Line — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `echarts_timeseries_line` | straight | NOT_STARTED |
| `echarts_timeseries_smooth` | smooth | NOT_STARTED |
| `echarts_timeseries_step` | step | NOT_STARTED |

## Role and control contract
straight/smooth/step; domain, values, series, facets

interpolation, step position, marker, gaps, time spacing, confidence bands

## Original chart requirements
- `echarts_timeseries_line`: ordered category/time, values, series — CE-01; chronological vs nominal ordering, missing gaps, interpolation, markers, multiple axes, forecast only for time.
- `echarts_timeseries_smooth`: ordered X, values, series — Same as line; smoothing must not imply fabricated observations; prevent crossing impossible domains.
- `echarts_timeseries_step`: ordered X, values, series — Explicit before/after/mid step, missing intervals, stable sort and scale.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
