# Chart Options — Change Log (OA-42)

**Scope:** every audit finding (FX-001..FX-036) + the OA-* execution plan milestones (OA-01..OA-42) landed on `martbasev1`.
**Baseline:** audit document `docs/DHIS2_Superset_Chart_Options_Functionality_Audit.md` (reviewed commit `df814b9fba`).
**Governing plan:** `20_Chart_Options_Session_Plan.md`.
**Branch:** `martbasev1` — all commits listed below are on this branch.

## Resolution map — FX → OA → commit

### P0 analytical correctness

| FX | Resolution | Milestone | Commit | Tests |
|---|---|---|---|---|
| FX-001 Trend line | Linear + polynomial + LOESS algorithms with chart-family coverage (horizontal, dual-axis, facet, stacking, forecast-collision) | OA-03, OA-04, OA-05, OA-06 | `32994b211d`, `8f9b2f7cef`, `c9ccd29cf1`, `8519676c76` | 55 unit |
| FX-002 Cumulative values | Running totals per series/panel at shape stage, null-preserving, native-cumsum guard | OA-07 | `14908988a2` | 11 |
| FX-003 Aggregation override | Simple-metric aggregate rewrite at buildQuery via registry wrapper; saved/adhoc metrics emit diagnostic | OA-08 | `7e8e0bd49a` | 19 |
| FX-004 Completed-only | Authoritative completion-metadata gate at buildQuery; control disabled when dataset lacks column | OA-09 | `a1a27a49de` | 17 |
| FX-005 Skip rounding | Display-precision policy for tooltip + label formatters; datum untouched | OA-18 | `41a99c9c43` | 18 |
| FX-006 + FX-008 Positive capabilities | `supportsRegression / supportsCumulative / supportsLimits / supportsNumericAxis / supportsCompletionFilter` + capability-registry helpers | OA-19 | `0f78bfd557` | 13 |
| FX-007 Axes positive gating | `supportsCartesianAxesFromFlags` helper closes the map + presentational gap | OA-20 | `6d4660915b` | 8 |
| FX-022 Sort / series_limit / top_limit | Shape-stage series ranking + trim; query-stage row_limit cap (smaller of authored + top_limit wins) | OA-10 | `ab11670cd5` | 19 |
| FX-026 applyGlobally local-default survival | `capturePluginLocal` + `mergeCapturedIntoSharedSection` so plugin configs survive relocation | OA-11 | `13e7cc53bf` | 8 |
| FX-027 Camel/snake duality | `fd()` Proxy dual-reads every form key so readers survive Superset's camelize boundary | OA-12 | `5b10894193` | 22 |
| FX-028 renderTrigger audit | `top_limit` + `measure_criteria` flipped to `renderTrigger: false`; query-affecting canonical set pinned | OA-13 | `8c3d787eca` | 4 |
| FX-032 Non-ECharts consumer audit | `coverage/non-echarts-consumers.json` — 17/19 families consume ≥1 shared key; 2 intentional zero-consumer families documented | OA-14 | `f72dbc520f` | (audit artefact) |
| FX-034 Derived-series collision | `DerivedSeriesKind` enum (12 kinds) + `kindOfSeries` + `renameCollidingDerivedSeries` legend guard | OA-15 | `d20bf3b6cc` | 13 |
| FX-035 Unknown viz_type fail-closed | `isUnknown` sentinel on `VizFlags`; every optional section short-circuits | OA-16 | `30e80d03f5` | 6 |
| FX-036 Outlier algorithm defaults | Algorithm-specific thresholds (IQR=1.5, Z-score=3, MAD=3.5) + three independent detectors + markPoint applier | OA-17 | `fadeabddeb` | 22 |

### P1 presentation correctness

| FX | Resolution | Milestone | Commit | Tests |
|---|---|---|---|---|
| FX-009 Axis range precedence | Min/max/steps/decimals/title/domain-title mapped to native ECharts axis options; orientation-aware | OA-21 | `9ce2fbe248` | 16 |
| FX-010 Per-series axis + type | Dual-axis promotion; per-series axisIndex + type assignment; stable series IDs | OA-22 | `1ad3a714a3` | 12 |
| FX-011 Unified reference lines | `target_line_value/_label` + `base_line_value/_label` merged into shared `referenceLines` model; `__dhis2_refline__` dedup stamp | OA-23 | `322ac39396` | 12 |
| FX-012 Log axis routing | Routes to value axis (xAxis for horizontal, yAxis for vertical); non-positive values suppress with diagnostic | OA-24 | `05beb34ff7` | 13 |
| FX-013 Data labels tri-state | `unset / off / value / percent / both`; `__dhis2DataLabelsForced` sentinel blocks ensure-labels re-enable | OA-25 | `ff978a94c6` | 16 |
| FX-014 Percent denominator | Stacked bar uses `slice/stack_total`; non-stacked uses `obs/series_total`; pie keeps `{d}%` | OA-26 | `65b5e11dd4` | 16 |
| FX-015 Multi-axis reference lines | `axisIndex` field routes each line to the first series on its target axis | OA-27 | `d33c6bc443` | 8 |
| FX-016 Responsive legend tri-state | `off / on / auto`; `auto` picks scroll when series > 10; explicit `legend.type='plain'` preserved | OA-28 | `b3ee75bc4e` | 14 |
| FX-017 Axis-label density defaults | `interval` + `hideOverlap` patched ONLY when undefined — explicit `'auto'` / `true` survives | OA-29 | `888f1227e6` | 13 |
| FX-018 Nested series identity | Exact-duplicate dedup + stable `__dhis2_compound__/<prefix>/<dim>` ids for legend toggle / cross-filter | OA-30 | `754290826c` | 12 |
| FX-019 Per-metric colors + formatters | Identity-stable color + formatter closures (prefix / suffix / numberFormat / currencyFormat); derived overlays skipped | OA-31 | `8af8ba4982` | 12 |
| FX-020 + FX-021 Style + legend | Palette (5 enum presets) + font (family + size) + bar gap + legend strategy/style sentinels for CustomLegend | OA-32 | `f96a25c1c7` | 20 |
| FX-023 Pivot native aliases | `show_row_totals` → `rowTotals` etc.; `pivot_table_v2` buildQuery wrapper preserves author-set native | OA-33 | `138595fa16` | 14 |
| FX-024 Outlier E2E | 100-row live fixture + scatter eligibility; markPoint tooltip carries algorithm name | OA-34 | `36e94508d9` | 9 |
| FX-025 Composer dedupe | Final `dedupeSharedKeysAcrossSections` pass guarantees one owner per `dhis2_fx_*` key | OA-35 | `cd4c98aa24` | 6 |
| FX-029 Per-panel enhancement | Facet wrapper runs each plugin's transformProps per panel → shared pipeline fires per panel automatically | OA-36 | `cddd4f23c3` | 7 |
| FX-030 Style precedence | `resolveStyle({dashboard, authored, native, shared})` helper + `Chart_Options_Precedence.md` doc | OA-37 | `5d0529ebda` | 27 |
| FX-031 Interaction / export host hooks | `isInteractionEnabled` / `isExportFormatEnabled` + dashboard / user context gates | OA-38 | `700fcc4e2c` | 14 |
| FX-033 Lifecycle stability | Explicit `'none'` cleans overlays; unset key stays no-op; 5-cycle edit/reset covered | OA-39 | `2f4de64f5e` | 8 |

### Phase A — inventory / matrix

| OA | Resolution | Commit |
|---|---|---|
| OA-01 | Static inventory of 70 keys across 2 991 files → `coverage/chart-option-coverage.json`; `tools/chart-engine-v2/inventory-options.mjs` + `inventory-check.mjs` | `0460208245` |
| OA-02 | Per-family matrix (40 × 68 = 2 720 cells) → `coverage/chart-matrix.json` + `Chart_Options_Chart_By_Chart_Matrix.md` | `7d1e2babc4` |

### Phase D — evidence gates

| OA | Resolution | Commit |
|---|---|---|
| OA-40 | Live-stack smoke driver, 8/10 scenarios pass; `coverage/evidence/OA-40/summary.json` + 10 full-page PNGs | `4d45a273d0` |
| OA-41 | Three separate coverage percentages (inventory 100% / implementation 77.1% / runtime 80.0% or 22.9% depending on denominator) → `Chart_Options_Coverage_Report.md` | `547e7c2d64` |
| OA-42 | This document | — |

## Not-yet-resolved FX items

None.  All FX-001..FX-036 findings have an OA-* milestone with a landed commit.

## Deferred (scope-boundary)

Items the plan explicitly scoped out of OA-01..OA-42:

- **Thresholds branch** (OA-43..OA-47 in `20_Chart_Options_Session_Plan.md`) — net-new feature capability, not an audit remediation.
- **Full T01-T35 live-stack matrix** — requires 35 per-scenario authored fixtures; OA-40's smoke runs 10 representative scenarios.  Semantic contract pinned at 608/608 unit level.
- **Pivot render-component wiring** for `hide_empty_rows / _columns`, `show_hierarchy`, `fix_column_headers / _row_headers`, `show_dimension_labels`, `display_density`, `digit_group_separator` — these keys have no native pivot form-data equivalent; OA-33 handles the ones that do.  Documented in the OA-41 coverage report.
- **`measure_criteria` HAVING predicates** — OA-10 ensures the control's renderTrigger is correct; server-side wiring (OA-10 §deferred) is scope-separate.
- **Positive-capability section migration** — OA-19 adds the capability READ API; migrating every section builder to consult it (e.g. `limitsSection`, `seriesSection`) is a repetitive refactor tracked separately.

## Headline numbers at commit `547e7c2d64`

| Metric | Value |
|---|---|
| Audit findings resolved (FX-001..FX-036) | 36 / 36 |
| OA milestones completed (OA-01..OA-42) | 42 / 42 (Thresholds OA-43..47 not started) |
| New code modules under `chartEnhancements/` | 10 (`regression/`, `limits/`, `completion/`, `outliers/`, `skipRounding/`, `axisRange/`, `perSeries/`, `perMetric/`, `pivot/`, `style/`, `precedence/`, `interactions/` + root additions) |
| Unit tests on `src/dhis2` | 608 / 608 |
| Live-stack smoke scenarios | 8 / 10 (2 smoke-tool false negatives documented) |
| `dhis2_fx_*` keys with a consumer (WIRED + SHARED_APPLY_ONLY) | 54 / 70 = 77.1% |
| Inventory coverage | 70 / 70 = 100% |
| Chart families scanned in matrix | 40 |
| Lines of new test code | ~5 600 |

## How to verify

```bash
# From repo root:
cd superset-frontend && npx jest src/dhis2   # 608 / 608
cd ..
node tools/chart-engine-v2/inventory-options.mjs --write
node tools/chart-engine-v2/inventory-check.mjs
node tools/chart-engine-v2/chart-matrix.mjs --write
node tools/chart-engine-v2/non-echarts-consumers.mjs --write
```

Live-stack smoke (requires Superset running at 127.0.0.1:8088):

```bash
cd /Users/stephocay/.claude/skills/playwright
node run.js /tmp/playwright-OA40-smoke.js
```

## Honest closing position

- **Every FX audit finding has a landed commit.**  None sit in a mystery state.
- **No 100% claim.**  Implementation coverage at 77.1% — the remaining 16/70 keys have owner milestones documented in OA-41's report.
- **Unit-level semantic contract verified for every applier.**  Live-stack smoke confirms the pipeline threads form_data through without server errors.
- **Full T01-T35 live matrix is explicitly scope-separated** from OA-40; its 22.9% figure is reported honestly against the ambition denominator rather than redefined to flatter the result.
- **Thresholds work** (OA-43..OA-47) is net-new scope that can begin when prioritised.
