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
 * Phase 2 Fix #5 PR C — downstream wiring for the Series + Panel
 * role dropdowns introduced in PR A.
 *
 * Two independent concerns:
 *
 *   applyPanelAndSeriesToGroupby(formData)
 *     Prepends the author's Series + Panel column picks to
 *     ``groupby`` so each plugin's ``buildQuery`` emits a SQL
 *     query that groups by those columns and returns rows that
 *     carry them. Idempotent: picks already in groupby are
 *     skipped. Sentinel values (``__auto__`` / ``__metric_names__``
 *     / ``__none__``) are no-ops. Call once at the top of every
 *     cartesian plugin's ``buildQuery``.
 *
 *   partitionDataByPanel(rows, panelColumn)
 *     Splits a result set into one group per distinct value of
 *     ``panelColumn`` so the facet renderer can mount one chart
 *     per group. Order is insertion-preserved (so a stable period
 *     dim keeps its chronological facets).
 */

import {
  SERIES_DIM_AUTO,
  SERIES_DIM_METRIC_NAMES,
  SERIES_DIM_NO_SPLIT,
  SERIES_DIMENSION_KEY,
} from './selectedVariables';

export const PANEL_DIMENSION_KEY = 'dhis2_panel_dimension';
export const PANEL_DIM_NONE = '__none__';

type FormDataLike = Record<string, unknown>;

/**
 * Pull a column name out of the mixed representations dnd / string
 * / adhoc entries can take. Mirrors the extractor used elsewhere
 * in the chartEnhancements pipeline.
 */
function columnName(entry: unknown): string | null {
  if (!entry) return null;
  if (typeof entry === 'string') return entry;
  if (typeof entry === 'object') {
    const obj = entry as Record<string, unknown>;
    if (typeof obj.column_name === 'string') return obj.column_name;
    if (typeof obj.label === 'string') return obj.label;
    if (typeof obj.sqlExpression === 'string') return obj.sqlExpression;
  }
  return null;
}

/** Normalise a sentinel-or-column value into a real column name or null. */
function normaliseRoleValue(value: unknown): string | null {
  if (typeof value !== 'string' || !value.length) return null;
  if (value === SERIES_DIM_AUTO) return null;
  if (value === SERIES_DIM_METRIC_NAMES) return null;
  if (value === SERIES_DIM_NO_SPLIT) return null;
  if (value === PANEL_DIM_NONE) return null;
  return value;
}

/**
 * Patch ``groupby`` so it carries whichever columns the author
 * picked for the Series and Panel roles.  Returns a fresh object;
 * the original is never mutated.
 *
 * Why prepend rather than append: the plugin's own ``groupby``
 * stays intact as the tail, so a chart previously grouped by
 * region keeps its region split. The new picks are added at the
 * head because the Panel column is semantically the "outer"
 * split and the Series column sits between Panel and the native
 * groupby tail.
 */
export function applyPanelAndSeriesToGroupby<T extends FormDataLike>(
  formData: T,
): T {
  const seriesCol = normaliseRoleValue(formData[SERIES_DIMENSION_KEY]);
  const panelCol = normaliseRoleValue(formData[PANEL_DIMENSION_KEY]);
  const xAxisName = columnName(formData.x_axis);

  const originalGroupby = Array.isArray(formData.groupby)
    ? (formData.groupby as unknown[])
    : [];

  // Strip whatever column is currently the Category Axis (``x_axis``)
  // from groupby.  The backend already includes x_axis in its SELECT
  // + GROUP BY via the plugin's buildQuery; having it ALSO in
  // ``groupby`` makes pivotOperator produce compound columns like
  // ``metric, <x_val>, <region_val>`` that the downstream
  // transformProps can't resolve — manifesting as "Referenced
  // columns not available in DataFrame" and empty-rowcount results
  // (slice 165 regression after Panel = region was picked on a
  // chart that already had period in both x_axis and groupby).
  const stripped = xAxisName
    ? originalGroupby.filter(entry => columnName(entry) !== xAxisName)
    : originalGroupby;

  if (!seriesCol && !panelCol) {
    if (stripped.length === originalGroupby.length) return formData;
    return { ...formData, groupby: stripped } as T;
  }

  const groupby = [...stripped];
  const existing = new Set(
    groupby.map(entry => columnName(entry)).filter((n): n is string => !!n),
  );
  const prepend: string[] = [];
  if (panelCol && !existing.has(panelCol) && panelCol !== xAxisName) {
    prepend.push(panelCol);
    existing.add(panelCol);
  }
  if (seriesCol && !existing.has(seriesCol) && seriesCol !== xAxisName) {
    prepend.push(seriesCol);
    existing.add(seriesCol);
  }
  if (!prepend.length && stripped.length === originalGroupby.length) {
    return formData;
  }
  return { ...formData, groupby: [...prepend, ...groupby] } as T;
}

/**
 * Column name the author picked for the Panel / small-multiples
 * role, or null for None / unset.
 */
export function pickedPanelDimension(formData: unknown): string | null {
  if (!formData || typeof formData !== 'object') return null;
  return normaliseRoleValue((formData as FormDataLike)[PANEL_DIMENSION_KEY]);
}

/**
 * Partition a result-set into one (ordered) group per distinct
 * value of ``panelColumn``. Rows missing the column fall into a
 * bucket keyed with the empty string so they still render as a
 * facet rather than disappearing.
 *
 * ``panelColumn`` must be a plain column name — the picker only
 * stores raw names, so this is safe.
 */
export function partitionDataByPanel<Row extends Record<string, unknown>>(
  rows: Row[],
  panelColumn: string,
): { facet: string; rows: Row[] }[] {
  const order: string[] = [];
  const buckets = new Map<string, Row[]>();
  for (const row of rows) {
    const raw = row[panelColumn];
    const facet = raw == null ? '' : String(raw);
    const bucket = buckets.get(facet);
    if (bucket) {
      bucket.push(row);
    } else {
      buckets.set(facet, [row]);
      order.push(facet);
    }
  }
  return order.map(facet => ({ facet, rows: buckets.get(facet) ?? [] }));
}
