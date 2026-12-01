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

/**
 * Chart capability registry (G05 / G17 / G25).
 *
 * A single source of truth for per-viz role contracts, cardinality limits,
 * and intentional restrictions. Populated at module load time and read by:
 *
 *  - the chart gallery (to explain intentional limits)
 *  - the role-aware chart-switching adapter (`switchChart`)
 *  - the DHIS2 Explore capability check
 *  - cross-filter and export formatters
 *
 * Adding a chart: call `registerCapability()`. Removing is intentionally
 * unsupported; charts that are deprecated remain registered with an
 * `intentionalLimits` note.
 */

const registry = new Map<string, ChartCapability>();

export function registerCapability(capability: ChartCapability): void {
  registry.set(capability.vizType, capability);
}

export function getCapability(vizType: string): ChartCapability | undefined {
  return registry.get(vizType);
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

registerCapability({
  vizType: 'dhis2_bar',
  displayName: 'DHIS2 Bar',
  roles: [
    {
      role: 'category_x',
      label: 'Categories',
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
    {
      role: 'filter',
      label: 'Filters',
      fieldKinds: ['dimension', 'temporal'],
      cardinality: { kind: 'unbounded' },
    },
  ],
});

registerCapability({
  vizType: 'dhis2_pie',
  displayName: 'DHIS2 Pie',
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
    {
      role: 'filter',
      label: 'Filters',
      fieldKinds: ['dimension', 'temporal'],
      cardinality: { kind: 'unbounded' },
    },
  ],
  intentionalLimits: ['One denominator per pie.'],
});

// Specialized intentional-cardinality charts (G17).
const singleMetric: RoleContract = {
  role: 'size',
  label: 'Metric',
  fieldKinds: ['metric'],
  cardinality: { kind: 'single' },
};

registerCapability({
  vizType: 'big_number_total',
  displayName: 'Big Number',
  roles: [singleMetric],
  intentionalLimits: ['One value per card. Use Summary for multiple KPIs.'],
});

registerCapability({
  vizType: 'big_number',
  displayName: 'Big Number with Trendline',
  roles: [
    singleMetric,
    {
      role: 'category_x',
      label: 'Time grain',
      fieldKinds: ['temporal'],
      cardinality: { kind: 'single' },
    },
  ],
  intentionalLimits: [
    'One metric plus a time grain for trend. Non-time dimensions must be filters.',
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
    'Two named metric roles — actual and target with the same unit and scope.',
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
      cardinality: { kind: 'range', min: 1, max: 12 },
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
      cardinality: { kind: 'range', min: 1, max: 24 },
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
      cardinality: { kind: 'range', min: 2, max: 12 },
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
    {
      role: 'size',
      label: 'Thematic metric',
      fieldKinds: ['metric'],
      cardinality: { kind: 'range', min: 0, max: 1 },
    },
  ],
  intentionalLimits: [
    'One active measure per layer. Add more via metric switcher or separate layers.',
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
    {
      role: 'size',
      label: 'Thematic metric',
      fieldKinds: ['metric'],
      cardinality: { kind: 'range', min: 0, max: 1 },
    },
  ],
  intentionalLimits: ['One active measure per layer.'],
});
