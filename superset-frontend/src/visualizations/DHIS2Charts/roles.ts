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
import type { QueryFormData, QueryFormMetric } from '@superset-ui/core';
import {
  isDimensionOption as sharedIsDimensionOption,
  columnMetadata as sharedColumnMetadata,
  resolveChartLayout,
} from 'src/dhis2/chartCapability';

export type ChartKind = 'bar' | 'pie';
export type BarLayout = {
  category: string[];
  series: string[];
  metricRole: 'category' | 'series';
};
export type PieLayout = {
  panel: string[];
  slices: string[];
  composition: boolean;
  confirmed: boolean;
};

export const MAX_RESULT_ROWS = 1000;
export const MAX_PIE_PANELS = 24;

export function dimensions(value: unknown): string[] {
  const fields: unknown[] = Array.isArray(value) ? value : [value];
  return [
    ...new Set(
      fields.filter(
        (field): field is string => typeof field === 'string' && field !== '',
      ),
    ),
  ];
}

export function getMetrics(formData: QueryFormData): QueryFormMetric[] {
  const { metrics, metric } = formData;
  return Array.isArray(metrics) && metrics.length
    ? metrics
    : metric
      ? [metric]
      : [];
}

export function barLayout(formData: QueryFormData): BarLayout {
  // CE-004/CE-007 §6 — route the category decision through the
  // canonical resolver so authoring UI and this plugin can never
  // disagree about whether the metric list owns the category axis.
  const layout = resolveChartLayout(formData);
  const selectedVariables = layout.category.source !== 'dimension';
  const category = selectedVariables
    ? []
    : dimensions(formData.dhis2_categories);
  const series = dimensions(formData.groupby).filter(
    column => !category.includes(column),
  );
  if (formData.dhis2_swap_roles && series.length) {
    return {
      category: series,
      series: category,
      metricRole: 'series',
    };
  }
  return {
    category,
    series,
    metricRole: selectedVariables ? 'category' : 'series',
  };
}

export function componentSignature(metrics: QueryFormMetric[]): string {
  const components = metrics.map(metric => {
    if (typeof metric === 'string') return JSON.stringify(['saved', metric]);
    if ('column' in metric) {
      return JSON.stringify([
        'simple',
        metric.column?.column_name,
        metric.aggregate,
        metric.label,
      ]);
    }
    return JSON.stringify(['sql', metric.sqlExpression, metric.label]);
  });
  return JSON.stringify(components.sort());
}

export function pieLayout(formData: QueryFormData): PieLayout {
  // Pie uses its own slice_mode form key, with a composition
  // heuristic that differs from the canonical auto-promotion:
  // composition requires NO disaggregation column (groupby empty)
  // AND 2+ metrics, whereas the generic resolver auto-promotes
  // to metric_names regardless of x_axis.  Keep the pie-local
  // heuristic; slice_mode is not part of category_mode.
  const mode = formData.dhis2_slice_mode ?? 'auto';
  const selected = dimensions(formData.groupby);
  const panel = dimensions(formData.dhis2_panels);
  const composition =
    mode === 'variables' ||
    (mode === 'auto' &&
      selected.length === 0 &&
      getMetrics(formData).length > 1);

  return {
    panel,
    slices: composition
      ? []
      : selected.filter(column => !panel.includes(column)),
    composition,
    confirmed:
      formData.dhis2_confirm_components ===
      componentSignature(getMetrics(formData)),
  };
}

export function numericValue(value: unknown): number | null {
  if (
    typeof value !== 'number' &&
    (typeof value !== 'string' || !value.trim())
  ) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

// Re-export the shared helpers so callers inside DHIS2Charts keep the
// local path while the generic plugin gallery consumes the same code
// directly from src/dhis2/chartCapability (G11).
export const columnMetadata = sharedColumnMetadata;
export const isDimensionOption = sharedIsDimensionOption;
