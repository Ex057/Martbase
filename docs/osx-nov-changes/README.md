# osx-nov-changes — DHIS2 Superset implementation record

**Fork:** `socaya/dhis2-superset`
**Branch:** `martbasev1`
**Latest verified commit at time of writing:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3`
**Upstream audit baseline:** HISP-Uganda/dhis2-superset `martbasev1` @ `9a3df22ca14b0780f897ae7dff9de150d04ab179`
**Last updated:** 2026-12-01

This directory is the living record for the DHIS2 chart flexibility and
dashboard integrity work carried out against the audit baseline. Every
file states its own purpose, status and evidence.

## Navigation

| File | Purpose |
| --- | --- |
| [00_Claude_Implementation_Instructions.md](00_Claude_Implementation_Instructions.md) | The execution directive (original audit kept in appendix) |
| [01_Baseline_and_Issue_Register.md](01_Baseline_and_Issue_Register.md) | G01–G27 ledger with current-head status and evidence |
| [02_Chart_Capability_Matrix.md](02_Chart_Capability_Matrix.md) | Per-plugin role contract, flags, intentional limits and verification state |
| [03_Architecture_and_Semantic_Contracts.md](03_Architecture_and_Semantic_Contracts.md) | Role terminology, identity keys, query/transform flow, decision records |
| [04_DHIS2_Chart_Flexibility.md](04_DHIS2_Chart_Flexibility.md) | DHIS2 Bar / Pie workflows, swap, Selected variables, Auto composition |
| [05_Dashboard_Integrity_and_Recovery.md](05_Dashboard_Integrity_and_Recovery.md) | G27 reproduction, invariant, converter fix, safe diagnostic |
| [06_UI_UX_Design_and_Implementation.md](06_UI_UX_Design_and_Implementation.md) | UI decisions, scope limits, deferred items |
| [07_Testing_and_Regression_Evidence.md](07_Testing_and_Regression_Evidence.md) | Fixture definitions, test commands, pass/fail evidence |
| [08_Security_Performance_and_Compatibility.md](08_Security_Performance_and_Compatibility.md) | Authorization, RLS, query safety, serving binding, benchmarks status |
| [09_Deployment_Rollback_and_User_Guide.md](09_Deployment_Rollback_and_User_Guide.md) | Setup, upgrade, migration, rollback, analyst instructions |
| [10_Implementation_Progress.md](10_Implementation_Progress.md) | Live ledger — phases, counts, commits, remaining work |
| [11_Release_Notes_and_Handover.md](11_Release_Notes_and_Handover.md) | User-facing changes, fixed defects, limitations, outstanding actions |

Existing companion files that pre-date this record set are preserved:

- [chart-audit-status.md](chart-audit-status.md) — authored during the earlier
  pass; still authoritative for verification coverage.
- [dashboard-chart-placement.md](dashboard-chart-placement.md)
- [dhis2-chart-flexibility.md](dhis2-chart-flexibility.md)

## Scope

Out of scope for this execution window:

- Live DHIS2 instance regression replay (no instance available in this environment).
- Browser verification at the six required widths (no browser harness).
- Benchmark numbers on representative mart datasets (no dataset).
- Full UI polish rollout across every existing control panel (would require a
  design-system audit and Explore-wide change set).

Items listed as *remaining open* in `01_Baseline_and_Issue_Register.md` reflect
honest residual scope — not inflated completion.

## How to reproduce the verification suite

```bash
# Frontend focused suites (run from repo root)
cd superset-frontend
npm run test -- --silent \
  plugins/plugin-chart-cartodiagram \
  src/visualizations/DHIS2Charts \
  src/dashboard/util/gridstackConverter

# Backend focused suites
pytest tests/dhis2/test_analytical_serving.py \
       tests/dhis2/test_staged_dataset_service.py \
       tests/dhis2/clickhouse_build_service_test.py
```

The exact pass counts recorded during the earlier pass are captured in
`chart-audit-status.md` (14 frontend suites / 159 tests; backend 113 tests).
Per-run results are recorded in `07_Testing_and_Regression_Evidence.md`.
