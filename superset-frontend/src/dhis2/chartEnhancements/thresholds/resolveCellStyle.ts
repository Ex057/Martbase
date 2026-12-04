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
 * OA-46 — table / pivot threshold cell formatting.
 *
 * Table and pivot plugins render via React, not ECharts, so the
 * threshold capability cannot be wired through `applyEnhancementsToECharts`.
 * This module exposes a pure helper the table/pivot render path calls
 * per cell:
 *
 *   resolveCellBackgroundColor(formData, value) → string | undefined
 *
 * Returns the matched band's `color`, the spec's `fallbackColor`
 * when the value is below the lowest band, or `undefined` when
 * thresholds are off / value is non-numeric / no band matches and
 * no fallback.
 *
 * Contract per the OA-46 plan row:
 *   - Threshold colour is BACKGROUND ONLY.  Text format
 *     (`per_metric_formatters`) stays authoritative — this helper
 *     never touches the displayed string.
 *   - Only numeric cells participate.  Non-numeric values
 *     (strings, dates, booleans) always return undefined.
 *   - Honours `spec.direction` — the colour itself is already
 *     authored to reflect the semantic, so this is a passthrough
 *     at the resolver level; callers that need to show a diverging
 *     legend can read `readThresholdSpec(formData).direction`
 *     directly.
 *
 * Convenience wrapper `buildCellStyle(spec, value)` returns a
 * `{ backgroundColor }` object usable in React's `style` prop /
 * ag-grid's `cellStyle` function.
 */

import type { CSSProperties } from 'react';
import { readThresholdSpec, resolveThresholdForValue } from './thresholds';
import type { ThresholdSpec } from './thresholds';

function finiteNumeric(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  // ag-grid/pivot commonly deliver numeric cells as strings in some
  // tabular layouts; coerce only when the string is unambiguously a
  // number (no NaN surprises).
  if (typeof value === 'string' && value.trim().length > 0) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/**
 * Resolve the background colour for a numeric table / pivot cell.
 * Pure — accepts the full form_data (or a pre-resolved spec via
 * `resolveCellBackgroundColorFromSpec`) and returns the colour
 * string, or undefined when the threshold capability is off / the
 * cell isn't numeric / no band matches and no fallback is set.
 */
export function resolveCellBackgroundColor(
  formData: unknown,
  value: unknown,
): string | undefined {
  const spec = readThresholdSpec(formData);
  return resolveCellBackgroundColorFromSpec(spec, value);
}

export function resolveCellBackgroundColorFromSpec(
  spec: ThresholdSpec,
  value: unknown,
): string | undefined {
  if (spec.mode === 'off') return undefined;
  const numeric = finiteNumeric(value);
  if (numeric === null) return undefined;
  const band = resolveThresholdForValue(spec, numeric);
  if (band) return band.color;
  return spec.fallbackColor;
}

/**
 * Build a React style object for a table / pivot cell.  Returns
 * `undefined` when there is no colour to apply so callers can
 * cheaply short-circuit the style merge.  Does NOT set text
 * properties — the authored column formatter owns the cell content.
 */
export function buildCellStyle(
  spec: ThresholdSpec,
  value: unknown,
): CSSProperties | undefined {
  const backgroundColor = resolveCellBackgroundColorFromSpec(spec, value);
  if (!backgroundColor) return undefined;
  return { backgroundColor };
}

/**
 * Convenience for ag-grid `cellStyle` callbacks: call once per cell
 * with the raw value and receive either an `undefined` (no style)
 * or `{ backgroundColor }`.  Reads form_data on every call so the
 * grid stays reactive when the author edits the thresholds control.
 */
export function buildCellStyleFromFormData(
  formData: unknown,
  value: unknown,
): CSSProperties | undefined {
  const spec = readThresholdSpec(formData);
  return buildCellStyle(spec, value);
}
