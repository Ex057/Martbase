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

import { t } from '@superset-ui/core';
import type { VizFlags } from 'src/dhis2/chartCapability';
import { ENHANCED_FORM_KEYS } from '../types';
import { getVocabularyFromFlags, type VizVocabulary } from '../vocabulary';

const OUTLIERS_SECTION_MARKER = '__dhis2_outliers_section__';

export function buildOutliersSection(
  flags: VizFlags,
  _vocab: VizVocabulary = getVocabularyFromFlags(flags),
): any | null {
  if (!flags.isOutlierType && !flags.isScatterType) return null;

  const rows: any[] = [
    [
      {
        name: ENHANCED_FORM_KEYS.outlierAnalysis,
        config: {
          type: 'SelectControl',
          label: t('Outlier algorithm'),
          renderTrigger: true,
          clearable: false,
          default: 'iqr',
          choices: [
            ['iqr', t('IQR (Tukey)')],
            ['zscore', t('Z-score')],
            ['mad', t('Modified Z-score (MAD)')],
            ['none', t('None')],
          ],
        },
      },
    ],
    [
      {
        name: ENHANCED_FORM_KEYS.outlierThreshold,
        config: {
          type: 'TextControl',
          isFloat: true,
          label: t('Outlier threshold'),
          renderTrigger: true,
          default: 1.5,
          description: t('IQR multiplier / z-score cutoff.'),
        },
      },
    ],
  ];

  return {
    label: t('Outliers'),
    expanded: false,
    tabOverride: 'customize',
    controlSetRows: rows,
    [OUTLIERS_SECTION_MARKER]: true,
  };
}

export const OUTLIERS_SECTION_MARKER_KEY = OUTLIERS_SECTION_MARKER;
