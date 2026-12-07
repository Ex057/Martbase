# Hierarchy Chart — partition

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `partition`
- V2 family: `hierarchy` (Hierarchy Chart)
- Variant: partition
- Status: NOT_STARTED

## Source audit requirements
- Role contract: hierarchy, metric
- Acceptance: Validate legacy statistical and time options; hierarchy rollups, drill path, compatible migration to modern hierarchy renderer.

## Family UI contract
- Roles: treemap/sunburst/partition/tree; path or parent/child, weight, color
- Controls: depth, traversal, layout, orphan/cycle validation, drill

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
