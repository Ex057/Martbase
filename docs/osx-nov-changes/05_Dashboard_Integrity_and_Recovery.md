# Dashboard integrity and recovery (G27)

**Head:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3`
**Resolved in commit:** `4ea02b1` "Preserve dashboard chart placements across tabs"

See also [`dashboard-chart-placement.md`](dashboard-chart-placement.md).

## Confirmed defect at baseline

`widgetsToLayout` in `gridstackConverter.ts` (upstream baseline) generated
fallback row IDs as `ROW-gs-${rowIdx}` and tracked IDs only within the
current conversion. All tabs and grids shared the dashboard entity map, so
when the fallback collided with an existing row owned by another tab the
converter overwrote that row's children. The other tab's reference went
stale, its chart became unreachable and the newly added chart could appear
in its place.

### Deterministic reproduction

1. Tab A: `ROW-A → CHART-A`, then direct child `CHART-C`.
2. Tab B: `ROW-gs-1 → CHART-B`.
3. Call `layoutToWidgets(layout, 'Tab-A')` → `widgetsToLayout(widgets, layout, 'Tab-A')`.
4. Read Tab B: before the conversion returns `CHART-B`; after it returns `CHART-C`.

The `CHART-B` entity remains in the map but is unreachable.

## Invariant on fix

> **Adding chart C:** the committed reachable placements equal the previous
> reachable placements plus C. Component IDs and chart IDs are compared
> separately. For resize or drag within the same container, geometry updates
> never remove an unrelated placement. An explicit delete or move is the only
> operation that may remove an edge from its existing parent, with the
> destination link created atomically for move.

## Fix implementation

`superset-frontend/src/dashboard/util/gridstackConverter.ts:174-203`

- Maintains a `usedRowIds` Set per conversion.
- Allocates new IDs with `ROW-gs-{gridId}-{rowIdx}-{suffix}`.
- Collision guard: `while (layout[rowId] || usedRowIds.has(rowId)) { bumpSuffix(); }`
- Preserves siblings, other tabs, row metadata, chart IDs and tile IDs.

## Regression tests

Covered by:

- `superset-frontend/src/dashboard/util/gridstackConverter.test.ts` — reuse,
  collision, cross-tab ownership, async metadata races.
- `superset-frontend/src/dashboard/components/__tests__` — grid lifecycle,
  portal target, chart reconciliation when membership changes.
- Converter reproduction fixture (see `chart-audit-status.md`).

## Safe diagnostic for existing broken dashboards

A read-only verification procedure:

```python
# Pseudocode — run in a maintenance shell
for dashboard_id in TARGET_DASHBOARDS:
    positions = read_dashboard_positions(dashboard_id)
    reachable = extract_chart_ids_from_layout(positions)
    associated = read_dashboard_chart_relations(dashboard_id)
    orphans = associated - reachable
    duplicate_parents = find_duplicate_parent_edges(positions)
    missing_refs = find_dangling_references(positions)
    report({
        "dashboard": dashboard_id,
        "reachable": reachable,
        "orphans": orphans,
        "duplicate_parents": duplicate_parents,
        "missing_refs": missing_refs,
    })
```

Recommended principles:

1. **Never mutate production without a backup.** Take a dashboard export
   (JSON or SQL) before any repair.
2. **Prefer evidence-based restoration.** If a prior dashboard revision or
   export is available, lift the lost placement from there rather than
   inferring from title.
3. **Preserve the chart definitions** — never delete a chart because its
   placement is lost. Charts may still be referenced from other dashboards.
4. **Dry-run every repair.** Emit a diff of position changes for review
   before applying.

## Save / hydrate validation

The directive also required validation at save and hydrate time. On this
branch:

- `superset-frontend/src/dashboard/components/Header/index.jsx:1153-1174` —
  position snapshot pre-save.
- `superset-frontend/src/dashboard/actions/dashboardState.js:442-474` — PUT
  payload construction.
- `superset/commands/dashboard/update.py:63-73` — update command boundary.
- `superset/daos/dashboard.py:194-232` — association / position write.

Residual verification work (listed open in `chart-audit-status.md`):

- Deployed browser replay with concurrent-edit scenarios.
- Recovery flow for dashboards damaged before commit `4ea02b1`.

Both are flagged in `11_Release_Notes_and_Handover.md`.
