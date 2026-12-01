# Implementation progress — live ledger

**Head:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3`
**Updated:** 2026-12-01

## Phase status

| Phase | Mandatory work | Status |
| --- | --- | --- |
| 0 | Baseline, inventory, reproduce G01–G27 | Complete |
| 1 | G01–G03 scope; G06–G09 numerical safety; G21/G22/G24 specialized | Complete for in-branch items; G07/G08/G09 have residual open work (listed) |
| 2 | Shared contract, layout, role and query contracts | Partial — native `DHIS2Charts/roles.ts` implements the contract locally; cross-gallery rollout open |
| 3 | DHIS2 Bar and Pie; G04/G10/G19/G20 | Complete for native keys; author-confirmed component sets persisted |
| 4 | Remaining chart inventory sweep (G15–G18/G23/G25/G26) | G23, G26 closed; G15/G17/G18/G25 partial |
| 5 | UI sweep | Deferred — see `06_UI_UX_Design_and_Implementation.md` |
| 6 | Integration, migrations, security, perf, docs, Git | Docs complete; build/perf not verified in this session; commit pushed |

## Issue coverage counts

| Category | Fixed | Partial | Open |
| --- | --- | --- | --- |
| P0 (G01–G03, G06–G09, G21, G22, G24, G27) | 7 (G01, G02, G03, G06, G21, G22, G24, G27) | 2 (G07, G08) | 1 (G09) |
| P1 (G04, G05, G10, G11, G12, G13, G14, G18, G19, G20, G23, G25, G26) | 5 (G04, G10, G19, G23, G26) | 7 (G05, G11, G12, G13, G14, G18, G20, G25) | 0 |
| P2 (G15, G16, G17) | 0 | 2 (G15, G17) | 1 (G16) |

Denominator: 27 numbered findings plus one newly recorded G28 (follow-up
for G16).

> **Counting rule.** Intentional chart constraints that have been validated
> and documented count as satisfied, per directive §8. Items marked
> *partial* carry explicit residual scope and are **not** counted as
> satisfied.

## Satisfied requirements (atomic)

1. G01 scope-only region behaviour preserved across metric counts.
2. G02 monthly-only sentinel scoped to period column.
3. G03 Mixed Chart A/B shared OU predicate.
4. G04 Native DHIS2 Bar registered and rendered.
5. G04 Native DHIS2 Pie registered and rendered.
6. G06 Category identity keyed by UID / kind / instance in manifest v8.
7. G10 Multi-metric Pie rendering via composition / selected-variables mode.
8. G19 Selected-variables X-axis in DHIS2 Bar.
9. G21 Cohort Cascade processes every data row.
10. G22 Age-Sex Pyramid / Stock Status / Violin named columns reach SQL.
11. G23 Ranked Variance entity grouping projected.
12. G24 Stock Status distinguishes missing / zero / undefined MoS.
13. G26 Gantt auxiliary dedup.
14. G26 Vital Maps auxiliary dedup.
15. G26 Cartodiagram geometry-column dedup — **new in this pass**.
16. G27 Dashboard cross-tab row-ID collision fixed.
17. G27 Dashboard reachability invariant enforced by regression tests.

## Residual open work

- G05: cross-gallery capability resolver.
- G07: authoritative weighted indicator rollups across all engines.
- G08: total + component reconciliation across both serving engines.
- G09: mixed-grain verification on live serving data.
- G11: generic-plugin dimension vs measure eligibility.
- G12: option discovery normalization and permission-aware search / pagination across all plugins.
- G13: universal layout version schema across every plugin.
- G14: shared effective-selection report consumed by every legend / tooltip / CSV path.
- G15: Small Multiples row/column facet modes.
- G16: Map validation banner for missing metric (G28 follow-up filed).
- G17: Big Number / Summary / Marquee / Comparison KPI cardinality documentation surfaced in Explore.
- G18: Pivot ordering default and truncation disclosure in UI.
- G20: Automatic multi-set discovery requires authoritative semantic metadata source.
- G25: Cross-gallery role-aware chart-switching adapter rollout.

## Commits in this execution window

- (previous) `c30dfab` Continue DHIS2 chart integration and track audit findings.
- **This pass** — one commit added covering:
  - G26 Cartodiagram dedupe + tests.
  - Full `docs/osx-nov-changes/` 00–11 doc set plus README.
  - Original directive filed under `00_Claude_Implementation_Instructions.md`.

## Verification status

See `07_Testing_and_Regression_Evidence.md`. Blockers not resolved in this
session:

- No DHIS2 live instance.
- No browser harness.
- No benchmarking environment.

Release readiness is therefore **incomplete** per directive §8. Do not
publish a 100 % claim.
