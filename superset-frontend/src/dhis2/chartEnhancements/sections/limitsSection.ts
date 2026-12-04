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
import { metricLabelsFromState } from '../controls';

const LIMITS_SECTION_MARKER = '__dhis2_limits_section__';

export function buildLimitsSection(
  flags: VizFlags,
  _vocab: VizVocabulary = getVocabularyFromFlags(flags),
): any {
  // OA-16 / FX-035 — unknown viz_types fail closed.  Audit §3 FX-008
  // had already flagged that limits ignored flags; OA-16 fixes the
  // specific case of unknown types getting the section too.
  if (flags.isUnknown) return null;
  const rows: any[] = [
    [ENHANCED_FORM_KEYS.seriesLimit],
    [
      {
        name: ENHANCED_FORM_KEYS.topLimit,
        config: {
          type: 'TextControl',
          isInt: true,
          label: t('Top N rows'),
          // OA-13 / FX-028 — query-affecting: OA-10 wires this into
          // buildQuery's row_limit.  Changing the cap must re-run
          // the query, so renderTrigger MUST be false.
          renderTrigger: false,
          default: null,
          description: t('Keep only the top N rows after sorting.'),
        },
      },
    ],
    [
      {
        name: ENHANCED_FORM_KEYS.measureCriteria,
        config: {
          type: 'MeasureCriteriaEditor',
          label: t('Measure criteria'),
          // OA-13 / FX-028 — query-affecting: HAVING-style predicates
          // against the aggregated measure.  Changing the criteria
          // changes which rows the backend emits, so renderTrigger
          // MUST be false.  Server-side wiring is deferred to a
          // later OA milestone; the render-time trigger is still
          // correct today so the UI doesn't send stale results.
          renderTrigger: false,
          default: [],
          description: t(
            'Keep only rows where the metric satisfies the chosen comparison (e.g. > 1000).',
          ),
          mapStateToProps: (state: any) => ({
            availableMetrics: metricLabelsFromState(state),
          }),
        },
      },
    ],
  ];

  return {
    label: t('Limit values'),
    expanded: false,
    tabOverride: 'customize',
    controlSetRows: rows,
    [LIMITS_SECTION_MARKER]: true,
  };
}

export const LIMITS_SECTION_MARKER_KEY = LIMITS_SECTION_MARKER;
