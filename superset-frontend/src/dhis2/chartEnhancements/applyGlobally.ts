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
 * ``applyChartEnhancementsGlobally`` iterates every registered chart
 * plugin and rewrites its ``controlPanel`` with the shared advanced
 * section plus — for every statistically supported chart — a prominent
 * "Data Variables" section exposing the Selected-variables toggle.
 *
 * Call this once after plugin registration (e.g. at the end of
 * MainPreset's constructor). The control-panel registry allows
 * overwrite, so the enhanced config seamlessly replaces the original —
 * and the HOFs are idempotent, so calling the installer more than once
 * never duplicates a section.
 */

import { getChartControlPanelRegistry } from '@superset-ui/core';
import { withEnhancedControls } from './withEnhancedControls';
import { getOptionsByType } from './optionsComposer';

/**
 * Charts whose transformProps already call preprocessForVariableAxis.
 * Each entry is a registered viz_type key; keep in sync with the files
 * that import preprocessForVariableAxis from src/dhis2/chartCapability.
 */
const DATA_VARIABLES_ELIGIBLE_VIZ_TYPES: ReadonlySet<string> = new Set([
  // Cartesian + distribution
  'echarts_timeseries',
  'echarts_timeseries_bar',
  'echarts_timeseries_line',
  'echarts_timeseries_smooth',
  'echarts_timeseries_step',
  'echarts_timeseries_scatter',
  'echarts_area',
  'mixed_timeseries',
  'waterfall',
  'heatmap_v2',
  'histogram_v2',
  'box_plot',
  // Composition / hierarchy
  'pie',
  'funnel',
  'treemap_v2',
  'sunburst_v2',
  // Tables / KPI / specialised — bridge wired via DHIS2 Charts
  'summary',
  'marquee_kpi',
  'slideshow',
  'cohort_cascade',
]);

export { DATA_VARIABLES_ELIGIBLE_VIZ_TYPES };

export function applyChartEnhancementsGlobally(): void {
  const registry = getChartControlPanelRegistry();
  const keys: string[] = ((registry as any).keys?.() ?? []) as string[];
  for (const key of keys) {
    const current = registry.get(key);
    if (!current) continue;
    // Pipeline: (1) legacy withEnhancedControls appends the single
    // "Advanced options" section for cross-plugin baseline controls,
    // then (2) getOptionsByType emits the DHIS2-aligned tab tree
    // (Data / Axes / Legend / Series / Style / Limits / Outliers)
    // gated by the viz type's capability flags.
    const withAdvanced: any = withEnhancedControls(current as any);
    const composed: any = getOptionsByType(key, withAdvanced);
    registry.registerValue(key, composed as any);
  }
}

