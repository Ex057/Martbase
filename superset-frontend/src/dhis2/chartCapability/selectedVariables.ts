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
  const fd = formData as Record<string, unknown>;
  const flag = fd[USE_VARIABLE_AXIS_KEY];
  // Tri-state: 'off' / false → never; 'on' / true → always; 'auto' /
  // undefined → auto-trigger ONLY when multiple metrics are selected
  // AND the user hasn't already chosen an x-axis. Picking an x_axis
  // is an explicit statement that "this dimension drives the
  // horizontal axis"; firing the bridge in that case would hijack
  // the user's choice and start showing their x-axis column as a
  // series instead (bug reported: period appearing as a series when
  // period was set as x_axis).
  if (flag === 'off' || flag === false) return false;
  if (flag === 'on' || flag === true) return true;
  const xAxisSet = (() => {
    const x = fd.x_axis;
    if (typeof x === 'string') return x.trim().length > 0;
    if (x && typeof x === 'object') {
      const name = (x as Record<string, unknown>).column_name;
      return typeof name === 'string' && name.length > 0;
    }
    return false;
  })();
  if (xAxisSet) return false;
  const metrics = Array.isArray(fd.metrics) ? fd.metrics : [];
  return metrics.length > 1;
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

/**
 * Role hint for the Selected variables slot. Different chart families
 * route the virtual axis to different form-data keys:
 *
 *  * ``category_x``  — Cartesian / Heatmap / Histogram / BoxPlot
 *                      → set x_axis + groupby to __variable
 *  * ``category_y``  — rotated layouts
 *  * ``slice``       — Pie / Funnel / Sunburst / Treemap
 *                      → append __variable to groupby
 *  * ``spoke``       — Radar
 *                      → append __variable to groupby
 *  * ``stage``       — Cohort Cascade
 *                      → append __variable to groupby
 *  * ``row``         — Table / Pivot / Time Table / Handlebars
 *                      → append __variable to groupby / groupby_rows
 */
export type VariableAxisRole =
  | 'category_x'
  | 'category_y'
  | 'slice'
  | 'spoke'
  | 'stage'
  | 'row';

/**
 * The reserved column names emitted by ``preprocessForVariableAxis``.
 * Downstream code can detect that a chart is in Selected-variables mode
 * by checking for the presence of these columns in the chart data.
 */
// User-visible column names emitted by preprocessForVariableAxis.
// Were '__dhis2_variable' / '__dhis2_value' originally; renamed to
// human-readable labels so the chart legend reads "Value" instead of
// "__dhis2_value" (and the x-axis tick carries "Metric" context).
// Collision risk with dataset columns of the same name is low in
// practice; if a dataset genuinely uses these names the ECharts
// pipeline will still work — each key stays unique within the
// synthetic row shape the bridge emits.
export const VARIABLE_AXIS_COLUMN = 'Metric';
export const VARIABLE_AXIS_VALUE = 'Value';

type FormDataPatch = {
  x_axis?: string;
  groupby?: unknown[];
  groupbyRows?: unknown[];
  groupbyColumns?: unknown[];
  metrics?: unknown[];
  metric?: unknown;
};

/**
 * Preprocess a Superset ``ChartProps`` so any plugin's existing
 * ``transformProps`` code renders metric names as the chosen virtual
 * axis. The chart continues to receive the standard x_axis / groupby /
 * metric fields; the only novelty is that one of those fields now
 * points at the reserved ``__dhis2_variable`` column.
 *
 * Opt-in: nothing happens unless ``formData.dhis2_use_variable_axis`` is
 * truthy and at least two metrics are selected. Charts with a single
 * metric stay unchanged.
 *
 * Returns a shallow clone of ``chartProps`` — the original is never
 * mutated, keeping memoisation in downstream React code intact.
 */
export function preprocessForVariableAxis<T extends { formData: any; queriesData: any[] }>(
  chartProps: T,
  role: VariableAxisRole,
  options: { autoTrigger?: boolean } = {},
): T {
  // Superset's chart runtime strips any form_data key that the host
  // plugin hasn't declared as one of its control fields — DHIS2's
  // `dhis2_use_variable_axis`, `x_axis` (sometimes), etc. are not
  // declared on every generic plugin and so get dropped from
  // chartProps.formData. The original payload survives on
  // `rawFormData`, so merge the two with raw winning for the DHIS2
  // custom fields the flag check needs. Without this the tri-state
  // falls through to "auto" every time and multi-metric charts pivot
  // into variable-axis mode even when the author explicitly set Off.
  const initialRawFormData = (chartProps as any).rawFormData || {};
  const formData = { ...chartProps.formData, ...initialRawFormData };
  const { autoTrigger = true } = options;
  if (!autoTrigger) {
    const explicit = (formData as Record<string, unknown>)?.[USE_VARIABLE_AXIS_KEY];
    if (!explicit) return chartProps;
  } else if (!usesVariableAxis(formData)) {
    return chartProps;
  }

  const metrics = extractMetrics(formData);
  if (metrics.length < 2) return chartProps;

  const metricLabels = metrics.map(labelForMetric).filter(Boolean);
  const rawRows: QueryRow[] =
    chartProps.queriesData?.[0]?.data && Array.isArray(chartProps.queriesData[0].data)
      ? (chartProps.queriesData[0].data as QueryRow[])
      : [];

  // The reshape only makes sense when each metric label is a direct
  // column key in the raw rows. When the backend pivoted beforehand
  // (x_axis + groupby set → column names like "m1, Acholi" instead of
  // "m1"), we can't find the raw metric values and the reshape
  // produces all-null points, yielding a blank chart. Bail out in
  // that case — the author's current layout is already using the
  // pivoted response, nothing to pivot a second time.
  if (rawRows[0] && metricLabels.length > 0) {
    const rowKeys = new Set(Object.keys(rawRows[0]));
    const anyMetricFound = metricLabels.some(label => rowKeys.has(label));
    if (!anyMetricFound) return chartProps;
  }

  // Series keys = non-metric columns on each input row. These are the
  // groupby dimensions (e.g. region, orgUnit) that split the series.
  const metricColumnSet = new Set(metricLabels);
  const seriesKeys = rawRows[0]
    ? Object.keys(rawRows[0]).filter(k => !metricColumnSet.has(k))
    : [];

  // Two output shapes depending on whether a groupby / series dim is
  // present:
  //
  //   NO seriesKeys  → LONG shape with __dhis2_variable + __dhis2_value
  //                    columns. Simple pie / unsplit bar case.
  //
  //   WITH seriesKeys → WIDE shape: one row per metric name, with each
  //                     groupby value projected into its own column.
  //                     This is what extractSeries expects —
  //                     [{ __dhis2_variable: 'm1', Ankole: 323, Bukedi: 140 },
  //                      { __dhis2_variable: 'm2', Ankole: 276, Bukedi: 99  }]
  //                     → one series per column (region), 2 X buckets.
  // Horizontal bar charts render category index 0 at the BOTTOM by
  // default. If we leave the rows in user-added order (M1, M2) the
  // visual order top-to-bottom reads M2, M1 — which users read as
  // "distorted". Reverse the row order for horizontal orientation so
  // the first metric appears at the top of the Y axis.
  const isHorizontal =
    String((formData as Record<string, unknown>).orientation ?? '')
      .toLowerCase() === 'horizontal';
  const orderedMetricLabels = isHorizontal
    ? [...metricLabels].reverse()
    : metricLabels;

  let expanded: QueryRow[];
  if (seriesKeys.length === 0) {
    expanded = rawRows.flatMap(row =>
      orderedMetricLabels.map(label => ({
        [VARIABLE_AXIS_COLUMN]: label,
        [VARIABLE_AXIS_VALUE]: row[label] ?? null,
      })),
    );
  } else {
    // Build the group-key for each row (joined if multi-dim).
    const groupKeyFor = (row: QueryRow) =>
      seriesKeys.map(k => String(row[k] ?? '')).join(' - ');
    const uniqueGroups: string[] = [];
    const seenGroups = new Set<string>();
    for (const row of rawRows) {
      const k = groupKeyFor(row);
      if (!seenGroups.has(k)) {
        seenGroups.add(k);
        uniqueGroups.push(k);
      }
    }
    expanded = orderedMetricLabels.map(label => {
      const out: QueryRow = { [VARIABLE_AXIS_COLUMN]: label };
      for (const group of uniqueGroups) {
        out[group] = null;
      }
      for (const row of rawRows) {
        out[groupKeyFor(row)] = row[label] ?? null;
      }
      return out;
    });
  }

  const syntheticMetric = {
    expressionType: 'SQL' as const,
    sqlExpression: VARIABLE_AXIS_VALUE,
    label: VARIABLE_AXIS_VALUE,
    column: { column_name: VARIABLE_AXIS_VALUE },
    aggregate: 'SUM',
  };

  const patch: FormDataPatch = {};
  const groupbyWithVariable = [
    ...ensureArray((formData as Record<string, unknown>).groupby),
    VARIABLE_AXIS_COLUMN,
  ];

  if (role === 'category_x') {
    patch.x_axis = VARIABLE_AXIS_COLUMN;
    patch.groupby = ensureArray((formData as Record<string, unknown>).groupby);
  } else if (role === 'category_y') {
    patch.groupby = groupbyWithVariable;
  } else if (role === 'row') {
    patch.groupby = groupbyWithVariable;
    patch.groupbyRows = [
      ...ensureArray(
        (formData as Record<string, unknown>).groupbyRows ??
          (formData as Record<string, unknown>).groupby_rows,
      ),
      VARIABLE_AXIS_COLUMN,
    ];
  } else {
    // slice / spoke / stage all add __variable to the generic groupby.
    patch.groupby = groupbyWithVariable;
  }
  patch.metrics = [syntheticMetric];
  patch.metric = syntheticMetric;

  // Rebuild queriesData[0] with the expanded rows AND strip the
  // response's label_map (which maps SQL expressions back to the
  // ORIGINAL metric names). If we leave label_map intact, the
  // downstream extractSeries / verboseMap merges in those original
  // names and ECharts ends up creating series by the pre-pivot metric
  // keys — producing an empty chart because the actual data rows use
  // the __dhis2_* columns instead.
  const originalQD = chartProps.queriesData[0] ?? {};
  // Rebuild colnames + coltypes to match the actual output shape.
  // - LONG: [variable, value]
  // - WIDE: [variable, ...groupKey1, groupKey2, ...]  every group
  //         column is numeric (0); variable column is string (1).
  const outputKeys =
    expanded[0] && typeof expanded[0] === 'object'
      ? Object.keys(expanded[0])
      : [VARIABLE_AXIS_COLUMN];
  const strippedLabelMap: Record<string, unknown> = {};
  for (const key of outputKeys) {
    strippedLabelMap[key] = [key];
  }
  const newQD = {
    ...originalQD,
    data: expanded,
    colnames: outputKeys,
    coltypes: outputKeys.map(k => (k === VARIABLE_AXIS_COLUMN ? 1 : 0)),
    label_map: strippedLabelMap,
    rowcount: expanded.length,
  };

  // Some downstream code (echarts_timeseries' transformProps) reads
  // `rawFormData.x_axis` rather than the merged `formData.x_axis`, so
  // we patch both to keep them in sync. Without this the X axis stays
  // empty from the renderer's view and extractSeries treats every
  // column (including __dhis2_variable) as a series, producing an
  // apparently empty bar chart.
  const rawFormData = (chartProps as any).rawFormData;
  const patchedRaw =
    rawFormData && typeof rawFormData === 'object'
      ? { ...rawFormData, ...patch }
      : rawFormData;

  return {
    ...chartProps,
    formData: { ...formData, ...patch },
    rawFormData: patchedRaw,
    queriesData: [newQD, ...chartProps.queriesData.slice(1)],
  };
}

function extractMetrics(formData: unknown): unknown[] {
  if (!formData || typeof formData !== 'object') return [];
  const fd = formData as Record<string, unknown>;
  if (Array.isArray(fd.metrics) && fd.metrics.length) return fd.metrics;
  if (fd.metric != null) return [fd.metric];
  return [];
}

function labelForMetric(metric: unknown): string {
  if (!metric) return '';
  if (typeof metric === 'string') return metric;
  const m = metric as Record<string, unknown>;
  return (
    (m.label as string) ||
    (m.optionName as string) ||
    (m.sqlExpression as string) ||
    (m.metric_name as string) ||
    ''
  );
}

function ensureArray(value: unknown): unknown[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}
