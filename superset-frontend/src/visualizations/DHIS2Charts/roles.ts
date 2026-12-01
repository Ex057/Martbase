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
  const selectedVariables = formData.dhis2_category_mode !== 'dimension';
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

export function columnMetadata(value: unknown): Record<string, unknown> {
  try {
    const metadata = typeof value === 'string' ? JSON.parse(value) : value;
    return metadata && typeof metadata === 'object' ? metadata : {};
  } catch {
    return {};
  }
}

export function isDimensionOption(column: {
  extra?: unknown;
  type?: string;
}): boolean {
  const metadata = columnMetadata(column.extra);
  if (metadata.dhis2_is_internal) return false;
  return !(
    metadata.dhis2_variable_id &&
    /^(FLOAT|DOUBLE|REAL|INTEGER|INT|BIGINT|SMALLINT|DECIMAL|NUMERIC|NUMBER)\b/i.test(
      column.type || '',
    )
  );
}
