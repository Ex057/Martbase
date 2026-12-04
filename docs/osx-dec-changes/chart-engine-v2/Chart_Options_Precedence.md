# Chart Options — Style Precedence (OA-37 / FX-030)

**Status:** authoritative resolution order for all shared vs native chart-style keys.  Backed by `resolveStyle` in `superset-frontend/src/dhis2/chartEnhancements/precedence/resolveStyle.ts`.

## Why this exists

The audit's FX-030 finding: "Native and shared labels, number formats, colors, title, legend, null display and density may conflict; make precedence explicit."

Every style key in the chart engine flows through up to four separate layers that could each have an opinion. Without a documented order, operators tune dashboard policy expecting it to win and are surprised when a plugin's native computation overrides.  This doc fixes the order; `resolveStyle` enforces it.

## Canonical order

Highest priority at the top. Walk the layers top-to-bottom; the FIRST non-`undefined` value wins. `null` is treated as an *explicit absence* that still wins over lower layers.

| # | Layer | Source | Example form key |
|---|---|---|---|
| 1 | **dashboard** | Dashboard-level override pushed from the Dashboard editor or an operator policy | `dashboard_overrides.chart_title` |
| 2 | **authored** | Control-panel value the author set on THIS chart | `dhis2_fx_chart_title`, `rowTotals` |
| 3 | **native** | Value the plugin's own `transformProps` computed from `form_data` or data (e.g. a derived percent format) | `option.yAxis.min` baked into Timeseries transform |
| 4 | **shared** | Fallback from the shared DHIS2 enhancement pipeline (palette defaults, font defaults, density baselines) | `OA-32` palette fallback when `color_set='categorical'` |

## Rules

- **`undefined` passes through.** If `dashboard` is `undefined`, we check `authored`, then `native`, then `shared`.
- **`null` wins its layer.** An author who explicitly clears a title (`authored = null`) does NOT inherit the native title; they intentionally emptied it.
- **`false` / `0` / `""` all count as explicit values.** The predicate is strictly `=== undefined`, not truthy/falsy.

## Why this order?

1. **Dashboard beats everything** because operators configuring a dashboard need the authority to enforce policy (e.g. shared corporate color palette) without rewriting every saved chart.
2. **Authored beats native** because a chart author's deliberate choice ("I want this exact title") must survive any plugin-computed default.
3. **Native beats shared** because a plugin's `transformProps` often *computes* a value from data (e.g. picking an axis `min` based on the observed range).  That value is more specific than the shared fallback — it reflects THIS chart's data.
4. **Shared is the floor.** Palette / font / density baselines keep an un-customised chart readable.

## Code contract

```ts
import { resolveStyle } from 'src/dhis2/chartEnhancements';

// In applyToECharts.ts or a plugin's transformProps:
const resolvedMin = resolveStyle<number>({
  dashboard: dashboardOverrides?.yAxis?.min,
  authored: readRangeAxisOverrides(formData).min,
  native: option.yAxis?.min,
  shared: /* no shared default for axis min */ undefined,
});
if (resolvedMin !== undefined) option.yAxis.min = resolvedMin;
```

`resolveStyleWithSource(...)` returns the same value plus the layer that provided it — useful for diagnostics and the OA-41 coverage report.

## Keys that MUST route through `resolveStyle`

These keys historically had tangled precedence and the audit flagged each.  Future refactors should route them through `resolveStyle` rather than ad-hoc `??` chains:

| Key family | Form keys |
|---|---|
| Title | `chart_title`, `chart_subtitle`, `chart_title_align`, `chart_title_color` |
| Axis | `range_axis_min`, `range_axis_max`, `range_axis_steps`, `range_axis_decimals`, `range_axis_title`, `domain_axis_title`, `range_axis_title_mode` |
| Legend | `responsive_legend`, `legend_display_strategy`, `legend_display_style` |
| Null / density | `null_display`, `density`, `display_density` |
| Format | `per_metric_formatters`, `digit_group_separator`, `skip_rounding` |
| Color | `color_set`, `per_metric_colors` |

Appliers added in OA-21, OA-28, OA-32 already honour this precedence for their own key families; the `resolveStyle` helper formalises the pattern so new appliers can opt in uniformly.

## Not covered

- **Query-affecting keys** (aggregation, completed-only, top_limit, measure_criteria) do NOT use this precedence.  They thread through the buildQuery wrappers in OA-08 / OA-09 / OA-10 with their own "author native wins" rules.
- **Series-identity keys** (regression kind, outlier algorithm) short-circuit on `'none' / 'off'`; the precedence helper is for continuous VALUE resolution, not mode-switch toggles.

## Related audit items

- FX-009 (OA-21) — axis range precedence
- FX-016 (OA-28) — responsive legend preservation
- FX-020 / FX-021 (OA-32) — palette / font / legend defaults
- FX-030 (OA-37) — this document
