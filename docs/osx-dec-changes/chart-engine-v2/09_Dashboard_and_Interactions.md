# Dashboard and interactions

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## 9. Interactions and Inspect workspaces

Interactions: enable only supported tooltip, click selection, cross-filter, brush, zoom, drill, active metric, drill-through and links. Provide target/filter scope, field mapping and selection mode; preview event payload with authorized semantic IDs. Distinguish selection clearing from chart filter reset. Prevent loops, stale interaction state and cross-chart leakage; support dashboard navigation and native filters. Validate safe URL schemes and permissions. Dashboard authoring controls remain in existing dashboard editor; chart controls never overwrite dashboard layout.

Inspect: tabular views for authorized raw query results, normalized rows, transformed data and visual encoding; distinguish result channels and query grain. Expose effective query plan and SQL only if user authorized; redact sensitive values. Show row/series limits, truncation, null counts, missing periods, warnings, source freshness, runtime version, query/render durations and correlation ID. Provide accessible alternative data representation for charts/maps. Export current authorized data using existing permissions, not debug bypass. Inspect is diagnostic, not an alternative query executor.

## 10. Dialogs, states and workflow continuity

| Surface | Required behavior |
|---|---|
| Create/edit chart | Distinct legacy/V2 entry; retain existing chart ownership, title and routes. |
| Family switch | Compare role compatibility, keep unassigned fields, preserve draft, explicit destructive reset only. |
| Dataset switch | Match by stable IDs/metadata, list unresolved fields and filters, no silent drops. |
| Metric/calculation editor | Typed validation, dependencies, units, permission checks and error localization. |
| Save/Save as | Existing permissions, conflict handling, chart ID continuity, dashboard selection and clear status. |
| Legacy conversion | Read-only preview, parity diagnostics, side-by-side comparison, explicit save-as or authorized migration, reversible snapshot. |
| Dashboard tile | Same renderer as Explore, responsive dimensions, native filter support, resize, refresh, export, error recovery; no editor chrome. |
| Import/export | Versioned spec, dependency validation, unknown-key handling, permissions, preview and reversible migration. |
| Empty/error | Explain cause and corrective action; distinguish missing data, filtered data, invalid spec, permission, network, timeout, render error and disabled feature. |

Loading skeletons must not resemble real data. Maintain previous valid chart only with clear stale notice. No silent fallback to legacy in V2 preview or certification. For saved V2 with runtime disabled, follow master resolver and validated projection policy; otherwise show recoverable unavailable state. Error messages contain no secrets or raw sensitive records.

### WP10 — persistence, dashboard and end-to-end integration
- Integrate V2 save/reopen/Save As, chart list, dashboard add/edit/delete/reorder/tab switching, filter scopes, per-chart customization, native filter options, cross-filter, drill, embed, reports and exports. Keep chart IDs and dashboard positions. Legacy charts must coexist with V2 in the same dashboard. Preserve existing API consumers and legacy import/export contracts.
- Add versioned import/export and migration preview, validate dependencies/permissions, reversible snapshot, optimistic revision handling and atomic metadata operations. Ensure V2 configuration survives all surfaces, not just Explore. Distinguish raw/display export, formula escaping, redaction and full/page totals. Support PNG/SVG/CSV/JSON only where renderer and permissions allow; otherwise meaningful disabled state.
- Gate: mixed dashboard end-to-end tests including hidden tabs, concurrent edits, filter reset/cascade, error isolation, permission tests, migration/revert and runtime/authoring flag permutations.

## Required integration matrix
Explore, dashboard view/edit, tabs, native filters, cross-filters, reports, embedding, export and drill-through: test legacy only, V2 only, mixed dashboard, restricted user, feature flag disabled, failed query and save/reopen. Compare chart IDs and layout JSON before and after dashboard editing.
