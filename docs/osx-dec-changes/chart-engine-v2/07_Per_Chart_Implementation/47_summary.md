# Metric Display — summary

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `summary`
- V2 family: `metric_display` (Metric Display)
- Variant: summary
- Status: NOT_STARTED

## Source audit requirements
- Role contract: measures, groups, optional temporal trend
- Acceptance: Correct per-group trends, card ordering, independent format, no synthetic pivot on authored layout.

## Family UI contract
- Roles: ticker/slideshow/summary; measures, optional group/time
- Controls: card arrangement, trend, interval, playback, pause, accessible navigation

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
