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
 * Selected-variables bridge (G19 generic plugins).
 *
 * The virtual "metric names" dimension — one point per selected metric ID
 * — is central to flexible DHIS2 workflows. Native DHIS2 Bar / Pie already
 * implement it. This module makes the same reshape available to the
 * generic plugins (echarts_timeseries_bar, pie, radar, funnel...) as a
 * post-query transform hook.
 *
 * Opt-in: the author sets ``dhis2_use_variable_axis = true`` on the chart
 * form data. The reshape runs *after* the plugin's transformProps and
 * pivots the one-row result into one point per metric label.
 */

export const USE_VARIABLE_AXIS_KEY = 'dhis2_use_variable_axis';

type QueryRow = Record<string, unknown>;

export function usesVariableAxis(formData: unknown): boolean {
  if (!formData || typeof formData !== 'object') return false;
  return Boolean((formData as Record<string, unknown>)[USE_VARIABLE_AXIS_KEY]);
}

/**
 * Pivot a wide result row (``{ metric_a: 120, metric_b: 40 }``) into one
 * narrow row per metric label (``[{ variable: 'metric_a', value: 120 },
 * { variable: 'metric_b', value: 40 }]``) so the host plugin can render
 * the metric names on its category axis / slice / spoke.
 *
 * ``metricLabels`` carries the authoritative order, including duplicates.
 * Values missing from the row map to null (preserved; not zero).
 */
export function pivotToVariableAxis(
  row: QueryRow,
  metricLabels: string[],
): { variable: string; value: number | null }[] {
  return metricLabels.map(label => {
    const raw = row[label];
    if (raw == null) return { variable: label, value: null };
    const num = Number(raw);
    return {
      variable: label,
      value: Number.isFinite(num) ? num : null,
    };
  });
}

/**
 * Reshape every row in a query result. Each input row becomes
 * ``metricLabels.length`` output rows, each with the series-key fields of
 * the input row plus the ``variable`` / ``value`` columns. The host
 * plugin's ``groupby`` dimensions remain as-is.
 */
export function expandRowsByVariable(
  rows: QueryRow[],
  metricLabels: string[],
  seriesKeys: string[] = [],
): QueryRow[] {
  const output: QueryRow[] = [];
  for (const row of rows) {
    const base: QueryRow = {};
    for (const key of seriesKeys) base[key] = row[key];
    for (const point of pivotToVariableAxis(row, metricLabels)) {
      output.push({ ...base, ...point });
    }
  }
  return output;
}

/**
 * Generic plugin integration helper. Call near the top of a plugin's
 * ``transformProps`` to opt the chart into Selected-variables mode. When
 * the feature flag is not set on form data the result is the input
 * untouched, so this is safe to call unconditionally.
 */
export function applySelectedVariablesBridge<T extends object>(
  chartProps: T,
  options: {
    getFormData: (props: T) => unknown;
    getRawData: (props: T) => QueryRow[];
    getMetricLabels: (props: T) => string[];
    seriesKeys?: (props: T) => string[];
    writeData: (props: T, rows: QueryRow[]) => T;
  },
): T {
  const formData = options.getFormData(chartProps);
  if (!usesVariableAxis(formData)) return chartProps;
  const rows = options.getRawData(chartProps);
  const metricLabels = options.getMetricLabels(chartProps);
  if (!metricLabels.length || !rows.length) return chartProps;
  const seriesKeys = options.seriesKeys ? options.seriesKeys(chartProps) : [];
  const expanded = expandRowsByVariable(rows, metricLabels, seriesKeys);
  return options.writeData(chartProps, expanded);
}
