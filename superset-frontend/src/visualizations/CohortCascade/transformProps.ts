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
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */
import { getMetricLabel, getNumberFormatter, t } from '@superset-ui/core';
import {
  normalizeDensityTier,
  resolveNullDisplayText,
} from 'src/dhis2/chartEnhancements';
import { resolveChartTitle } from 'src/utils/chartAutoSubtitle';
import { dimensions, numericValue } from '../DHIS2Charts/roles';
import {
  CohortCascadeFormData,
  CohortCascadeChartProps,
  CascadeStage,
} from './types';

/* eslint-disable theme-colors/no-literal-colors */
const STAGE_COLORS = [
  '#1976D2',
  '#1565C0',
  '#0D47A1',
  '#0D3B66',
  '#2E7D32',
  '#1B5E20',
  '#F9A825',
  '#D32F2F',
];

import { preprocessForVariableAxis } from 'src/dhis2/chartCapability';

/**
 * Phase 3 Fix #6 fold — derive the per-element font sizes from
 * the shared ``dhis2_fx_font_size`` form key.  The pre-fold
 * Typography section carried two sliders (label 9–18, value
 * 12–36) with defaults 12 / 18 — a 1.5× ratio.  The shared
 * control offers three levels; we preserve the same ratio at
 * each level.  Legacy per-slider values win when present so
 * authors who tuned them before this PR keep their custom
 * sizes.
 */
function resolveCascadeFontSizes(
  fd: CohortCascadeFormData,
): { labelFontSize: number; valueFontSize: number } {
  const legacyLabel = (fd as any).label_font_size;
  const legacyValue = (fd as any).value_font_size;
  if (typeof legacyLabel === 'number' || typeof legacyValue === 'number') {
    return {
      labelFontSize: typeof legacyLabel === 'number' ? legacyLabel : 12,
      valueFontSize: typeof legacyValue === 'number' ? legacyValue : 18,
    };
  }
  const shared = (fd as any).dhis2_fx_font_size;
  switch (shared) {
    case 'small':
      return { labelFontSize: 10, valueFontSize: 15 };
    case 'large':
      return { labelFontSize: 14, valueFontSize: 21 };
    case 'normal':
    default:
      return { labelFontSize: 12, valueFontSize: 18 };
  }
}

export default function transformProps(
  rawChartProps: any,
): CohortCascadeChartProps {
  const chartProps = preprocessForVariableAxis(rawChartProps, 'stage');
  const { width, height, queriesData } = chartProps;
  const formData = chartProps.rawFormData ?? chartProps.formData;
  const fd = formData as CohortCascadeFormData;
  const data = queriesData?.[0]?.data || [];
  const valueFmt = getNumberFormatter(fd.value_format || 'SMART_NUMBER');
  const metrics = fd.metrics || [];
  const split = dimensions(fd.groupby);
  const referenceStage = fd.reference_stage || 'first';
  const groups = metrics.length
    ? data.map((row: Record<string, unknown>) => {
        const values = split.map(column => row[column] ?? null);
        const rawValues = metrics.map(metric =>
          numericValue(row[getMetricLabel(metric)]),
        );
        const stages: CascadeStage[] = metrics.map((metric, index) => {
          const value = rawValues[index];
          const previous = rawValues[index - 1];
          const reference =
            referenceStage === 'previous' && index > 0
              ? previous
              : rawValues[0];
          return {
            label: getMetricLabel(metric),
            value,
            formattedValue: value == null ? '' : valueFmt(value),
            percentRetained:
              value != null && reference != null && reference > 0
                ? (value / reference) * 100
                : null,
            percentLost:
              value != null && previous != null && previous > 0
                ? ((previous - value) / previous) * 100
                : null,
            color: STAGE_COLORS[index % STAGE_COLORS.length],
          };
        });
        return {
          id: JSON.stringify(values),
          label: values
            .map(value => (value == null ? t('(Missing)') : String(value)))
            .join(' / '),
          stages,
        };
      })
    : [];

  return {
    width,
    height,
    groups,
    orientation: fd.orientation || 'vertical',
    showConnectors: fd.show_connectors ?? true,
    showPercentRetained: fd.show_percent_retained ?? true,
    showPercentLost: fd.show_percent_lost ?? true,
    showValues: fd.show_values ?? true,
    barBorderRadius: fd.bar_border_radius ?? 6,
    barGap: fd.bar_gap ?? 24,
    // Phase 3 Fix #6 fold — read from the shared fontSize form key
    // and derive the two sizes with a 1.5× visual-hierarchy ratio.
    // Fallback to the legacy per-slider keys keeps saved charts
    // rendering identically for authors who tuned them before the
    // fold.
    ...resolveCascadeFontSizes(fd),
    percentMode: fd.percent_mode || 'cumulative',
    showDropoffEmphasis: fd.show_dropoff_emphasis ?? true,
    labelPlacement: fd.label_placement || 'outside',
    connectorStyle: fd.connector_style || 'arrow',
    // Phase 3 Fix #6 fold — read from the shared density form key
    // with fallback to the legacy ``density_tier`` key so saved
    // charts render unchanged.  normalizeDensityTier maps either
    // to the shared ``compact / comfortable / spacious`` set.
    densityTier: normalizeDensityTier(
      (fd as any).dhis2_fx_density ?? fd.density_tier,
    ),
    referenceStage,
    // Phase 3 Fix #6 fold — read from the shared nullDisplay form
    // key with fallback to the legacy ``null_value_text`` so saved
    // charts render unchanged.  resolveNullDisplayText handles the
    // preset→glyph mapping and the freeform passthrough.
    nullValueText: resolveNullDisplayText(
      fd.dhis2_fx_null_display ?? fd.null_value_text,
      '–',
    ),
    chartTitle: resolveChartTitle(chartProps.rawFormData),
  };
}
