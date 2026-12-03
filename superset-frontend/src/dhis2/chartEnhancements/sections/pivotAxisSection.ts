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
 * Phase 3 Fix #9 — Pivot Table axis reassignment section.
 *
 * Mirrors Excel's PivotChart Rows / Columns / Values model.  The
 * Pivot Table plugin today puts its ``groupbyRows`` and
 * ``groupbyColumns`` dnd pickers inside a "Query" section and the
 * ``metricsLayout`` (rows vs columns axis for metric labels) in a
 * separate Options section.  Excel-style authoring groups all
 * three into one visually unified block on the Data tab so an
 * author can see — and change — how fields are assigned to pivot
 * roles in a single place.
 *
 * Reassignment itself is already dnd-enabled: the ``groupby`` dnd
 * controls let authors drag a chip out of Rows and drop it into
 * Columns (or vice versa).  This section just surfaces them
 * side-by-side with role-first labels.  A follow-up PR can layer
 * a dedicated drag-between-slots helper on top if authors find
 * the native dnd awkward.
 *
 * ``stripPivotAxisControlsFromSections`` (applyGlobally.ts)
 * removes the plugin's own ``groupbyRows`` / ``groupbyColumns`` /
 * ``metrics`` / ``metricsLayout`` rows so the controls are not
 * rendered twice.
 */

import { t } from '@superset-ui/core';
import { sharedControls } from '@superset-ui/chart-controls';
import type { VizFlags } from 'src/dhis2/chartCapability';

const PIVOT_AXIS_SECTION_MARKER = '__dhis2_pivot_axis_section__';

export function buildPivotAxisSection(flags: VizFlags): any | null {
  if (!flags.isPivotTable) return null;

  // Pivot Table uses plugin-local control names (``groupbyRows``,
  // ``groupbyColumns``) that aren't registered on Superset's
  // sharedControls map.  That means ``{name: ..., override: {...}}``
  // can't resolve them — the override pattern only works for
  // keys in sharedControls.  Reuse ``sharedControls.groupby`` /
  // ``sharedControls.metrics`` via the ``{name, config}`` spread
  // pattern, matching how the pivot plugin itself declares the
  // controls today.  Same config shape, DHIS2-friendly labels.
  return {
    label: t('Pivot Axes'),
    // Pin to the Data tab — assigning fields to Rows / Columns /
    // Values is a data-selection decision.  Non-pivot plugins
    // never see this section because of the flag gate above.
    tabOverride: 'data',
    expanded: true,
    description: t(
      'Pick which fields drive each pivot axis. Drag column chips between the Rows and Columns pickers to reassign. Values are the metrics printed inside each cell; Values position controls whether metric names sit at the top of the Rows axis or the Columns axis.',
    ),
    controlSetRows: [
      [
        {
          name: 'groupbyRows',
          config: {
            ...sharedControls.groupby,
            label: t('Rows'),
            description: t(
              'Columns whose values form the row headers of the pivot table.',
            ),
          },
        },
      ],
      [
        {
          name: 'groupbyColumns',
          config: {
            ...sharedControls.groupby,
            label: t('Columns'),
            description: t(
              'Columns whose values form the column headers of the pivot table.',
            ),
          },
        },
      ],
      [
        {
          name: 'metrics',
          config: {
            ...sharedControls.metrics,
            label: t('Values'),
            description: t(
              'Metrics printed inside each pivot cell. Multiple values are grouped under the axis chosen in "Values position".',
            ),
          },
        },
      ],
      [
        {
          name: 'metricsLayout',
          config: {
            type: 'RadioButtonControl',
            renderTrigger: true,
            label: t('Values position'),
            default: 'COLUMNS',
            options: [
              ['COLUMNS', t('Columns')],
              ['ROWS', t('Rows')],
            ],
            description: t(
              'Whether the metric labels sit at the top of the Rows axis or the Columns axis. Equivalent to Excel\'s "Values" row/column choice in a PivotTable.',
            ),
          },
        },
      ],
    ],
    [PIVOT_AXIS_SECTION_MARKER]: true,
  };
}

export const PIVOT_AXIS_SECTION_MARKER_KEY = PIVOT_AXIS_SECTION_MARKER;

/**
 * Form keys we pull out of the plugin's native sections so the
 * shared Pivot Axes section owns their rendering.
 */
export const PIVOT_AXIS_FORM_KEYS: ReadonlySet<string> = new Set([
  'groupbyRows',
  'groupbyColumns',
  'metrics',
  'metricsLayout',
]);
