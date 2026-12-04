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
 * OA-08 / FX-003 — boot-time wrapper that forwards every registered
 * plugin's `buildQuery` through `applyAggregationOverride` before
 * calling the plugin's own query builder.
 *
 * Mirrors `applyFacetedTransformPropsGlobally`: wraps the loader
 * registered against each viz_type, so plugin code is untouched and
 * the override is transparent to every family that uses the standard
 * Superset buildQuery registry.
 *
 * Idempotent — a module-level marker flag skips already-wrapped
 * entries so repeated calls (hot reload / preset re-registration)
 * do not nest wrappers.
 */

import { getChartBuildQueryRegistry } from '@superset-ui/core';
import { applyAggregationOverride } from './applyAggregationOverride';

const WRAPPED_MARKER = '__dhis2_bq_agg_wrapped__';

/**
 * Wrap a plugin's buildQuery so the metrics list is rewritten per
 * the author's aggregation override BEFORE the query builder
 * assembles columns / filters.  Diagnostics for saved + adhoc
 * metrics are surfaced via `console.info` once per build so they
 * appear in the browser console but do not throw.
 */
function wrapBuildQuery<T extends (...args: any[]) => any>(fn: T): T {
  return function wrapped(formData: any, ...rest: any[]) {
    const fd = formData && typeof formData === 'object' ? formData : {};
    const metrics = fd.metrics ?? (fd.metric != null ? [fd.metric] : []);
    const { metrics: nextMetrics, diagnostics } = applyAggregationOverride(
      metrics as any,
      fd,
    );
    if (diagnostics.length) {
      // eslint-disable-next-line no-console
      console.info(
        '[dhis2_fx_aggregation_type] cannot override these metrics; ' +
          'left unchanged:',
        diagnostics,
      );
    }
    const nextFormData =
      Array.isArray(fd.metrics)
        ? { ...fd, metrics: nextMetrics }
        : fd.metric != null && nextMetrics.length
        ? { ...fd, metric: nextMetrics[0] }
        : fd;
    return (fn as any)(nextFormData, ...rest);
  } as T;
}

export function applyAggregationOverrideGlobally(): void {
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
    // `getChartBuildQueryRegistry().get(viz_type)` SYNCHRONOUSLY —
    // no await.  If we always return a Promise here, the caller
    // tries to invoke the Promise as a function and throws
    // "buildQuery is not a function".  Preserve the original
    // loader's sync-vs-async shape: only `.then()` when the
    // underlying loader actually returned a Promise.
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

/**
 * Unit-testable variant of the wrapper logic — takes a plain
 * buildQuery function (not a registry entry) and returns a wrapped
 * version.  Used by the OA-08 integration tests.
 */
export function wrapBuildQueryForTesting<T extends (...args: any[]) => any>(
  fn: T,
): T {
  return wrapBuildQuery(fn);
}
