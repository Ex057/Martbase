# Small Multiples — small_multiples

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `small_multiples`
- V2 family: `small_multiples` (Small Multiples)
- Variant: faceted child charts
- Status: NOT_STARTED

## Source audit requirements
- Role contract: child chart roles, facet rows/columns
- Acceptance: Shared/independent scales, facet order and limits, per-panel query grain, empty panels, consistent legends and export.

## Family UI contract
- Roles: child family/variant, facets, child roles
- Controls: shared/independent scale, grid, panel limit, pagination

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
