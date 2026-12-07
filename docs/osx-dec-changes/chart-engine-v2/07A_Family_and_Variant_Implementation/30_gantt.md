# Gantt — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `gantt_chart` | timeline | NOT_STARTED |

## Role and control contract
task, start, end, series, optional milestone

date range, overlap, duration, timezone, task grouping

## Original chart requirements
- `gantt_chart`: task ID, start/end, group, progress — Invalid/reversed dates, milestones, timezone, overlap/dependencies where supported, timeline zoom and row sort.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
