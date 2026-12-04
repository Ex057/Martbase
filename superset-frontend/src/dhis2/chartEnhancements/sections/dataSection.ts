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
 * Data-tab section. Mirrors DHIS2's defaultConfig.jsx Data tab:
 * display (show-data, percent-stacked, sort, hide-empty),
 * advanced (cumulative, regression, aggregation, completed-only,
 * skip-rounding). Fields are gated by capability flags so a
 * stacked chart gets the stacking option, a pivot table gets the
 * totals / sub-totals block, and so on.
 */

import { t } from '@superset-ui/core';
import type { VizFlags } from 'src/dhis2/chartCapability';
import { ENHANCED_FORM_KEYS } from '../types';
import { getVocabularyFromFlags, type VizVocabulary } from '../vocabulary';

const DATA_SECTION_MARKER = '__dhis2_data_section__';

export function buildDataSection(
  flags: VizFlags,
  _vocab: VizVocabulary = getVocabularyFromFlags(flags),
): any | null {
  const rows: any[] = [];

  // Categorical dimension (formerly "Data Variables") — visible tri-
  // state control.  Decides what the chart's category axis represents:
  //   - the metric NAMES themselves (On)
  //   - the configured x_axis / groupby dimension (Off)
  //   - whichever makes sense for the author's current selection (Auto)
  // Only shown on chart families where the reshape produces something
  // sensible. Excludes:
  //   - isSingleValue (Big Number, Gauge, Bullet, Summary, Marquee KPI)
  //   - isPivotTable (Pivot Table has its own row/column pivots)
  //   - isOutlierType (outlier analysis UI owns the layout)
  //   - isMap (choropleth shading isn't axis-mappable)
  //   - isPresentational (Summary, Marquee, Slideshow drive their own
  //     authored layout and setting "on" would break it)
  //   - isMixedType (Mixed Timeseries runs two independent queries +
  //     composes them onto a shared x-axis; pivoting them individually
  //     bifurcates the axis, so the reshape is never useful there)
  if (
    !flags.isSingleValue &&
    !flags.isPivotTable &&
    !flags.isOutlierType &&
    !flags.isMap &&
    !flags.isPresentational &&
    !flags.isMixedType
  ) {
    rows.push([
      {
        // Form-data key kept as-is for backwards-compat with saved
        // charts; UI label is the new, author-friendly wording.
        name: 'dhis2_use_variable_axis',
        config: {
          type: 'SelectControl',
          label: t('Categorical dimension'),
          description: t(
            'Decides what the chart\'s category axis represents. ' +
              '"Metric names" puts every selected metric on the axis ' +
              'and reuses the dimension as a series split; "Dimension" ' +
              'keeps the x-axis / dimension you configured. Auto = ' +
              'switch to metric names when 2+ metrics are selected and ' +
              'no x-axis is configured.',
          ),
          renderTrigger: true,
          clearable: false,
          default: 'auto',
          choices: [
            ['auto', t('Auto (activate with 2+ metrics & no x-axis)')],
            ['on', t('Metric names (categories are metrics)')],
            ['off', t('Dimension (categories are the x-axis / dimension)')],
          ],
        },
      },
    ]);
    // Phase 3 Fix #7 — Auto-trigger mode checkbox.
    // Exposes the implicit "2+ metrics && no x_axis" heuristic
    // behind tri-state = Auto so authors can disable it without
    // flipping the tri-state to Off (which would also prevent
    // the explicit On choice from being reached by Save/Load).
    // Default on; saved charts without the key keep their current
    // behaviour.  Visibility-gated to tri-state = Auto so the
    // checkbox only appears when it actually does something.
    rows.push([
      {
        name: 'dhis2_variable_axis_auto_trigger',
        config: {
          type: 'CheckboxControl',
          label: t('Auto-trigger on 2+ metrics'),
          description: t(
            'When Data Variables is set to "Auto", activate the metric-names reshape as soon as 2 or more metrics are selected. Uncheck to require an explicit "On" instead.',
          ),
          renderTrigger: true,
          default: true,
          visibility: ({ controls }: any) =>
            (controls?.dhis2_use_variable_axis?.value ?? 'auto') === 'auto',
        },
      },
    ]);
  }

  // Sort direction (every chart)
  rows.push([
    {
      name: ENHANCED_FORM_KEYS.sortDirection,
      config: {
        type: 'SelectControl',
        label: t('Sort direction'),
        renderTrigger: true,
        clearable: false,
        default: 'manual',
        choices: [
          ['ascending', t('Ascending')],
          ['descending', t('Descending')],
          ['manual', t('Manual (follow query order)')],
        ],
      },
    },
  ]);

  // Hide empty rows / columns (pivot table only)
  if (flags.isPivotTable) {
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.hideEmptyRows,
        config: {
          type: 'CheckboxControl',
          label: t('Hide empty rows'),
          renderTrigger: true,
          default: false,
        },
      },
      {
        name: ENHANCED_FORM_KEYS.hideEmptyColumns,
        config: {
          type: 'CheckboxControl',
          label: t('Hide empty columns'),
          renderTrigger: true,
          default: false,
        },
      },
    ]);
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.showColumnTotals,
        config: {
          type: 'CheckboxControl',
          label: t('Column totals'),
          renderTrigger: true,
          default: true,
        },
      },
      {
        name: ENHANCED_FORM_KEYS.showRowTotals,
        config: {
          type: 'CheckboxControl',
          label: t('Row totals'),
          renderTrigger: true,
          default: true,
        },
      },
    ]);
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.showColumnSubTotals,
        config: {
          type: 'CheckboxControl',
          label: t('Column sub-totals'),
          renderTrigger: true,
          default: false,
        },
      },
      {
        name: ENHANCED_FORM_KEYS.showRowSubTotals,
        config: {
          type: 'CheckboxControl',
          label: t('Row sub-totals'),
          renderTrigger: true,
          default: false,
        },
      },
    ]);
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.showDimensionLabels,
        config: {
          type: 'CheckboxControl',
          label: t('Show dimension labels'),
          renderTrigger: true,
          default: true,
        },
      },
    ]);
  }

  // Cumulative + regression (cartesian, not scatter / KPI / pivot / radar)
  if (
    !flags.isSingleValue &&
    !flags.isPivotTable &&
    !flags.isScatterType &&
    !flags.isRadar &&
    !flags.isOutlierType
  ) {
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.cumulativeValues,
        config: {
          type: 'CheckboxControl',
          label: t('Cumulative values'),
          renderTrigger: true,
          default: false,
          description: t('Show running totals across the category axis.'),
        },
      },
    ]);
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.regressionType,
        config: {
          type: 'SelectControl',
          label: t('Trend line'),
          renderTrigger: true,
          clearable: true,
          default: null,
          choices: [
            [null, t('None')],
            ['linear', t('Linear')],
            ['polynomial', t('Polynomial')],
            ['loess', t('LOESS')],
          ],
        },
      },
    ]);
  }

  // Aggregation + completed-only + skip rounding (universal)
  rows.push([
    {
      name: ENHANCED_FORM_KEYS.aggregationType,
      config: {
        type: 'SelectControl',
        label: t('Aggregation'),
        renderTrigger: false,
        clearable: false,
        default: 'default',
        choices: [
          ['default', t('Default (follow metric)')],
          ['sum', t('Sum')],
          ['average', t('Average')],
          ['count', t('Count')],
          ['min', t('Min')],
          ['max', t('Max')],
          ['stddev', t('Std. deviation')],
          ['variance', t('Variance')],
        ],
      },
    },
  ]);
  rows.push([
    {
      name: ENHANCED_FORM_KEYS.completedOnly,
      config: {
        type: 'CheckboxControl',
        label: t('Completed records only'),
        renderTrigger: false,
        default: false,
        description: t('Exclude in-progress/unapproved records.'),
      },
    },
    {
      name: ENHANCED_FORM_KEYS.skipRounding,
      config: {
        type: 'CheckboxControl',
        label: t('Skip rounding'),
        renderTrigger: true,
        default: false,
      },
    },
  ]);

  return {
    label: t('Data'),
    // Author-facing hint — renders under the section label. Intentionally
    // short; Style tab covers cosmetics, Data tab covers data selection
    // and field→role mapping only. Phase 1 of the Chart Options UX
    // restructure (docs/osx-dec-changes/Chart_Options_Gap_Analysis.md).
    description: t(
      'Pick metrics and dimensions here. Cosmetics (colors, labels, axis titles) live on the Style tab.',
    ),
    expanded: true,
    tabOverride: 'data',
    controlSetRows: rows,
    [DATA_SECTION_MARKER]: true,
  };
}

export const DATA_SECTION_MARKER_KEY = DATA_SECTION_MARKER;
