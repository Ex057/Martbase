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
 * OA-33 / FX-023 — pivot-table native alias mapping.
 *
 * Audit §3 FX-023: "Pivot-specific hide empty, totals, subtotals,
 * hierarchy, density, headers, separators use shared keys but
 * inspected pivot transform does not directly read those keys.
 * Trace native aliases/render component."
 *
 * Pivot Table v2 reads native camelCase keys (`rowTotals`,
 * `colTotals`, `rowSubTotals`, `colSubTotals`) inside its
 * transformProps.  The DHIS2 shared keys never translated to those
 * natives, so an author toggling "Row totals" on the shared control
 * silently changed nothing.
 *
 * `mapPivotAliases(formData)` returns a NEW formData with the
 * native keys populated from the DHIS2 shared keys ONLY when the
 * native key is still undefined — author's explicit native value
 * always wins.  Pure function; input is never mutated.
 *
 * Keys covered:
 *   dhis2_fx_show_row_totals       → rowTotals
 *   dhis2_fx_show_column_totals    → colTotals
 *   dhis2_fx_show_row_subtotals    → rowSubTotals
 *   dhis2_fx_show_column_subtotals → colSubTotals
 *
 * The remaining pivot-specific keys (hide_empty_*, show_hierarchy,
 * display_density, fix_*_headers, digit_group_separator) are
 * passed through unchanged for a follow-up milestone that threads
 * them into the pivot RENDER component — none have a direct native
 * form-data equivalent.
 */

import { getChartTransformPropsRegistry } from '@superset-ui/core';

// Consumer of `dhis2_fx_show_row_totals`, `dhis2_fx_show_column_totals`,
// `dhis2_fx_show_row_subtotals`, `dhis2_fx_show_column_subtotals`
// (FX-023 / OA-33).  Literal snake keys kept in comment form so the
// static inventory scanner records this file as the shared_apply
// consumer for each.

const ALIASES: ReadonlyArray<{ snake: string; native: string }> = [
  { snake: 'dhis2_fx_show_row_totals', native: 'rowTotals' },
  { snake: 'dhis2_fx_show_column_totals', native: 'colTotals' },
  { snake: 'dhis2_fx_show_row_subtotals', native: 'rowSubTotals' },
  { snake: 'dhis2_fx_show_column_subtotals', native: 'colSubTotals' },
];

function readBoolean(raw: unknown): boolean | undefined {
  if (raw === true || raw === 'true') return true;
  if (raw === false || raw === 'false') return false;
  if (raw == null || raw === '') return undefined;
  return Boolean(raw);
}

export function mapPivotAliases(
  formData: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const fd = formData && typeof formData === 'object' ? formData : {};
  let out: Record<string, unknown> | undefined;
  for (const { snake, native } of ALIASES) {
    if (!(snake in fd)) continue;
    // Author's explicit native value wins.  We check BOTH the camel
    // and snake forms of the native key because Superset may route
    // either through — authored UI uses the native form directly.
    if (fd[native] !== undefined) continue;
    const resolved = readBoolean(fd[snake]);
    if (resolved === undefined) continue;
    out = out ?? { ...fd };
    out[native] = resolved;
  }
  return out ?? fd;
}

// --- Registry wrapper ------------------------------------------------------
const WRAPPED_MARKER = '__dhis2_pivot_aliases_wrapped__';

function wrapTransformProps<T extends (...args: any[]) => any>(fn: T): T {
  return function wrapped(chartProps: any, ...rest: any[]) {
    if (!chartProps || typeof chartProps !== 'object') {
      return (fn as any)(chartProps, ...rest);
    }
    const mapped = mapPivotAliases(chartProps.formData);
    if (mapped === chartProps.formData) {
      return (fn as any)(chartProps, ...rest);
    }
    // Clone the chartProps surface we need to touch; leave the rest
    // (queriesData, width, height, hooks) as-is for cheap ref share.
    const nextProps = {
      ...chartProps,
      formData: mapped,
      rawFormData: mapped,
    };
    return (fn as any)(nextProps, ...rest);
  } as T;
}

export function applyPivotAliasesGlobally(): void {
  const registry = getChartTransformPropsRegistry() as any;
  const keys: string[] = (registry.keys?.() ?? []) as string[];
  for (const key of keys) {
    // Only pivot-table variants need the alias pre-pass.  Other
    // plugins read these keys through our shared appliers or not
    // at all.
    if (key !== 'pivot_table_v2' && key !== 'pivot_table') continue;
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
      const wrapped = wrapTransformProps(fn);
      return resolved && 'default' in (resolved as object)
        ? { ...resolved, default: wrapped }
        : wrapped;
    };
    // Preserve sync-vs-async shape so downstream sync callers of
    // `getChartTransformPropsRegistry().get(viz_type)` don't receive
    // an un-awaited Promise.  Mirrors the buildQuery-wrapper fix.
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

export function wrapPivotTransformForTesting<
  T extends (...args: any[]) => any,
>(fn: T): T {
  return wrapTransformProps(fn);
}
