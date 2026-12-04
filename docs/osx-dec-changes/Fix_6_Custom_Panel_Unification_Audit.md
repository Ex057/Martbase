# Fix #6 — Custom Control Panel Unification Audit

Phase 2 Fix #6 of the [Chart Options UX restructure](./Chart_Options_Gap_Analysis.md). This document is the **pre-refactor audit** the gap analysis called for: a section-by-section mapping of the two first-wave custom plugins (`CohortCascade`, `StockStatus`) against the shared DHIS2 enhancement builders, so the actual rewrite PR(s) can be scoped and reviewed cheaply.

**No code changes ship with this audit.** It exists to surface the decisions that the refactor PRs will encode.

---

## 1. Why audit first

The gap analysis estimates Fix #6 at **60–100 hours** for the full rollout (14 custom `controlPanel.ts` files + their `transformProps` to consume `ENHANCED_FORM_KEYS`). Starting with a blind rewrite would:

- Hide which bespoke controls are genuinely plugin-local (Cascade Stages, Stock Thresholds) vs. generic ones ripe for consolidation (Typography font sizes, Formatting number format).
- Leave reviewers guessing what changed semantically — every refactored control looks visually similar to its predecessor.
- Risk regressing bespoke behaviours that the shared builders don't model (e.g. CohortCascade's reference-stage comparison, StockStatus's MOS Bar scaling).

The audit decomposes each section into **keep / fold / replace / rename** so each follow-up PR can cite the exact row it's touching.

## 2. Context — what the shared pipeline already does

`applyChartEnhancementsGlobally` runs **after every plugin registers** and composes the DHIS2 tab tree on top of the plugin's own sections. For `CohortCascade` and `StockStatus` today, this means they already receive, for free:

| Shared section        | Tab       | Owns                                                                                        |
| --------------------- | --------- | ------------------------------------------------------------------------------------------- |
| `buildDataSection`    | Data      | Data Variables tri-state, Sort direction, Aggregation, Completed only, Skip rounding        |
| `dhis2DataFiltersSection` | Data | Filters (adhoc_filters)                                                                     |
| `chartAutoSubtitleSection` | Customize | Title, Subtitle, colours, alignment                                                       |
| `buildAxesSection`    | Customize | Range axis title/min/max/steps/decimals, Log axis, Target line, Base line, Stacking (Fix #4) |
| `buildLegendSection`  | Customize | Legend display strategy / style                                                              |
| `buildSeriesSection`  | Customize | Per-series axis assignment, per-series chart-type override                                  |
| `buildStyleSection`   | Customize | Colour palette, font style, display density, font size, digit separator                     |
| `buildLimitsSection`  | Customize | Row / column limits                                                                          |
| Category Axis section (Fix #1) | Data | `x_axis` promoted as "Category Axis"                                                        |

So **unification is primarily about trimming**: the plugin-local sections today sit *alongside* the shared sections and in several places duplicate them (Typography/font-size, Formatting/number-format, Display Mode/density).

## 3. CohortCascade audit

Source: `superset-frontend/src/visualizations/CohortCascade/controlPanel.ts` (329 LOC, 6 sections).

### Section map

| # | Section        | Tab       | Rows | Classification     | Notes                                                                                                                                      |
| - | -------------- | --------- | ---: | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1 | Query          | Data      |    4 | **keep (rename-only)** | `metrics` is relabelled "Cascade Stages (in order)" — bespoke semantics (order matters). `groupby` is relabelled "Split Dimension" (single-value). Both override `multi`. Keep as-is; the relabelling IS the plugin-specific semantics. |
| 2 | Layout         | Customize |    2 | **keep**           | `orientation`, `bar_gap`, `bar_border_radius` — all cascade-specific geometry. No shared equivalent.                                       |
| 3 | Display        | Customize |    7 | **mixed**          | See per-row breakdown below.                                                                                                                |
| 4 | Typography     | Customize |    1 | **fold → Style**   | `label_font_size` + `value_font_size` duplicate `buildStyleSection`'s font-size control. Loses the two-slider breakdown — review whether per-element size matters to users. |
| 5 | Formatting     | Customize |    1 | **fold → Style**   | `value_format` (D3_FORMAT_OPTIONS) is the standard Superset number-format control. Nothing cascade-specific.                               |

### Display section row-by-row

| Row                    | Form key                 | Classification          | Reasoning                                                                                   |
| ---------------------- | ------------------------ | ----------------------- | ------------------------------------------------------------------------------------------- |
| Show Values            | `show_values`            | **keep**                | Cascade-specific: values printed on each stage bar.                                         |
| Show Connectors        | `show_connectors`        | **keep**                | Cascade-specific: arrows between stages.                                                    |
| Show % Retained        | `show_percent_retained`  | **keep**                | Cascade-specific.                                                                            |
| Show % Lost            | `show_percent_lost`      | **keep**                | Cascade-specific.                                                                            |
| Emphasize Drop-off     | `show_dropoff_emphasis`  | **keep**                | Cascade-specific visual.                                                                     |
| Show Stage Annotations | `show_stage_annotations` | **keep**                | Cascade-specific.                                                                            |
| Percentage Mode        | `percent_mode`           | **keep**                | Cumulative vs stage-specific — no shared equivalent.                                         |
| Reference Stage        | `reference_stage`        | **keep**                | First vs Previous reference — cascade-specific.                                              |
| Label Placement        | `label_placement`        | **keep**                | Cascade-specific (inside/outside/below bar).                                                 |
| Connector Style        | `connector_style`        | **keep**                | Cascade-specific (arrow/line/none).                                                          |
| Density Tier           | `density_tier`           | **fold → Style**        | `buildStyleSection` already has a Display density control. Choices differ (compact/standard/presentation vs micro/compact/standard/comfortable) — needs a reconciliation decision. |
| Null Value Text        | `null_value_text`        | **fold → Style**        | Same control appears on StockStatus; a shared "Null value display" row in Style would serve both plus future plugins. |

### CohortCascade summary

- **8 bespoke sections/rows → keep**: Cascade Stages, Split Dimension, Orientation, Stage Gap, Bar Radius, Show Values/Connectors/% Retained/% Lost/Drop-off/Annotations, Percentage Mode, Reference Stage, Label Placement, Connector Style.
- **4 generic rows → fold into shared Style**: Label & Value font size, Value Format, Density Tier, Null Value Text.
- **Net LOC estimate after refactor**: ~230 LOC (from 329), -30%.

## 4. StockStatus audit

Source: `superset-frontend/src/visualizations/StockStatus/controlPanel.ts` (310 LOC, 4 sections).

### Section map

| # | Section         | Tab       | Rows | Classification     | Notes                                                                                                                            |
| - | --------------- | --------- | ---: | ------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| 1 | Query           | Data      |    7 | **keep (rename-only)** | Three custom metric slots (SOH, AMC, Incoming) plus Commodity + Group By — bespoke commodity-tracking semantics. Keep as-is.    |
| 2 | Stock Thresholds | Customize |    2 | **keep**           | `understock_threshold`, `overstock_threshold`, `max_mos_display` — pharmacy-specific MOS logic. No shared equivalent.           |
| 3 | Display         | Customize |    9 | **mixed**          | See per-row breakdown below.                                                                                                     |
| — | *(no Typography / Formatting sections — folded inline)* | | | | Already more compact than CohortCascade; Formatting rows live inside Display.                                                     |

### Display section row-by-row

| Row                       | Form key              | Classification        | Reasoning                                                                                                     |
| ------------------------- | --------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------- |
| Display Mode              | `display_mode`        | **keep**              | Stock-specific (quantity / mos / status / mixed).                                                              |
| Density                   | `density_tier`        | **fold → Style**      | Same reconciliation question as CohortCascade (compact/standard vs shared vocabulary).                        |
| Sort By                   | `sort_by`             | **keep (consider)**   | mos-asc / mos-desc / name — specific to stock status. Shared Data.Sort direction is ascending/descending/manual; doesn't map. |
| Row Height                | `row_height`          | **fold → Style**      | Generic table row height; could live beside font size.                                                        |
| Show SOH Column           | `show_soh_column`     | **keep**              | Stock-specific column visibility toggle.                                                                      |
| Show AMC Column           | `show_amc_column`     | **keep**              | Stock-specific.                                                                                                |
| Show MOS Bar              | `show_mos_bar`        | **keep**              | Stock-specific.                                                                                                |
| Show Risk Badges          | `show_risk_badges`    | **keep**              | Stock-specific (Stockout/Low/OK/Over).                                                                         |
| Show MOS Value            | `show_mos_value`      | **keep**              | Stock-specific.                                                                                                |
| Show Incoming Column      | `show_incoming`       | **keep**              | Visibility-gated by `incoming_metric`.                                                                         |
| Show Column Headers       | `show_status_header`  | **keep**              | Stock-specific layout toggle.                                                                                  |
| Number Format             | `value_format`        | **fold → Style**      | Standard Superset D3 format control.                                                                           |
| Null Value Text           | `null_value_text`     | **fold → Style**      | Shared with CohortCascade — argues for a cross-plugin shared row.                                             |

### StockStatus summary

- **12 bespoke rows → keep**: all the commodity-tracking semantics, thresholds, risk-badge visibility toggles.
- **4 generic rows → fold into shared Style**: Density, Row Height, Number Format, Null Value Text.
- **Net LOC estimate after refactor**: ~230 LOC (from 310), -26%.

## 5. Cross-cutting findings

### Three generic rows duplicated across both plugins

| Row              | CohortCascade          | StockStatus           | Recommended shared location                                              |
| ---------------- | ---------------------- | --------------------- | ------------------------------------------------------------------------ |
| Density tier     | `density_tier` (3-choice) | `density_tier` (2-choice) | Already exists in `buildStyleSection` as "Display density" — reconcile choices. |
| Number format    | `value_format`         | `value_format`        | New row in `buildStyleSection`, since Style currently doesn't expose a D3 format picker. |
| Null value text  | `null_value_text`      | `null_value_text`     | New row in `buildStyleSection`.                                           |
| Row height       | —                      | `row_height`          | Plausible Style addition; defer unless other plugins want it.             |
| Font size split  | Label/Value independent | —                     | Lose on fold — flag to user.                                              |

### Query-section rename pattern

Both plugins rename `metrics`/`groupby` to domain-specific labels ("Cascade Stages", "Commodity Name") via the standard `{name: 'metrics', config: {...sharedControls.metrics, label: t(...)}}` override. This is the **documented way** to adapt shared controls and is **not** what Fix #6 is trying to replace. Keep.

### What Fix #6 does NOT solve

- Data Variables tri-state (Phase 1 Fix #2) — already applied to these plugins via the composer; no change needed.
- Category Axis (Phase 2 Fix #1) — these plugins don't declare `x_axis`, so `moveXAxisToCategoryAxis` is a no-op. No change needed.
- Stacking (Phase 2 Fix #4) — StockStatus isn't column-based; CohortCascade's bars aren't series-stacked. Flag is false, no Stacking row injected. No change needed.

## 6. Risks

1. **Density choice reconciliation**. Both plugins use custom density vocabularies that encode different scale assumptions (CohortCascade: compact/standard/presentation; StockStatus: compact/standard; shared Style: micro/compact/standard/comfortable). Saved charts will need a migration mapping when density is folded.
2. **Lost Typography granularity**. CohortCascade offers independent Label vs Value font sizes; shared Style has a single font-size control. Folding either forces a single size or keeps two bespoke rows outside shared Style.
3. **Null-value-text + number-format** aren't in `buildStyleSection` today. Folding requires **adding them to Style first** so the plugins can rely on them existing.
4. **Transform-props coupling**. Both plugins read these form keys directly in their `transformProps`. Folding only works if the form-data keys stay stable (`density_tier`, `value_format`, `null_value_text`) — which they do, since Style can reuse the same names.

## 7. Suggested refactor PR sequence

Each step is a small, reviewable PR; none of them are the "60–100 hour" rewrite:

| # | PR                                                                          | Est. | Prereqs |
| - | --------------------------------------------------------------------------- | ---: | ------- |
| 1 | Add `null_value_text` + `value_format` + `row_height` rows to `buildStyleSection` (opt-in via flag or always-on for tables/cascade). | ~0.5 d | — |
| 2 | Reconcile density vocabulary; add mapping helper `normalizeDensityTier(oldValue)` for saved charts. | ~0.5 d | — |
| 3 | CohortCascade: drop Typography + Formatting sections; delete Density + Null Value Text rows. Verify defaults migrate. | ~1 d | #1, #2 |
| 4 | StockStatus: delete Density + Row Height + Number Format + Null Value Text rows. | ~1 d | #1, #2 |
| 5 | Add snapshot tests covering both plugins' control panels before + after. | ~0.5 d | #3, #4 |
| 6 | (Optional) Extend to the other 12 custom plugins using the same recipe. | ~1 d each | #1–5 |

**Total for CohortCascade + StockStatus**: ~3.5 developer-days — far below the original 60–100h estimate once scope is bounded to the genuinely duplicated rows.

## 8. Decisions required before coding starts

1. **Label vs Value font size** on CohortCascade: collapse to a single Style font-size? Keep both as bespoke plugin-local controls?
2. **Density vocabulary**: reconcile to the shared Style set (micro/compact/standard/comfortable) with a saved-chart migration, or leave bespoke?
3. **`sort_by` on StockStatus**: fold into shared Data.Sort direction (which would lose the "name" alphabetical option) or keep bespoke?
4. **Row height**: promote to shared Style (useful for table-family charts) or keep plugin-local?

These are UX-shaped choices, not engineering ones. Resolve them before opening PR #1 in §7.

---

## 9. What actually shipped (PR #203)

The four UX decisions were resolved against the recommended defaults. On wiring the folds, three of the audit's "fold → Style" recommendations ran into form-key / control-type mismatches that would have required migration infrastructure out of scope for a single PR:

| Row                         | Audit recommendation | Actually shipped                                                                                                               |
| --------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `value_format` (both)       | Fold → Style         | **Done.** Added to `buildStyleSection` behind a new `hasValueFormat` capability flag. CohortCascade's Formatting section deleted; StockStatus's row deleted. Form key unchanged so saved charts render identically. |
| `null_value_text` (both)    | Fold → Style         | **Deferred.** Shared `nullDisplay` is a fixed-choice SelectControl (`dhis2_fx_null_display`); plugin control is a freeform TextControl (`null_value_text`). Folding would be a user-visible behaviour change. Kept plugin-local. |
| `density_tier` (both)       | Fold → Style         | **Deferred.** Three distinct choice vocabularies in play (plugin A: compact/standard/presentation, plugin B: compact/standard, shared: micro/compact/standard/comfortable) — reconciliation needs a `normalizeDensityTier` migration helper + saved-chart data migration. Kept plugin-local. |
| Label + Value font size (Cascade) | Collapse to one | **Deferred.** Shared Style `fontSize` is gated on `isPivotTable`; adding Cascade to that gate would need the font-size control extended to non-pivot contexts. Kept plugin-local. |
| `sort_by` (StockStatus)     | Keep bespoke         | **Kept bespoke as decided.**                                                                                                   |
| `row_height` (StockStatus)  | Keep plugin-local    | **Kept plugin-local as decided.**                                                                                              |

### Follow-up work the full §7 roadmap still needs

1. Lift the shared `fontSize` control out of its `isPivotTable` gate so Cascade / Stock / future tables can consume it.
2. Add a freeform-text option to `nullDisplay` (or a sibling `nullDisplayText` row) so plugins can migrate off the bespoke `null_value_text` without losing the custom-string affordance.
3. Write `normalizeDensityTier(viz, oldValue) → sharedValue` and run it on save to migrate `density_tier` to a shared vocabulary.

Each is an independent small PR and un-blocks the remaining fold in a reviewable chunk. The §7 sequence stays accurate — only the dependency ordering shifted: the "add these to Style" prep PRs need to grow beyond one row before the plugin-side deletion PRs can follow.
