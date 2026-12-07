# Heatmap — heatmap_v2

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `heatmap_v2`
- V2 family: `heatmap` (Heatmap)
- Variant: matrix
- Status: NOT_STARTED

## Source audit requirements
- Role contract: X dimension, Y dimension, colour measure
- Acceptance: CE-01/06; bridge must preserve two dimensional keys; distinct axes, bins, null cells, normalization scope, numeric legend and custom thresholds.

## Family UI contract
- Roles: matrix/calendar; X/Y or date, cell value
- Controls: classification, normalization, calendar locale, missing tiles

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
