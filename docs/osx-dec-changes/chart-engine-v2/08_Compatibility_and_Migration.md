# Compatibility and migration

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

### F4.2 Compatibility strategy

Use an additive versioned chart spec, with a legacy adapter. New reader understands both versions. Existing saved charts remain on their original renderer pathway by default. V2 authoring is feature-gated initially; V2 rendering is supported independently of the authoring flag. Retain original form data in a recoverable compatibility representation. Never overwrite old chart records simply because they were opened.

For legacy tri-state migration, reconstruct the effective original layout using the actual plugin behavior and saved roles, not the intended meaning of the label alone. If a historical configuration depended on a bug, preserve the old result until an explicit migration/correction is accepted. Introduce a separate fix notice where analytical correctness requires intervention. Test false, true, 'off', 'on', 'auto', null, missing, invalid strings, and layouts with/without an explicit category field for each applicable adapter. Do not migrate an unsupported variable-axis selection into an invented role.

Maintain legacy viz_type aliases and migrations for `dhis2_bar` and `dhis2_pie`; validate that chart ID, dashboard references and saved configuration remain valid. Keep read compatibility across API, Explore, dashboard, public/embedded chart, reports and import. Only enable V2 for a plugin after its entire option-effect and role contract passes. Fall back to the original adapter on unsupported legacy configurations, not on authorization or data correctness errors. An invalid V2 chart must report why it is invalid; do not display a different chart silently.

### F4.3 Migration and rollback requirements

- Prefer additive database changes and versioned JSON. No destructive removal of existing columns or chart configuration during introduction.
- Migrations are idempotent and resumable; verify fresh install and upgrade from supported deployed versions, and rollback in a disposable database.
- Maintain a chart-level opt-in and an audited migration preview with old/new data comparison. Preserve immutable original snapshots and record schema revision.
- Version custom legend sets and classify whether charts follow latest or pin a revision. Deleted/inactive definitions used by existing charts must remain reproducible where authorized.
- Release rollback must include compatible renderer, database schema, cached data and new-format chart behavior; disabling authoring alone must not hide previously saved V2 charts.
- Use the user's single-branch workflow: work on `martbasev1`, small reviewable commits, no additional branches or PRs without approval. Use feature flags, local fixtures and deployment isolation for safe incremental work. Do not force-push, rewrite published history, or delete references.

### WP10 — persistence, dashboard and end-to-end integration
- Integrate V2 save/reopen/Save As, chart list, dashboard add/edit/delete/reorder/tab switching, filter scopes, per-chart customization, native filter options, cross-filter, drill, embed, reports and exports. Keep chart IDs and dashboard positions. Legacy charts must coexist with V2 in the same dashboard. Preserve existing API consumers and legacy import/export contracts.
- Add versioned import/export and migration preview, validate dependencies/permissions, reversible snapshot, optimistic revision handling and atomic metadata operations. Ensure V2 configuration survives all surfaces, not just Explore. Distinguish raw/display export, formula escaping, redaction and full/page totals. Support PNG/SVG/CSV/JSON only where renderer and permissions allow; otherwise meaningful disabled state.
- Gate: mixed dashboard end-to-end tests including hidden tabs, concurrent edits, filter reset/cascade, error isolation, permission tests, migration/revert and runtime/authoring flag permutations.

Preserve legacy aliases, saved IDs, chart titles, configuration, dashboard position and authorization. Migration preview must be read-only until explicit commit; preserve revision snapshots and avoid automatic bulk conversion. Verify rollback with V2 charts already saved.
