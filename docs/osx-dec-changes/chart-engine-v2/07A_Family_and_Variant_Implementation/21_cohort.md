# Cohort Cascade — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `cohort_cascade` | cohort cascade | NOT_STARTED |

## Role and control contract
ordered measures/stages, cohort/group

stage denominator, orientation, cohort selection, missing stages

## Original chart requirements
- `cohort_cascade`: stage/measure names, value, cohort — Cohort identity and same denominator, preserve grouped rows, missing stages, conversion and cumulative drop-off, prevent invalid ordering.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
