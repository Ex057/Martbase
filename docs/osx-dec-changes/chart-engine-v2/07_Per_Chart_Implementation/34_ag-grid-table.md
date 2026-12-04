# Table — ag-grid-table

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `ag-grid-table`
- V2 family: `table` (Table)
- Variant: advanced grid
- Status: NOT_STARTED

## Source audit requirements
- Role contract: raw/grouped fields and measures
- Acceptance: Verify same query/format/permission contract as Table, server pagination, column state persistence, accessible keyboard and export.

## Family UI contract
- Roles: standard/advanced grid/time-oriented; raw columns or dimensions/metrics
- Controls: sorting, paging, totals, freeze, resize/reorder, cell rules, export

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
