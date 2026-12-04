# Combination Chart — echarts_timeseries

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `echarts_timeseries`
- V2 family: `combination` (Combination Chart)
- Variant: generic
- Status: NOT_STARTED

## Source audit requirements
- Role contract: category/time, values, series, facets
- Acceptance: CE-01/03/04/18; arbitrary categorical X, typed time, measure pivot, independent series overrides and query reuse.

## Family UI contract
- Roles: generic/mixed; shared domain, value series, axis assignment
- Controls: per-series mark, independent axes, unit, synchronized zoom

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
