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

const LEGEND_SECTION_MARKER = '__dhis2_legend_section__';

export function buildLegendSection(
  flags: VizFlags,
  _vocab: VizVocabulary = getVocabularyFromFlags(flags),
): any | null {
  if (flags.isUnknown) return null; // OA-16 / FX-035 fail-closed
  if (!flags.isLegendSetType && !flags.isSingleValue) return null;

  // The dedicated DHIS2 "Legend set" control (ENHANCED_FORM_KEYS.legendSet,
  // form_data key dhis2_fx_legend_set) was removed because nothing in any
  // transformProps consumed its value — it was a ghost control that only
  // confused authors with an empty dropdown. Users now pick a DHIS2-synced
  // legend set OR a custom legend set the same way they pick any colour
  // scheme: through the stock `color_scheme` dropdown, which reads from the
  // shared CategoricalSchemeRegistry (populated by both the dhis2 bridge
  // and the custom-legend-set bridge).
  const rows: any[] = [
    [
      {
        name: ENHANCED_FORM_KEYS.legendDisplayStrategy,
        config: {
          type: 'SelectControl',
          label: t('Display strategy'),
          renderTrigger: true,
          clearable: false,
          default: 'by_data_item',
          choices: [
            ['by_data_item', t('Per data item')],
            ['fixed', t('Fixed across series')],
          ],
        },
      },
      {
        name: ENHANCED_FORM_KEYS.legendDisplayStyle,
        config: {
          type: 'SelectControl',
          label: t('Display style'),
          renderTrigger: true,
          clearable: false,
          default: 'fill',
          choices: [
            ['fill', t('Fill')],
            ['text', t('Text only')],
          ],
        },
      },
    ],
    // Reuse the existing responsive legend toggle
    [ENHANCED_FORM_KEYS.responsiveLegend],
  ];

  return {
    label: t('Legend'),
    expanded: false,
    tabOverride: 'customize',
    controlSetRows: rows,
    [LEGEND_SECTION_MARKER]: true,
  };
}

export const LEGEND_SECTION_MARKER_KEY = LEGEND_SECTION_MARKER;
