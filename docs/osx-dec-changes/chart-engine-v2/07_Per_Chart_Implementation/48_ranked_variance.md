# Ranked Variance — ranked_variance

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `ranked_variance`
- V2 family: `ranked_variance` (Ranked Variance)
- Variant: ranked variance
- Status: NOT_STARTED

## Source audit requirements
- Role contract: entity, actual, target, optional group
- Acceptance: Rank by selected variance, signed/absolute semantics, ties, top-N scope, target missing and zero.

## Family UI contract
- Roles: entity, actual, target, optional group
- Controls: variance type, rank, sort, positive/negative semantics

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
