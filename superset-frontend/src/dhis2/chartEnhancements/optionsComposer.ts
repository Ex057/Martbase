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
 * getOptionsByType — port of DHIS2's
 * @dhis2/data-visualizer-app src/modules/options/config.js
 * ``getOptionsByType()`` function.
 *
 * Given a plugin's existing control-panel config + its flat
 * capability flags, return the enhanced config with a tab/section
 * tree that matches what DHIS2 users see in the Visualizer's
 * Options dialog:
 *
 *   Data | Axes | Legend | Series | Style | Limit values | Outliers
 *
 * Only the sections that make sense for the viz type are emitted
 * (pie has no axes, gauge locks to one metric so series/axes skip).
 * The plugin's original sections (query, filters, forecasting, …)
 * are kept — this composer *extends* them rather than replacing
 * them, so plugins keep their unique controls (sort column, forecast
 * horizon, map base layer, etc.).
 */

import { getFlagsForVizType } from 'src/dhis2/chartCapability';
import { buildDataSection } from './sections/dataSection';
import { buildAxesSection } from './sections/axesSection';
import { buildLegendSection } from './sections/legendSection';
import { buildSeriesSection } from './sections/seriesSection';
import { buildStyleSection } from './sections/styleSection';
import { buildLimitsSection } from './sections/limitsSection';
import { buildOutliersSection } from './sections/outliersSection';
import { buildPivotAxisSection } from './sections/pivotAxisSection';
import { buildThresholdsSection } from './sections/thresholdsSection';
import { getVocabulary } from './vocabulary';

const COMPOSED_MARKER = '__dhis2_composed__';

type ControlSection = { [k: string]: unknown };
type ControlPanelConfig = {
  controlPanelSections?: (ControlSection | null | undefined)[];
  [k: string]: unknown;
};

function isComposed(config: ControlPanelConfig): boolean {
  return (config.controlPanelSections ?? []).some(
    s => s && (s as any)[COMPOSED_MARKER] === true,
  );
}

/**
 * Run the composer once per plugin. Idempotent (a second call is a
 * no-op), so applyChartEnhancementsGlobally can be called multiple
 * times without duplicating sections.
 */
export function getOptionsByType(
  vizType: string,
  originalConfig: ControlPanelConfig | undefined,
): ControlPanelConfig {
  const base: ControlPanelConfig = {
    ...(originalConfig ?? {}),
    controlPanelSections: [...((originalConfig?.controlPanelSections ?? []) as ControlSection[])],
  };
  if (isComposed(base)) return base;

  const flags = getFlagsForVizType(vizType);
  const vocab = getVocabulary(vizType);
  const composed: ControlSection[] = [];
  const data = buildDataSection(flags, vocab);
  const axes = buildAxesSection(flags, vocab);
  const legend = buildLegendSection(flags, vocab);
  const series = buildSeriesSection(flags, vocab);
  const style = buildStyleSection(flags, vocab);
  const limits = buildLimitsSection(flags, vocab);
  const outliers = buildOutliersSection(flags, vocab);
  const pivotAxis = buildPivotAxisSection(flags);
  const thresholds = buildThresholdsSection(vizType, flags, vocab);
  // Pivot Table's native adhoc_filters control is removed from its
  // Query section by stripAdhocFiltersFromSections. Re-home that same
  // control in a dedicated Data-tab Filters section, as the Table
  // chart does, so pivot charts retain the standard filter workflow.
  const pivotFilters = flags.isPivotTable
    ? {
        // Keep the canonical label expected by the global filter-row
        // deduper, which preserves the section named "Filters".
        label: 'Filters',
        expanded: true,
        tabOverride: 'data',
        controlSetRows: [['adhoc_filters']],
      }
    : null;

  for (const s of [
    pivotAxis,
    pivotFilters,
    data,
    axes,
    legend,
    series,
    style,
    limits,
    outliers,
    thresholds,
  ]) {
    if (s) composed.push({ ...s, [COMPOSED_MARKER]: true });
  }

  return {
    ...base,
    controlPanelSections: [
      ...(base.controlPanelSections as ControlSection[]),
      ...composed,
    ],
  };
}

export const COMPOSED_SECTION_MARKER = COMPOSED_MARKER;
