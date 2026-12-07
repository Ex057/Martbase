# Rollout and rollback

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## 7. Release and regression guardrails

| Gate | Mandatory evidence |
|---|---|
| G0 | Baseline frozen, real registry/option inventory and source HEAD recorded. |
| G1 | Legacy remains default; flag-off baseline identical except explicitly tested fixes. |
| G2 | Each adapter passes semantic and valid/invalid role contracts. |
| G3 | All exposed options have executed effect and persistence tests. |
| G4 | Explore/dashboard/embedded/report/export and migration/revert behavior verified. |
| G5 | Security, RLS, accessibility, performance and resource lifecycle verified. |
| G6 | Full build/tests, mixed dashboards, staging opt-in and rollback rehearsal passed. |
| G7 | Final release approval external to this implementation task; no automatic default switch. |

Regression baseline must cover existing chart creation, editing, filtering, dashboard chart placements across tabs, chart picker, chart colours, saved legend sets, metric switching, native filters, relative periods, chart type switching, staged datasets, ClickHouse/PostgreSQL integration, reports/export and feature flags. Keep original screenshots and saved JSON; distinguish legitimate approved corrections from regressions. Do not update snapshots to hide unexpected differences. Add tests at compiler, adapter, backend, integration and browser layers. Use repository test runners and scripts discovered in WP00 rather than assuming tool versions. Never disable tests or relax security to get green builds.

Rollout sequence: development flag-off → isolated preview and automated fixtures → staging allowlist and sampled shadow comparison → explicit opt-in migration preview for selected charts → monitored pilot → separate production decision. The entire V2 catalogue must be implemented and certified even if pilot allowlist starts small. Legacy remains supported throughout. Backout: disable authoring/shadow, retain reader for saved V2, revert scoped chart migrations from snapshots only with revision checks, disable specific faulty adapters, revert deployment via tested release mechanism, preserve data and chart IDs. Never blindly downgrade database migrations or delete saved V2 specs. No claim of zero regression without evidence; security and analytical correctness failures block release regardless of percentage.

### F4.3 Migration and rollback requirements

- Prefer additive database changes and versioned JSON. No destructive removal of existing columns or chart configuration during introduction.
- Migrations are idempotent and resumable; verify fresh install and upgrade from supported deployed versions, and rollback in a disposable database.
- Maintain a chart-level opt-in and an audited migration preview with old/new data comparison. Preserve immutable original snapshots and record schema revision.
- Version custom legend sets and classify whether charts follow latest or pin a revision. Deleted/inactive definitions used by existing charts must remain reproducible where authorized.
- Release rollback must include compatible renderer, database schema, cached data and new-format chart behavior; disabling authoring alone must not hide previously saved V2 charts.
- Use the user's single-branch workflow: work on `martbasev1`, small reviewable commits, no additional branches or PRs without approval. Use feature flags, local fixtures and deployment isolation for safe incremental work. Do not force-push, rewrite published history, or delete references.

## Operational rehearsal
Record staging version, flag matrix, test dashboard, saved V2 reader behavior, failure injection, rollback result and operator approval. Production default change is outside authorization.
