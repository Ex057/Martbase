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
 * Dimensions available for Series assignment.  Draws from the
 * dimensions the author already picked in ``groupby`` / ``columns``,
 * excluding whichever column is already assigned to the Category
 * Axis (x_axis) and the Panel role.  That way the three role
 * dropdowns never offer the same column to be picked for two
 * roles at once.
 */
function listAvailableDimensions(
  formData: any,
  excludeNames: string[] = [],
): [string, string][] {
  const skip = new Set(excludeNames.filter(Boolean));
  const names = new Set<string>();
  const push = (entry: unknown) => {
    const name = columnLabel(entry);
    if (name && !skip.has(name)) names.add(name);
  };
  for (const entry of formData?.groupby ?? []) push(entry);
  for (const entry of formData?.columns ?? []) push(entry);
  return [...names].map(n => [n, n] as [string, string]);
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

function formDataFingerprint(formData: any): string {
  const nameOf = (entry: unknown) => columnLabel(entry) ?? '';
  const g = (formData?.groupby ?? []).map(nameOf).join('|');
  const c = (formData?.columns ?? []).map(nameOf).join('|');
  const x = nameOf(formData?.x_axis);
  return `${g}>${c}>${x}`;
}

export function buildCategoryAxisSection(): any {
  return {
    label: t('Category Axis'),
    tabOverride: 'data',
    expanded: true,
    description: t(
      'Assign fields to the two in-chart roles. Small-multiples (one chart per value) lives in its own section below.',
    ),
    controlSetRows: [
      [
        {
          name: 'x_axis',
          override: {
            label: t('Category Axis'),
            description: t(
              'The column whose values become the chart\'s X-axis ticks. Overridden when Series / Legend = "Metrics as category axis" below.',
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
              'How the data is broken into series. "Auto" lets the plugin decide (usually: metrics as series, or metric-names if 2+ metrics & no Category Axis). "Metrics as category axis" puts metric names on X and overrides the Category Axis above. "No split" keeps each metric as its own series regardless of count. Picking a column groups rows by that column at query time and shows it in the legend.',
            ),
            renderTrigger: true,
            clearable: false,
            default: SERIES_DIM_AUTO,
            mapStateToProps: (state: any) => {
              const fd = state?.form_data ?? {};
              const panel = fd[PANEL_DIMENSION_FORM_KEY] ?? PANEL_DIM_NONE;
              const catAxis = columnLabel(fd.x_axis);
              const key = `${formDataFingerprint(fd)}|panel=${panel}`;
              return {
                choices: memoisedChoices('series', key, () => {
                  const exclude = [
                    catAxis,
                    panel && panel !== PANEL_DIM_NONE ? panel : null,
                  ].filter((n): n is string => !!n);
                  const dimChoices = listAvailableDimensions(fd, exclude);
                  return [
                    [SERIES_DIM_AUTO, t('Auto (plugin decides)')] as [string, string],
                    [
                      SERIES_DIM_METRIC_NAMES,
                      t('Metrics as category axis (overrides Category Axis above)'),
                    ] as [string, string],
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
              const key = `${formDataFingerprint(fd)}|series=${series}`;
              return {
                choices: memoisedChoices('panel', key, () => [
                  [PANEL_DIM_NONE, t('None (single chart)')] as [string, string],
                  ...listAvailableDimensions(fd, exclude),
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
