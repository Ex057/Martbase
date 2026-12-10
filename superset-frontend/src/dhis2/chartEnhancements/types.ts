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
 * Cross-plugin advanced-options contract.
 *
 * Every chart should expose the same baseline set of professional
 * presentation / behaviour options (title, null display, density,
 * per-metric formatter, per-metric colour, reference lines,
 * interaction mode, export). The shared enhancer `withEnhancedControls`
 * augments any plugin's own control panel with these so authors get
 * a uniform experience without each plugin having to re-implement them.
 */

export type Density = 'compact' | 'comfortable' | 'spacious';

export type NullDisplay = 'dash' | 'na' | 'zero' | 'empty';

export type ReferenceLine = {
  id: string;
  value: number;
  label?: string;
  colour?: string;
  style?: 'solid' | 'dashed' | 'dotted';
  axis?: 'x' | 'y';
  /**
   * OA-27 / FX-015 — which VALUE-axis the line belongs to for
   * dual-axis cartesian charts.  0 = primary (left in vertical,
   * bottom in horizontal), 1 = secondary.  Defaults to 0 for
   * backward compatibility with saved charts that never set it.
   */
  axisIndex?: 0 | 1;
};

export type PerMetricFormatter = {
  metricKey: string;
  numberFormat?: string;
  currencyFormat?: string;
  prefix?: string;
  suffix?: string;
};

export type PerMetricColor = {
  metricKey: string;
  colour: string;
};

export type InteractionMode = 'tooltip' | 'click' | 'cross_filter' | 'drill';

/**
 * OA-08 / FX-003 — canonical aggregation override values.  'default'
 * means "respect the metric's own aggregate"; the others override at
 * query-grain for simple metrics only.  Saved and adhoc-SQL metrics
 * emit a diagnostic instead of being silently rewritten.  Stddev and
 * variance follow the SAMPLE-population convention (STDDEV_SAMP,
 * VAR_SAMP) matching Superset's backend defaults.
 */
export type AggregationType =
  | 'default'
  | 'sum'
  | 'avg'
  | 'count'
  | 'min'
  | 'max'
  | 'stddev'
  | 'variance';

export type ExportFormat = 'csv' | 'png' | 'svg' | 'json';

export type EnhancedOptions = {
  chartTitle?: string;
  chartSubtitle?: string;
  chartTitleAlign?: 'left' | 'center' | 'right';
  chartTitleColor?: string;
  nullDisplay?: NullDisplay;
  density?: Density;
  referenceLines?: ReferenceLine[];
  perMetricFormatters?: PerMetricFormatter[];
  perMetricColors?: PerMetricColor[];
  enabledInteractions?: InteractionMode[];
  enabledExports?: ExportFormat[];
  responsiveLegend?: boolean;
  dataLabels?: 'none' | 'values' | 'percentages' | 'both';
  logAxis?: boolean;
  sortDirection?: 'ascending' | 'descending' | 'manual';
  seriesLimit?: number;
  /**
   * OA-03 / FX-001 — none or an explicit regression algorithm.  Only
   * `linear` is implemented in this milestone; the other values are
   * kept as part of the control schema so the authored form_data
   * round-trips without loss until OA-04 (polynomial) and OA-05
   * (LOESS) land.
   */
  regressionType?: 'none' | 'linear' | 'polynomial' | 'loess';
  /**
   * OA-04 — degree of the polynomial fit when `regressionType ===
   * 'polynomial'`.  Minimum 2 (degree-1 is the linear case, handled
   * by its own algorithm), maximum `MAX_POLYNOMIAL_DEGREE`.  Ignored
   * for other algorithms.
   */
  regressionPolynomialDegree?: number;
  /**
   * OA-05 — LOESS span (fraction of input used in each local fit).
   * Range `[0.1, 1.0]`, default 0.5.  Ignored for other algorithms.
   */
  regressionLoessSpan?: number;
};

/**
 * Form-data keys used by the shared controls. Reserved so plugins never
 * clash with them. Prefixed with ``dhis2_fx_`` (feature-cross) for
 * grep-ability.
 */
export const ENHANCED_FORM_KEYS = {
  chartTitle: 'dhis2_fx_chart_title',
  chartSubtitle: 'dhis2_fx_chart_subtitle',
  chartTitleAlign: 'dhis2_fx_chart_title_align',
  chartTitleColor: 'dhis2_fx_chart_title_color',
  nullDisplay: 'dhis2_fx_null_display',
  density: 'dhis2_fx_density',
  referenceLines: 'dhis2_fx_reference_lines',
  perMetricFormatters: 'dhis2_fx_per_metric_formatters',
  perMetricColors: 'dhis2_fx_per_metric_colors',
  enabledInteractions: 'dhis2_fx_enabled_interactions',
  enabledExports: 'dhis2_fx_enabled_exports',
  responsiveLegend: 'dhis2_fx_responsive_legend',
  dataLabels: 'dhis2_fx_data_labels',
  logAxis: 'dhis2_fx_log_axis',
  sortDirection: 'dhis2_fx_sort_direction',
  seriesLimit: 'dhis2_fx_series_limit',
  // ---- DHIS2 options composer parity (G28+) --------------------------
  cumulativeValues: 'dhis2_fx_cumulative_values',
  regressionType: 'dhis2_fx_regression_type',
  regressionPolynomialDegree: 'dhis2_fx_regression_polynomial_degree',
  regressionLoessSpan: 'dhis2_fx_regression_loess_span',
  // Trendline styling — pure visual override of the overlay `lineStyle`.
  regressionLineStyle: 'dhis2_fx_regression_line_style',
  regressionLineWidth: 'dhis2_fx_regression_line_width',
  regressionLineColor: 'dhis2_fx_regression_line_color',
  aggregationType: 'dhis2_fx_aggregation_type',
  hideEmptyRows: 'dhis2_fx_hide_empty_rows',
  hideEmptyColumns: 'dhis2_fx_hide_empty_columns',
  showColumnTotals: 'dhis2_fx_show_column_totals',
  showRowTotals: 'dhis2_fx_show_row_totals',
  showColumnSubTotals: 'dhis2_fx_show_column_subtotals',
  showRowSubTotals: 'dhis2_fx_show_row_subtotals',
  completedOnly: 'dhis2_fx_completed_only',
  skipRounding: 'dhis2_fx_skip_rounding',
  // Axis configuration (primary = y1, secondary = y2 on dual-axis charts)
  rangeAxisMin: 'dhis2_fx_range_axis_min',
  rangeAxisMax: 'dhis2_fx_range_axis_max',
  rangeAxisSecondaryMin: 'dhis2_fx_range_axis_secondary_min',
  rangeAxisSecondaryMax: 'dhis2_fx_range_axis_secondary_max',
  rangeAxisSteps: 'dhis2_fx_range_axis_steps',
  rangeAxisDecimals: 'dhis2_fx_range_axis_decimals',
  rangeAxisTitle: 'dhis2_fx_range_axis_title',
  rangeAxisTitleMode: 'dhis2_fx_range_axis_title_mode',
  rangeAxisSecondary: 'dhis2_fx_range_axis_secondary_enabled',
  domainAxisTitle: 'dhis2_fx_domain_axis_title',
  // Target / base lines
  targetLineValue: 'dhis2_fx_target_line_value',
  targetLineLabel: 'dhis2_fx_target_line_label',
  baseLineValue: 'dhis2_fx_base_line_value',
  baseLineLabel: 'dhis2_fx_base_line_label',
  // Series / style
  perSeriesAxis: 'dhis2_fx_per_series_axis',
  perSeriesType: 'dhis2_fx_per_series_type',
  colorSet: 'dhis2_fx_color_set',
  fontStyle: 'dhis2_fx_font_style',
  noSpaceBetweenColumns: 'dhis2_fx_no_space_between_columns',
  // Legend
  legendSet: 'dhis2_fx_legend_set',
  legendDisplayStrategy: 'dhis2_fx_legend_display_strategy',
  legendDisplayStyle: 'dhis2_fx_legend_display_style',
  // Table-specific
  displayDensity: 'dhis2_fx_display_density',
  fontSize: 'dhis2_fx_font_size',
  digitGroupSeparator: 'dhis2_fx_digit_group_separator',
  fixColumnHeaders: 'dhis2_fx_fix_column_headers',
  fixRowHeaders: 'dhis2_fx_fix_row_headers',
  showHierarchy: 'dhis2_fx_show_hierarchy',
  showDimensionLabels: 'dhis2_fx_show_dimension_labels',
  // Limit values
  measureCriteria: 'dhis2_fx_measure_criteria',
  topLimit: 'dhis2_fx_top_limit',
  // Outliers
  outlierAnalysis: 'dhis2_fx_outlier_analysis',
  outlierThreshold: 'dhis2_fx_outlier_threshold',

  // OA-43 — Thresholds (net-new capability, not an audit finding).
  thresholdMode: 'dhis2_fx_threshold_mode',
  thresholdDirection: 'dhis2_fx_threshold_direction',
  thresholds: 'dhis2_fx_thresholds',
  thresholdFallbackColor: 'dhis2_fx_threshold_fallback_color',
} as const;
