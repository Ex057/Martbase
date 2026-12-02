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

/**
 * Section labels we remove outright. "Series breakdown" (ex "Compare
 * regions") duplicated what Dimensions + Filters already provide:
 *   - Dimensions: group series by column value (all values)
 *   - Filters: restrict to specific values
 * The custom control also conflicted with Data Variables auto-trigger,
 * showing __dhis2_value as every series name when both were active.
 * Saved charts keep their stored dhis2_region_series payload — the
 * buildQuery helpers still honour it — but new charts no longer have
 * the UI to set it.
 */
const SECTIONS_TO_REMOVE: ReadonlySet<string> = new Set([
  'Series breakdown',
  'Compare regions',
]);

/**
 * Strip the ``adhoc_filters`` row from every section of a control
 * panel. DHIS2's "Filters" section (dhis2DataFiltersSection) now
 * owns the adhoc_filters row so the Data tab shows exactly one
 * Filters section; this helper removes the duplicate that plugin
 * Query sections would otherwise render.
 */
function dropRemovedSections(config: any): any {
  if (!config?.controlPanelSections) return config;
  const sections = (config.controlPanelSections as any[]).filter(section => {
    const label = typeof section?.label === 'string' ? section.label : '';
    return !SECTIONS_TO_REMOVE.has(label);
  });
  return { ...config, controlPanelSections: sections };
}

function stripAdhocFiltersFromSections(config: any): any {
  if (!config?.controlPanelSections) return config;
  const containsAdhocFilters = (row: unknown): boolean => {
    if (!Array.isArray(row)) return false;
    return row.some(entry => {
      if (entry === 'adhoc_filters') return true;
      if (entry && typeof entry === 'object' && (entry as any).name === 'adhoc_filters')
        return true;
      return false;
    });
  };
  const filterRow = (row: unknown): unknown => {
    if (!Array.isArray(row)) return row;
    return row.filter(entry => {
      if (entry === 'adhoc_filters') return false;
      if (entry && typeof entry === 'object' && (entry as any).name === 'adhoc_filters')
        return false;
      return true;
    });
  };
  const newSections = (config.controlPanelSections as any[]).map(section => {
    if (!section?.controlSetRows) return section;
    // Leave our own Filters section alone — it intentionally hosts
    // adhoc_filters as the single source of truth.
    const label = typeof section.label === 'string' ? section.label : '';
    if (label === 'Filters') return section;
    const rows = (section.controlSetRows as unknown[])
      .map(row => filterRow(row))
      .filter((row: any) => !Array.isArray(row) || row.length > 0);
    // Drop sections that are empty after the strip (nothing remains).
    if (!rows.length) return null;
    // Only replace if something actually changed.
    const changed = (section.controlSetRows as unknown[]).some(containsAdhocFilters);
    return changed ? { ...section, controlSetRows: rows } : section;
  }).filter(Boolean);
  return { ...config, controlPanelSections: newSections };
}

export function applyChartEnhancementsGlobally(): void {
  const registry = getChartControlPanelRegistry();
  const keys: string[] = ((registry as any).keys?.() ?? []) as string[];
  for (const key of keys) {
    const current = registry.get(key);
    if (!current) continue;
    // Pipeline:
    //   (1) withEnhancedControls — Advanced-options baseline
    //   (2) getOptionsByType     — DHIS2-aligned tab tree
    //   (3) stripAdhocFilters    — merge filter UIs into one section
    //   (4) dropRemovedSections  — drop "Series breakdown" which
    //       duplicated Dimensions + Filters and conflicted with
    //       Data Variables auto-trigger (showed __dhis2_value as
    //       every series name when both were set).
    const withAdvanced: any = withEnhancedControls(current as any);
    const composed: any = getOptionsByType(key, withAdvanced);
    const deduped: any = stripAdhocFiltersFromSections(composed);
    const trimmed: any = dropRemovedSections(deduped);
    registry.registerValue(key, trimmed as any);
  }
}

