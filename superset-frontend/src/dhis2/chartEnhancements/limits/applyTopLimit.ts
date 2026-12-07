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
 * OA-10 / FX-022 — query-stage top-N limiter.
 *
 * `dhis2_fx_top_limit` caps the total number of ROWS the backend
 * returns.  Unlike series_limit (a visual trim after the data is
 * fetched, applied in the shape stage), top_limit is a SQL LIMIT —
 * it must land in the query.
 *
 * We hook the chart's buildQuery registry at boot and set/override
 * `row_limit` on each produced query when the key is set.  We never
 * overwrite a user-authored `row_limit` that's SMALLER than the
 * requested top_limit — the smaller of the two wins (whichever is
 * more restrictive), to match the audit's "same scope across
 * exports" requirement.
 *
 * Idempotent via WRAPPED_MARKER.
 */

import { getChartBuildQueryRegistry } from '@superset-ui/core';
import { readTopLimit } from '../readers';

const WRAPPED_MARKER = '__dhis2_bq_top_limit_wrapped__';

function applyTopLimitToQuery(
  query: any,
  topLimit: number,
): any {
  if (!query || typeof query !== 'object') return query;
  const existing =
    typeof query.row_limit === 'number' && query.row_limit > 0
      ? query.row_limit
      : undefined;
  const nextLimit = existing !== undefined ? Math.min(existing, topLimit) : topLimit;
  if (nextLimit === existing) return query;
  return { ...query, row_limit: nextLimit };
}

function wrapBuildQuery<T extends (...args: any[]) => any>(fn: T): T {
  return function wrapped(formData: any, ...rest: any[]) {
    const topLimit = readTopLimit(formData as any);
    const result = (fn as any)(formData, ...rest);
    if (!topLimit) return result;
    if (!result || typeof result !== 'object') return result;
    if (Array.isArray((result as any).queries)) {
      return {
        ...result,
        queries: (result as any).queries.map((q: any) =>
          applyTopLimitToQuery(q, topLimit),
        ),
      };
    }
    return applyTopLimitToQuery(result, topLimit);
  } as T;
}

export function applyTopLimitGlobally(): void {
  const registry = getChartBuildQueryRegistry() as any;
  const keys: string[] = (registry.keys?.() ?? []) as string[];
  for (const key of keys) {
    const item = registry.items?.[key];
    if (!item) continue;
    if ((item as any)[WRAPPED_MARKER]) continue;
    const originalLoader: (() => unknown) | undefined =
      typeof item.loader === 'function'
        ? item.loader
        : item.value !== undefined
        ? () => item.value
        : undefined;
    if (!originalLoader) continue;

    const wrapResolved = (resolved: any) => {
      const fn = resolved?.default ?? resolved;
      if (typeof fn !== 'function') return resolved;
      const wrapped = wrapBuildQuery(fn);
      return resolved && 'default' in (resolved as object)
        ? { ...resolved, default: wrapped }
        : wrapped;
    };
    // IMPORTANT: Superset's `buildV1ChartDataPayload` calls
    // `getChartBuildQueryRegistry().get(viz_type)` SYNCHRONOUSLY,
    // so wrapping a sync loader in `Promise.resolve(...).then(...)`
    // turns the registry result into a Promise and breaks the
    // downstream `buildQuery(formData)` call with "buildQuery is
    // not a function".  Preserve sync-vs-async shape.
    const wrappedLoader = () => {
      const result = originalLoader();
      if (result && typeof (result as any).then === 'function') {
        return (result as Promise<any>).then(wrapResolved);
      }
      return wrapResolved(result);
    };
    registry.registerLoader(key, wrappedLoader);
    const nextItem = registry.items?.[key];
    if (nextItem) (nextItem as any)[WRAPPED_MARKER] = true;
  }
}

export function wrapTopLimitBuildQueryForTesting<
  T extends (...args: any[]) => any,
>(fn: T): T {
  return wrapBuildQuery(fn);
}
