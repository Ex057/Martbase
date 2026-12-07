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
 * OA-43 — Thresholds data model + schema.
 *
 * This milestone lands the data types + reader + validation.  No
 * rendering work — OA-44..OA-46 wire the ThresholdSpec into KPI /
 * cartesian / table renderers respectively; OA-47 adds the
 * lifecycle guarantees (save/reload/filter/export).
 *
 * Form keys:
 *   dhis2_fx_threshold_mode           — 'off' | 'bands' | 'line_only' | 'point_coloring'
 *   dhis2_fx_threshold_direction      — 'higher_is_better' | 'lower_is_better' | 'neutral'
 *   dhis2_fx_thresholds               — JSON-serialized `Threshold[]`
 *   dhis2_fx_threshold_fallback_color — CSS colour for values below the lowest threshold
 */

export type ThresholdOperator = '>=' | '>' | '=';
export type ThresholdLineStyle = 'solid' | 'dashed' | 'dotted';

export type Threshold = {
  /** Stable id — survives reorder, save/reload. */
  id: string;
  /** Inclusive lower bound of the band this threshold opens. */
  value: number;
  operator: ThresholdOperator;
  label?: string;
  color: string;
  /** Render a horizontal reference line at `value` on Cartesian charts. */
  showLine?: boolean;
  lineStyle?: ThresholdLineStyle;
  /** Marker for OA-15's collision guard. */
  derivedKind: 'threshold';
};

export type ThresholdMode = 'off' | 'bands' | 'line_only' | 'point_coloring';
export type ThresholdDirection =
  | 'higher_is_better'
  | 'lower_is_better'
  | 'neutral';

export type ThresholdSpec = {
  mode: ThresholdMode;
  direction: ThresholdDirection;
  /** Sorted by `value` ascending. */
  thresholds: Threshold[];
  /** Colour applied to values below the lowest threshold (optional). */
  fallbackColor?: string;
};

// --------------------------------------------------------------------
// Form key names (declared here for test / inventory visibility; the
// canonical ENHANCED_FORM_KEYS map lives in ../types.ts).
// --------------------------------------------------------------------

export const THRESHOLD_FORM_KEYS = {
  mode: 'dhis2_fx_threshold_mode',
  direction: 'dhis2_fx_threshold_direction',
  thresholds: 'dhis2_fx_thresholds',
  fallbackColor: 'dhis2_fx_threshold_fallback_color',
} as const;

// --------------------------------------------------------------------
// Validation helpers
// --------------------------------------------------------------------

/**
 * Validate a CSS colour string.  Accepts:
 *   - 3- / 6- / 8-digit hex (#fff / #ffffff / #ffffffff)
 *   - rgb() / rgba() / hsl() / hsla() function form
 *   - named CSS colours (deliberately not validated against a list —
 *     ECharts / the browser will handle; we just filter out obvious
 *     non-strings and empty / whitespace values).
 */
export function isValidColorString(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length === 0) return false;
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return true;
  if (/^(rgb|rgba|hsl|hsla)\s*\(/i.test(trimmed)) return true;
  // Named CSS colour — accept any non-empty alphabetic token.  Caller
  // is responsible for a browser-level check if desired.
  if (/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(trimmed)) return true;
  return false;
}

function finite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

function dualRead<T = unknown>(
  fd: Record<string, unknown>,
  snake: string,
  camel: string,
): T | undefined {
  return (fd[snake] ?? fd[camel]) as T | undefined;
}

function toCamel(snake: string): string {
  return snake.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
}

// --------------------------------------------------------------------
// Parsing
// --------------------------------------------------------------------

/**
 * Parse one raw threshold entry.  Returns the normalized Threshold
 * or `null` when the entry is malformed.
 */
function parseEntry(raw: unknown, fallbackId: string): Threshold | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Record<string, unknown>;
  // Reject empty strings and null explicitly — Number('') === 0,
  // which would otherwise silently fabricate a "threshold at 0" for
  // any row the author added but hasn't typed a value into yet.
  if (e.value === '' || e.value === null || e.value === undefined) return null;
  const value = Number(e.value);
  if (!finite(value)) return null;
  const color = e.color;
  if (!isValidColorString(color)) return null;
  const operator: ThresholdOperator =
    e.operator === '>' || e.operator === '='
      ? (e.operator as ThresholdOperator)
      : '>=';
  const lineStyle: ThresholdLineStyle | undefined =
    e.lineStyle === 'solid' || e.lineStyle === 'dashed' || e.lineStyle === 'dotted'
      ? e.lineStyle
      : undefined;
  return {
    id: typeof e.id === 'string' && e.id.trim().length > 0 ? e.id : fallbackId,
    value,
    operator,
    label:
      typeof e.label === 'string' && e.label.trim().length > 0
        ? e.label
        : undefined,
    color,
    showLine:
      e.showLine === true || e.showLine === 'true'
        ? true
        : e.showLine === false || e.showLine === 'false'
        ? false
        : undefined,
    lineStyle,
    derivedKind: 'threshold',
  };
}

function parseJsonArray(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw !== 'string' || raw.trim() === '') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Read + normalize the full ThresholdSpec from form_data.  Pure
 * function; no side effects.  The canonical contract per spec:
 *
 *   - `mode` defaults to 'off' when the key is absent or unknown.
 *   - `direction` defaults to 'higher_is_better'.
 *   - `thresholds` are parsed, validated, DEDUPED by id (first-occurrence
 *     wins), and sorted ascending by value.
 *   - `fallbackColor` must pass `isValidColorString`; otherwise
 *     dropped.
 *   - Dual-read snake + camel on every key (CE-009 / OA-12 duality).
 */
export function readThresholdSpec(formData: unknown): ThresholdSpec {
  const fd =
    formData && typeof formData === 'object'
      ? (formData as Record<string, unknown>)
      : {};

  const rawMode = dualRead(fd, THRESHOLD_FORM_KEYS.mode, toCamel(THRESHOLD_FORM_KEYS.mode));
  const mode: ThresholdMode =
    rawMode === 'bands' || rawMode === 'line_only' || rawMode === 'point_coloring'
      ? rawMode
      : 'off';

  const rawDirection = dualRead(
    fd,
    THRESHOLD_FORM_KEYS.direction,
    toCamel(THRESHOLD_FORM_KEYS.direction),
  );
  const direction: ThresholdDirection =
    rawDirection === 'lower_is_better' || rawDirection === 'neutral'
      ? rawDirection
      : 'higher_is_better';

  const rawFallback = dualRead(
    fd,
    THRESHOLD_FORM_KEYS.fallbackColor,
    toCamel(THRESHOLD_FORM_KEYS.fallbackColor),
  );
  const fallbackColor = isValidColorString(rawFallback)
    ? (rawFallback as string)
    : undefined;

  const rawList = dualRead(
    fd,
    THRESHOLD_FORM_KEYS.thresholds,
    toCamel(THRESHOLD_FORM_KEYS.thresholds),
  );
  const rawEntries = parseJsonArray(rawList);
  const parsedByIndex = rawEntries.map((e, i) => parseEntry(e, `threshold-${i}`));
  const seenIds = new Set<string>();
  const normalized: Threshold[] = [];
  for (const entry of parsedByIndex) {
    if (!entry) continue;
    if (seenIds.has(entry.id)) continue;
    seenIds.add(entry.id);
    normalized.push(entry);
  }
  normalized.sort((a, b) => a.value - b.value);

  return { mode, direction, thresholds: normalized, fallbackColor };
}

/**
 * Resolve the colour band a given value falls into.  Returns the
 * matching Threshold or `undefined` when the value is below the
 * lowest band (caller uses `spec.fallbackColor` in that case).
 *
 * Operator semantics:
 *   '>=' (default): value falls in the band when value >= threshold.value
 *   '>'           : value falls in the band when value >  threshold.value
 *   '='           : value falls in the band when value === threshold.value
 *
 * With multiple thresholds, the HIGHEST matching band wins
 * (walk ascending sorted list and take the last one whose predicate
 * passes).  '=' is treated as a point match that stops the walk —
 * exact-value bands don't accumulate.
 */
export function resolveThresholdForValue(
  spec: ThresholdSpec,
  value: number,
): Threshold | undefined {
  if (!finite(value)) return undefined;
  let hit: Threshold | undefined;
  for (const t of spec.thresholds) {
    if (t.operator === '=') {
      if (value === t.value) return t;
      continue;
    }
    if (t.operator === '>') {
      if (value > t.value) hit = t;
      continue;
    }
    // '>='
    if (value >= t.value) hit = t;
  }
  return hit;
}
