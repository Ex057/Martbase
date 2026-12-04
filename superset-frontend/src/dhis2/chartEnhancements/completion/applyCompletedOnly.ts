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
 * OA-09 / FX-004 — buildQuery-stage transform for the shared
 * `dhis2_fx_completed_only` checkbox.
 *
 * When the control is enabled AND the dataset carries an
 * authoritative completion column (see completionMetadata), add a
 * filter `<col> = true` to every query emitted by the plugin's own
 * buildQuery.  When the dataset has no such column, emit a diagnostic
 * and leave the queries unchanged — the checkbox UI is simultaneously
 * disabled with a descriptive message via mapStateToProps, so this is
 * the belt in the belt-and-braces: the filter never silently fires on
 * a dataset that can't support it.
 *
 * Idempotent — the wrapper tags the plugin's loader with a marker
 * flag so hot-reload / re-register does not nest wrappers.
 */

import { getChartBuildQueryRegistry } from '@superset-ui/core';
import { readCompletedOnly } from '../readers';
import {
  type DatasourceLike,
  findCompletionColumn,
} from './completionMetadata';

const WRAPPED_MARKER = '__dhis2_bq_completed_wrapped__';

export type CompletionDiagnostic = {
  reason: 'no_completion_column';
  datasourceId?: string | number;
};

type CompletedOnlyResult = {
  filters: Array<{ col: string; op: string; val: boolean | string | number }>;
  diagnostics: CompletionDiagnostic[];
};

/**
 * Pure helper: given formData (which may contain the completed-only
 * checkbox state) and a datasource descriptor, returns the filter
 * (or empty list) and any diagnostics the caller should surface.
 */
export function applyCompletedOnly(
  formData: Record<string, unknown> | undefined,
  datasource: DatasourceLike | null | undefined,
): CompletedOnlyResult {
  if (!readCompletedOnly(formData as any)) {
    return { filters: [], diagnostics: [] };
  }
  const col = findCompletionColumn(datasource);
  if (!col) {
    return {
      filters: [],
      diagnostics: [
        {
          reason: 'no_completion_column',
          datasourceId: (datasource as any)?.id,
        },
      ],
    };
  }
  return {
    filters: [{ col, op: '==', val: true }],
    diagnostics: [],
  };
}

function wrapBuildQuery<T extends (...args: any[]) => any>(fn: T): T {
  return function wrapped(formData: any, ...rest: any[]) {
    // Datasource for the completion lookup comes from the chart
    // props the caller passes alongside formData.  The Superset
    // buildQuery convention: `buildQuery(formData, baseQueryObject?)`.
    // The datasource is attached to formData via `datasource_id` /
    // `datasource` or is accessible via the global queryContext.
    // The runtime shape is `formData.datasource` with columns array
    // nested under the datasource object in ChartProps; we conserva-
    // tively check multiple locations.
    const fd = formData && typeof formData === 'object' ? formData : {};
    const ds: DatasourceLike | null | undefined =
      (fd as any).datasource ??
      (fd as any).__datasource ??
      // Some buildQuery callers pass ds under a `datasource` key
      // attached to rest[0].baseQueryObject — we leave this un-
      // handled for now since the common path is the formData-
      // attached datasource.
      null;

    const { filters, diagnostics } = applyCompletedOnly(fd, ds);
    if (diagnostics.length) {
      // eslint-disable-next-line no-console
      console.info(
        '[dhis2_fx_completed_only] dataset carries no authoritative ' +
          'completion column — filter suppressed:',
        diagnostics,
      );
    }
    const result = (fn as any)(fd, ...rest);
    if (!filters.length) return result;
    if (!result || typeof result !== 'object') return result;

    // ChartContext style: { queries: [...] } or legacy single-query
    // { columns, metrics, filters, ... }.
    if (Array.isArray((result as any).queries)) {
      return {
        ...result,
        queries: (result as any).queries.map((q: any) =>
          q && typeof q === 'object'
            ? {
                ...q,
                filters: [...(Array.isArray(q.filters) ? q.filters : []), ...filters],
              }
            : q,
        ),
      };
    }
    return {
      ...result,
      filters: [
        ...(Array.isArray((result as any).filters) ? (result as any).filters : []),
        ...filters,
      ],
    };
  } as T;
}

export function applyCompletedOnlyGlobally(): void {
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

export function wrapBuildQueryForTesting<T extends (...args: any[]) => any>(
  fn: T,
): T {
  return wrapBuildQuery(fn);
}
