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
 * OA-08 / FX-003 — resolve `dhis2_fx_aggregation_type` to a metric-
 * level aggregation override at the query-grain stage.
 *
 * Shared control already exposes `default / sum / avg / count / min /
 * max / stddev / variance`.  This helper rewrites each simple metric
 * in the formData's metrics list to carry the selected aggregation.
 * It does NOT mutate adhoc or saved metrics — those have their own
 * query semantics encoded in the stored metric definition and must
 * be preserved verbatim; a diagnostic is emitted instead so the
 * caller can surface the conflict in the UI.
 *
 * Collisions / preservations:
 *   - `default` passes every metric through unchanged.
 *   - A simple metric that already carries the requested aggregate
 *     is unchanged (idempotent).
 *   - Saved metric references (strings) and adhoc metrics with
 *     `sqlExpression` are left alone with a diagnostic.
 *   - `stddev` / `variance` map to `STDDEV_SAMP` / `VAR_SAMP` —
 *     the SAMPLE-population conventions matching Superset's
 *     backend defaults.  Document this on the control description
 *     so authors never confuse sample vs population.
 */

import {
  ENHANCED_FORM_KEYS,
  type AggregationType,
} from '../types';
import { readAggregationType } from '../readers';

export type QueryFormMetric =
  | string
  | {
      label?: string;
      aggregate?: string;
      column?: { column_name?: string; label?: string } | null;
      sqlExpression?: string;
      // ...other fields we leave alone
    };

export type AggregationDiagnostic = {
  metric: QueryFormMetric;
  reason:
    | 'saved_metric_cannot_override'
    | 'adhoc_sql_cannot_override'
    | 'unknown_aggregate';
  requestedAggregate: string;
  label?: string;
};

/**
 * Canonical mapping from the control value to the uppercase SQL
 * aggregate name expected by Superset's simple-metric serializer.
 */
const AGG_MAP: Record<Exclude<AggregationType, 'default'>, string> = {
  sum: 'SUM',
  avg: 'AVG',
  count: 'COUNT',
  min: 'MIN',
  max: 'MAX',
  // Sample population — matches Superset backend default.
  stddev: 'STDDEV_SAMP',
  variance: 'VAR_SAMP',
};

export type AggregationApplyResult = {
  metrics: QueryFormMetric[];
  diagnostics: AggregationDiagnostic[];
};

function labelFor(metric: QueryFormMetric): string | undefined {
  if (typeof metric === 'string') return metric;
  if (metric && typeof metric === 'object') return (metric as any).label;
  return undefined;
}

/**
 * Apply the `dhis2_fx_aggregation_type` form-data value to each
 * metric.  Pure function: inputs are never mutated.
 */
export function applyAggregationOverride(
  metrics: readonly QueryFormMetric[] | undefined,
  formData: Record<string, unknown> | undefined,
): AggregationApplyResult {
  const fd = formData ?? {};
  const choice = readAggregationType(fd as any);
  if (choice === 'default') {
    return {
      metrics: (metrics ?? []).slice() as QueryFormMetric[],
      diagnostics: [],
    };
  }
  const targetAgg = AGG_MAP[choice];
  if (!targetAgg) {
    return {
      metrics: (metrics ?? []).slice() as QueryFormMetric[],
      diagnostics: [
        {
          metric: '',
          reason: 'unknown_aggregate',
          requestedAggregate: String(choice),
        },
      ],
    };
  }

  const diagnostics: AggregationDiagnostic[] = [];
  const transformed: QueryFormMetric[] = (metrics ?? []).map(metric => {
    // Saved-metric reference — we can't override a server-defined
    // metric without rewriting its SQL.  Leave it alone, surface the
    // conflict.
    if (typeof metric === 'string') {
      diagnostics.push({
        metric,
        reason: 'saved_metric_cannot_override',
        requestedAggregate: targetAgg,
        label: metric,
      });
      return metric;
    }
    if (!metric || typeof metric !== 'object') return metric;

    // Adhoc SQL-expression metric — the aggregation is baked into
    // the SQL the author wrote.  Overriding here would silently
    // produce wrong results.
    if (typeof (metric as any).sqlExpression === 'string') {
      diagnostics.push({
        metric,
        reason: 'adhoc_sql_cannot_override',
        requestedAggregate: targetAgg,
        label: labelFor(metric),
      });
      return metric;
    }

    // Simple metric: {column, aggregate, ...}.  Override the
    // aggregate.  Idempotent: no change if already at target.
    if ((metric as any).aggregate === targetAgg) return metric;
    return { ...(metric as object), aggregate: targetAgg };
  });

  return { metrics: transformed, diagnostics };
}

/**
 * Convenience: read the form key directly for callers that already
 * have formData (e.g. buildQuery wrappers).
 */
export const AGGREGATION_FORM_KEY = ENHANCED_FORM_KEYS.aggregationType;
