/**
 * Licensed to the Apache Software Foundation (ASF) under one
 * or more contributor license agreements.  See the NOTICE file
 * distributed with this work for additional information
 * regarding copyright ownership.  The ASF licenses this file
 * to you under the Apache License, Version 2.0 (the
 * "License"); you may not use this file except in compliance
 * with the License.  You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 */

/**
 * OA-19 / FX-006 + FX-008 — positive capability declarations.
 *
 * Audit §3 FX-006: "Regression/cumulative negative gating omits
 * part-of-whole, map, presentational and unknown flags; chart type
 * can receive nonsensical controls.  Replace with positive
 * capability checks."
 *
 * Positive capabilities each viz_type declares (default = false if
 * not explicitly derivable):
 *
 *   supportsRegression        — trend line applies (Cartesian with
 *                               numeric y-axis and ordered x-axis)
 *   supportsCumulative        — running totals apply
 *   supportsLimits            — series-limit + top-N apply
 *   supportsNumericAxis       — a value axis exists (either axis)
 *   supportsCompletionFilter  — dataset completion metadata filter
 *                               applies at query time
 *
 * Derivation rules (centralised here so a change is in one place):
 *   - KPI / single-value / part-of-whole / outlier / scatter /
 *     radar → NO regression / cumulative (no ordered Cartesian
 *     "trend" to fit).
 *   - Pivot / single-value / part-of-whole / map / presentational
 *     → NO axes (hence NO numeric axis for the trend contract).
 *   - Table / pivot / most cartesian → YES limits (top-N / series
 *     cap applies).
 *   - Map / presentational / template → NO limits (no series to
 *     cap).
 *   - Dashboard filter plugins (unknown + viz_type doesn't register
 *     flags) → NO analytical capabilities (OA-16 fail-closed
 *     combined with this file).
 *   - EVERY backend-queried viz_type → YES completion filter if
 *     it runs through buildQuery (the filter is purely query-stage).
 *     Filter plugins and template renderers that don't buildQuery
 *     → NO.
 */

import type { VizFlags } from './types';
import { getFlagsForVizType } from './flagsByVizType';

export type VizCapabilities = {
  supportsRegression: boolean;
  supportsCumulative: boolean;
  supportsLimits: boolean;
  supportsNumericAxis: boolean;
  supportsCompletionFilter: boolean;
  /**
   * OA-43 — thresholds applicability.  'off' means the family
   * cannot render thresholds in any mode (filter plugin, network
   * graph, map-with-unmatched-geometry, etc.); other values are
   * the DEFAULT mode when the author enables thresholds without
   * picking an explicit mode.
   */
  supportsThresholds:
    | 'off'
    | 'bands'
    | 'line_only'
    | 'point_coloring';
};

const EMPTY_CAPABILITIES: VizCapabilities = {
  supportsRegression: false,
  supportsCumulative: false,
  supportsLimits: false,
  supportsNumericAxis: false,
  supportsCompletionFilter: false,
  supportsThresholds: 'off',
};

/**
 * Viz types whose runtime is a dashboard filter / selector, NOT a
 * chart.  They never call buildQuery for data, so query-stage
 * capabilities (completion filter) are also false.
 *
 * This is the list enumerated by the filter-plugin preset in
 * `superset-frontend/src/filters/`.  Kept narrow — if a new filter
 * plugin lands, it must opt in here explicitly to avoid accidentally
 * granting it analytical controls.
 */
const FILTER_PLUGIN_VIZ_TYPES: ReadonlySet<string> = new Set([
  'filter_select',
  'filter_range',
  'filter_time',
  'filter_timegrain',
  'filter_timecolumn',
]);

/**
 * Template / presentational renderers whose "series" don't map to
 * cartesian numeric observations — limits / regression / cumulative
 * all fail closed.  Completion filter stays open because the
 * underlying query still runs.
 */
const TEMPLATE_VIZ_TYPES: ReadonlySet<string> = new Set([
  'handlebars',
  'marquee_kpi',
  'slideshow',
]);

/**
 * Tabular renderers.  They don't carry a cartesian axis and so have
 * no numeric-axis / regression / cumulative capability, but they DO
 * expose rows + a notion of "top N" which supportsLimits governs.
 */
const TABULAR_VIZ_TYPES: ReadonlySet<string> = new Set([
  'table',
  'ag_grid_table',
  'ag-grid-table',
  'time_table',
  'pivot_table_v2',
]);

export function isFilterPluginVizType(vizType: string): boolean {
  return FILTER_PLUGIN_VIZ_TYPES.has(vizType);
}

export function isTemplateVizType(vizType: string): boolean {
  return TEMPLATE_VIZ_TYPES.has(vizType);
}

export function isTabularVizType(vizType: string): boolean {
  return TABULAR_VIZ_TYPES.has(vizType);
}

/**
 * OA-43 — Thresholds applicability matrix.  Each entry maps a
 * registered viz_type to its DEFAULT threshold mode.  'off' means
 * the family does not render thresholds regardless of what the
 * author picks (filter plugins, network graph, flow / tree /
 * chord, word cloud, DeckGL layers, Gantt).
 *
 * Families NOT listed below fall through to the derivation rules
 * in `deriveCapabilities` — tabular → 'point_coloring' via
 * conditional cell background; template → 'off'; cartesian →
 * 'bands'; everything else defaults to 'point_coloring'.
 */
const THRESHOLD_EXPLICIT_MODE: Record<string, VizCapabilities['supportsThresholds']> = {
  // --- KPI family: single-value point coloring.
  big_number: 'point_coloring',
  big_number_total: 'point_coloring',
  pop_kpi: 'point_coloring',
  comparison_kpi: 'point_coloring',
  summary: 'point_coloring',
  // --- Gauge / bullet / marquee: banded axis.
  gauge_chart: 'bands',
  bullet: 'bands',
  marquee_kpi: 'bands',
  // --- Cartesian — bands by default (reference lines + point coloring available).
  echarts_timeseries: 'bands',
  echarts_timeseries_bar: 'bands',
  echarts_timeseries_line: 'bands',
  echarts_timeseries_smooth: 'bands',
  echarts_timeseries_step: 'bands',
  echarts_timeseries_scatter: 'bands',
  echarts_area: 'bands',
  mixed_timeseries: 'bands',
  waterfall: 'bands',
  // --- Composition — slice colour by band.
  pie: 'point_coloring',
  funnel: 'point_coloring',
  treemap_v2: 'point_coloring',
  sunburst_v2: 'point_coloring',
  // --- Statistical — reference line at threshold.
  box_plot: 'line_only',
  histogram_v2: 'line_only',
  violin_distribution: 'line_only',
  // --- Radar — concentric band / ring.
  radar: 'bands',
  // --- Heatmap — discrete band override of continuous scale.
  heatmap_v2: 'bands',
  cal_heatmap: 'bands',
  // --- Custom DHIS2 series — point coloring per segment.
  age_sex_pyramid: 'point_coloring',
  stock_status: 'point_coloring',
  cohort_cascade: 'point_coloring',
  ranked_variance: 'point_coloring',
  // --- Maps — choropleth / bubble color per band.
  dhis2_map: 'point_coloring',
  country_map: 'point_coloring',
  world_map: 'point_coloring',
  // --- Deliberately EXCLUDED.
  control_chart: 'off', // control limits conflict with thresholds
  echarts_sankey: 'off',
  echarts_graph: 'off',
  echarts_tree: 'off',
  echarts_chord: 'off',
  word_cloud: 'off',
  gantt_chart: 'off',
  small_multiples: 'off',
};

/**
 * OA-20 / FX-007 — positive helper used both by `deriveCapabilities`
 * and by the Axes section builder.  A viz_type supports a cartesian
 * axis when its flags DO NOT carry any of the "no-axes" markers.
 *
 * Audit §3 FX-007: "Axes section excludes only selected families;
 * ordinary table/map/presentational/unknown types may receive axes
 * (E10). Gate by actual axes."  Current negative gate omitted map +
 * presentational — adding them here closes the gap.
 *
 * Takes flags (not a viz_type) so the Axes section builder can call
 * it directly without a second registry lookup.  Callers that have
 * a viz_type string can resolve via getFlagsForVizType first.
 */
export function supportsCartesianAxesFromFlags(flags: VizFlags): boolean {
  if (flags.isUnknown) return false;
  return (
    !flags.isSingleValue &&
    !flags.isPartOfWhole &&
    !flags.isPivotTable &&
    !flags.isOutlierType &&
    !flags.isMap &&
    !flags.isPresentational
  );
}

/**
 * Derive the positive capability set for a viz_type.  Pure function
 * of (vizType, flags) — no I/O.  Filter plugins get the empty set;
 * unknown / unregistered types also get empty (OA-16 fail-closed
 * contract).
 */
export function deriveCapabilities(
  vizType: string,
  flags: VizFlags = getFlagsForVizType(vizType),
): VizCapabilities {
  // OA-43 — the explicit threshold map is authoritative for any
  // registered viz_type, independent of other capability branches.
  // Resolve once here so every early-return path can honour it.
  const explicitThreshold = THRESHOLD_EXPLICIT_MODE[vizType];

  // Filter plugins never get any analytical capability.
  if (isFilterPluginVizType(vizType)) return EMPTY_CAPABILITIES;

  // Template renderers: data queries still run, so completion filter
  // can apply; everything else (regression / cumulative / limits /
  // numeric axis) is false because "series" are not cartesian.
  // Check BEFORE isUnknown so template viz types that aren't
  // registered in FLAGS (e.g. handlebars has no entry) still land
  // in the correct branch.
  if (isTemplateVizType(vizType)) {
    return {
      ...EMPTY_CAPABILITIES,
      supportsCompletionFilter: true,
      supportsThresholds: explicitThreshold ?? 'off',
    };
  }

  // Tabular renderers: rows have no axis so no regression /
  // cumulative / numeric axis, but top-N / series-limit still
  // apply, and completion filter runs at query time.  Thresholds
  // apply via conditional cell background (point_coloring).
  if (isTabularVizType(vizType)) {
    return {
      supportsRegression: false,
      supportsCumulative: false,
      supportsLimits: true,
      supportsNumericAxis: false,
      supportsCompletionFilter: true,
      supportsThresholds: explicitThreshold ?? 'point_coloring',
    };
  }

  // Unknown viz types fail closed (per OA-16) — except thresholds,
  // where an explicit entry in the applicability map (e.g. the
  // statistical family) should still be honoured so charts that
  // register via plugin presets without a flag entry keep their
  // authored threshold mode.
  if (flags.isUnknown) {
    return {
      ...EMPTY_CAPABILITIES,
      supportsThresholds: explicitThreshold ?? 'off',
    };
  }

  // supportsRegression: ordered Cartesian with numeric y-axis.
  // Exclude families where a trend line is meaningless or confusing.
  const cartesianTrendEligible =
    !flags.isSingleValue &&
    !flags.isPartOfWhole &&
    !flags.isPivotTable &&
    !flags.isOutlierType &&
    !flags.isScatterType &&
    !flags.isRadar &&
    !flags.isMap &&
    !flags.isPresentational;

  // supportsCumulative mirrors regression's shape eligibility — both
  // transforms assume an ordered Cartesian x-axis of observations.
  const supportsCumulative = cartesianTrendEligible;

  // supportsLimits: the shape-stage series-limit + query-stage
  // top-N apply to anything that has a notion of "rows" or "series"
  // — tables, pivots, every cartesian family.  Exclude maps
  // (geographical joins) and single-value KPIs where the metric
  // IS the whole chart.
  const supportsLimits =
    !flags.isSingleValue && !flags.isMap && !flags.isPresentational;

  // supportsNumericAxis: axes section applies.  Delegate to the
  // shared positive helper so this stays in lockstep with the Axes
  // section builder — a change in one place reflects everywhere.
  const supportsNumericAxis = supportsCartesianAxesFromFlags(flags);

  // supportsCompletionFilter: any query-driven chart (not a filter
  // plugin, not a pure template).  Even single-value KPIs query
  // and so can filter.
  const supportsCompletionFilter = !flags.isPresentational;

  // OA-43 — thresholds applicability.  Explicit per-viz map wins;
  // otherwise derive from flags (single-value → point_coloring,
  // part-of-whole → point_coloring, maps → point_coloring, pivot
  // handled above as tabular, cartesian → bands).
  let supportsThresholds: VizCapabilities['supportsThresholds'] = 'off';
  if (explicitThreshold !== undefined) {
    supportsThresholds = explicitThreshold;
  } else if (flags.isSingleValue) {
    supportsThresholds = 'point_coloring';
  } else if (flags.isPartOfWhole) {
    supportsThresholds = 'point_coloring';
  } else if (flags.isMap) {
    supportsThresholds = 'point_coloring';
  } else if (flags.isPresentational) {
    supportsThresholds = 'off';
  } else if (cartesianTrendEligible) {
    supportsThresholds = 'bands';
  }

  return {
    supportsRegression: cartesianTrendEligible,
    supportsCumulative,
    supportsLimits,
    supportsNumericAxis,
    supportsCompletionFilter,
    supportsThresholds,
  };
}

export function getCapabilitiesForVizType(vizType: string): VizCapabilities {
  return deriveCapabilities(vizType);
}
