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
 * Style tab. Titles + font + color set + chart-style refinements
 * (no-space-between-columns, display density, digit group separator,
 * fixed headers for tables).
 */

import { t } from '@superset-ui/core';
import { D3_FORMAT_OPTIONS } from '@superset-ui/chart-controls';
import type { VizFlags } from 'src/dhis2/chartCapability';
import { ENHANCED_FORM_KEYS } from '../types';
import { getVocabularyFromFlags, type VizVocabulary } from '../vocabulary';

const STYLE_SECTION_MARKER = '__dhis2_style_section__';

export function buildStyleSection(
  flags: VizFlags,
  _vocab: VizVocabulary = getVocabularyFromFlags(flags),
): any {
  // OA-16 / FX-035 — unknown viz_types fail closed.
  if (flags.isUnknown) return null;
  const rows: any[] = [
    // Reuse title/subtitle/align controls defined in controls.ts.
    [ENHANCED_FORM_KEYS.chartTitle],
    [ENHANCED_FORM_KEYS.chartSubtitle],
    [ENHANCED_FORM_KEYS.chartTitleAlign],
    [ENHANCED_FORM_KEYS.density],
    [ENHANCED_FORM_KEYS.nullDisplay],
  ];

  // Phase 3 Fix #6 — D3 value formatter shared across every plugin
  // that opts in via the ``hasValueFormat`` capability flag.  Form
  // key ``value_format`` matches what CohortCascade and StockStatus
  // already wrote into form_data today, so saved charts keep
  // rendering unchanged once the plugins drop their bespoke rows.
  // Opt-in rather than always-on so cartesian plugins (which have
  // their own axis-label format controls) don't suddenly expose a
  // duplicate knob.
  if (flags.hasValueFormat) {
    rows.push([
      {
        name: 'value_format',
        config: {
          type: 'SelectControl',
          freeform: true,
          label: t('Value format'),
          description: t(
            'D3 number format applied to values rendered in labels, tooltips and table cells. Choose a preset or type a custom D3 specifier.',
          ),
          default: 'SMART_NUMBER',
          choices: D3_FORMAT_OPTIONS,
          renderTrigger: true,
        },
      },
    ]);
  }

  rows.push([
    {
      name: ENHANCED_FORM_KEYS.colorSet,
      config: {
        type: 'SelectControl',
        label: t('Color palette'),
        renderTrigger: true,
        clearable: false,
        default: 'categorical',
        choices: [
          ['categorical', t('Categorical')],
          ['sequential', t('Sequential')],
          ['diverging', t('Diverging')],
          ['dhis2', t('DHIS2 default')],
          ['monochrome', t('Monochrome')],
        ],
      },
    },
  ]);

  rows.push([
    {
      name: ENHANCED_FORM_KEYS.fontStyle,
      config: {
        type: 'SelectControl',
        label: t('Font style'),
        renderTrigger: true,
        clearable: false,
        default: 'normal',
        choices: [
          ['normal', t('Normal')],
          ['condensed', t('Condensed')],
          ['serif', t('Serif')],
          ['mono', t('Monospace')],
        ],
      },
    },
  ]);

  if (flags.isColumnBased) {
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.noSpaceBetweenColumns,
        config: {
          type: 'CheckboxControl',
          label: t('No space between columns'),
          renderTrigger: true,
          default: false,
        },
      },
    ]);
  }

  if (flags.isPivotTable) {
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.displayDensity,
        config: {
          type: 'SelectControl',
          label: t('Display density'),
          renderTrigger: true,
          clearable: false,
          default: 'normal',
          choices: [
            ['comfortable', t('Comfortable')],
            ['normal', t('Normal')],
            ['compact', t('Compact')],
          ],
        },
      },
    ]);
  }

  // Phase 3 Fix #6 follow-up C — font-size control.  Previously
  // bundled inside the isPivotTable block above; split out and
  // gated on ``isPivotTable || hasFontSize`` so non-pivot plugins
  // (CohortCascade, StockStatus, …) can opt in via the capability
  // flag.  Form key unchanged (``dhis2_fx_font_size``); choices
  // and default unchanged so pivot-table saved charts render
  // identically.
  if (flags.isPivotTable || flags.hasFontSize) {
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.fontSize,
        config: {
          type: 'SelectControl',
          label: t('Font size'),
          renderTrigger: true,
          clearable: false,
          default: 'normal',
          choices: [
            ['small', t('Small')],
            ['normal', t('Normal')],
            ['large', t('Large')],
          ],
        },
      },
    ]);
  }

  if (flags.isPivotTable) {
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.digitGroupSeparator,
        config: {
          type: 'SelectControl',
          label: t('Digit group separator'),
          renderTrigger: true,
          clearable: false,
          default: 'comma',
          choices: [
            ['comma', ','],
            ['space', t('Space')],
            ['none', t('None')],
          ],
        },
      },
    ]);
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.fixColumnHeaders,
        config: {
          type: 'CheckboxControl',
          label: t('Fix column headers on scroll'),
          renderTrigger: true,
          default: true,
        },
      },
      {
        name: ENHANCED_FORM_KEYS.fixRowHeaders,
        config: {
          type: 'CheckboxControl',
          label: t('Fix row headers on scroll'),
          renderTrigger: true,
          default: false,
        },
      },
    ]);
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.showHierarchy,
        config: {
          type: 'CheckboxControl',
          label: t('Show organisation-unit hierarchy'),
          renderTrigger: true,
          default: false,
        },
      },
    ]);
  }

  return {
    label: t('Style'),
    expanded: false,
    tabOverride: 'customize',
    controlSetRows: rows,
    [STYLE_SECTION_MARKER]: true,
  };
}

export const STYLE_SECTION_MARKER_KEY = STYLE_SECTION_MARKER;
