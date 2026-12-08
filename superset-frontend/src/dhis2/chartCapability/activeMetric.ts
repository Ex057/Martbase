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
 * Active-metric helpers for the flexibility contract.
 *
 * Intentionally single-metric charts (Big Number, Gauge, Map…) still accept
 * multiple metrics in their form data. These helpers answer three questions:
 *
 *   1. Which metric is currently active?         — ``activeMetricIndex``
 *   2. What is the complete list of candidates?  — ``allMetrics``
 *   3. How do I change the active one?           — ``setActiveMetric``
 *
 * The active metric is persisted on ``formData.dhis2_active_metric`` as a
 * number (index into the metrics array). Superset camel-cases control fields
 * across chart boundaries, so both spellings are accepted. Missing or
 * out-of-range values collapse to 0, keeping saved charts backwards-compatible.
 */

export const ACTIVE_METRIC_KEY = 'dhis2_active_metric';

type MetricLike = unknown;

function toLabel(metric: MetricLike): string {
  if (!metric) return '';
  if (typeof metric === 'string') return metric;
  const m = metric as Record<string, unknown>;
  return (
    (m.label as string) ||
    (m.optionName as string) ||
    (m.sqlExpression as string) ||
    (m.metric_name as string) ||
    ''
  );
}

export function allMetrics(formData: unknown): MetricLike[] {
  if (!formData || typeof formData !== 'object') return [];
  const fd = formData as Record<string, unknown>;
  const metrics = fd.metrics;
  if (Array.isArray(metrics) && metrics.length) return metrics;
  if (fd.metric) return [fd.metric];
  return [];
}

export function allMetricLabels(formData: unknown): string[] {
  return allMetrics(formData).map(toLabel).filter(Boolean);
}

export function activeMetricIndex(formData: unknown): number {
  if (!formData || typeof formData !== 'object') return 0;
  const fd = formData as Record<string, unknown>;
  const extraFormData =
    (fd.extra_form_data as Record<string, unknown> | undefined) ??
    (fd.extraFormData as Record<string, unknown> | undefined);
  const customFormData =
    (extraFormData?.custom_form_data as Record<string, unknown> | undefined) ??
    (extraFormData?.customFormData as Record<string, unknown> | undefined);
  const raw =
    fd[ACTIVE_METRIC_KEY] ??
    fd.dhis2ActiveMetric ??
    customFormData?.[ACTIVE_METRIC_KEY] ??
    customFormData?.dhis2ActiveMetric;
  const total = allMetrics(formData).length;
  const index =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && raw.trim() !== ''
        ? Number(raw)
        : 0;
  if (!Number.isFinite(index) || index < 0) return 0;
  if (total && index >= total) return total - 1;
  return index;
}

export function activeMetric(formData: unknown): MetricLike | undefined {
  return allMetrics(formData)[activeMetricIndex(formData)];
}

export function activeMetricLabel(formData: unknown): string {
  const metric = activeMetric(formData);
  return metric ? toLabel(metric) : '';
}

export function setActiveMetric<T extends object>(
  formData: T,
  index: number,
): T & Record<string, unknown> {
  return { ...formData, [ACTIVE_METRIC_KEY]: index };
}
