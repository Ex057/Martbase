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
} as const;
