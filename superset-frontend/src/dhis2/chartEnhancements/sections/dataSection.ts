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
import { hasCompletionColumn } from '../completion/completionMetadata';

const DATA_SECTION_MARKER = '__dhis2_data_section__';

export function buildDataSection(
  flags: VizFlags,
  _vocab: VizVocabulary = getVocabularyFromFlags(flags),
): any | null {
  // OA-16 / FX-035 — unknown viz_types fail closed on the shared
  // Data section.  Author's chart stays within its plugin's native
  // controls until the viz_type is registered.
  if (flags.isUnknown) return null;
  const rows: any[] = [];

  // Data Variables tri-state and the Auto-trigger checkbox were
  // removed in the UX cleanup.  The Series / Legend dropdown in
  // the Category Axis section is now the single source of truth
  // for "what drives the series split" — it covers the same three
  // semantics (Auto / Metric names / specific column) in a cleaner
  // way, and it sits next to the Category Axis field-role
  // assignment where authors expect it.
  //
  // Backwards compat: ``usesVariableAxis`` in selectedVariables.ts
  // continues to honour saved charts that stored
  // ``dhis2_use_variable_axis`` (treats it as a fallback when
  // ``dhis2_series_dimension`` is in the Auto sentinel), so no
  // saved chart changes its render after this cleanup.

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
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.regressionLoessSpan,
        config: {
          type: 'SelectControl',
          label: t('LOESS span'),
          renderTrigger: true,
          clearable: false,
          default: 0.5,
          choices: [
            [0.25, t('Narrow (0.25)')],
            [0.5, t('Default (0.50)')],
            [0.75, t('Wide (0.75)')],
            [1.0, t('All points (1.00)')],
          ],
          description: t(
            'Only applied when Trend line is LOESS. Larger span = smoother curve; smaller span = follows local variation.',
          ),
          visibility: ({ controls }: { controls: any }) =>
            controls?.[ENHANCED_FORM_KEYS.regressionType]?.value === 'loess',
        },
      },
    ]);
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.regressionPolynomialDegree,
        config: {
          type: 'SelectControl',
          label: t('Polynomial degree'),
          renderTrigger: true,
          clearable: false,
          default: 2,
          choices: [
            [2, t('Quadratic (2)')],
            [3, t('Cubic (3)')],
            [4, t('Quartic (4)')],
          ],
          description: t(
            'Only applied when Trend line is Polynomial. Higher degrees need at least degree+1 distinct x values.',
          ),
          visibility: ({ controls }: { controls: any }) =>
            controls?.[ENHANCED_FORM_KEYS.regressionType]?.value ===
            'polynomial',
        },
      },
    ]);
    // Trendline styling — visible whenever a trend algorithm is set.
    const trendlineActive = ({ controls }: { controls: any }) => {
      const v = controls?.[ENHANCED_FORM_KEYS.regressionType]?.value;
      return v && v !== 'none';
    };
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.regressionLineStyle,
        config: {
          type: 'SelectControl',
          label: t('Trend line style'),
          renderTrigger: true,
          clearable: false,
          default: 'dashed',
          choices: [
            ['solid', t('Solid')],
            ['dashed', t('Dashed')],
            ['dotted', t('Dotted')],
          ],
          visibility: trendlineActive,
        },
      },
    ]);
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.regressionLineWidth,
        config: {
          type: 'SelectControl',
          label: t('Trend line thickness'),
          renderTrigger: true,
          clearable: false,
          default: 1.5,
          choices: [
            [1, t('Thin')],
            [1.5, t('Medium')],
            [2.5, t('Thick')],
            [4, t('Extra thick')],
          ],
          visibility: trendlineActive,
        },
      },
    ]);
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.regressionLineColor,
        config: {
          type: 'ColorSwatchControl',
          label: t('Trend line colour'),
          renderTrigger: true,
          default: '',
          description: t(
            'Optional colour override.  Leave blank to inherit from each series.',
          ),
          visibility: trendlineActive,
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
        description: t(
          'Exclude in-progress/unapproved records.  Requires the dataset to carry an authoritative completion column (e.g. `completed`).',
        ),
        // OA-09 / FX-004 — disable when the dataset carries no
        // authoritative completion column, instead of silently
        // offering a checkbox that produces no filter.  The audit
        // §3 explicitly warns against conflating statuses — so we
        // never guess which column represents completion; a dataset
        // must declare a canonical name (completionMetadata.ts).
        mapStateToProps: (state: any) => {
          const ds = state?.datasource ?? null;
          const eligible = hasCompletionColumn(ds);
          return {
            disabled: !eligible,
            description: eligible
              ? t('Exclude in-progress/unapproved records.')
              : t(
                  'This dataset carries no completion column, so the filter cannot be applied.  Add a `completed` column to enable.',
                ),
          };
        },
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
