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

/**
 * Phase 3 Fix #7 — "Auto-trigger on 2+ metrics" checkbox.  Backs
 * the Data-section row that lets an author disable the implicit
 * heuristic without flipping Data Variables to Off.  Default true
 * (matches pre-Fix #7 behaviour); saved charts without the key
 * continue to auto-trigger exactly as before.
 */
export const VARIABLE_AXIS_AUTO_TRIGGER_KEY =
  'dhis2_variable_axis_auto_trigger';

/**
 * Phase 2 Fix #5 PR A introduced two new role-assignment form keys
 * backing the Category Axis section's Series / Panel dropdowns.
 * PR B (this change) wires the Series key into the variable-axis
 * bridge. The Panel key is still inert; its facet renderer ships
 * in PR C.
 */
export const SERIES_DIMENSION_KEY = 'dhis2_series_dimension';
export const SERIES_DIM_AUTO = '__auto__';
export const SERIES_DIM_METRIC_NAMES = '__metric_names__';

/**
 * CE-002 — category axis composition is now independent of the
 * series/breakdown role.  The key lives on the Category Axis
 * section; values match
 * ``src/dhis2/chartEnhancements/sections/categoryAxisSection.ts``.
 */
export const CATEGORY_MODE_KEY = 'dhis2_category_mode';
export const CATEGORY_MODE_AUTO = 'auto';
export const CATEGORY_MODE_DIMENSION = 'dimension';
export const CATEGORY_MODE_METRIC_NAMES = 'metric_names';
/**
 * Sentinel for "never fire the variable-axis reshape".  Used by
 * the legacy-tri-state → series_dim migration (hydrateExplore) to
 * mirror saved ``dhis2_use_variable_axis='off'`` into the Series
 * / Legend dropdown so the UI reflects the actual render.  Authors
 * can also pick it explicitly when they want to force
 * "metrics stay as series regardless of auto-trigger".
 */
export const SERIES_DIM_NO_SPLIT = '__no_split__';

type QueryRow = Record<string, unknown>;

/**
 * CE-004 / CE-007 / §6 — delegates to the canonical
 * ``resolveChartLayout`` so this predicate and every other
 * variable-axis consumer compute the gate from the same semantics.
 * The body below remains as a defensive fallback in the unlikely
 * event the resolver throws on malformed form_data (e.g. during
 * hot reload).
 */
export function usesVariableAxis(formData: unknown): boolean {
  try {
    // Lazy import to avoid a circular dependency with
    // panelAndSeriesShaping → selectedVariables.
    // eslint-disable-next-line global-require, @typescript-eslint/no-require-imports
    const { resolveChartLayout, layoutFiresVariableAxis } = require('./resolveChartLayout') as typeof import('./resolveChartLayout');
    return layoutFiresVariableAxis(resolveChartLayout(formData));
  } catch {
    // Fall through to the legacy inline implementation below.
  }
  if (!formData || typeof formData !== 'object') return false;
  const fd = formData as Record<string, unknown>;

  // Series / Legend dropdown precedence:
  //
  //   '__metric_names__'      → always fire (Excel rename of On)
  //   <a specific column>     → never fire; that column is the
  //                              series split
  //   '__auto__' or absent    → fall through to the tri-state /
  //                              auto heuristic below.
  //
  // Reason __auto__ falls through rather than overriding: Superset
  // fills control defaults into form_data on every explore load,
  // so a saved chart that never carried dhis2_series_dimension
  // still arrives with ``__auto__``.  If __auto__ silently killed
  // the legacy tri-state fallback, charts saved with tri-state=on
  // would stop rendering in variable-axis mode even though their
  // on-disk payload didn't change — a silent regression.  Instead,
  // __auto__ preserves the exact pre-PR semantics (tri-state wins
  // if set, otherwise 2+ metrics && no x_axis heuristic).  Authors
  // who want to escape variable-axis mode pick "Metric names" or
  // a specific column explicitly.
  // Superset's ChartProps.convertKeysToCamelCase renames custom
  // DHIS2 keys over the chart boundary: dhis2_series_dimension →
  // dhis2SeriesDimension, dhis2_use_variable_axis →
  // dhis2UseVariableAxis, x_axis → xAxis.  The helper runs in BOTH
  // contexts (pre-render buildQuery + post-render transformProps),
  // so check both spellings on every key and prefer the explicit
  // snake_case when both are present.
  const dualRead = (snake: string, camel: string) =>
    fd[snake] ?? fd[camel];

  // CE-002 — the Category Axis section owns an independent
  // ``dhis2_category_mode`` dropdown that decides whether the
  // X-axis is metric names, a dimension, or Auto.  When the
  // author sets Metric names, variable-axis mode fires
  // unconditionally — the Break down by control never has to
  // "steal" the category role again.
  const categoryMode = dualRead(CATEGORY_MODE_KEY, 'dhis2CategoryMode');
  if (categoryMode === CATEGORY_MODE_METRIC_NAMES) return true;
  if (categoryMode === CATEGORY_MODE_DIMENSION) {
    // Explicit "use the x_axis dimension" — never fire variable-axis.
    return false;
  }
  // CATEGORY_MODE_AUTO (default) falls through to the series/
  // tri-state logic below so legacy saved charts behave unchanged.

  const seriesDim = dualRead(SERIES_DIMENSION_KEY, 'dhis2SeriesDimension');
  if (typeof seriesDim === 'string' && seriesDim.length > 0) {
    if (seriesDim === SERIES_DIM_METRIC_NAMES) return true;
    if (seriesDim === SERIES_DIM_NO_SPLIT) return false;
    if (seriesDim !== SERIES_DIM_AUTO) return false;
  }

  const flag = dualRead(USE_VARIABLE_AXIS_KEY, 'dhis2UseVariableAxis');
  if (flag === 'off' || flag === false) return false;
  if (flag === 'on' || flag === true) return true;
  if (dualRead(VARIABLE_AXIS_AUTO_TRIGGER_KEY, 'dhis2VariableAxisAutoTrigger') === false)
    return false;
  const xAxisSet = (() => {
    const x = dualRead('x_axis', 'xAxis');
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
 * Return the column name the author picked as the Series role, or
 * null for Auto / Metric names / unset.  Callers patch this into
 * ``groupby`` before query time so the plugin sees the field as
 * the series split.
 */
/**
 * Reserved sentinel values for the Series / Legend role that are
 * NOT physical dataset columns.  Keep in one place so every helper
 * (pickedSeriesDimension, normaliseRoleValue in panelAndSeriesShaping,
 * query builders, legend formatters) can use the same guard.
 */
export const SERIES_ROLE_SENTINELS: ReadonlySet<string> = new Set([
  SERIES_DIM_AUTO,
  SERIES_DIM_METRIC_NAMES,
  SERIES_DIM_NO_SPLIT,
]);

export function isSeriesRoleSentinel(value: unknown): boolean {
  return typeof value === 'string' && SERIES_ROLE_SENTINELS.has(value);
}

export function pickedSeriesDimension(formData: unknown): string | null {
  if (!formData || typeof formData !== 'object') return null;
  const fd = formData as Record<string, unknown>;
  // Dual snake/camel read — Superset camelCases custom keys over
  // the chart boundary.  Snake-case is checked first because the
  // pre-render buildQuery path still sees the original key.
  const seriesDim = fd[SERIES_DIMENSION_KEY] ?? fd.dhis2SeriesDimension;
  if (typeof seriesDim !== 'string' || !seriesDim.length) return null;
  if (isSeriesRoleSentinel(seriesDim)) return null;
  return seriesDim;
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
  let rawRows: QueryRow[] =
    chartProps.queriesData?.[0]?.data && Array.isArray(chartProps.queriesData[0].data)
      ? (chartProps.queriesData[0].data as QueryRow[])
      : [];

  // Backend already pivoted? When x_axis + groupby are both set the
  // query returns rows with compound column names like "m1, Acholi",
  // "m2, Ankole" instead of the raw metric labels. Un-pivot in place
  // so the rest of the reshape (which expects raw metric keys) works
  // and the author's ON choice renders metric-names-as-category as
  // promised. Each (x_axis, metric) combo becomes one output row and
  // every dim value becomes a column.
  if (rawRows[0] && metricLabels.length > 0) {
    const rowKeys = Object.keys(rawRows[0]);
    const rowKeySet = new Set(rowKeys);
    const anyMetricFound = metricLabels.some(label => rowKeySet.has(label));
    if (!anyMetricFound) {
      // Look for compound columns prefixed by a metric label and
      // suffixed with ", <dimvalue>" — the pivotOperator convention.
      const compoundByMetric = new Map<
        string,
        Array<{ column: string; dim: string }>
      >();
      metricLabels.forEach(label => compoundByMetric.set(label, []));
      rowKeys.forEach(key => {
        for (const label of metricLabels) {
          const prefix = `${label}, `;
          if (key.startsWith(prefix)) {
            const dim = key.slice(prefix.length);
            compoundByMetric.get(label)!.push({ column: key, dim });
            break;
          }
        }
      });
      const totalCompound = Array.from(compoundByMetric.values()).reduce(
        (n, arr) => n + arr.length,
        0,
      );
      if (totalCompound === 0) {
        // Backend didn't use the compound naming — bail out, nothing
        // we can map safely.
        return chartProps;
      }
      // Un-pivot into LONG format: one row per (input × metric × dim
      // value). Each output row has the raw metric label as a key
      // with its scalar value, plus a dim-column (from formData's
      // groupby) that carries the dim value. That's the shape the
      // WIDE-reshape path below expects — groupby values on a single
      // key it can group on.
      const groupbySource =
        (formData as Record<string, unknown>).groupby ??
        (formData as Record<string, unknown>).groupby_rows;
      const groupbyCols = Array.isArray(groupbySource)
        ? (groupbySource as unknown[])
            .map(g => {
              if (typeof g === 'string') return g;
              if (g && typeof g === 'object') {
                return (
                  (g as Record<string, unknown>).label ||
                  (g as Record<string, unknown>).column_name ||
                  ''
                );
              }
              return '';
            })
            .filter((g): g is string => typeof g === 'string' && !!g)
        : [];
      const dimColumn = groupbyCols[0] || 'dim';
      const unpivoted: QueryRow[] = [];
      for (const inputRow of rawRows) {
        for (const label of metricLabels) {
          const entries = compoundByMetric.get(label) || [];
          entries.forEach(({ column, dim }) => {
            // Include every metric label as a key (nulls for others)
            // so the downstream WIDE reshape can tell "this row
            // doesn't carry metric X" from "this row carries 0 for
            // metric X" and doesn't overwrite a real value with a
            // missing one.
            const out: QueryRow = { [dimColumn]: dim };
            metricLabels.forEach(lbl => {
              out[lbl] = lbl === label ? inputRow[column] : null;
            });
            unpivoted.push(out);
          });
        }
      }
      if (unpivoted.length > 0) {
        rawRows = unpivoted;
      } else {
        return chartProps;
      }
    }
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
        // Only write when the row actually carries a value for this
        // metric. Un-pivoted long-format rows have the specific
        // metric filled and all siblings nulled; without this guard
        // a sibling's null would clobber the real value set by an
        // earlier row that did carry the metric.
        const value = row[label];
        if (value !== undefined && value !== null) {
          out[groupKeyFor(row)] = value;
        }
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
