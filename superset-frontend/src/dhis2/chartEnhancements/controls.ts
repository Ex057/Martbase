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
 * Shared control-panel row definitions. The ``withEnhancedControls``
 * HOF appends these to every plugin's control panel as a new section
 * labelled ``Advanced options``. Plugins never need to reference them
 * directly — the enhancer does the work.
 *
 * Each row is a legal Superset control row (same shape as
 * ``[{ name, config: { type, label, description, default, ... } }]``).
 */

import { t } from '@superset-ui/core';
import { ENHANCED_FORM_KEYS } from './types';

export const chartTitleRow = [
  {
    name: ENHANCED_FORM_KEYS.chartTitle,
    config: {
      type: 'TextControl',
      label: t('Chart title'),
      description: t(
        'Optional title rendered above the chart canvas. Leave blank to use the chart name.',
      ),
      renderTrigger: true,
      default: '',
    },
  },
];

export const chartSubtitleRow = [
  {
    name: ENHANCED_FORM_KEYS.chartSubtitle,
    config: {
      type: 'TextControl',
      label: t('Chart subtitle'),
      description: t('Short descriptive line under the title.'),
      renderTrigger: true,
      default: '',
    },
  },
];

export const chartTitleAlignRow = [
  {
    name: ENHANCED_FORM_KEYS.chartTitleAlign,
    config: {
      type: 'SelectControl',
      label: t('Title alignment'),
      description: t('How the title + subtitle align above the chart.'),
      renderTrigger: true,
      default: 'center',
      choices: [
        ['left', t('Left')],
        ['center', t('Centre')],
        ['right', t('Right')],
      ],
    },
  },
];

export const nullDisplayRow = [
  {
    name: ENHANCED_FORM_KEYS.nullDisplay,
    config: {
      type: 'SelectControl',
      // Phase 3 Fix #6 follow-up A — freeform enabled so authors
      // can type an arbitrary display string (e.g. "—", "·", "n/d"
      // or a locale-specific null glyph) instead of being locked
      // to the four presets.  Unblocks folding CohortCascade /
      // StockStatus's plugin-local ``null_value_text`` TextControl
      // into this shared row.  Keys match the presets so saved
      // charts resolve via resolveNullDisplayText() in callers.
      freeform: true,
      label: t('Null value display'),
      description: t(
        'How missing values render in tables, labels and tooltips. Pick a preset or type a custom string.',
      ),
      renderTrigger: true,
      default: 'dash',
      choices: [
        ['dash', t('— (em dash)')],
        ['na', t('N/A')],
        ['zero', t('Zero')],
        ['empty', t('Empty')],
      ],
    },
  },
];

/**
 * Phase 3 Fix #6 follow-up A — resolve a nullDisplay form-data
 * value to the actual display string a chart should render.  The
 * four preset keys map to their canonical glyphs; anything else
 * is treated as the author's freeform choice and returned as-is.
 * Plugins that previously read ``null_value_text`` can migrate to
 * this helper + the shared ``nullDisplay`` form key without
 * losing the custom-text affordance.
 */
export function resolveNullDisplayText(
  value: unknown,
  fallback: string = '—',
): string {
  if (typeof value !== 'string' || !value.length) return fallback;
  switch (value) {
    case 'dash':
      return '—';
    case 'na':
      return 'N/A';
    case 'zero':
      return '0';
    case 'empty':
      return '';
    default:
      return value;
  }
}

export const densityRow = [
  {
    name: ENHANCED_FORM_KEYS.density,
    config: {
      type: 'SelectControl',
      label: t('Display density'),
      description: t(
        'Scales font size and padding across the chart. Compact fits more data; spacious improves legibility.',
      ),
      renderTrigger: true,
      default: 'comfortable',
      choices: [
        ['compact', t('Compact')],
        ['comfortable', t('Comfortable')],
        ['spacious', t('Spacious')],
      ],
    },
  },
];

/**
 * Phase 3 Fix #6 follow-up B — normalise a plugin-local density
 * value to the shared vocabulary.  The shared Style density row
 * uses ``compact`` / ``comfortable`` / ``spacious``; several
 * plugins ship(ped) bespoke sets that overlap unevenly:
 *
 *   CohortCascade   compact / standard / presentation
 *   StockStatus     compact / standard
 *   Summary         micro / compact / standard / comfortable
 *
 * This helper is the migration bridge so saved charts keep their
 * visual density when their bespoke density_tier form key is
 * dropped in favour of the shared ``dhis2_fx_density`` row.
 *
 * Unknown / missing values fall back to the shared default
 * (``comfortable``) — matching what a fresh chart would render
 * without explicit author input.
 */
export function normalizeDensityTier(
  value: unknown,
): 'compact' | 'comfortable' | 'spacious' {
  if (typeof value !== 'string' || !value.length) return 'comfortable';
  switch (value) {
    case 'compact':
    case 'micro':
      return 'compact';
    case 'comfortable':
    case 'standard':
      return 'comfortable';
    case 'spacious':
    case 'presentation':
      return 'spacious';
    default:
      return 'comfortable';
  }
}

export function metricLabelsFromState(state: any): string[] {
  const metrics: unknown = state?.controls?.metrics?.value ?? [];
  const metricsB: unknown = state?.controls?.metrics_b?.value ?? [];
  const single: unknown = state?.controls?.metric?.value;
  const list: any[] = [
    ...(Array.isArray(metrics) ? metrics : []),
    ...(Array.isArray(metricsB) ? metricsB : []),
  ];
  if (!list.length && single) list.push(single);
  return list
    .map((m: any) => {
      if (!m) return '';
      if (typeof m === 'string') return m;
      return (
        m.label ||
        m.optionName ||
        m.sqlExpression ||
        m.metric_name ||
        ''
      ) as string;
    })
    .filter(Boolean);
}

export const referenceLinesRow = [
  {
    name: ENHANCED_FORM_KEYS.referenceLines,
    config: {
      type: 'ReferenceLinesEditor',
      label: t('Reference lines'),
      description: t(
        'Named horizontal / vertical reference lines drawn on the chart.',
      ),
      renderTrigger: true,
      default: [],
    },
  },
];

export const perMetricFormattersRow = [
  {
    name: ENHANCED_FORM_KEYS.perMetricFormatters,
    config: {
      type: 'PerMetricFormatterEditor',
      label: t('Per-metric number formats'),
      description: t(
        'Each row overrides the number format for one metric — format string, prefix, suffix.',
      ),
      renderTrigger: true,
      default: [],
      mapStateToProps: (state: any) => ({
        availableMetrics: metricLabelsFromState(state),
      }),
    },
  },
];

export const perMetricColorsRow = [
  {
    name: ENHANCED_FORM_KEYS.perMetricColors,
    config: {
      type: 'PerMetricColorEditor',
      label: t('Per-metric colours'),
      description: t(
        'Pin a colour per metric so saved charts stay recognisable across refreshes.',
      ),
      renderTrigger: true,
      default: [],
      mapStateToProps: (state: any) => ({
        availableMetrics: metricLabelsFromState(state),
      }),
    },
  },
];

export const enabledInteractionsRow = [
  {
    name: ENHANCED_FORM_KEYS.enabledInteractions,
    config: {
      type: 'CheckboxControl',
      label: t('Enable cross-filter'),
      description: t('Allow clicks on this chart to filter the dashboard.'),
      renderTrigger: true,
      default: true,
    },
  },
];

export const dataLabelsRow = [
  {
    name: ENHANCED_FORM_KEYS.dataLabels,
    config: {
      type: 'SelectControl',
      label: t('Data labels'),
      description: t('Whether to render values, percentages or both on marks.'),
      renderTrigger: true,
      default: 'none',
      choices: [
        ['none', t('None')],
        ['values', t('Values')],
        ['percentages', t('Percentages')],
        ['both', t('Values + percentages')],
      ],
    },
  },
];

export const logAxisRow = [
  {
    name: ENHANCED_FORM_KEYS.logAxis,
    config: {
      type: 'CheckboxControl',
      label: t('Logarithmic value axis'),
      description: t(
        'Use a log scale on the value axis — helpful when metric magnitudes span several orders.',
      ),
      renderTrigger: true,
      default: false,
    },
  },
];

export const sortDirectionRow = [
  {
    name: ENHANCED_FORM_KEYS.sortDirection,
    config: {
      type: 'SelectControl',
      label: t('Sort direction'),
      description: t('Order of displayed categories when the chart supports it.'),
      renderTrigger: true,
      default: 'descending',
      choices: [
        ['descending', t('Descending')],
        ['ascending', t('Ascending')],
        ['manual', t('Manual (as supplied)')],
      ],
    },
  },
];

export const seriesLimitRow = [
  {
    name: ENHANCED_FORM_KEYS.seriesLimit,
    config: {
      type: 'TextControl',
      isInt: true,
      label: t('Series limit'),
      description: t(
        'Cap on the number of series rendered. Exceeding series are truncated and the chart surfaces the cap in the disclosure banner.',
      ),
      renderTrigger: true,
      default: undefined,
    },
  },
];

export const responsiveLegendRow = [
  {
    name: ENHANCED_FORM_KEYS.responsiveLegend,
    config: {
      type: 'CheckboxControl',
      label: t('Responsive legend'),
      description: t(
        'Automatically hide or truncate the legend on small chart sizes.',
      ),
      renderTrigger: true,
      default: true,
    },
  },
];

export const ADVANCED_SECTION_LABEL = t('Advanced options');
export const DATA_VARIABLES_SECTION_LABEL = t('Data Variables');

/**
 * "Data Variables" section — the flexibility toggle that lets any
 * statistically-supported chart place the selected metric names on
 * its primary dimension axis (X-axis / slices / rows / stages /
 * spokes). Shipped as a stand-alone section so it appears prominently
 * alongside Query, not buried in Advanced options.
 *
 * The transform side is handled by preprocessForVariableAxis which
 * is already wired into every eligible plugin's transformProps.
 */
export const DATA_VARIABLES_CONTROL_NAME = 'dhis2_use_variable_axis';

export const dataVariablesSection = {
  label: DATA_VARIABLES_SECTION_LABEL,
  expanded: true,
  description: t(
    'Group values by the selected Metrics instead of a dataset dimension. '
      + 'Mirrors DHIS2 Visualizer — metric names become the chart\'s primary '
      + 'axis categories, slices, rows or stages depending on the chart type.',
  ),
  controlSetRows: [
    [
      {
        name: DATA_VARIABLES_CONTROL_NAME,
        config: {
          type: 'CheckboxControl',
          label: t('Use metric names as the axis'),
          description: t(
            'When on, each selected Metric becomes one chart category / slice / '
              + 'row. Any existing axis dimension carries over as Series or Panel.',
          ),
          renderTrigger: true,
          default: false,
        },
      },
    ],
  ],
};

/** All advanced-options rows in the order they should appear. */
export function advancedSectionRows() {
  return [
    chartTitleRow,
    chartSubtitleRow,
    chartTitleAlignRow,
    densityRow,
    nullDisplayRow,
    dataLabelsRow,
    logAxisRow,
    sortDirectionRow,
    seriesLimitRow,
    responsiveLegendRow,
    enabledInteractionsRow,
    referenceLinesRow,
    perMetricFormattersRow,
    perMetricColorsRow,
  ];
}
