# Hierarchy Chart — tree_chart

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `tree_chart`
- V2 family: `hierarchy` (Hierarchy Chart)
- Variant: tree
- Status: NOT_STARTED

## Source audit requirements
- Role contract: hierarchy path or parent/child, optional size/colour
- Acceptance: Stable node IDs, cycles/orphans/multiple roots, expansion state, label and relationship semantics.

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
