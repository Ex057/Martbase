# Control Chart — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `control_chart` | control chart | NOT_STARTED |

## Role and control contract
ordered domain, observation, phase

baseline, control limit method, bands, phase changes

## Original chart requirements
- `control_chart`: ordered observation, metric, subgroup/baseline — Correct chart method (individuals/subgroups/rates), baseline window, control limits vs target, rule violations, sample sizes and missing periods.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
