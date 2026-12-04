# Flow Diagram — sankey_v2

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Legacy-to-V2 contract
- Legacy key: `sankey_v2`
- V2 family: `flow` (Flow Diagram)
- Variant: sankey
- Status: NOT_STARTED

## Source audit requirements
- Role contract: source, target, flow weight, optional stage
- Acceptance: Stable node/edge keys, aggregate duplicate edges, negative/cycle policy, stage identity, flow conservation warnings, tooltips.

## Family UI contract
- Roles: sankey/chord; source, target, weight
- Controls: direction, edge grouping, flow scale, cycles, labels

## Implementation and acceptance checklist
- [ ] Inspect original registration, buildQuery, transformProps, control panel, renderer and tests; list every control and default.
- [ ] Implement typed capability, compiler and renderer strategy; verify valid/invalid roles and data grain.
- [ ] Preserve original unique options, styling, interactions, exports and permissions.
- [ ] Verify legacy preset import and explicit migration, save/reopen, dashboard mixed-engine use and numerical oracle.
- [ ] Execute applicable CE/H/T/UI tests and record commit, command, exit status and evidence.

## Evidence
No implementation or tests executed. Populate feature-parity.json and options.json with actual discovered controls; record any blocker.
