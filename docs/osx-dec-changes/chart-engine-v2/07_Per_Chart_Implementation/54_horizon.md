# Time Series Analysis — horizon

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `horizon`
- V2 family: `time_analysis` (Time Series Analysis)
- Variant: horizon bands
- Status: NOT_STARTED

## Source audit requirements
- Role contract: time, measure, series
- Acceptance: Band count, positive/negative encoding, shared scale, missing intervals, legend and accessible alternative.

## Family UI contract
- Roles: period change/horizon; temporal domain, values, series
- Controls: baseline, frequency, alignment, bands, missing periods

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
