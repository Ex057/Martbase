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
 * "Category Axis" section — role-assignment picker on the Data tab.
 *
 * Owns the two "in-chart" role assignments that always operate on
 * ONE chart:
 *
 *   - ``x_axis``                    → Category Axis (the X ticks)
 *   - ``dhis2_series_dimension``    → Series / Legend (the series split)
 *
 * The Panel / Small Multiples control moved into its own section
 * (``buildSmallMultiplesSection``) because semantically it produces
 * N charts rather than one — mixing it in here confused authors.
 *
 * Series / Legend sentinel values are documented in the
 * Category_Series_Panel_Semantics.md design doc.
 */

import { t } from '@superset-ui/core';

const CATEGORY_AXIS_SECTION_MARKER = '__dhis2_category_axis_section__';

/** Form-data key — picked field that splits series / drives the legend. */
export const SERIES_DIMENSION_FORM_KEY = 'dhis2_series_dimension';

/** Form-data key — picked field that drives small-multiples / facets. */
export const PANEL_DIMENSION_FORM_KEY = 'dhis2_panel_dimension';

/** Form-data key — how the Category Axis is composed. */
export const CATEGORY_MODE_FORM_KEY = 'dhis2_category_mode';
/** Fall back to the x_axis dimension picker; if no x_axis AND 2+ metrics,
 *  promote metric names into categories (preserves the legacy auto-trigger). */
export const CATEGORY_MODE_AUTO = 'auto';
/** Use whatever column the x_axis picker holds as the category axis. */
export const CATEGORY_MODE_DIMENSION = 'dimension';
/** Metric names become the category axis (the classic variable-axis mode). */
export const CATEGORY_MODE_METRIC_NAMES = 'metric_names';

/** Sentinel value — fall back to the plugin's existing series logic. */
export const SERIES_DIM_AUTO = '__auto__';
/** Sentinel value — use metric names as the category axis. Overrides
 *  the Category Axis column pick when set. */
export const SERIES_DIM_METRIC_NAMES = '__metric_names__';
/** Sentinel value — force non-variable-axis render; equivalent to the
 *  old tri-state 'off'. Mirrored by the hydrateExplore migration. */
export const SERIES_DIM_NO_SPLIT = '__no_split__';
/** Sentinel value — no panel split; render one chart. */
export const PANEL_DIM_NONE = '__none__';

/**
 * Pull the column name out of any dnd-column-ish shape Superset
 * uses: a plain string, a ``{column_name}`` saved column, or an
 * adhoc ``{label, sqlExpression}`` entry.
 */
function columnLabel(entry: unknown): string | null {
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

/**
 * CE-003 — dimensions available for Series / Panel assignment.
 *
 * Draws from:
 *   1. Dataset metadata (``datasource.columns``), filtered to
 *      categorical/temporal dtypes — the author no longer has to
 *      pre-select a column in Dimensions before it shows up in a
 *      role dropdown.
 *   2. The author's already-picked ``groupby`` / ``columns`` /
 *      ``x_axis`` values — covers adhoc columns the dataset metadata
 *      wouldn't know about.
 *
 * Excludes columns already assigned to a sibling role so Category /
 * Series / Panel always carry distinct choices.
 */
function listAvailableDimensions(
  formData: any,
  datasource: any,
  excludeNames: string[] = [],
): [string, string][] {
  const skip = new Set(excludeNames.filter(Boolean));
  const names = new Set<string>();
  const labels = new Map<string, string>();
  const push = (name: string | null, label?: string) => {
    if (!name || skip.has(name) || names.has(name)) return;
    names.add(name);
    labels.set(name, label || name);
  };
  // 1) dataset metadata
  const datasetColumns = Array.isArray(datasource?.columns)
    ? (datasource.columns as any[])
    : [];
  for (const col of datasetColumns) {
    // dtype is a GenericDataType enum: 0=Numeric, 1=String, 2=Temporal.
    // Keep String + Temporal (categorical + dates); drop pure Numeric so
    // the dropdown isn't flooded with metric-like columns.  If dtype is
    // absent, include the column — better over-offer than under-offer.
    const dtype = col?.type_generic ?? col?.dtype;
    const isCategorical = dtype === undefined || dtype === 1 || dtype === 2;
    if (!isCategorical) continue;
    const name = col?.column_name ?? col?.name;
    if (typeof name !== 'string' || !name) continue;
    const label = col?.verbose_name || name;
    push(name, label);
  }
  // 2) adhoc / already-picked columns that may not be in dataset metadata
  const pickEntry = (entry: unknown) => push(columnLabel(entry));
  for (const entry of formData?.groupby ?? []) pickEntry(entry);
  for (const entry of formData?.columns ?? []) pickEntry(entry);
  pickEntry(formData?.x_axis);
  return [...names].map(n => [n, labels.get(n) ?? n] as [string, string]);
}

// --- Memoisation helper for mapStateToProps ---
// Keeps the ``choices`` array reference stable across renders when
// nothing relevant changed, silencing the "Cannot update a component
// while rendering a different component" rc-select warning.
const choiceMemo = new Map<string, [string, string][]>();

function memoisedChoices(
  prefix: string,
  key: string,
  build: () => [string, string][],
): [string, string][] {
  const fullKey = `${prefix}::${key}`;
  const cached = choiceMemo.get(fullKey);
  if (cached) return cached;
  const next = build();
  if (choiceMemo.size > 128) {
    const firstKey = choiceMemo.keys().next().value as string | undefined;
    if (firstKey) choiceMemo.delete(firstKey);
  }
  choiceMemo.set(fullKey, next);
  return next;
}

function formDataFingerprint(formData: any, datasource?: any): string {
  const nameOf = (entry: unknown) => columnLabel(entry) ?? '';
  const g = (formData?.groupby ?? []).map(nameOf).join('|');
  const c = (formData?.columns ?? []).map(nameOf).join('|');
  const x = nameOf(formData?.x_axis);
  // Include a cheap dataset signature so choices refresh when the
  // author switches datasets (via Chart Source) without having to
  // reload the page.  Length is enough — the columns array reference
  // changes whenever Superset rehydrates the datasource.
  const dsLen = Array.isArray(datasource?.columns) ? datasource.columns.length : 0;
  return `${g}>${c}>${x}>ds=${dsLen}`;
}

export function buildCategoryAxisSection(): any {
  return {
    label: t('Category Axis'),
    tabOverride: 'data',
    expanded: true,
    description: t(
      'Pick what forms the X-axis categories. Series split (how the data is broken into series) is a separate decision below.',
    ),
    controlSetRows: [
      [
        {
          name: CATEGORY_MODE_FORM_KEY,
          config: {
            type: 'SelectControl',
            label: t('Category axis'),
            description: t(
              'What forms the X-axis categories. "Category dimension" uses the column picker below. "Metric names" turns the selected metrics into the X-axis (one tick per metric). "Auto" uses the Category dimension when set; otherwise falls back to metric names when 2+ metrics are selected.',
            ),
            renderTrigger: true,
            clearable: false,
            default: CATEGORY_MODE_AUTO,
            choices: [
              [CATEGORY_MODE_AUTO, t('Auto (dimension if set, else metric names)')],
              [CATEGORY_MODE_DIMENSION, t('Category dimension (pick a column below)')],
              [CATEGORY_MODE_METRIC_NAMES, t('Metric names')],
            ],
          },
        },
      ],
      [
        {
          name: 'x_axis',
          override: {
            label: t('Category dimension'),
            description: t(
              'The column whose values become the X-axis ticks when Category axis is "Dimension" or "Auto".',
            ),
          },
        },
      ],
      [
        {
          name: SERIES_DIMENSION_FORM_KEY,
          config: {
            type: 'SelectControl',
            label: t('Break down by'),
            description: t(
              'How the data is broken into series. "Auto" lets the plugin decide. "No split" keeps each metric as its own series. Picking a column groups rows by that column at query time and shows it in the legend. "Metrics as category axis" was moved to the Category axis control above — set Category axis = Metric names instead.',
            ),
            renderTrigger: true,
            clearable: false,
            default: SERIES_DIM_AUTO,
            mapStateToProps: (state: any) => {
              const fd = state?.form_data ?? {};
              const ds = state?.datasource ?? {};
              const panel = fd[PANEL_DIMENSION_FORM_KEY] ?? PANEL_DIM_NONE;
              const catAxis = columnLabel(fd.x_axis);
              const key = `${formDataFingerprint(fd, ds)}|panel=${panel}`;
              return {
                choices: memoisedChoices('series', key, () => {
                  const exclude = [
                    catAxis,
                    panel && panel !== PANEL_DIM_NONE ? panel : null,
                  ].filter((n): n is string => !!n);
                  const dimChoices = listAvailableDimensions(fd, ds, exclude);
                  return [
                    [SERIES_DIM_AUTO, t('Auto (plugin decides)')] as [string, string],
                    [
                      SERIES_DIM_NO_SPLIT,
                      t('Each metric as its own series (no split)'),
                    ] as [string, string],
                    ...dimChoices.map(
                      ([v, l]) => [v, t('Split by %s', l)] as [string, string],
                    ),
                  ];
                }),
              };
            },
          },
        },
      ],
    ],
    [CATEGORY_AXIS_SECTION_MARKER]: true,
  };
}

const SMALL_MULTIPLES_SECTION_MARKER = '__dhis2_small_multiples_section__';

/**
 * "Small Multiples" section — isolated from Category Axis because
 * semantically it produces N charts (one per facet value) rather
 * than modifying a single chart.  Pinned to the Data tab,
 * collapsed by default since most charts don't facet.
 */
export function buildSmallMultiplesSection(): any {
  return {
    label: t('Small Multiples'),
    tabOverride: 'data',
    expanded: false,
    description: t(
      'Split the chart into one facet per value of a dimension (aka trellis / small multiples). Leave as "None" for a single chart.',
    ),
    controlSetRows: [
      [
        {
          name: PANEL_DIMENSION_FORM_KEY,
          config: {
            type: 'SelectControl',
            label: t('Facet by'),
            description: t(
              'Column whose unique values each render a separate chart. Best on long-format chart families (pie, funnel, treemap, non-x_axis bar). Cartesian plugins with Category Axis set receive pre-pivoted rows; the facet renderer passes through on those and a follow-up PR will decode compound columns.',
            ),
            renderTrigger: true,
            clearable: false,
            default: PANEL_DIM_NONE,
            mapStateToProps: (state: any) => {
              const fd = state?.form_data ?? {};
              const ds = state?.datasource ?? {};
              const series = fd[SERIES_DIMENSION_FORM_KEY] ?? SERIES_DIM_AUTO;
              const catAxis = columnLabel(fd.x_axis);
              const seriesCol =
                typeof series === 'string' &&
                series &&
                series !== SERIES_DIM_AUTO &&
                series !== SERIES_DIM_METRIC_NAMES &&
                series !== SERIES_DIM_NO_SPLIT
                  ? series
                  : null;
              const exclude = [catAxis, seriesCol].filter(
                (n): n is string => !!n,
              );
              const key = `${formDataFingerprint(fd, ds)}|series=${series}`;
              return {
                choices: memoisedChoices('panel', key, () => [
                  [PANEL_DIM_NONE, t('None (single chart)')] as [string, string],
                  ...listAvailableDimensions(fd, ds, exclude),
                ]),
              };
            },
          },
        },
      ],
    ],
    [SMALL_MULTIPLES_SECTION_MARKER]: true,
  };
}

export const CATEGORY_AXIS_SECTION_MARKER_KEY = CATEGORY_AXIS_SECTION_MARKER;
export const SMALL_MULTIPLES_SECTION_MARKER_KEY = SMALL_MULTIPLES_SECTION_MARKER;
