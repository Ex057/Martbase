# Security, performance and compatibility

**Head:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3`

## Authorization and row-level security

- All DHIS2 chart queries use the standard Superset query pipeline. The
  dataset's SQL Lab / security settings, row-level security rules, and role
  permissions therefore apply to DHIS2 Bar / Pie exactly as they do to the
  generic plugins.
- Option discovery in `superset/dhis2/staged_dataset_api.py:1296-1361` goes
  through the authorized dataset endpoint; it does not bypass dataset
  permissions.
- Native filter controls remain gated by existing feature flags.

## SQL construction and input validation

- `dhis2ColumnFilterClauses` emits structured filter dicts for the
  Superset query context; no raw user-value is interpolated into SQL.
- `DHIS2Charts/buildQuery.ts` builds `expressionType: 'SQL'` metric wrappers
  only from server-registered aggregate functions (`SUM`, `AVG`, `MIN`,
  `MAX`, `COUNT`). The column name is a column object or previously
  registered identifier.
- Monthly-only sentinel `NO_MONTHLY_PERIOD` is a non-matching literal; it
  cannot be exploited to widen a result.

## Cache isolation

- Cache keys carry the effective layout (metric IDs, source instance,
  option IDs) via the identity tuples described in
  `03_Architecture_and_Semantic_Contracts.md`. Two authors with distinct
  dataset scopes never share a cache entry.

## Actual serving binding

- The consolidated ClickHouse mart is the preferred binding
  (`clickhouse_build_service.py:586-725`).
- When unavailable, the DuckDB staging DB serves the equivalent columns.
- The legacy ClickHouse serving path uses `sumOrNull`; the mart path uses
  `avgOrNull` for indicators.
- The DHIS2 timeseries override (`query_context_factory.py:176-254`)
  recognizes direct DHIS2 URI/backend when configured.

**Verification status:** no live mart in this session — serving binding
listed from code, not confirmed against a running cluster.

## Performance

| Benchmark | Status |
| --- | --- |
| Representative chart query cold latency | **Not run** — no benchmark environment |
| Dashboard edit (add chart) warm latency | **Not run** |
| Request deduplication / cancellation | Existing Superset behavior retained; no regression expected because converter changes do not alter network paths |
| Bounded query limits | Existing Superset row/column caps apply |

The directive forbids inventing performance numbers. None are claimed.

## Compatibility

- **Saved charts:** native DHIS2 plugins coexist with generic plugins —
  saved generic payloads continue to render under their original plugin.
- **Dashboard positions:** converter normalizes row IDs on next save; older
  positions remain readable.
- **Chart import/export:** standard Superset JSON format; `dhis2_*`
  form-data keys are passed through as additional properties.
- **Database engines:** ClickHouse, DuckDB, PostgreSQL — no new engine
  requirement introduced.
- **Serving manifest:** v8 is published lazily by the stale-manifest rebuild
  path.

## Migration verification

- No destructive migrations added in this pass.
- Prior commits on this branch extended `superset/dhis2/*` but did not
  introduce schema-destructive changes; see `git log`.

## Open security / performance items

- RLS unit tests against native Bar / Pie in a multi-tenant fixture.
- Benchmark harness for a representative 10M-row mart.
- Load test for the ClickHouse wide-projection SQL.
