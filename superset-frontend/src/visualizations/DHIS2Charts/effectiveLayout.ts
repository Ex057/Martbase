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

import type { QueryFormData } from '@superset-ui/core';
import type {
  AggregationPolicy,
  EffectiveLayout,
  EffectiveRole,
  FactGrain,
  RoleKind,
} from 'src/dhis2/chartCapability';
import {
  LAYOUT_SCHEMA_VERSION,
  columnMetadata,
  resolveFactGrain,
} from 'src/dhis2/chartCapability';
import {
  ChartKind,
  barLayout,
  getMetrics,
  pieLayout,
} from './roles';

/**
 * Assemble the EffectiveLayout for a DHIS2 Bar or Pie chart. The result
 * feeds the versioned __dhis2_layout field (persistence), the SelectionSummary
 * banner (G14) and the cross-filter identity (G06).
 */

type DatasourceLike = {
  columns?: Array<{ column_name?: string; extra?: unknown }>;
};

function roleOf(
  role: RoleKind,
  included: string[],
  rejected: EffectiveRole['rejected'] = [],
): EffectiveRole {
  return { role, included, rejected };
}

function inferAggregationPolicy(metricKey: string): AggregationPolicy {
  // When transformProps is not available we fall back to a conservative sum
  // policy; the authoritative version is written by the backend into each
  // column's `dhis2_aggregation_policy` extra field.
  return {
    method: 'sum',
    additive: true,
    rationale: 'Default — refined once dataset metadata loads.',
  };
}

export function buildEffectiveLayout(
  formData: QueryFormData,
  kind: ChartKind,
  datasource: DatasourceLike | undefined,
): EffectiveLayout {
  const metrics = getMetrics(formData);
  const metricKeys = metrics.map(metric =>
    typeof metric === 'string'
      ? metric
      : ((metric as any).label as string | undefined) ??
        ((metric as any).optionName as string | undefined) ??
        '',
  );
  const bar = barLayout(formData);
  const pie = pieLayout(formData);
  const roles: EffectiveRole[] =
    kind === 'bar'
      ? [
          roleOf('category_x', bar.category),
          roleOf('series', bar.series),
          roleOf('panel', []),
          roleOf('filter', []),
        ]
      : [
          roleOf('slice', pie.slices),
          roleOf('panel', pie.panel),
          roleOf('filter', []),
        ];

  const columns = datasource?.columns || [];
  const periodCols = columns.filter(
    col => (columnMetadata(col.extra) as any).dhis2_is_period,
  );
  const ouCols = columns.filter(
    col => (columnMetadata(col.extra) as any).dhis2_ou_level != null,
  );
  const dimCols = columns.filter(col => {
    const name = col.column_name;
    if (!name) return false;
    return (
      bar.category.includes(name) ||
      bar.series.includes(name) ||
      pie.slices.includes(name) ||
      pie.panel.includes(name)
    );
  });
  const grain: FactGrain = resolveFactGrain({
    periodColumns: periodCols as unknown as Record<string, unknown>[],
    ouColumns: ouCols as unknown as Record<string, unknown>[],
    dimensionColumns: dimCols as unknown as Record<string, unknown>[],
  });

  const aggregationPolicies: Record<string, AggregationPolicy> = {};
  for (const key of metricKeys) {
    if (!key) continue;
    const column = columns.find(col => col.column_name === key);
    const extra = column ? (columnMetadata(column.extra) as any) : {};
    const published = extra.dhis2_aggregation_policy;
    aggregationPolicies[key] =
      published && typeof published === 'object'
        ? (published as AggregationPolicy)
        : inferAggregationPolicy(key);
  }

  const filters: EffectiveLayout['filters'] = [
    ...((formData.adhoc_filters ?? []) as any[])
      .map(filter =>
        filter && typeof filter === 'object' && 'subject' in filter
          ? {
              field: String(filter.subject ?? ''),
              op: String(filter.operator ?? 'IN'),
              value: (filter as any).comparator,
            }
          : null,
      )
      .filter((f): f is EffectiveLayout['filters'][number] => !!f),
    ...((formData.dhis2_column_filters ?? []) as any[])
      .filter(filter => filter && typeof filter === 'object' && filter.column)
      .map(filter => ({
        field: String(filter.column),
        op: 'IN',
        value: filter.values ?? filter.value ?? [],
      })),
  ];

  return {
    layoutVersion: LAYOUT_SCHEMA_VERSION,
    vizType: kind === 'bar' ? 'dhis2_bar' : 'dhis2_pie',
    metrics: metricKeys,
    roles,
    filters,
    factGrain: grain,
    aggregationPolicies,
  };
}
