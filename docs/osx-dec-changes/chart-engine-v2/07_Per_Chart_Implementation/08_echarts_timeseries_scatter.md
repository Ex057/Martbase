# Scatter & Bubble — echarts_timeseries_scatter

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `echarts_timeseries_scatter`
- V2 family: `scatter` (Scatter & Bubble)
- Variant: scatter
- Status: NOT_STARTED

## Source audit requirements
- Role contract: quantitative or temporal X, quantitative Y, entity, colour
- Acceptance: Distinguish true XY scatter from category dots; regression on appropriate data, avoid implicit metric pivot; numeric X/Y independent formatting.

## Family UI contract
- Roles: scatter/bubble/legacy parity; X numeric, Y numeric, entity, size, color
- Controls: size domain, area proportionality, opacity, jitter, regression, sampling

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
