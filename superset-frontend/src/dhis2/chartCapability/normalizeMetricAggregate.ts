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
 * When a SIMPLE metric is saved with ``aggregate: "NONE"`` Superset
 * emits ``any(col)`` in SQL — which picks an arbitrary row per group
 * and makes multi-value filters appear to "do nothing". Most DHIS2
 * data elements have a natural aggregation declared in their column
 * metadata (``extra.dhis2_default_agg`` — SUM for data elements,
 * NONE for indicators, etc.). When the user hasn't explicitly chosen
 * an aggregate (left it at NONE) and the column has a DHIS2 default,
 * promote to that default so the chart behaves as a DHIS2 user
 * expects.
 *
 * Explicit user choices (SUM, AVG, MIN, MAX, COUNT, …) are kept
 * as-is. Columns without a DHIS2 default stay at NONE.
 */

type AnyMetric = {
  aggregate?: string | null;
  expressionType?: string;
  column?: {
    column_name?: string;
    extra?: string | Record<string, unknown>;
  };
  [key: string]: unknown;
};

function parseExtra(
  value: string | Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!value) return {};
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return {};
  }
}

const EMPTY_AGGREGATES = new Set(['', 'NONE']);

/**
 * Return the metric with its aggregate upgraded if the user left it
 * at NONE and the column carries a dhis2_default_agg. Otherwise the
 * metric is returned unchanged (by reference when possible so React
 * memoisation downstream is undisturbed).
 */
export function normalizeMetricAggregate<T extends AnyMetric | string>(
  metric: T,
): T {
  // Saved metrics (string) and SQL expressions can't be normalised —
  // we only know the natural aggregate for SIMPLE metrics against a
  // DHIS2-tagged column.
  if (typeof metric !== 'object' || metric === null) return metric;
  if (metric.expressionType && metric.expressionType !== 'SIMPLE') return metric;
  if (!metric.column) return metric;
  const current = typeof metric.aggregate === 'string' ? metric.aggregate : '';
  if (!EMPTY_AGGREGATES.has(current.toUpperCase())) return metric;

  const extra = parseExtra(metric.column.extra);
  const defaultAgg = extra.dhis2_default_agg;
  if (typeof defaultAgg !== 'string') return metric;
  const next = defaultAgg.toUpperCase();
  if (EMPTY_AGGREGATES.has(next)) return metric;

  // Only promote if label also follows the pattern NONE(col). Users
  // who hand-wrote their label stay untouched.
  const nextLabel = (() => {
    const colName = metric.column?.column_name;
    const label = (metric as AnyMetric).label;
    if (
      colName &&
      typeof label === 'string' &&
      label.toUpperCase() === `NONE(${colName.toUpperCase()})`
    ) {
      return `${next}(${colName})`;
    }
    return label;
  })();

  return {
    ...metric,
    aggregate: next,
    label: nextLabel,
  } as T;
}

/**
 * Normalise every metric on a formData snapshot. Returns a shallow
 * clone when any metric actually changed; otherwise returns the
 * original object (reference-equality preserved for memoisation).
 */
export function normalizeFormDataMetricAggregates<T extends Record<string, unknown>>(
  formData: T,
): T {
  const out: any = formData;
  let changed = false;
  if (Array.isArray((formData as any).metrics)) {
    const next = (formData as any).metrics.map((m: unknown) =>
      normalizeMetricAggregate(m as AnyMetric),
    );
    if (next.some((m: unknown, i: number) => m !== (formData as any).metrics[i])) {
      changed = true;
      out.metrics = next;
    }
  }
  if ((formData as any).metric) {
    const next = normalizeMetricAggregate((formData as any).metric as AnyMetric);
    if (next !== (formData as any).metric) {
      changed = true;
      out.metric = next;
    }
  }
  if ((formData as any).metric_2) {
    const next = normalizeMetricAggregate((formData as any).metric_2 as AnyMetric);
    if (next !== (formData as any).metric_2) {
      changed = true;
      out.metric_2 = next;
    }
  }
  if (Array.isArray((formData as any).metrics_b)) {
    const next = (formData as any).metrics_b.map((m: unknown) =>
      normalizeMetricAggregate(m as AnyMetric),
    );
    if (next.some((m: unknown, i: number) => m !== (formData as any).metrics_b[i])) {
      changed = true;
      out.metrics_b = next;
    }
  }
  return changed ? { ...formData, ...out } : formData;
}
