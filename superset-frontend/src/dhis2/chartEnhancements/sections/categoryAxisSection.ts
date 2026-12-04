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
 * Phase 2 Fix #1 & Fix #5 PR A — "Category Axis" section.
 *
 * Plugins that use the shared ``x_axis`` control historically placed
 * it inside their Query section, mixing an explicit field→role
 * assignment (which column drives the category axis) with the
 * metric / filter picker. Excel-style authoring keeps those
 * separate: metrics + dimensions on the Data tab, role assignment
 * in its own block.
 *
 * Fix #1 moved ``x_axis`` out of Query and into this section as
 * "Category Axis".
 *
 * Fix #5 PR A adds two role-assignment dropdowns next to it:
 *
 *   - ``dhis2_series_dimension``  → which field splits series /
 *                                     drives the legend.
 *   - ``dhis2_panel_dimension``   → which field, if any, splits
 *                                     the chart into facets
 *                                     (small multiples).
 *
 * This PR is UI-only: picks are persisted but do NOT yet drive the
 * downstream reshape. PR B wires the Series pick through
 * ``preprocessForVariableAxis`` and PR C adds the small-multiples
 * facet renderer. Keeping the three PRs sequential bounds review
 * surface and lets us roll each layer back independently.
 */

import { t } from '@superset-ui/core';

const CATEGORY_AXIS_SECTION_MARKER = '__dhis2_category_axis_section__';

/** Form-data key — picked field that splits series / drives the legend. */
export const SERIES_DIMENSION_FORM_KEY = 'dhis2_series_dimension';

/** Form-data key — picked field that drives small-multiples / facets. */
export const PANEL_DIMENSION_FORM_KEY = 'dhis2_panel_dimension';

/** Sentinel value — fall back to the plugin's existing series logic. */
export const SERIES_DIM_AUTO = '__auto__';
/** Sentinel value — use metric names as the series axis (tri-state on). */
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
 * Dimensions available for Series / Panel assignment. Draws from
 * the dimensions the author already picked in ``groupby`` plus
 * the field currently assigned to ``x_axis``. Excludes the column
 * already assigned to the *other* role so Category / Series / Panel
 * always carry three distinct choices.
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
  push(formData?.x_axis);
  return [...names].map(n => [n, n] as [string, string]);
}

/**
 * Memoise the choices array produced by the Series / Panel
 * ``mapStateToProps`` so React sees a stable reference across
 * renders when the author's inputs haven't changed.  Without this
 * the SelectControl trigger receives a fresh ``choices`` array
 * every render and rc-select logs a "Cannot update a component
 * while rendering a different component" warning.
 *
 * Key is a cheap serialisation of only the inputs that actually
 * influence the choices list.  Module-level WeakMap would work
 * too but the key would need to be formData itself, which is
 * shallow-cloned frequently by Superset's reducers.
 */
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
  // Cap the memo so long-lived explore sessions don't leak.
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
    // Pin to the Data tab — field→role assignment is a data-
    // selection decision. ControlPanelsContainer would otherwise
    // route this to Customize because the control is dnd-based.
    tabOverride: 'data',
    expanded: true,
    description: t(
      'Pick which column drives each chart role: the category axis (X), the series / legend split, and optional small-multiples panels.',
    ),
    controlSetRows: [
      [
        {
          name: 'x_axis',
          // Override the shared control's label only. Validators,
          // options list, dnd behaviour all come from the registered
          // sharedControls.x_axis (dndXAxisControl).
          override: {
            label: t('Category Axis'),
            description: t(
              'The column whose values become the chart\'s category axis. In a time-series bar chart this is usually the period dimension.',
            ),
          },
        },
      ],
      [
        {
          name: SERIES_DIMENSION_FORM_KEY,
          config: {
            type: 'SelectControl',
            label: t('Series / Legend'),
            description: t(
              'The sole control for what drives the series split and the legend. "Auto" fires the metric-names reshape when 2+ metrics are selected AND no Category Axis is set — matching the old Data Variables tri-state in Auto mode. "Metric names" always shows metrics as the legend. Picking a column uses that field as the series split.',
            ),
            renderTrigger: true,
            clearable: false,
            default: SERIES_DIM_AUTO,
            mapStateToProps: (state: any) => {
              const fd = state?.form_data ?? {};
              const panel = fd[PANEL_DIMENSION_FORM_KEY] ?? PANEL_DIM_NONE;
              const key = `${formDataFingerprint(fd)}|panel=${panel}`;
              return {
                choices: memoisedChoices('series', key, () => {
                  const dimChoices = listAvailableDimensions(
                    fd,
                    panel && panel !== PANEL_DIM_NONE ? [panel] : [],
                  );
                  return [
                    [
                      SERIES_DIM_AUTO,
                      t('Auto (metric names on 2+ metrics & no x-axis)'),
                    ] as [string, string],
                    [
                      SERIES_DIM_METRIC_NAMES,
                      t('Metric names'),
                    ] as [string, string],
                    [
                      SERIES_DIM_NO_SPLIT,
                      t('No split (metrics stay as series)'),
                    ] as [string, string],
                    ...dimChoices,
                  ];
                }),
              };
            },
          },
        },
        {
          name: PANEL_DIMENSION_FORM_KEY,
          config: {
            type: 'SelectControl',
            label: t('Panel / Small Multiples'),
            description: t(
              'Split the chart into one facet per value of this dimension. "None" renders a single chart. Works best on long-format families (pie, funnel, treemap, sunburst, non-x_axis bar); cartesian plugins with x_axis set receive pre-pivoted rows and the facet renderer passes through — follow-up PR decodes those compound columns.',
            ),
            renderTrigger: true,
            clearable: false,
            default: PANEL_DIM_NONE,
            mapStateToProps: (state: any) => {
              const fd = state?.form_data ?? {};
              const series = fd[SERIES_DIMENSION_FORM_KEY] ?? SERIES_DIM_AUTO;
              const skip =
                series &&
                series !== SERIES_DIM_AUTO &&
                series !== SERIES_DIM_METRIC_NAMES
                  ? [series]
                  : [];
              const key = `${formDataFingerprint(fd)}|series=${series}`;
              return {
                choices: memoisedChoices('panel', key, () => [
                  [PANEL_DIM_NONE, t('None (single chart)')] as [string, string],
                  ...listAvailableDimensions(fd, skip),
                ]),
              };
            },
          },
        },
      ],
    ],
    [CATEGORY_AXIS_SECTION_MARKER]: true,
  };
}

export const CATEGORY_AXIS_SECTION_MARKER_KEY = CATEGORY_AXIS_SECTION_MARKER;
