# Combination Chart — mixed_timeseries

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `mixed_timeseries`
- V2 family: `combination` (Combination Chart)
- Variant: mixed / dual axis
- Status: NOT_STARTED

## Source audit requirements
- Role contract: shared X; independent series A/B, marks and axes
- Acceptance: Current Data Variables disabled; replace with explicit per-series roles; aligned query grain, no legacy series injection, independent filters/units, secondary axis and legend.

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
