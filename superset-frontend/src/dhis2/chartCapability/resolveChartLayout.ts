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
 * Canonical chart-data layout resolver — CE-004 / CE-007 / §6.
 *
 * Both the ECharts enhancement pipeline (``usesVariableAxis``,
 * ``applyPanelAndSeriesToGroupby``, the Category Axis section) and
 * the custom DHIS2Charts role helpers (``barLayout``, ``pieLayout``)
 * historically computed their own role models from form_data.  The
 * two drifted (see CE-001, CE-002) and when they disagreed the
 * author saw a chart whose render didn't match the controls.
 *
 * ``resolveChartLayout(formData, datasource, flags)`` is the single
 * source of truth.  It reads the author's explicit role picks from
 * form_data — tolerating snake_case and camelCase because Superset
 * renames keys over the chart component boundary (CE-009) — and
 * returns a ``ChartDataLayout`` with no sentinel values.  Both
 * engines should delegate to this function instead of re-reading
 * raw form_data, so a future role change only has to be made once.
 *
 * Precedence rules follow §6.1:
 *   1. Explicit current user choices
 *   2. Compatible authored saved configuration
 *   3. Deterministically migrated legacy configuration
 *   4. Chart-specific defaults for unspecified roles only
 *
 * Reserved role sentinels (``__auto__`` / ``__metric_names__`` /
 * ``__no_split__`` / ``__none__``) never appear in the returned
 * layout — they are replaced by the appropriate ``source`` / ``mode``
 * discriminators and empty ``fields`` arrays.  That guarantees the
 * sentinels can never leak into SQL, pivot keys or legend entries.
 */

import type { QueryFormMetric } from '@superset-ui/core';
import {
  CATEGORY_MODE_DIMENSION,
  CATEGORY_MODE_KEY,
  CATEGORY_MODE_METRIC_NAMES,
  SERIES_DIM_AUTO,
  SERIES_DIM_METRIC_NAMES,
  SERIES_DIM_NO_SPLIT,
  SERIES_DIMENSION_KEY,
  USE_VARIABLE_AXIS_KEY,
  VARIABLE_AXIS_AUTO_TRIGGER_KEY,
} from './selectedVariables';
import {
  PANEL_DIM_NONE,
  PANEL_DIMENSION_KEY,
} from './panelAndSeriesShaping';

export type CategorySource = 'auto' | 'dimension' | 'metric_names';
export type SeriesMode = 'auto' | 'none' | 'metric_names' | 'dimension';

export interface ChartDataLayout {
  /** Metrics picked by the author (order preserved). */
  metrics: QueryFormMetric[];
  category: {
    /** Logical category composition. */
    source: CategorySource;
    /**
     * Dimension columns forming the category axis.  Populated only
     * when ``source === 'dimension'``; empty for 'auto' / 'metric_names'.
     */
    fields: string[];
  };
  series: {
    /** Logical series split. */
    mode: SeriesMode;
    /**
     * Dimension columns forming the series split.  Populated only
     * when ``mode === 'dimension'``; empty for the sentinel modes.
     */
    fields: string[];
  };
  /** Panel / small-multiples dimensions (0 or more). */
  panels: string[];
  /** Reference to the form_data this layout was resolved from. */
  readonly source: Record<string, unknown>;
}

// --- Helpers ----------------------------------------------------------------

function dualRead<T = unknown>(
  fd: Record<string, unknown>,
  snake: string,
  camel: string,
): T | undefined {
  return (fd[snake] ?? fd[camel]) as T | undefined;
}

function columnName(entry: unknown): string | null {
  if (!entry) return null;
  if (typeof entry === 'string') return entry;
  if (typeof entry === 'object') {
    const obj = entry as any;
    if (typeof obj.column_name === 'string') return obj.column_name;
    if (typeof obj.label === 'string') return obj.label;
    if (typeof obj.sqlExpression === 'string') return obj.sqlExpression;
  }
  return null;
}

function toColumnList(value: unknown): string[] {
  const list = Array.isArray(value) ? value : value == null ? [] : [value];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const entry of list) {
    const name = columnName(entry);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

function extractMetrics(fd: Record<string, unknown>): QueryFormMetric[] {
  const list: QueryFormMetric[] = [];
  const multi = fd.metrics;
  if (Array.isArray(multi)) {
    for (const m of multi) if (m != null) list.push(m as QueryFormMetric);
  }
  const single = fd.metric;
  if (!list.length && single != null) list.push(single as QueryFormMetric);
  return list;
}

// --- Resolver ---------------------------------------------------------------

/**
 * Translate raw form_data (accepting snake_case or camelCase) into
 * the canonical ``ChartDataLayout``.  Caller never has to touch
 * sentinels or dual key reads again.
 */
export function resolveChartLayout(
  formData: unknown,
  _datasource?: unknown,
): ChartDataLayout {
  const fd =
    formData && typeof formData === 'object'
      ? (formData as Record<string, unknown>)
      : {};
  const metrics = extractMetrics(fd);

  // -------- Category --------------------------------------------------------
  const categoryMode = dualRead<string>(
    fd,
    CATEGORY_MODE_KEY,
    'dhis2CategoryMode',
  );
  const xAxisField = columnName(dualRead(fd, 'x_axis', 'xAxis'));
  const dhis2Categories = toColumnList(
    dualRead(fd, 'dhis2_categories', 'dhis2Categories'),
  );

  // Read the series dim up-front so it can factor into the category
  // auto-fallback below (explicit series picks suppress the
  // "promote to metric_names on 2+ metrics" heuristic).
  const rawSeriesDim = dualRead<string>(
    fd,
    SERIES_DIMENSION_KEY,
    'dhis2SeriesDimension',
  );
  const seriesIsExplicitColumn =
    typeof rawSeriesDim === 'string' &&
    rawSeriesDim.length > 0 &&
    rawSeriesDim !== SERIES_DIM_AUTO &&
    rawSeriesDim !== SERIES_DIM_METRIC_NAMES &&
    rawSeriesDim !== SERIES_DIM_NO_SPLIT;
  const seriesExplicitlyNoSplit = rawSeriesDim === SERIES_DIM_NO_SPLIT;

  let categorySource: CategorySource;
  let categoryFields: string[];

  if (categoryMode === CATEGORY_MODE_METRIC_NAMES) {
    categorySource = 'metric_names';
    categoryFields = [];
  } else if (categoryMode === CATEGORY_MODE_DIMENSION) {
    categorySource = 'dimension';
    categoryFields = xAxisField
      ? [xAxisField]
      : dhis2Categories.length
      ? dhis2Categories
      : [];
  } else {
    // Auto (explicit or default).  Precedence per §6.1:
    //   1. Explicit series pick (column / no_split) — do NOT promote
    //      the category to metric_names; keep author's series choice.
    //   2. x_axis / dhis2_categories picked — category = dimension.
    //   3. Legacy tri-state (dhis2_use_variable_axis) applies only
    //      when no category dimension has been selected.
    //   4. Author explicitly disabled auto-trigger.
    //   5. 2+ metrics + nothing else — infer metric_names.
    //   6. Fall back to 'auto' (plugin decides).
    const legacy = dualRead<unknown>(
      fd,
      USE_VARIABLE_AXIS_KEY,
      'dhis2UseVariableAxis',
    );
    const autoTrigger = dualRead<unknown>(
      fd,
      VARIABLE_AXIS_AUTO_TRIGGER_KEY,
      'dhis2VariableAxisAutoTrigger',
    );
    if (seriesIsExplicitColumn || seriesExplicitlyNoSplit) {
      // §6.1 rule 1 — explicit user choice outranks legacy saved
      // configuration (rule 3).  Author picked a specific series
      // split OR "no split"; don't let legacy tri-state=on silently
      // promote the category to metric_names.
      if (xAxisField || dhis2Categories.length) {
        categorySource = 'dimension';
        categoryFields = xAxisField ? [xAxisField] : dhis2Categories;
      } else {
        categorySource = 'auto';
        categoryFields = [];
      }
    } else if (xAxisField || dhis2Categories.length) {
      // An explicitly selected category dimension is the user's current
      // layout choice. Older saved charts can still carry the legacy
      // variable-axis flag, but it must not replace a selected OU/dataset
      // dimension with a synthetic metric-name category.
      categorySource = 'dimension';
      categoryFields = xAxisField ? [xAxisField] : dhis2Categories;
    } else if (legacy === 'on' || legacy === true) {
      // Legacy explicit "always fire" applies only when no category
      // dimension was selected. Authors can explicitly choose metric
      // names through category_mode when they want that layout.
      categorySource = 'metric_names';
      categoryFields = [];
    } else if (legacy === 'off' || legacy === false) {
      categorySource = 'auto';
      categoryFields = [];
    } else if (autoTrigger === false) {
      categorySource = 'auto';
      categoryFields = [];
    } else if (metrics.length > 1) {
      categorySource = 'metric_names';
      categoryFields = [];
    } else {
      categorySource = 'auto';
      categoryFields = [];
    }
  }

  // -------- Series ----------------------------------------------------------
  let seriesMode: SeriesMode;
  let seriesFields: string[];

  if (rawSeriesDim === SERIES_DIM_METRIC_NAMES) {
    seriesMode = 'metric_names';
    seriesFields = [];
  } else if (seriesExplicitlyNoSplit) {
    seriesMode = 'none';
    seriesFields = [];
  } else if (seriesIsExplicitColumn) {
    seriesMode = 'dimension';
    seriesFields = [rawSeriesDim as string];
  } else {
    seriesMode = categorySource === 'metric_names' ? 'none' : 'auto';
    seriesFields = [];
  }

  // -------- Panels ----------------------------------------------------------
  const panelRaw = dualRead(fd, PANEL_DIMENSION_KEY, 'dhis2PanelDimension');
  let panels: string[];
  if (typeof panelRaw === 'string' && panelRaw && panelRaw !== PANEL_DIM_NONE) {
    panels = [panelRaw];
  } else {
    // Legacy DHIS2 Charts carries 0+ dimensions in dhis2_panels.
    panels = toColumnList(dualRead(fd, 'dhis2_panels', 'dhis2Panels'));
  }

  return {
    metrics,
    category: { source: categorySource, fields: categoryFields },
    series: { mode: seriesMode, fields: seriesFields },
    panels,
    source: fd,
  };
}

/**
 * Convenience predicate consumed by ``usesVariableAxis`` and the
 * rest of the variable-axis bridge.
 */
export function layoutFiresVariableAxis(layout: ChartDataLayout): boolean {
  return layout.category.source === 'metric_names'
    || layout.series.mode === 'metric_names';
}
