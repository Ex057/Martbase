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
 * Per-viz-family vocabulary. Different chart families use different
 * terminology for the "series" / "category" / "range axis" / etc.
 * concepts: Pie has "slices", Radar has "spokes", Sankey has "nodes",
 * Treemap has "levels". Section builders read labels through this
 * module so each chart type sees the right words in its options tab.
 *
 * Ported from DHIS2 Data Visualizer's getAxisNameByLayoutType
 * (@dhis2/analytics src/modules/axis.js) and extended to cover
 * chart families DHIS2 does not ship (Sankey, Treemap, Funnel,
 * Histogram, Box plot, Sunburst, Graph, Tree).
 */

import { t } from '@superset-ui/core';
import type { VizFlags } from 'src/dhis2/chartCapability';

export type VizVocabulary = {
  /** What a "series" is called (Series / Slices / Spokes / Nodes / …). */
  series: string;
  /** Per-series-level item (singular). */
  seriesSingular: string;
  /** Category / X axis label. */
  categoryAxis: string;
  /** Range / Y axis label. */
  rangeAxis: string;
  /** Secondary range axis label (dual-axis). */
  secondaryRangeAxis: string;
  /** Group / cell / slice label used in legend / tooltips. */
  group: string;
  /** Short vocabulary id, useful for CSS classes / telemetry. */
  family: VizFamily;
};

export type VizFamily =
  | 'cartesian'
  | 'pie'
  | 'radar'
  | 'scatter'
  | 'funnel'
  | 'treemap'
  | 'sunburst'
  | 'sankey'
  | 'graph'
  | 'tree'
  | 'histogram'
  | 'boxplot'
  | 'heatmap'
  | 'table'
  | 'pivot'
  | 'kpi'
  | 'gauge'
  | 'map'
  | 'calendar';

const FAMILY_BY_VIZ_TYPE: Record<string, VizFamily> = {
  // Cartesian
  echarts_timeseries: 'cartesian',
  echarts_timeseries_bar: 'cartesian',
  echarts_timeseries_line: 'cartesian',
  echarts_timeseries_smooth: 'cartesian',
  echarts_timeseries_step: 'cartesian',
  echarts_area: 'cartesian',
  mixed_timeseries: 'cartesian',
  waterfall: 'cartesian',
  age_sex_pyramid: 'cartesian',
  ranked_variance: 'cartesian',
  cohort_cascade: 'cartesian',
  // Distribution
  histogram_v2: 'histogram',
  box_plot: 'boxplot',
  heatmap_v2: 'heatmap',
  // Scatter
  echarts_timeseries_scatter: 'scatter',
  // Composition
  pie: 'pie',
  funnel: 'funnel',
  treemap_v2: 'treemap',
  sunburst_v2: 'sunburst',
  sankey_v2: 'sankey',
  graph_chart: 'graph',
  tree_chart: 'tree',
  // Polar
  radar: 'radar',
  // KPI
  big_number: 'kpi',
  big_number_total: 'kpi',
  comparison_kpi: 'kpi',
  marquee_kpi: 'kpi',
  summary: 'kpi',
  stock_status: 'kpi',
  bullet: 'kpi',
  gauge_chart: 'gauge',
  // Tables
  table: 'table',
  pivot_table_v2: 'pivot',
  // Geo
  dhis2_map: 'map',
  ug_maps: 'map',
  country_map: 'map',
  world_map: 'map',
  cal_heatmap: 'calendar',
};

const VOCAB_BY_FAMILY: Record<VizFamily, Omit<VizVocabulary, 'family'>> = {
  cartesian: {
    series: t('Series'),
    seriesSingular: t('Series'),
    categoryAxis: t('Category axis'),
    rangeAxis: t('Range axis'),
    secondaryRangeAxis: t('Secondary range axis'),
    group: t('Group'),
  },
  pie: {
    series: t('Slices'),
    seriesSingular: t('Slice'),
    categoryAxis: t('Slice label'),
    rangeAxis: t('Slice value'),
    secondaryRangeAxis: '',
    group: t('Slice'),
  },
  radar: {
    series: t('Spokes'),
    seriesSingular: t('Spoke'),
    categoryAxis: t('Spoke axis'),
    rangeAxis: t('Radial axis'),
    secondaryRangeAxis: '',
    group: t('Spoke'),
  },
  scatter: {
    series: t('Points'),
    seriesSingular: t('Point'),
    categoryAxis: t('Horizontal (X) axis'),
    rangeAxis: t('Vertical (Y) axis'),
    secondaryRangeAxis: t('Secondary Y axis'),
    group: t('Point'),
  },
  funnel: {
    series: t('Stages'),
    seriesSingular: t('Stage'),
    categoryAxis: t('Stage label'),
    rangeAxis: t('Stage value'),
    secondaryRangeAxis: '',
    group: t('Stage'),
  },
  treemap: {
    series: t('Boxes'),
    seriesSingular: t('Box'),
    categoryAxis: t('Box label'),
    rangeAxis: t('Box value'),
    secondaryRangeAxis: '',
    group: t('Level'),
  },
  sunburst: {
    series: t('Rings'),
    seriesSingular: t('Ring'),
    categoryAxis: t('Ring label'),
    rangeAxis: t('Ring value'),
    secondaryRangeAxis: '',
    group: t('Level'),
  },
  sankey: {
    series: t('Flows'),
    seriesSingular: t('Flow'),
    categoryAxis: t('Node label'),
    rangeAxis: t('Flow value'),
    secondaryRangeAxis: '',
    group: t('Node'),
  },
  graph: {
    series: t('Edges'),
    seriesSingular: t('Edge'),
    categoryAxis: t('Node label'),
    rangeAxis: t('Edge weight'),
    secondaryRangeAxis: '',
    group: t('Node'),
  },
  tree: {
    series: t('Branches'),
    seriesSingular: t('Branch'),
    categoryAxis: t('Node label'),
    rangeAxis: t('Node value'),
    secondaryRangeAxis: '',
    group: t('Node'),
  },
  histogram: {
    series: t('Bins'),
    seriesSingular: t('Bin'),
    categoryAxis: t('Value bins'),
    rangeAxis: t('Frequency'),
    secondaryRangeAxis: '',
    group: t('Bin'),
  },
  boxplot: {
    series: t('Groups'),
    seriesSingular: t('Group'),
    categoryAxis: t('Group axis'),
    rangeAxis: t('Value axis'),
    secondaryRangeAxis: '',
    group: t('Group'),
  },
  heatmap: {
    series: t('Cells'),
    seriesSingular: t('Cell'),
    categoryAxis: t('Column axis'),
    rangeAxis: t('Row axis'),
    secondaryRangeAxis: '',
    group: t('Cell'),
  },
  table: {
    series: t('Columns'),
    seriesSingular: t('Column'),
    categoryAxis: t('Rows'),
    rangeAxis: t('Columns'),
    secondaryRangeAxis: '',
    group: t('Row'),
  },
  pivot: {
    series: t('Pivot columns'),
    seriesSingular: t('Column'),
    categoryAxis: t('Pivot rows'),
    rangeAxis: t('Pivot columns'),
    secondaryRangeAxis: '',
    group: t('Cell'),
  },
  kpi: {
    series: t('Value'),
    seriesSingular: t('Value'),
    categoryAxis: '',
    rangeAxis: '',
    secondaryRangeAxis: '',
    group: t('Value'),
  },
  gauge: {
    series: t('Value'),
    seriesSingular: t('Value'),
    categoryAxis: '',
    rangeAxis: t('Range'),
    secondaryRangeAxis: '',
    group: t('Value'),
  },
  map: {
    series: t('Layers'),
    seriesSingular: t('Layer'),
    categoryAxis: t('Region label'),
    rangeAxis: t('Region value'),
    secondaryRangeAxis: '',
    group: t('Region'),
  },
  calendar: {
    series: t('Days'),
    seriesSingular: t('Day'),
    categoryAxis: t('Day label'),
    rangeAxis: t('Day value'),
    secondaryRangeAxis: '',
    group: t('Day'),
  },
};

export function getFamily(vizType: string): VizFamily {
  return FAMILY_BY_VIZ_TYPE[vizType] ?? 'cartesian';
}

export function getVocabulary(vizType: string): VizVocabulary {
  const family = getFamily(vizType);
  return { ...VOCAB_BY_FAMILY[family], family };
}

/**
 * Convenience — derive vocabulary purely from the flags map when a
 * viz_type isn't in the direct table (e.g. a custom plugin). Falls
 * back to cartesian.
 */
export function getVocabularyFromFlags(flags: VizFlags): VizVocabulary {
  if (flags.isPartOfWhole) return { ...VOCAB_BY_FAMILY.pie, family: 'pie' };
  if (flags.isRadar) return { ...VOCAB_BY_FAMILY.radar, family: 'radar' };
  if (flags.isScatterType) return { ...VOCAB_BY_FAMILY.scatter, family: 'scatter' };
  if (flags.isSingleValue) return { ...VOCAB_BY_FAMILY.kpi, family: 'kpi' };
  if (flags.isPivotTable) return { ...VOCAB_BY_FAMILY.pivot, family: 'pivot' };
  if (flags.isOutlierType) return { ...VOCAB_BY_FAMILY.table, family: 'table' };
  return { ...VOCAB_BY_FAMILY.cartesian, family: 'cartesian' };
}
