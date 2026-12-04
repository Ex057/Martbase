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
 * OA-37 / FX-030 — authoritative style precedence resolver.
 *
 * Audit §3 FX-030: "Native and shared labels, number formats,
 * colors, title, legend, null display and density may conflict;
 * make precedence explicit."
 *
 * The canonical order (highest-priority first):
 *
 *   1. dashboard — dashboard-level override pushed from the
 *      Dashboard editor or an operator policy.  Wins over
 *      everything else.
 *   2. authored  — control-panel value the author set on THIS
 *      chart, e.g. `dhis2_fx_chart_title` or a native key like
 *      `rowTotals`.
 *   3. native    — value the plugin's own transformProps computed
 *      from form_data / data (e.g. a derived percent format).
 *   4. shared    — fallback from the shared enhancement pipeline
 *      (palette defaults, font defaults, baseline densities).
 *
 * Every layer is OPTIONAL.  The resolver returns the first non-
 * `undefined` value walking top-to-bottom.  `null` is treated as
 * "explicit absence" and wins over lower layers (so an author
 * who sets `chartTitle = null` clears the native title).
 * Only `undefined` passes through to the next layer.
 */

export type StyleLayers<T> = {
  dashboard?: T | null;
  authored?: T | null;
  native?: T | null;
  shared?: T | null;
};

export function resolveStyle<T>(layers: StyleLayers<T>): T | null | undefined {
  if (layers.dashboard !== undefined) return layers.dashboard;
  if (layers.authored !== undefined) return layers.authored;
  if (layers.native !== undefined) return layers.native;
  if (layers.shared !== undefined) return layers.shared;
  return undefined;
}

/**
 * Variant that also reports WHICH layer won.  Useful for debugging
 * and for the OA-41 coverage report.
 */
export type ResolvedStyle<T> = {
  value: T | null | undefined;
  source: 'dashboard' | 'authored' | 'native' | 'shared' | 'none';
};

export function resolveStyleWithSource<T>(
  layers: StyleLayers<T>,
): ResolvedStyle<T> {
  if (layers.dashboard !== undefined) {
    return { value: layers.dashboard, source: 'dashboard' };
  }
  if (layers.authored !== undefined) {
    return { value: layers.authored, source: 'authored' };
  }
  if (layers.native !== undefined) {
    return { value: layers.native, source: 'native' };
  }
  if (layers.shared !== undefined) {
    return { value: layers.shared, source: 'shared' };
  }
  return { value: undefined, source: 'none' };
}
