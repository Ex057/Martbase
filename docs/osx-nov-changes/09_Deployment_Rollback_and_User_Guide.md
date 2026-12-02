# Deployment, rollback and analyst guide

**Head:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3`

## Deployment

### Backend

The DHIS2 serving changes land through the existing migration framework.
No new environment variables or external services are required for
native DHIS2 Bar / Pie.

```bash
# From repo root (activate the pinned virtualenv first)
superset db upgrade
superset init
```

### Frontend

The native plugins are registered in `MainPreset.js`; no build-flag changes
are needed.

```bash
cd superset-frontend
npm ci
npm run build
```

### Feature flags

| Flag | Purpose | Default on this branch |
| --- | --- | --- |
| `AG_GRID_TABLE` | Enables `ag-grid-table` key | Unchanged |
| `POP_KPI` | Enables `pop_kpi` key | Unchanged |
| DHIS2 chart flags | None added — `dhis2_bar` / `dhis2_pie` always registered | — |

## Upgrade order

1. Upgrade backend first (`superset db upgrade`).
2. Rebuild the serving manifest (lazy rebuild via stale-manifest path, or
   explicit admin trigger).
3. Deploy frontend bundle.
4. Verify a pilot dashboard: open, add a chart to a non-active tab, save,
   reload. Confirm both tabs still show their expected charts (G27 regression
   check).

## Rollback

- **Code rollback:** revert to the previous commit. Native DHIS2 plugin keys
  (`dhis2_bar`, `dhis2_pie`) become unknown — saved charts that used them
  render the standard "unknown viz type" state until the author switches
  them to a generic plugin. Generic saved charts are unaffected.
- **Dashboard positions:** no destructive migration. Row IDs allocated under
  the new allocator remain valid after rollback, just not reused.
- **Serving manifest:** stale-manifest path can rebuild from the previous
  schema; downgrade requires the previous backend binary.

## Analyst instructions — DHIS2 Bar

1. In **Chart** menu pick **DHIS2 Bar**.
2. Under **Data items**, choose one or more measures.
3. Assign each measure / dimension to:
   - **Categories (X)** — single or **Selected variables**.
   - **Series** — optional colour breakdown.
   - **Panels** — one chart per panel value.
   - **Filters** — independent scope.
4. Press **Swap** to exchange Categories and Series while preserving filters.
5. The orientation toggle is independent — horizontal or vertical.
6. Any assignment that is incompatible with a selected measure's
   disaggregation appears in the validation banner above the chart.

## Analyst instructions — DHIS2 Pie

1. Pick **DHIS2 Pie**.
2. Choose measures.
3. Set **Slice mode**:
   - **Auto** — composition if components are confirmed, else one pie per
     measure.
   - **Selected variables** — measure names as slices (requires a confirmed
     component set).
   - **Dimension** — eligible categorical breakdown of a single measure.
4. For **Auto** mode with no prior relationship, confirm the component set
   in the dialog. The confirmation is persisted with the chart.
5. **Panels** produces one pie per panel value.

## Dashboard editor

- Add charts via the sidebar picker; the **Added** indicator reflects
  reachable placements.
- Rapid add / drag / resize / tab switch / undo-redo is covered by the
  G27 regression tests; existing behaviour has been strengthened, not
  changed from the analyst's perspective.

## Known limitations

- See `11_Release_Notes_and_Handover.md` for the full list.
- DHIS2 Map / UG Maps still emit a `COUNT(*)` fallback when no metric is
  selected to avoid a backend 500; the renderer does not yet surface a
  validation banner for this case (G16 open).
