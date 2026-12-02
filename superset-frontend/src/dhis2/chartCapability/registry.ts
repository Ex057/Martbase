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

import type { ChartCapability, RoleContract } from './types';
import { getFlagsForVizType } from './flagsByVizType';

/**
 * Chart capability registry — flexibility-first contract.
 *
 * Every registered chart declares these two shared roles on top of its
 * chart-specific ones:
 *
 *   * ``metric_selector``: overflow metrics live here so that intentionally
 *     single-metric charts (Big Number, Gauge, Map…) still accept a full
 *     selection and surface a UI selector for the active one.
 *   * ``metric_panels``:   when the chart supports a panel grid, surplus
 *     metrics become repeated panels.
 *
 * This matches the directive's "Every selection has a traceable outcome"
 * target behavior: no selected field is ever silently dropped.
 */

const registry = new Map<string, ChartCapability>();

const UNBOUNDED_METRIC_SELECTOR: RoleContract = {
  role: 'metric_selector',
  label: 'Metric selector',
  fieldKinds: ['metric'],
  cardinality: { kind: 'unbounded' },
  description:
    'When several metrics are selected on a single-metric chart, one is active and the rest appear here.',
};

const UNBOUNDED_METRIC_PANELS: RoleContract = {
  role: 'metric_panels',
  label: 'Metric panels',
  fieldKinds: ['metric'],
  cardinality: { kind: 'unbounded' },
  description:
    'Overflow metrics render as repeated panels when the chart supports a panel grid.',
};

const UNBOUNDED_FILTER: RoleContract = {
  role: 'filter',
  label: 'Filters',
  fieldKinds: ['dimension', 'temporal'],
  cardinality: { kind: 'unbounded' },
};

function withFlexibility(capability: ChartCapability): ChartCapability {
  const hasSelector = capability.roles.some(r => r.role === 'metric_selector');
  const hasPanels = capability.roles.some(r => r.role === 'metric_panels');
  const hasFilter = capability.roles.some(r => r.role === 'filter');
  const extras: RoleContract[] = [];
  if (!hasSelector) extras.push(UNBOUNDED_METRIC_SELECTOR);
  if (!hasPanels) extras.push(UNBOUNDED_METRIC_PANELS);
  if (!hasFilter) extras.push(UNBOUNDED_FILTER);
  return { ...capability, roles: [...capability.roles, ...extras] };
}

export function registerCapability(capability: ChartCapability): void {
  registry.set(capability.vizType, withFlexibility(capability));
}

export function getCapability(vizType: string): ChartCapability | undefined {
  const entry = registry.get(vizType);
  if (!entry) return entry;
  // Merge sidecar flags lazily so capability authors don't need to edit
  // 29 entries in place. Entries that spell out their own flags still win.
  return { ...entry, flags: { ...getFlagsForVizType(vizType), ...entry.flags } };
}

export function listCapabilities(): ChartCapability[] {
  return [...registry.values()];
}

export function getRole(
  vizType: string,
  role: RoleContract['role'],
): RoleContract | undefined {
  return getCapability(vizType)?.roles.find(r => r.role === role);
}

// ---- Baseline registrations -------------------------------------------------

// DHIS2 Bar / Pie were folded into the core echarts_timeseries_bar and
// pie plugins (commit 2026_12_02_merge_dhis2_bar_pie_into_core). The
// capability entries below describe the core plugins with the DHIS2
// flexibility — Selected variables on category/slice, atomic swap,
// panels, filters — now that those features ship out of the box.
registerCapability({
  vizType: 'echarts_timeseries_bar',
  displayName: 'Bar Chart',
  roles: [
    {
      role: 'category_x',
      label: 'Categories (X)',
      fieldKinds: ['dimension', 'temporal'],
      cardinality: { kind: 'range', min: 0, max: 4 },
      allowsSelectedVariables: true,
      swappableWith: ['series'],
    },
    {
      role: 'series',
      label: 'Series',
      fieldKinds: ['dimension', 'temporal'],
      cardinality: { kind: 'range', min: 0, max: 3 },
      allowsSelectedVariables: true,
      swappableWith: ['category_x'],
    },
    {
      role: 'panel',
      label: 'Panels',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'range', min: 0, max: 2 },
    },
  ],
});

registerCapability({
  vizType: 'pie',
  displayName: 'Pie Chart',
  roles: [
    {
      role: 'slice',
      label: 'Slices',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'range', min: 0, max: 2 },
      allowsSelectedVariables: true,
    },
    {
      role: 'panel',
      label: 'Panels',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'range', min: 0, max: 2 },
    },
  ],
  intentionalLimits: ['One denominator per pie.'],
});

/**
 * Specialized charts are now flexible:
 *  * ``size`` still has a "single active" cardinality.
 *  * ``metric_selector``/``metric_panels`` catch the overflow so authors
 *    never lose the other metrics they picked.
 */
const singleActiveMetric: RoleContract = {
  role: 'size',
  label: 'Active metric',
  fieldKinds: ['metric'],
  cardinality: { kind: 'single' },
};

registerCapability({
  vizType: 'big_number_total',
  displayName: 'Big Number',
  roles: [singleActiveMetric],
  intentionalLimits: [
    'One active value per card. Additional metrics appear in the selector; convert to Summary to show all at once.',
  ],
});

registerCapability({
  vizType: 'big_number',
  displayName: 'Big Number with Trendline',
  roles: [
    singleActiveMetric,
    {
      role: 'category_x',
      label: 'Time grain',
      fieldKinds: ['temporal'],
      cardinality: { kind: 'single' },
    },
  ],
  intentionalLimits: [
    'One active metric plus a time grain. Overflow metrics appear in the selector.',
  ],
});

registerCapability({
  vizType: 'comparison_kpi',
  displayName: 'Comparison KPI',
  roles: [
    {
      role: 'size',
      label: 'Actual',
      fieldKinds: ['metric'],
      cardinality: { kind: 'single' },
    },
    {
      role: 'color',
      label: 'Target',
      fieldKinds: ['metric'],
      cardinality: { kind: 'single' },
    },
  ],
  intentionalLimits: [
    'Actual and Target must share the same unit and scope.',
  ],
});

registerCapability({
  vizType: 'marquee_kpi',
  displayName: 'Marquee',
  roles: [
    {
      role: 'size',
      label: 'Metrics',
      fieldKinds: ['metric'],
      cardinality: { kind: 'range', min: 1, max: 24 },
    },
  ],
  intentionalLimits: ['Values drawn from a single result row.'],
});

registerCapability({
  vizType: 'summary',
  displayName: 'Summary',
  roles: [
    {
      role: 'size',
      label: 'Metrics',
      fieldKinds: ['metric'],
      cardinality: { kind: 'range', min: 1, max: 48 },
    },
    {
      role: 'category_x',
      label: 'Grouping',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'range', min: 0, max: 2 },
    },
  ],
  intentionalLimits: [
    'Trend series are suppressed when grouping is used; add a time grain to enable per-group trends.',
  ],
});

registerCapability({
  vizType: 'ranked_variance',
  displayName: 'Ranked Variance',
  roles: [
    {
      role: 'category_y',
      label: 'Entity',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'single' },
    },
    {
      role: 'panel',
      label: 'Entity grouping',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'range', min: 0, max: 1 },
    },
    {
      role: 'size',
      label: 'Actual',
      fieldKinds: ['metric'],
      cardinality: { kind: 'single' },
    },
    {
      role: 'color',
      label: 'Target',
      fieldKinds: ['metric'],
      cardinality: { kind: 'single' },
    },
  ],
});

registerCapability({
  vizType: 'cohort_cascade',
  displayName: 'Cohort Cascade',
  roles: [
    {
      role: 'stage',
      label: 'Stage metrics',
      fieldKinds: ['metric'],
      cardinality: { kind: 'range', min: 2, max: 48 },
    },
    {
      role: 'panel',
      label: 'Split dimension',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'range', min: 0, max: 1 },
    },
  ],
});

registerCapability({
  vizType: 'stock_status',
  displayName: 'Stock Status',
  roles: [
    {
      role: 'category_y',
      label: 'Commodity',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'single' },
    },
    {
      role: 'panel',
      label: 'Grouping',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'range', min: 0, max: 1 },
    },
  ],
  intentionalLimits: [
    'Missing stock, true zero stock and undefined consumption ratio are distinct outcomes.',
  ],
});

registerCapability({
  vizType: 'age_sex_pyramid',
  displayName: 'Age-Sex Pyramid',
  roles: [
    {
      role: 'category_y',
      label: 'Age band',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'single' },
    },
    {
      role: 'series',
      label: 'Sex',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'range', min: 2, max: 2 },
    },
    {
      role: 'size',
      label: 'Count',
      fieldKinds: ['metric'],
      cardinality: { kind: 'single' },
    },
  ],
});

registerCapability({
  vizType: 'dhis2_map',
  displayName: 'DHIS2 Map',
  roles: [
    {
      role: 'layer',
      label: 'OU geometry',
      fieldKinds: ['geometry'],
      cardinality: { kind: 'single' },
    },
    singleActiveMetric,
  ],
  intentionalLimits: [
    'One active measure per layer. Additional metrics appear in the Map metric selector.',
  ],
});

registerCapability({
  vizType: 'ug_maps',
  displayName: 'UG Maps',
  roles: [
    {
      role: 'layer',
      label: 'Boundary',
      fieldKinds: ['geometry'],
      cardinality: { kind: 'single' },
    },
    singleActiveMetric,
  ],
  intentionalLimits: [
    'One active measure per layer. Overflow metrics appear in the selector.',
  ],
});

registerCapability({
  vizType: 'gauge_chart',
  displayName: 'Gauge',
  roles: [singleActiveMetric],
  intentionalLimits: [
    'One active reading per gauge. Overflow metrics appear in the selector or as multiple gauges via group.',
  ],
});

registerCapability({
  vizType: 'bullet',
  displayName: 'Bullet',
  roles: [singleActiveMetric],
  intentionalLimits: [
    'One observed metric. Overflow metrics appear in the selector.',
  ],
});

registerCapability({
  vizType: 'country_map',
  displayName: 'Country Map',
  roles: [
    {
      role: 'layer',
      label: 'Boundary',
      fieldKinds: ['geometry'],
      cardinality: { kind: 'single' },
    },
    singleActiveMetric,
  ],
  intentionalLimits: ['One active measure per layer.'],
});

registerCapability({
  vizType: 'world_map',
  displayName: 'World Map',
  roles: [
    {
      role: 'layer',
      label: 'Country boundary',
      fieldKinds: ['geometry'],
      cardinality: { kind: 'single' },
    },
    singleActiveMetric,
  ],
  intentionalLimits: ['One active measure per layer.'],
});

registerCapability({
  vizType: 'cal_heatmap',
  displayName: 'Calendar Heatmap',
  roles: [
    {
      role: 'category_x',
      label: 'Date',
      fieldKinds: ['temporal'],
      cardinality: { kind: 'single' },
    },
    {
      role: 'size',
      label: 'Cell metric',
      fieldKinds: ['metric'],
      cardinality: { kind: 'range', min: 1, max: 48 },
    },
  ],
});

registerCapability({
  vizType: 'table',
  displayName: 'Table',
  roles: [
    {
      role: 'row',
      label: 'Grouped dimensions',
      fieldKinds: ['dimension', 'temporal'],
      cardinality: { kind: 'unbounded' },
    },
    {
      role: 'size',
      label: 'Metrics',
      fieldKinds: ['metric'],
      cardinality: { kind: 'unbounded' },
    },
  ],
  intentionalLimits: [
    'Universal detail fallback — dimension and metric roles are unbounded.',
  ],
});

registerCapability({
  vizType: 'pivot_table_v2',
  displayName: 'Pivot Table',
  roles: [
    {
      role: 'row',
      label: 'Rows',
      fieldKinds: ['dimension', 'temporal'],
      cardinality: { kind: 'unbounded' },
    },
    {
      role: 'column',
      label: 'Columns',
      fieldKinds: ['dimension', 'temporal'],
      cardinality: { kind: 'unbounded' },
    },
    {
      role: 'size',
      label: 'Metrics',
      fieldKinds: ['metric'],
      cardinality: { kind: 'unbounded' },
    },
  ],
});

registerCapability({
  vizType: 'heatmap_v2',
  displayName: 'Heatmap',
  roles: [
    {
      role: 'category_x',
      label: 'X dimension',
      fieldKinds: ['dimension', 'temporal'],
      cardinality: { kind: 'single' },
    },
    {
      role: 'category_y',
      label: 'Y dimension',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'single' },
    },
    singleActiveMetric,
  ],
  intentionalLimits: [
    'One active colour metric. Overflow metrics render per-panel.',
  ],
});

registerCapability({
  vizType: 'treemap_v2',
  displayName: 'Treemap',
  roles: [
    {
      role: 'row',
      label: 'Hierarchy',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'unbounded' },
    },
    singleActiveMetric,
  ],
});

registerCapability({
  vizType: 'sunburst_v2',
  displayName: 'Sunburst',
  roles: [
    {
      role: 'row',
      label: 'Hierarchy',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'unbounded' },
    },
    singleActiveMetric,
  ],
});

registerCapability({
  vizType: 'sankey_v2',
  displayName: 'Sankey',
  roles: [
    {
      role: 'row',
      label: 'Source',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'single' },
      swappableWith: ['column'],
    },
    {
      role: 'column',
      label: 'Target',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'single' },
      swappableWith: ['row'],
    },
    singleActiveMetric,
  ],
});

registerCapability({
  vizType: 'radar',
  displayName: 'Radar',
  roles: [
    {
      role: 'spoke',
      label: 'Spokes',
      fieldKinds: ['metric'],
      cardinality: { kind: 'range', min: 3, max: 24 },
    },
    {
      role: 'series',
      label: 'Profile',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'range', min: 0, max: 1 },
    },
  ],
});

registerCapability({
  vizType: 'funnel',
  displayName: 'Funnel',
  roles: [
    {
      role: 'stage',
      label: 'Stage metrics',
      fieldKinds: ['metric'],
      cardinality: { kind: 'range', min: 2, max: 24 },
      allowsSelectedVariables: true,
    },
  ],
});

registerCapability({
  vizType: 'small_multiples',
  displayName: 'Small Multiples',
  roles: [
    {
      role: 'panel',
      label: 'Split',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'single' },
    },
    {
      role: 'column',
      label: 'Column facet',
      fieldKinds: ['dimension'],
      cardinality: { kind: 'range', min: 0, max: 1 },
    },
    {
      role: 'category_x',
      label: 'X axis',
      fieldKinds: ['dimension', 'temporal'],
      cardinality: { kind: 'single' },
    },
    {
      role: 'size',
      label: 'Metrics',
      fieldKinds: ['metric'],
      cardinality: { kind: 'unbounded' },
    },
  ],
});
