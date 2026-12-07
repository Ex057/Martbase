# Pie & Polar — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `pie` | pie / donut | NOT_STARTED |
| `rose` | rose / radial area | NOT_STARTED |

## Role and control contract
pie/donut/rose; slice, value, color, facet

inner radius, angle, order, Other, percent denominator, radial sizing

## Original chart requirements
- `pie`: slice category, nonnegative size, optional facet — CE-01/06; metric-only slices, dimension slices, per-measure panels; no multi-dimension phantom categories; denominator, overlap warning, zero/negative policy, Other bucket and label format.
- `rose`: angular category, radial value, series — Separate angle/radius encoding; area vs radius semantics, nonnegative data, cyclic sort and denominator.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
