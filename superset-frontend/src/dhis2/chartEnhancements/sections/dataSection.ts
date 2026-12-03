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

  // Data Variables (metric-names-as-X-axis) — visible tri-state control.
  // Only shown on chart families where the variable-axis bridge does
  // something meaningful: axis-oriented plugins (bar, line, area,
  // scatter, pie, sunburst, treemap, funnel, heatmap, box plot,
  // histogram, waterfall, cohort cascade, …). Excludes:
  //   - isSingleValue (Big Number, Gauge, Bullet, Summary, Marquee KPI)
  //   - isPivotTable (Pivot Table has its own row/column pivots)
  //   - isOutlierType (outlier analysis UI owns the layout)
  //   - isMap (choropleth shading isn't axis-mappable)
  //   - isPresentational (Summary, Marquee, Slideshow drive their own
  //     authored layout and setting "on" would break it)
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
        name: 'dhis2_use_variable_axis',
        config: {
          type: 'SelectControl',
          label: t('Data Variables'),
          description: t(
            'Controls whether selected metrics become the chart\'s category axis (metrics as X-axis disaggregations) — DHIS2\'s "Data" dimension on category. Auto = activate when 2+ metrics are selected.',
          ),
          renderTrigger: true,
          clearable: false,
          default: 'auto',
          choices: [
            ['auto', t('Auto (activate when 2+ metrics)')],
            ['on', t('Always use metric names as the category axis')],
            ['off', t('Off — keep metrics as series')],
          ],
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
    expanded: true,
    tabOverride: 'data',
    controlSetRows: rows,
    [DATA_SECTION_MARKER]: true,
  };
}

export const DATA_SECTION_MARKER_KEY = DATA_SECTION_MARKER;
