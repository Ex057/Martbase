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
 * Axes-tab section. Mirrors DHIS2's defaultConfig Axes tab +
 * scatter's dual range-axis block. Omitted for part-of-whole,
 * single-value, radar, pivot table, outlier table.
 */

import { t } from '@superset-ui/core';
import {
  type VizFlags,
  supportsCartesianAxesFromFlags,
} from 'src/dhis2/chartCapability';
import { ENHANCED_FORM_KEYS } from '../types';
import { getVocabularyFromFlags, type VizVocabulary } from '../vocabulary';
import { metricLabelsFromState } from '../controls';

const AXES_SECTION_MARKER = '__dhis2_axes_section__';

export function buildAxesSection(
  flags: VizFlags,
  vocab: VizVocabulary = getVocabularyFromFlags(flags),
): any | null {
  // OA-20 / FX-007 — gate by the shared positive capability so
  // map, presentational and (via OA-16) unknown viz_types are also
  // excluded.  The previous negative list omitted maps + summary +
  // marquee, which silently surfaced an Axes section on charts
  // that had no cartesian axes to configure.
  if (!supportsCartesianAxesFromFlags(flags)) return null;

  const rows: any[] = [];

  // Range axis title + range
  rows.push([
    {
      name: ENHANCED_FORM_KEYS.rangeAxisTitle,
      config: {
        type: 'TextControl',
        label: t('%s title', vocab.rangeAxis || t('Range axis')),
        renderTrigger: true,
        default: '',
      },
    },
  ]);
  rows.push([
    {
      name: ENHANCED_FORM_KEYS.rangeAxisMin,
      config: {
        type: 'TextControl',
        isFloat: true,
        label: t('%s min', vocab.rangeAxis || t('Range')),
        renderTrigger: true,
        default: null,
      },
    },
    {
      name: ENHANCED_FORM_KEYS.rangeAxisMax,
      config: {
        type: 'TextControl',
        isFloat: true,
        label: t('%s max', vocab.rangeAxis || t('Range')),
        renderTrigger: true,
        default: null,
      },
    },
  ]);
  rows.push([
    {
      name: ENHANCED_FORM_KEYS.rangeAxisSteps,
      config: {
        type: 'TextControl',
        isInt: true,
        label: t('Axis steps'),
        renderTrigger: true,
        default: null,
      },
    },
    {
      name: ENHANCED_FORM_KEYS.rangeAxisDecimals,
      config: {
        type: 'TextControl',
        isInt: true,
        label: t('Axis decimals'),
        renderTrigger: true,
        default: null,
      },
    },
  ]);

  // Log axis (already in enhanced controls — re-expose on this tab)
  rows.push([ENHANCED_FORM_KEYS.logAxis]);

  // Stacking (Phase 2 Fix #4). The ECharts ``stack`` form key is
  // promoted into the Axes section for every column-based or
  // stacked-eligible family so authors see it grouped with the
  // other layout intents (range axis, log axis, target lines)
  // rather than hidden inside each plugin's bespoke Chart Options.
  // Form key stays ``stack`` for backwards compatibility with
  // saved charts; label is DHIS2-friendly.
  // ``stripStackControlFromSections`` (applyGlobally.ts) removes
  // the plugin's own ``stack`` row so the control is not rendered
  // twice.
  if (flags.isColumnBased || flags.isStacked) {
    rows.push([
      {
        name: 'stack',
        config: {
          type: 'SelectControl',
          label: t('Stacking'),
          description: t(
            'How series are composed on the value axis. "Stacked" sums overlapping values; "Stacked 100%" normalises each category to 100%.',
          ),
          renderTrigger: true,
          clearable: false,
          default: null,
          choices: [
            [null, t('None')],
            ['Stack', t('Stacked')],
            ['Expand', t('Stacked 100%')],
          ],
        },
      },
    ]);
  }

  // Dual-axis secondary range config
  if (flags.isDualAxis) {
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.rangeAxisSecondary,
        config: {
          type: 'CheckboxControl',
          label: t('Enable %s', vocab.secondaryRangeAxis || t('secondary range axis')),
          renderTrigger: true,
          default: false,
          description: t(
            'Enable the second value axis, then assign metrics to either axis below.',
          ),
        },
      },
    ]);
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.perSeriesAxis,
        config: {
          type: 'PerMetricAxisEditor',
          label: t('Per-metric axis assignment'),
          renderTrigger: true,
          default: [],
          description: t(
            'Choose whether each metric uses the primary (left) or secondary (right) value axis.',
          ),
          mapStateToProps: (state: any) => ({
            availableMetrics: metricLabelsFromState(state),
          }),
        },
      },
    ]);
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.rangeAxisSecondaryMin,
        config: {
          type: 'TextControl',
          isFloat: true,
          label: t('Secondary range axis min'),
          renderTrigger: true,
          default: null,
          visibility: ({ controls }: { controls: any }) =>
            Boolean(controls?.[ENHANCED_FORM_KEYS.rangeAxisSecondary]?.value),
        },
      },
      {
        name: ENHANCED_FORM_KEYS.rangeAxisSecondaryMax,
        config: {
          type: 'TextControl',
          isFloat: true,
          label: t('Secondary range axis max'),
          renderTrigger: true,
          default: null,
          visibility: ({ controls }: { controls: any }) =>
            Boolean(controls?.[ENHANCED_FORM_KEYS.rangeAxisSecondary]?.value),
        },
      },
    ]);
  }

  // Target / base lines
  rows.push([
    {
      name: ENHANCED_FORM_KEYS.targetLineValue,
      config: {
        type: 'TextControl',
        isFloat: true,
        label: t('Target line value'),
        renderTrigger: true,
        default: null,
      },
    },
    {
      name: ENHANCED_FORM_KEYS.targetLineLabel,
      config: {
        type: 'TextControl',
        label: t('Target line label'),
        renderTrigger: true,
        default: '',
      },
    },
  ]);
  rows.push([
    {
      name: ENHANCED_FORM_KEYS.baseLineValue,
      config: {
        type: 'TextControl',
        isFloat: true,
        label: t('Base line value'),
        renderTrigger: true,
        default: null,
      },
    },
    {
      name: ENHANCED_FORM_KEYS.baseLineLabel,
      config: {
        type: 'TextControl',
        label: t('Base line label'),
        renderTrigger: true,
        default: '',
      },
    },
  ]);

  // Domain (category) axis title
  rows.push([
    {
      name: ENHANCED_FORM_KEYS.domainAxisTitle,
      config: {
        type: 'TextControl',
        label: t('%s title', vocab.categoryAxis || t('Category axis')),
        renderTrigger: true,
        default: '',
      },
    },
  ]);

  return {
    label: t('Axes'),
    expanded: false,
    tabOverride: 'customize',
    controlSetRows: rows,
    [AXES_SECTION_MARKER]: true,
  };
}

export const AXES_SECTION_MARKER_KEY = AXES_SECTION_MARKER;
