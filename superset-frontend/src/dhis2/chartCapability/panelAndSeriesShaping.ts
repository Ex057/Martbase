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
  isSeriesRoleSentinel,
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

/**
 * Normalise a sentinel-or-column value into a real column name or null.
 * Shares the series-role sentinel set with selectedVariables.ts so the
 * two helpers never diverge again (CE-001 regression) and adds the
 * panel-specific ``__none__`` sentinel.
 */
function normaliseRoleValue(value: unknown): string | null {
  if (typeof value !== 'string' || !value.length) return null;
  if (isSeriesRoleSentinel(value)) return null;
  if (value === PANEL_DIM_NONE) return null;
  return value;
}

/**
 * Patch ``groupby`` so the backend query matches the author's
 * explicit role assignments.  Returns a fresh object; the original
 * is never mutated.
 *
 * Break down by is the SOLE authority on what splits series at
 * query time.  The Dimensions picker is reduced to "columns
 * available to be assigned to a role" — it no longer implicitly
 * creates series.  This guarantees the author always sees the
 * render they expect: Category Axis on X, exactly one break-down
 * per role, no silent sub-series multiplication.
 *
 * Mapping from Break down by → effective groupby:
 *
 *   value                       effective groupby
 *   ─────────────────────────   ────────────────────────────────
 *   '__no_split__'              [panelCol] if set, else []
 *   '__metric_names__'          [panelCol] if set, else []
 *                               (variable-axis reshape consumes
 *                                the metric labels; panel still
 *                                splits the chart into facets)
 *   '__auto__'                  [panelCol, seriesCol...origGroupby]
 *                               — legacy behaviour, preserves the
 *                               author's Dimensions picks because
 *                               Auto has no opinion
 *   <column>                    [panelCol, <column>]
 *                               — only the explicit break-down
 *                               and the facet; drop the rest
 *
 * The Category Axis column is always stripped — it's already in
 * the SELECT + GROUP BY via x_axis, having it in groupby too
 * produces compound column names like ``metric, <x_val>,
 * <dim_val>`` that pandas pivot can't resolve.
 */
export function applyPanelAndSeriesToGroupby<T extends FormDataLike>(
  formData: T,
): T {
  const seriesRaw = formData[SERIES_DIMENSION_KEY];
  const panelCol = normaliseRoleValue(formData[PANEL_DIMENSION_KEY]);
  const xAxisName = columnName(formData.x_axis);

  const originalGroupby = Array.isArray(formData.groupby)
    ? (formData.groupby as unknown[])
    : [];

  // Strip the Category Axis column from any copy of groupby we
  // build below.  See the long comment on the function JSDoc.
  const withoutXAxis = xAxisName
    ? originalGroupby.filter(entry => columnName(entry) !== xAxisName)
    : originalGroupby;

  // Classify the Break down by value.
  const seriesIsSentinel =
    typeof seriesRaw === 'string' &&
    (seriesRaw === SERIES_DIM_AUTO ||
      seriesRaw === SERIES_DIM_METRIC_NAMES ||
      seriesRaw === SERIES_DIM_NO_SPLIT);
  const seriesColumn =
    typeof seriesRaw === 'string' && !seriesIsSentinel && seriesRaw.length > 0
      ? seriesRaw
      : null;

  let nextGroupby: unknown[];

  if (seriesRaw === SERIES_DIM_NO_SPLIT || seriesRaw === SERIES_DIM_METRIC_NAMES) {
    // Explicit "no series multiplication from Dimensions".
    // Keep only the Panel pick so small-multiples still work.
    nextGroupby = panelCol && panelCol !== xAxisName ? [panelCol] : [];
  } else if (seriesColumn) {
    // Explicit column pick: that column IS the series.  Panel sits
    // outside (facet layer); drop other Dimensions so the chart
    // doesn't multiply series silently.
    const parts: string[] = [];
    if (panelCol && panelCol !== xAxisName && panelCol !== seriesColumn) {
      parts.push(panelCol);
    }
    if (seriesColumn !== xAxisName) {
      parts.push(seriesColumn);
    }
    nextGroupby = parts;
  } else {
    // Auto (default): preserve the author's Dimensions picks
    // AND prepend the Panel pick (needed for facet row to
    // include that column in the SELECT).
    const groupby = [...withoutXAxis];
    const existing = new Set(
      groupby.map(entry => columnName(entry)).filter((n): n is string => !!n),
    );
    const prepend: string[] = [];
    if (panelCol && !existing.has(panelCol) && panelCol !== xAxisName) {
      prepend.push(panelCol);
    }
    nextGroupby = [...prepend, ...groupby];
  }

  // Skip the shallow-clone when nothing effectively changed.
  const sameLength = nextGroupby.length === originalGroupby.length;
  const sameContent =
    sameLength &&
    nextGroupby.every(
      (entry, idx) => columnName(entry) === columnName(originalGroupby[idx]),
    );
  if (sameContent) return formData;
  return { ...formData, groupby: nextGroupby } as T;
}

/**
 * Column name the author picked for the Panel / small-multiples
 * role, or null for None / unset.
 *
 * Reads both snake_case and camelCase keys because Superset
 * camelCases form_data at the chart component boundary — the
 * same ``dhis2_panel_dimension`` arrives as ``dhis2PanelDimension``
 * inside the plugin's React component.  Pre-chart callers
 * (buildQuery, hydrateExplore) see snake_case; render-time
 * callers (withPanelFacets HOC) see camelCase.  Checking both
 * lets the helper be used everywhere.
 */
export function pickedPanelDimension(formData: unknown): string | null {
  if (!formData || typeof formData !== 'object') return null;
  const fd = formData as FormDataLike;
  const value =
    fd[PANEL_DIMENSION_KEY] ?? fd.dhis2PanelDimension;
  return normaliseRoleValue(value);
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
