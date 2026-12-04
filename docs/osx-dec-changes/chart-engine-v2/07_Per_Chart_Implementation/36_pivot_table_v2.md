# Pivot Table — pivot_table_v2

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `pivot_table_v2`
- V2 family: `pivot` (Pivot Table)
- Variant: cross-tab
- Status: NOT_STARTED

## Source audit requirements
- Role contract: rows, columns, measures, measure names
- Acceptance: Move measures across axes, transpose, correct non-additive subtotals, sparse cells, custom sort measure, full-data vs visible totals, truncation; prior docs note first-metric sort risk.

## Family UI contract
- Roles: cross-tab/period pivot; rows, columns, values
- Controls: aggregation, subtotals, transpose, expand/collapse, measure placement

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
