# Baseline and environment

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## 2. Source-of-truth and initial repository discovery

Read the prior comprehensive audit and expanded specification in full. If they have not been committed, locate the supplied Markdown files and copy them unchanged into `docs/osx-dec-changes/chart-engine-v2/references/`. This plan embeds the core CE/H/T registers and chart inventory in appendices so implementation can start even if the separate source is unavailable. Also read `docs/osx-nov-changes/` and December UI/legend documents, current repository instructions, test scripts, package manifests, feature flags, chart migrations and dashboard recovery notes. Re-pin all references against the current trusted head. Record discrepancies from the older audit rather than blindly applying old fixes.

First produce an executable inventory of `MainPreset.js`, deck.gl preset, `VizType` enum, runtime control-panel/renderer registries, feature-flag combinations, legacy aliases and filters. Identify all plugin entrypoints, `controlPanel`, `buildQuery`, `transformProps`, renderer, datasource contracts, persisted form keys and option consumers. Enumerate all existing controls including hidden conditional controls, defaults and dependency conditions. Inspect the actual implementation of every plugin rather than just its historical documentation. Classify existing behavior as working, defective, unsupported by design or not verified. Reproduce confirmed findings on the new baseline before modifying code.

Baseline evidence: exact HEAD, branch/remotes, supported Node/Python/runtime versions, lockfile digests, flags, database migrations, chart registry snapshots, test counts, build outputs, fixture dataset schemas, sanitized saved-chart/dashboard configurations, query results and screenshots. Record pre-existing failures with reproduction and owner; do not weaken tests. Create a local disposable test database or isolated test services using synthetic data, never production writes. Record backup and restore steps for chart metadata; test on disposable environment. Establish performance baseline with deterministic clock, locale, fonts, viewport and data. If real integration environment is unavailable, document it as a release blocker.

### WP00 — discovery, baseline and protection
- Generate registry inventory and option manifests, including all conditional feature flags, legacy aliases, filter plugins and source restrictions. Enumerate existing saved-chart shapes and variants from synthetic or sanitized fixtures.
- Freeze baseline legacy build, unit/integration/browser tests, semantic oracle outputs and screenshots; preserve exact source HEAD as immutable reference in documentation. Record pre-existing failures, test environment, resource limits and restore rehearsal.
- Establish machine-readable coverage ledger and CI or local equivalent checks. Assign every CE/H/T ID and chart/option to a package and test. No percentage credit for identification alone.
- Gate: baseline manifest complete; build/test commands reproducible; approved non-destructive workflow and rollback documented.

### F4.1 Capture baseline before changing code

- Verify the local working tree, current branch `martbasev1`, origin URL and latest remote head. Preserve user changes. Use a normal fast-forward pull only after checking for divergence; do not reset or automatically import HISP Uganda changes.
- Record package lockfiles, Python dependencies, build configuration, feature flags, database migration heads and source engine versions. Do not introduce unrelated upgrades during the chart-engine migration.
- Establish a restorable backup of chart/dashboard metadata, datasets, custom legend sets and relevant configuration using approved non-production fixtures. Do not copy real health records or secrets into the repository.
- Export or synthesize representative legacy chart definitions for every registered visualization type and important historical variant. Include chart IDs and layout references in protected fixture manifests; anonymize data and labels where necessary.
- Record query payload, logical result, rendered series/marks, screenshot, dashboard placement, filter behavior, export and save/reopen results. Existing failures are recorded separately from new failures.
- Run baseline build, typecheck, lint, frontend unit and backend tests, migration checks and browser scenarios using the repository's actual package scripts. Confirm the real test commands rather than assuming every script exists. Preserve evidence and report blocked commands honestly.

## Execution record
Record exact HEAD, runtime versions, registry with flags on/off, test commands and exit codes, fixture hashes, legacy query/visual/dashboard snapshots and known failures. All currently NOT_STARTED; do not fabricate baseline.

# Appendix F — Pinned source references

## 10. Source references and verification worklist

All code references are pinned to the reviewed commit; prior repository documents are evidence of prior assessments, not independent runtime proof.

- [MainPreset.js — primary registry and retired keys](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/visualizations/presets/MainPreset.js)
- [deck.gl preset — 11 registered layers](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/plugins/legacy-preset-chart-deckgl/src/preset.ts)
- [selectedVariables.ts — tri-state and reshape](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartCapability/selectedVariables.ts)
- [flagsByVizType.ts — capability declarations](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartCapability/flagsByVizType.ts)
- [dataSection.ts — variable and analytical controls](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartEnhancements/sections/dataSection.ts)
- [axesSection.ts — shared axis options](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartEnhancements/sections/axesSection.ts)
- [optionsComposer.ts — appended option sections](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartEnhancements/optionsComposer.ts)
- [applyGlobally.ts — registry extension and dedupe](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartEnhancements/applyGlobally.ts)
- [applyToECharts.ts — renderer enhancement helper](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartEnhancements/applyToECharts.ts)
- [Timeseries buildQuery](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/buildQuery.ts) and [transformProps](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/transformProps.ts)
- [Pie transformProps](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/plugins/plugin-chart-echarts/src/Pie/transformProps.ts)
- [Heatmap transformProps](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/plugins/plugin-chart-echarts/src/Heatmap/transformProps.ts)
- [Previous chart-gap audit](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/docs/osx-nov-changes/chart-gaps.md) and [previous capability matrix](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/docs/osx-nov-changes/02_Chart_Capability_Matrix.md)

Next inspection pass: each registry entry's controlPanel, buildQuery, transformProps, renderer, default form data, saved chart migration and tests; shared chart enhancements readers and consumers; native filter controls; dashboard hydration/save/export paths; backend aggregation and datasource query security; custom legend API/models and renderer adapters. Build a machine-readable option-effect manifest and attach runtime evidence before declaring individual chart-specific gaps verified or closed.

---

## 20. Additional pinned source references and verification scope

- S01: [Custom legend cache and registration](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/utils/customLegendColorSchemes.ts#L85-L219).
- S02: [Chart color capture during save](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/explore/actions/saveModalActions.ts#L35-L65).
- S03: [Map metric migration in Explore hydration](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/explore/actions/hydrateExplore.ts#L102-L142).
- S04: [Relative period expansion](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartCapability/expandRelativePeriods.ts#L25-L69).
- S05: [Legend set bundle export/import](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset/dhis2/custom_legend_set_api.py#L288-L410).
- S06: [Dashboard effective form data and filter cache](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dashboard/util/charts/getFormDataWithExtraFilters.ts).
- S07: [DHIS2 map transform and legend resolution](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/visualizations/DHIS2Map/transformProps.ts).
- S08: [Shared enhanced option readers](https://github.com/socaya/dhis2-superset/blob/1962d14b55abbaf1e22ad369b5436d83d3479d21/superset-frontend/src/dhis2/chartEnhancements/readers.ts).

The additional inspection used selected functions and excerpts from these source files, not a full runtime audit. The combined CE register contains 35 findings, some confirmed behaviors with inferred effects and some explicitly marked review risks. The H register contains 60 verification requirements and is not a count of confirmed existing bugs. The 40 scenario groups are proposed test requirements, not executed results. No local repository, database, live DHIS2 instance, browser environment or actual test execution was available in this review. No commits, branches, pull requests or code changes were made. Before implementation, re-pin against the actual latest trusted local/origin head and recheck each finding, because subsequent development can supersede this baseline.

---

**Execution directive:** Begin WP00 immediately. Work through WP01–WP12 until all implementation and acceptance gates have evidence. The goal is full functional implementation, not documentation coverage. No default V2 cutover or production deployment is authorized by this plan.


---
