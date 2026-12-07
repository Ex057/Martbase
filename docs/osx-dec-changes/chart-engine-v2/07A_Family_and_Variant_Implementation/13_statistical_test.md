# Statistical Test — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `paired_ttest` | paired t-test | NOT_STARTED |

## Role and control contract
paired t-test; pair key, observations A/B, grouping

method, significance, confidence interval, assumptions, complete pairs

## Original chart requirements
- `paired_ttest`: paired measures, observation ID, groups — Pair by stable ID, exclude incomplete pairs consistently, effect size/CI/sample size, assumptions and no inference from preaggregated pairs.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
