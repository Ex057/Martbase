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
 * OA-43 UI — Thresholds authoring section.
 *
 * Builds the "Thresholds" control-panel section consumed by
 * `optionsComposer.getOptionsByType`.  The section only appears for
 * viz_types whose `supportsThresholds` capability is non-off (see
 * `deriveCapabilities`).  Three controls:
 *
 *   dhis2_fx_threshold_mode           — off / bands / line_only / point_coloring
 *   dhis2_fx_threshold_direction      — higher_is_better / lower_is_better / neutral
 *   dhis2_fx_thresholds               — JSON array editor (TextAreaControl)
 *   dhis2_fx_threshold_fallback_color — optional CSS colour for below-lowest values
 *
 * Mode defaults to the capability-declared default so authors see a
 * sensible first-run value when they start typing thresholds (bands
 * for cartesian / heatmap / gauge; point_coloring for KPI / pie /
 * table / map; line_only for statistical).  Changing mode manually
 * is always supported.
 */

import { t } from '@superset-ui/core';
import type { VizFlags } from 'src/dhis2/chartCapability';
import { deriveCapabilities } from 'src/dhis2/chartCapability';
import { ENHANCED_FORM_KEYS } from '../types';
import { getVocabularyFromFlags, type VizVocabulary } from '../vocabulary';

const THRESHOLDS_SECTION_MARKER = '__dhis2_thresholds_section__';

const MODE_CHOICES: Array<[string, string]> = [
  ['off', t('Off')],
  ['bands', t('Bands')],
  ['line_only', t('Reference lines only')],
  ['point_coloring', t('Point colouring')],
];

const DIRECTION_CHOICES: Array<[string, string]> = [
  ['higher_is_better', t('Higher is better')],
  ['lower_is_better', t('Lower is better')],
  ['neutral', t('Neutral')],
];

const THRESHOLDS_PLACEHOLDER = JSON.stringify(
  [
    { id: 'low', value: 30, color: '#f5c242', label: 'Low' },
    { id: 'high', value: 80, color: '#e74c3c', label: 'High' },
  ],
  null,
  2,
);

export function buildThresholdsSection(
  vizType: string,
  flags: VizFlags,
  _vocab: VizVocabulary = getVocabularyFromFlags(flags),
): any {
  // Capability gate — delegate to deriveCapabilities so this stays
  // in lockstep with the renderers.  'off' covers unknown viz_types
  // (fail-closed when not in THRESHOLD_EXPLICIT_MODE) + the
  // explicitly-excluded families (control_chart / sankey / graph /
  // tree / chord / word_cloud / gantt / small_multiples / filter
  // plugins / most template renderers).
  const caps = deriveCapabilities(vizType, flags);
  if (caps.supportsThresholds === 'off') return null;

  const defaultMode = caps.supportsThresholds; // 'bands' | 'line_only' | 'point_coloring'

  const rows: any[] = [];

  rows.push([
    {
      name: ENHANCED_FORM_KEYS.thresholdMode,
      config: {
        type: 'SelectControl',
        label: t('Threshold display'),
        renderTrigger: true,
        clearable: false,
        default: 'off',
        choices: MODE_CHOICES,
        description: t(
          'How thresholds are visualised.  "Bands" adds background shading + reference lines; "Reference lines only" adds just the lines; "Point colouring" recolours values individually (slices, cells, points).  The default for this chart type is "%s" — pick it after adding at least one threshold below.',
          defaultMode,
        ),
      },
    },
  ]);

  rows.push([
    {
      name: ENHANCED_FORM_KEYS.thresholdDirection,
      config: {
        type: 'SelectControl',
        label: t('Threshold direction'),
        renderTrigger: true,
        clearable: false,
        default: 'higher_is_better',
        choices: DIRECTION_CHOICES,
        description: t(
          'Semantic metadata — describes whether higher values are good, bad, or neutral.  Used by legend / tooltip annotations; does not invert threshold colours (authors set the colours themselves).',
        ),
        visibility: ({ controls }: { controls: any }) =>
          controls?.[ENHANCED_FORM_KEYS.thresholdMode]?.value &&
          controls[ENHANCED_FORM_KEYS.thresholdMode].value !== 'off',
      },
    },
  ]);

  rows.push([
    {
      name: ENHANCED_FORM_KEYS.thresholds,
      config: {
        type: 'TextAreaControl',
        label: t('Thresholds (JSON)'),
        renderTrigger: true,
        language: 'json',
        default: '',
        placeholder: THRESHOLDS_PLACEHOLDER,
        description: t(
          'JSON array of thresholds.  Each entry: id (stable), value (number), color (CSS).  Optional: label, operator (">=" default, ">", "="), showLine, lineStyle ("solid" / "dashed" / "dotted").  Sorted ascending by value automatically; duplicate ids are deduped first-wins.',
        ),
        visibility: ({ controls }: { controls: any }) =>
          controls?.[ENHANCED_FORM_KEYS.thresholdMode]?.value &&
          controls[ENHANCED_FORM_KEYS.thresholdMode].value !== 'off',
      },
    },
  ]);

  rows.push([
    {
      name: ENHANCED_FORM_KEYS.thresholdFallbackColor,
      config: {
        type: 'TextControl',
        label: t('Below-lowest colour'),
        renderTrigger: true,
        default: '',
        description: t(
          'Optional CSS colour applied to values below the lowest threshold.  Leave blank to keep the chart\'s default colour.',
        ),
        visibility: ({ controls }: { controls: any }) =>
          controls?.[ENHANCED_FORM_KEYS.thresholdMode]?.value &&
          controls[ENHANCED_FORM_KEYS.thresholdMode].value !== 'off',
      },
    },
  ]);

  return {
    label: t('Thresholds'),
    expanded: false,
    controlSetRows: rows,
    [THRESHOLDS_SECTION_MARKER]: true,
  };
}

export const THRESHOLDS_SECTION_MARKER_KEY = THRESHOLDS_SECTION_MARKER;
