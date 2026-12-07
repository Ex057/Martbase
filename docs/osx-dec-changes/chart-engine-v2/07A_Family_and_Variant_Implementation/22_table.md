# Table — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `table` | standard | NOT_STARTED |
| `ag-grid-table` | advanced grid | NOT_STARTED |
| `time_table` | time-oriented | NOT_STARTED |

## Role and control contract
standard/advanced grid/time-oriented; raw columns or dimensions/metrics

sorting, paging, totals, freeze, resize/reorder, cell rules, export

## Original chart requirements
- `table`: raw/grouped fields, measures, optional rows — Typed per-column formatting, sorting/pagination, freeze/wrap, totals at full query scope, conditional formatting, row IDs and safe exports.
- `ag-grid-table`: raw/grouped fields and measures — Verify same query/format/permission contract as Table, server pagination, column state persistence, accessible keyboard and export.
- `time_table`: temporal columns, row groups, measures — Ordered periods, relative/calendar grain, comparison/variance, full totals, styling and export.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
