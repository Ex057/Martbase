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
 * Series tab. Hosts per-series colour + per-series number format
 * (already built), plus dual-axis assignment and per-series type
 * override when the viz is dual-axis / multi-type.
 */

import { t } from '@superset-ui/core';
import type { VizFlags } from 'src/dhis2/chartCapability';
import { ENHANCED_FORM_KEYS } from '../types';
import { getVocabularyFromFlags, type VizVocabulary } from '../vocabulary';
import { metricLabelsFromState } from '../controls';

const SERIES_SECTION_MARKER = '__dhis2_series_section__';

export function buildSeriesSection(
  flags: VizFlags,
  vocab: VizVocabulary = getVocabularyFromFlags(flags),
): any | null {
  if (flags.isUnknown) return null; // OA-16 / FX-035 fail-closed
  if (flags.isSingleValue || flags.isOutlierType) return null;

  const rows: any[] = [
    // Per-metric formatter + colour editors already live in the
    // Advanced options section; reference their form keys so they
    // show here too.
    [ENHANCED_FORM_KEYS.perMetricColors],
    [ENHANCED_FORM_KEYS.perMetricFormatters],
  ];

  if (flags.isDualAxis) {
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.perSeriesAxis,
        config: {
          type: 'PerMetricAxisEditor',
          label: t('Per-%s axis assignment', vocab.seriesSingular.toLowerCase()),
          renderTrigger: true,
          default: [],
          description: t(
            'Pick which metrics render against the secondary (right) axis.  Unlisted metrics stay on the primary axis.',
          ),
          mapStateToProps: (state: any) => ({
            availableMetrics: metricLabelsFromState(state),
          }),
        },
      },
    ]);
  }

  if (flags.isMultiType) {
    rows.push([
      {
        name: ENHANCED_FORM_KEYS.perSeriesType,
        config: {
          type: 'PerMetricTypeEditor',
          label: t(
            'Per-%s chart-type override',
            vocab.seriesSingular.toLowerCase(),
          ),
          renderTrigger: true,
          default: [],
          description: t(
            'Override the render type for individual metrics.  Unlisted metrics use the chart default.',
          ),
          mapStateToProps: (state: any) => ({
            availableMetrics: metricLabelsFromState(state),
          }),
        },
      },
    ]);
  }

  return {
    label: vocab.series || t('Series'),
    expanded: false,
    tabOverride: 'customize',
    controlSetRows: rows,
    [SERIES_SECTION_MARKER]: true,
  };
}

export const SERIES_SECTION_MARKER_KEY = SERIES_SECTION_MARKER;
