# Dashboard chart placement stability

Adding a chart could make a chart in another tab disappear. A focused fixture reproduced this in the layout converter. The active grid allocated a row named `ROW-gs-1`, which already belonged to another tab. The shared layout map then pointed both tabs to the newly written row, leaving the original chart definition and placement entity in storage without a path from the dashboard root.

## Changes

- Row allocation is scoped to the grid or tab and checks the full layout map for collisions. Existing row IDs are reused only when the active grid owns the row. Rebuilt row and chart parent paths preserve the surrounding tab hierarchy.
- Chart placement membership is derived from reachable chart components. Detached entities no longer disable their chart in the picker. Dashboard reconciliation handles additions and removals independently, including replacing a chart without changing the number of placements.
- Existing GridStack guards now ignore geometry captured against a stale layout and delayed cleanup from a previous grid. The sidebar callback is registered by visible editable grids, and cleanup removes only the callback belonging to the grid being torn down. An asynchronous metadata response does not re-add a chart removed while loading.
- The fix is preventative. A dashboard saved with corrupted positions may need its prior tab and placement information restored from a known-good export or backup.

## Verification

The converter regression exercises the original collision, an occupied new-format ID, nested tab ancestry and preserved chart identity. The dashboard reconciliation test covers alternate charts with the same placement count. Browser verification should exercise button and drag/drop additions, tab switching, and save/reload with real dashboard data.
