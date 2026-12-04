# Line — echarts_timeseries_line

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `echarts_timeseries_line`
- V2 family: `line` (Line)
- Variant: straight
- Status: NOT_STARTED

## Source audit requirements
- Role contract: ordered category/time, values, series
- Acceptance: CE-01; chronological vs nominal ordering, missing gaps, interpolation, markers, multiple axes, forecast only for time.

## Family UI contract
- Roles: straight/smooth/step; domain, values, series, facets
- Controls: interpolation, step position, marker, gaps, time spacing, confidence bands

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
