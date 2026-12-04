# Implementation progress

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## 6. Coverage accounting and executable evidence

Generate `coverage/families.json`, `coverage/variants.json`, `coverage/legacy-mapping.json`, `coverage/feature-parity.json`, `coverage/registry.json`, `coverage/options.json`, `coverage/requirements.json`, `coverage/test-results.json` and Markdown reports using repository-native scripts. Recompute from actual registration on every relevant test run. Every chart record must specify feature flag, adapter path, role contract, supported sources, native option inventory, V2 option mapping, legacy aliases, query/result contracts, styles, interactions, persistence, export, performance and test evidence. Every option record must include applicability, type/default, legacy key, canonical key, UI path, actual consumer, query/visual/interaction effect, reset and save/reload tests, source constraints and evidence. Every existing supported option must be implemented or preserved by tested equivalent behavior. An intentionally impossible or inapplicable option is not an implementation gap if the capability restriction is verified; never mark an existing valid feature N/A to reduce the denominator.

| Metric | Numerator / denominator |
|---|---|
| Chart implementation | Original legacy keys whose mapped family/variant implements every applicable feature and passes implementation checks / actual all registered legacy chart types including gated configurations |
| Chart acceptance | Original legacy keys whose mapped variants pass all applicable semantic, rendering, persistence, interaction, security and regression gates / all original chart types |
| Family implementation | Fully implemented V2 families / final reconciled V2 families |
| Variant acceptance | Fully accepted V2 variants / final reconciled V2 variants |
| Mapping coverage (informational only) | Legacy keys with unique primary preset / original legacy keys |
| Feature parity | Original supported feature obligations passing implementation and verification / complete original feature obligations |
| Option coverage | Supported chart-option pairs with executed effect + persistence tests / complete supported chart-option inventory |
| Role coverage | Declared valid role scenarios and invalid boundary scenarios passing / generated and reviewed scenario register |
| Audit remediation | CE items verified fixed or proven already correct with evidence / 35 baseline CE IDs plus newly discovered issues tracked separately |
| Hidden-gap verification | H items passing or proven inapplicable with explicit evidence / 60 baseline H IDs |
| Acceptance scenarios | T groups with every applicable executable subcase passing / 40 baseline T groups |
| Legacy regression | Previously passing baseline checks still passing / all previously passing baseline checks |

Publish separate percentages for implementation, unit, integration, browser and release acceptance. Do not average them into a misleading global score. Mapping-only, stub, TODO, skipped, blocked, flaky or unexecuted tests do not count as complete. Existing features shown by tests to work are valid evidence, not required rewrites. Track `NOT_STARTED`, `IN_PROGRESS`, `IMPLEMENTED`, `UNIT_VERIFIED`, `INTEGRATION_VERIFIED`, `BROWSER_VERIFIED`, `ACCEPTED`, `BLOCKED`, `NOT_APPLICABLE` with reason/evidence; no 100% claim while a mandatory gate is unexecuted. Test valid combinations via boundary cases and reviewed pairwise/critical interaction coverage; do not claim exhaustive testing of an unbounded combinatorial space. Include actual denominator and date/HEAD in each report.

For every chart option: verify baseline, edit to distinct valid value, assert precise query/visual/interaction effect, save and reload, test dashboard/export as applicable, reset to baseline and test contradictory/invalid input. A rendered control or parsed key alone is not evidence. Use numeric/structural assertions and screenshots, with calibrated visual tolerances; do not replace expected values with whatever the current engine outputs. Preserve pre-existing valid behavior and separately test corrected defects against authoritative oracles.

## Initial ledger
| Package | Implementation | Verification |
|---|---|---|
| WP00 | NOT_STARTED | NOT_STARTED |
| WP01 | NOT_STARTED | NOT_STARTED |
| WP02 | NOT_STARTED | NOT_STARTED |
| WP03 | NOT_STARTED | NOT_STARTED |
| WP04 | NOT_STARTED | NOT_STARTED |
| WP05 | NOT_STARTED | NOT_STARTED |
| WP06 | NOT_STARTED | NOT_STARTED |
| WP07 | NOT_STARTED | NOT_STARTED |
| WP08 | NOT_STARTED | NOT_STARTED |
| WP09 | NOT_STARTED | NOT_STARTED |
| WP10 | NOT_STARTED | NOT_STARTED |
| WP11 | NOT_STARTED | NOT_STARTED |
| WP12 | NOT_STARTED | NOT_STARTED |

Reference catalogue 72 keys / 34 proposed families; verified implementation 0 by this task, actual repository coverage not assessed. Update after every batch. No commits or tests claimed.
