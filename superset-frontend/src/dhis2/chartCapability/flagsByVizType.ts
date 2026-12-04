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
 * Flat capability flags per registered viz_type.
 *
 * Ported from DHIS2 Data Visualizer's @dhis2/analytics
 * src/modules/visTypes.js, then extended to cover Superset-native
 * types (table, pivot_table_v2, waterfall, histogram, boxplot, …)
 * that DHIS2 does not ship.
 *
 * Flags drive the options composer: which tabs show (axes, legend,
 * series, style, limits, outliers, parameters), whether per-series
 * type override is offered, whether a secondary range axis exists,
 * etc. A plugin is assumed to have no flag unless listed here.
 */

import type { VizFlags } from './types';

const FLAGS: Record<string, VizFlags> = {
  // ---- Cartesian (column / bar / line / area) ----------------------------
  echarts_timeseries_bar: {
    isDualAxis: true,
    isMultiType: true,
    isLegendSetType: true,
    isColumnBased: true,
    isTwoCategoryChartType: true,
  },
  echarts_timeseries: {
    isDualAxis: true,
    isMultiType: true,
    isLegendSetType: true,
    isTwoCategoryChartType: true,
  },
  echarts_timeseries_line: {
    isDualAxis: true,
    isMultiType: true,
    isLegendSetType: true,
    isTwoCategoryChartType: true,
  },
  echarts_timeseries_smooth: {
    isDualAxis: true,
    isMultiType: true,
    isTwoCategoryChartType: true,
  },
  echarts_timeseries_step: {
    isDualAxis: true,
    isMultiType: true,
  },
  echarts_area: {
    isDualAxis: true,
    isMultiType: true,
    isTwoCategoryChartType: true,
  },
  echarts_timeseries_scatter: {
    isScatterType: true,
    isDualAxis: true,
  },
  waterfall: {
    isColumnBased: true,
    isStacked: true,
  },
  mixed_timeseries: {
    isDualAxis: true,
    isMultiType: true,
    isMixedType: true,
  },

  // ---- Part-of-whole / composition -------------------------------------
  pie: { isPartOfWhole: true },
  funnel: { isPartOfWhole: true },
  treemap_v2: { isPartOfWhole: true },
  sunburst_v2: { isPartOfWhole: true },

  // ---- Distribution / stats --------------------------------------------
  heatmap_v2: { isTwoCategoryChartType: true },
  histogram_v2: { isColumnBased: true },
  box_plot: { isColumnBased: true },

  // ---- KPI family ------------------------------------------------------
  big_number: { isSingleValue: true, isLegendSetType: true },
  big_number_total: { isSingleValue: true, isLegendSetType: true },
  comparison_kpi: { isSingleValue: true },
  marquee_kpi: { isSingleValue: true, isPresentational: true },
  summary: { isSingleValue: true, isPresentational: true },
  marquee: { isPresentational: true },
  slideshow: { isPresentational: true },
  gauge_chart: {
    isSingleValue: true,
    isVertical: true,
    isLegendSetType: true,
  },
  bullet: { isSingleValue: true },

  // ---- Table family ----------------------------------------------------
  table: { isPivotTable: false, isLegendSetType: true },
  pivot_table_v2: { isPivotTable: true, isLegendSetType: true },

  // ---- Radar / polar ---------------------------------------------------
  radar: { isRadar: true },

  // ---- Flow / network --------------------------------------------------
  sankey_v2: {},
  graph_chart: {},
  tree_chart: {},

  // ---- Geo -------------------------------------------------------------
  dhis2_map: { isMap: true },
  ug_maps: { isMap: true },
  country_map: { isMap: true },
  world_map: { isMap: true },
  cal_heatmap: {},

  // ---- Small multiples / repeated panels -------------------------------
  small_multiples: { isTwoCategoryChartType: true },

  // ---- DHIS2 bespoke ---------------------------------------------------
  ranked_variance: { isColumnBased: true },
  cohort_cascade: {
    isColumnBased: true,
    isStacked: true,
    hasValueFormat: true,
    hasFontSize: true,
  },
  stock_status: { isSingleValue: true, hasValueFormat: true },
  age_sex_pyramid: { isColumnBased: true, isVertical: true },
};

export function getFlagsForVizType(vizType: string): VizFlags {
  const registered = FLAGS[vizType];
  if (registered) return registered;
  // OA-16 / FX-035 — unknown viz_types fail CLOSED on every optional
  // shared section.  Returning `{}` here would defeat every negative
  // capability check in the section builders (the audit's concern);
  // `{ isUnknown: true }` lets each builder short-circuit explicitly
  // at its top instead.
  return { isUnknown: true };
}

export function isKnownVizType(vizType: string): boolean {
  return Object.prototype.hasOwnProperty.call(FLAGS, vizType);
}
