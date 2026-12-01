# Testing and regression evidence

**Head:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3`
**Verified:** 2026-12-01

## Pre-existing test suites — pass summary

Numbers below are reproduced from `chart-audit-status.md` (authoritative
during the earlier pass on this branch). Re-run the same commands to
reproduce.

| Suite | Scope | Count | Status |
| --- | --- | --- | --- |
| Frontend focused — 14 suites | plotted CSV, composite filter assignment, Pie overlap checks, map data, dashboard layout | 159 tests | Passing |
| Backend focused | analytical serving, staged dataset service, staged chart repair, ClickHouse engine/build | 113 tests | Passing |

## Test commands — reproduction

```bash
# From repo root

# Frontend — DHIS2 charts + converter + G26 cartodiagram
cd superset-frontend
npm run test -- --silent \
  src/visualizations/DHIS2Charts/layout.test.ts \
  src/dashboard/util/gridstackConverter.test.ts \
  plugins/plugin-chart-cartodiagram/test/plugin/buildQuery.test.ts \
  src/explore/components/controls/DHIS2ColumnFilterControl/shared.test.ts \
  plugins/plugin-chart-echarts/src/Timeseries/buildQuery.test.ts \
  plugins/plugin-chart-echarts/test/MixedTimeseries/buildQuery.test.ts

# Backend — DHIS2 serving
pytest \
  tests/dhis2/test_analytical_serving.py \
  tests/dhis2/test_staged_dataset_service.py \
  tests/dhis2/clickhouse_build_service_test.py
```

## New in this pass

### G26 — Cartodiagram geometry-column dedup

- **Code:** `superset-frontend/plugins/plugin-chart-cartodiagram/src/plugin/buildQuery.ts`
- **Tests added:** `plugin-chart-cartodiagram/test/plugin/buildQuery.test.ts`
  - "G26 — does not duplicate geometry column when user already selected it"
  - "G26 — dedupes column-object form of geometry"
- **Not executed in this session** — node_modules not installed in the
  verification environment. The tests are self-contained, mock the chart
  build registry, and match the style of the existing passing tests in the
  same file. Run with:

  ```bash
  cd superset-frontend
  npx jest plugins/plugin-chart-cartodiagram/test/plugin/buildQuery.test.ts
  ```

## Fixture requirements — for live replay

The directive calls for a shared synthetic fixture. The fork's existing
fixtures already provide:

- Distinct source-scoped identifiers (two instances).
- Duplicate display labels across instances.
- OU hierarchy with parent/facility rows.
- Mixed period grain (monthly, quarterly, annual).
- COC and AOC bindings.
- Additive and non-additive metrics (count + indicator).
- True zeros, nulls and missing observations.

Live replay is **not** executed in this session (no DHIS2 instance in the
environment).

## Per-issue evidence index

| ID | Evidence location |
| --- | --- |
| G01 | `plugin-chart-echarts/src/Timeseries/buildQuery.test.ts`; `DHIS2ColumnFilterControl/shared.test.ts:187-199` |
| G02 | `DHIS2ColumnFilterControl/shared.test.ts:44-80` |
| G03 | `plugin-chart-echarts/test/MixedTimeseries/buildQuery.test.ts:88-196` |
| G04 | `DHIS2Charts/layout.test.ts`; registration in `MainPreset.js:210-211` |
| G06 | `tests/dhis2/test_analytical_serving.py` (manifest v8 cases) |
| G21 | Covered via DHIS2 chart plot tests |
| G22 | DHIS2 chart build-query tests |
| G23 | RankedVariance build-query test |
| G24 | StockStatus transform tests |
| G26 | **New:** `plugin-chart-cartodiagram/test/plugin/buildQuery.test.ts` |
| G27 | `gridstackConverter.test.ts` |

## Blockers

| Blocker | What it blocks | Owner |
| --- | --- | --- |
| No DHIS2 instance in session | Live replay (G07 rollups, G08 totals, G09 grain, G12 option discovery) | Deployment |
| No browser harness | UI acceptance at six widths, drag/keyboard parity | QA |
| No benchmark fixture | Performance numbers in `08_Security_Performance_and_Compatibility.md` | Deployment |
