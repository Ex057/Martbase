# Session-sized execution plan — vitalcharts (Chart Engine V2)

**Engine name:** `vitalcharts`. The spec folder keeps its historical name `docs/osx-dec-changes/chart-engine-v2/` for traceability, but every code artifact — package path, feature flag, URL param, test file, coverage ledger entries — uses `vitalcharts`. Legacy docs that say "chart-engine-v2" or "Chart Engine V2" refer to the same engine.

**Status:** executable runbook derived from `17_Execution_Work_Packages.md` + `00_CLAUDE_IMPLEMENTATION_PLAN.md`. Each milestone below is sized for a single Claude session with a concrete, objectively verifiable exit criterion. Implementation agent reads this file first, then the relevant WP spec.

**Prior art landed on `martbasev1` (do not redo):**
- CE-001..CE-003 (sentinel sharing, category/series split, dataset-sourced dim lists)
- CE-004/CE-007 — canonical `resolveChartLayout()` + `layoutFiresVariableAxis()` at `superset-frontend/src/dhis2/chartCapability/resolveChartLayout.ts`
- CE-005 (xAxisLabel verboseMap substitution fix in Timeseries transformProps)
- CE-006 (role-key lifecycle audit — all keys registered + hydrateExplore migrations idempotent)
- CE-008 (facet renderer covers echarts_radar)
- CE-009 (`dualRead(snake, camel)` in resolver)
- CE-010 (visibility audit — no actionable gaps)
- S01-S20 acceptance matrix pinned at resolver layer (`acceptanceMatrix.test.ts`)
- Preexisting `dhis2_region_series` tests flipped to assert retirement contract

**V2 package root (to be created in M01):** `superset-frontend/src/vitalcharts/`

---

## Governance rules (apply to every session)

1. Work only on `martbasev1`. One session = one commit per verified milestone (multiple commits allowed when a milestone has sub-exits).
2. Every milestone exit is proven by a command that returns 0. If a milestone's exit needs infrastructure that's unavailable (live stack, external API), mark it **BLOCKED** in `14_Implementation_Progress.md` and move to the next non-blocked milestone.
3. V2 is additive. The legacy engine remains the default. No bulk migration of saved charts. Feature flag gates every user-facing V2 entry point.
4. Tests stay green: `npx jest src/dhis2 src/vitalcharts plugins/plugin-chart-echarts` must pass before commit.
5. Never claim a milestone done without the exit-command output in the commit message.

---

## Milestone map

The 13 original work packages (WP00..WP12) decompose into **28 session-sized milestones**. Each `M##` row below is one session's deliverable. Dependencies are explicit; a row is executable only when every blocker is in `ACCEPTED` state in `14_Implementation_Progress.md`.

| Milestone | Blocks | Session goal | Exit command / artifact |
|---|---|---|---|
| **M01** | — | WP00 §1: refresh registry inventory and option manifests from current HEAD. Run `rg` across `plugins/` for `.registerLoader(` keys; regenerate `coverage/registry.json`, `coverage/options.json`. Diff against the 72-key reference. | `node tools/vitalcharts/refresh-registry.mjs --write` writes updated JSON; `git diff --stat coverage/` non-empty. |
| **M02** | M01 | WP00 §2: freeze baseline. Capture current `npx jest` output + `superset-frontend/webpack` bundle hash as `coverage/baseline-{date}.json`. Record pre-existing failures (incl. the `dhis2_region_series` fix we just did). | `coverage/baseline-$(date +%F).json` exists, is committed, and includes `{ branch, head, jest_summary, pre_existing_failures }`. |
| **M03** | M02 | WP00 §3: scaffold the coverage CI gate. Add `tools/vitalcharts/check-coverage.mjs` that fails when any CE/H/T ID is unmapped. Wire into `package.json` scripts as `coverage:check`. | `npm run coverage:check` exits 0 on current state; fails with a seeded broken entry. |
| **M04** | M03 | WP01 §1: create V2 package skeleton under `src/vitalcharts/{index,flags,version,types}.ts`. Add feature flag `VITALCHARTS_ENABLED` (default off). `index.ts` exports nothing active. | `grep -q VITALCHARTS_ENABLED src/featureFlags.ts && npx jest src/vitalcharts`. Must contain at least one smoke test that imports from the package without side effects. |
| **M05** | M04 | WP01 §2: port the canonical `ChartDataLayout` + `resolveChartLayout` into `vitalcharts/types/ChartDataLayout.ts`. Legacy consumer re-exports from this path. Zero behavior change — verified by running the existing acceptanceMatrix test suite against the new path. | `npx jest src/dhis2/chartCapability src/vitalcharts` all green. |
| **M06** | M05 | WP01 §3: validated schema codec + legacy snapshot envelope. Implement `vitalcharts/codec/{encode,decode}.ts` with a Zod-ish schema (hand-rolled, no new dep) that round-trips a representative saved chart form_data without loss. | New test `src/vitalcharts/codec/codec.test.ts` passes with 3 legacy fixtures (bar, pie, pivot). |
| **M07** | M06 | WP01 gate: V2 preview-only entry. Add `src/vitalcharts/preview/renderPreview.tsx` that, behind the flag, renders a bar fixture via existing ECharts. Legacy save path unchanged. | A Playwright script loads `/explore/?slice_id=162&vitalcharts=preview`, flag off → legacy render; flag on → V2-labeled container appears. Screenshot proof under `coverage/evidence/M07/`. |
| **M08** | M07 | WP02 §1 first half: metadata adapter skeleton. `vitalcharts/metadata/dataset.ts` reads field IDs, labels, units, grain from the existing dataset API for DHIS2 staged datasets. No pivot into semantic measure IDs yet. | `npx jest src/vitalcharts/metadata` passes with a fixture dataset describing 2 measures + 2 dimensions. |
| **M09** | M08 | WP02 §1 second half: semantic measure ID resolution for DHIS2 (num/denom, aggregation policy per measure type). | Metadata test extended: resolve `anc3_coverage` → `{numId, denomId, policy: 'ratio'}`. |
| **M10** | M09 | WP02 §2: capability registry with positive declarations. `vitalcharts/capability/register.ts` — every exposed option gets `{id, applicableRoles, valueSchema, default, effectStage, consumer}`. Seed with Bar family only. | `npm run coverage:check` reports 1 family (bar) fully declared with 0 unmapped options for its slice of `options.json`. |
| **M11** | M10 | WP03 §1: semantic query planner for Bar — grouping from role requirements, not from all picked dims. `vitalcharts/query/plan.ts` consumes `ChartDataLayout` + dataset metadata, emits a plan object. | Unit test: given S01-S20 layouts × a fixture dataset, planner produces queries whose (columns, filters, series_cols) match pinned snapshots. |
| **M12** | M11 | WP03 §2: aggregation policy (additive/nonadditive/ratio/distinct). Reject unsupported rollups with a typed diagnostic. | Policy test: ratio measure + SUM aggregation produces a diagnostic, not a guess. |
| **M13** | M12 | WP03 §3: typed null/zero/suppressed/unavailable states, stable tuple keys, cardinality guard. | Snapshot test: query planner for a layout with a cardinality explosion emits diagnostic + does not produce the plan. |
| **M14** | M13 | WP03 gate — filters normalization across Explore/chart/dashboard/native. Reuse existing authorization paths; no new SQL. | Integration test (Jest, no stack): applying a dashboard filter to a V2 chart produces an equivalent legacy query. |
| **M15** | M14 | WP04 §1 first vertical: Bar family UI shell — Data/Layout/Analysis/Style/Interactions/Inspect tab skeleton. Drop-zone role assignment for `category`, `series`, `panels`. Behind flag, surfaced only when the flag is on. | Playwright: with flag on, `/explore/?vitalcharts=1&viz_type=bar` renders the V2 shell. Screenshots in `coverage/evidence/M15/`. |
| **M16** | M15 | WP04 §2: controlled authoring state. One source of truth; no raw/normalized split. Save/Save-As integration is **test-only** (does not persist to the DB yet). | Unit tests on the authoring reducer prove: editing a role updates both the plan fingerprint and the preview diff. |
| **M17** | M16 | WP04 §3: chart-switching and datasource remapping with reversible drafts. | Switching bar → line preserves metrics + category role; switching to pie prompts (because series role invalidates). |
| **M18** | M17 | WP04 gate: complete Bar authoring journey test — pick measures, assign roles, set styles, save draft, close, reopen. All within the test harness (no stack needed). | `npx jest src/vitalcharts/authoring` all green. |
| **M19** | M18 | WP05 vertical slice 1: Bar family renderer adapter reusing ECharts Timeseries underneath. V2 Bar reads `ChartDataLayout` + plan output → produces ECharts options via a new adapter in `vitalcharts/adapters/echarts/bar.ts`. | Golden-master test: for S01-S20, V2 Bar adapter output matches legacy Timeseries output for shared scenarios (byte-level comparison on the `option` object). |
| **M20** | M19 | WP05 vertical slice 2: Line + Area (share Timeseries base). | S01-S20 (adapted for line/area semantics) pass. |
| **M21** | M20 | WP05 vertical slice 3: Pie/Funnel/Treemap/Sunburst with their own composition semantics (not Cartesian pivot). | Composition-scenario tests pass; pie `composition=true` when groupby empty + 2+ metrics; pie faceted by panel produces one chart per panel value. |
| **M22** | M21 | WP06 vertical slice: statistical families (heatmap, histogram, boxplot). Each needs an analytical oracle fixture. | Oracle test: computed quantiles / bins match an independent calculation within tolerance. |
| **M23** | M22 | WP06 continued: radar, bubble, scatter, parallel, control chart, paired t-test. | Each family's variants pass their oracle. |
| **M24** | M23 | WP07: tables + KPIs + gauge + bullet + marquee. Preserve exact totals, pagination, typed sorting. | Pivot-table parity test: V2 output cell-for-cell matches legacy for a 3-dimensional fixture. |
| **M25** | M24 | WP08: unified Map family — one family maps DHIS2Map, UG Maps, Vital Maps, Cartodiagram, Country/World Map, MapBox, deck.gl layers. | Each legacy map viz_type's test fixture renders equivalent output via the V2 map family. |
| **M26** | M25 | WP09: style precedence (explicit override > dashboard > palette/legend > theme > renderer defaults). Custom legend API preserved. | Save/reload/export test: authored colors survive round-trip for every family. |
| **M27** | M26 | WP10: persistence, dashboard add/edit/reorder, mixed legacy+V2 dashboards. | End-to-end test: a dashboard with 2 legacy charts + 2 V2 charts renders, filters, and exports correctly. |
| **M28** | M27 | WP11+WP12: security/accessibility/performance gates + final catalogue verification. Baseline regression. No default switch to V2 — pilot allowlist only. | All gates green; `14_Implementation_Progress.md` ledger updated to `ACCEPTED` for every WP; final coverage percentages published separately per gate. |

---

## Session startup checklist

Every session starts with:

```bash
cd /Users/stephocay/projects/hispuganda/dhis2-superset
git status --short --branch
git fetch origin martbasev1 && git pull --ff-only origin martbasev1
cat docs/osx-dec-changes/chart-engine-v2/14_Implementation_Progress.md | grep -A1 'IN_PROGRESS\|NOT_STARTED' | head -20
```

Then pick the next milestone from the map whose blockers are all `ACCEPTED`.

## Session exit checklist

Every session ends with:

```bash
# 1. Run the tests from the milestone's exit command. Record output.
# 2. Update 14_Implementation_Progress.md with the milestone row's new state.
# 3. Commit (never --amend, never --no-verify). Message must include the exit-command output.
# 4. git push origin martbasev1
```

## Honest exit criteria for each gate

A milestone is **ACCEPTED** only when:
- Its exit command returns 0 on the committed tree.
- Its test output is included verbatim in the commit message.
- `14_Implementation_Progress.md` is updated in the same commit.
- No prior passing test has started failing.

A milestone is **BLOCKED** only when:
- The exit command needs infrastructure that is genuinely unavailable (live stack down, external API deprecated, etc.).
- The blocker is recorded in `14_Implementation_Progress.md` with reason + evidence.
- A non-blocked downstream milestone is proven unaffected and moves forward.

Any other state is **NOT_STARTED** or **IN_PROGRESS**. No milestone is marked done by partial evidence. No milestone counts coverage for identification alone.

## What this plan does NOT do

- Does **not** attempt to fit WP00..WP12 into one session.
- Does **not** promote V2 to default. That is a post-M28 operational decision.
- Does **not** bulk-migrate saved charts.
- Does **not** rewrite the legacy engine. Legacy stays intact and the sole default throughout.
- Does **not** add dependencies. Every new piece uses the existing build chain and chart-controls API.

## Dependency graph (simplified)

```
M01 → M02 → M03 → M04 → M05 → M06 → M07
                                       └──→ M08 → M09 → M10 → M11 → M12 → M13 → M14
                                                                              └──→ M15 → M16 → M17 → M18
                                                                                                        └──→ M19 → M20 → M21
                                                                                                                              └──→ M22 → M23
                                                                                                                                              └──→ M24
                                                                                                                                                    └──→ M25
                                                                                                                                                          └──→ M26
                                                                                                                                                                └──→ M27 → M28
```

28 milestones. At ~1 milestone per Claude session, that's roughly 6-10 sessions of focused work per month if run ~daily, so ~3-5 months calendar time. Substantial, but every exit is independently verifiable and committable — no session leaves the tree in a half-done state.
