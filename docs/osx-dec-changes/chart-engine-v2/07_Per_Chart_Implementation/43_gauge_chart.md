# Performance Indicator — gauge_chart

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `gauge_chart`
- V2 family: `performance` (Performance Indicator)
- Variant: radial gauge
- Status: NOT_STARTED

## Source audit requirements
- Role contract: reading, optional target/group
- Acceptance: Units, min/max, threshold overlap, legend set mapping, out-of-range warning and multiple readings as panels.

## Family UI contract
- Roles: gauge/bullet; actual, target, ranges
- Controls: min/max, bands, angle, markers, threshold labels

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
