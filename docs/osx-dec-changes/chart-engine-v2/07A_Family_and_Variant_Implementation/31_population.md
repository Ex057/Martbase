# Population Pyramid — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `age_sex_pyramid` | age / sex | NOT_STARTED |

## Role and control contract
age, sex/category, count, baseline

age ordering, mirrored values, unknown categories, percent scope

## Original chart requirements
- `age_sex_pyramid`: age band, sex/category, count, optional baseline — Age ordering, nonbinary/unknown handling, percentage denominator, symmetric scale, signed display not negative population.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
