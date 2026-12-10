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
 * Pure read-side helpers for the shared enhanced options. Call these
 * from any plugin's ``transformProps`` to honour the author's choices
 * without having to copy the form-data keys. Safe defaults mean a
 * plugin that never opts in sees exactly the same behaviour it did
 * before this module landed.
 */

import {
  ENHANCED_FORM_KEYS,
  type Density,
  type EnhancedOptions,
  type InteractionMode,
  type NullDisplay,
  type PerMetricColor,
  type PerMetricFormatter,
  type ReferenceLine,
} from './types';

type FormData = Record<string, unknown> | undefined;

/**
 * Convert a snake_case key to camelCase so dual-read lookups find
 * the same value regardless of whether Superset's chart runtime has
 * already camelized form_data over the component boundary (CE-009 /
 * FX-027).
 */
function toCamel(snake: string): string {
  return snake.replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());
}

/**
 * OA-12 / FX-027 — `fd()` returns a Proxy that dual-reads snake AND
 * camelCase variants of every key access.  Readers written as
 * `fd(formData)[ENHANCED_FORM_KEYS.chartTitle]` thus work whether
 * Superset has camelized form_data over the chart boundary or not;
 * no per-reader change required.
 *
 * Precedence: snake_case first (the authored on-disk shape), then
 * camelCase.  A partial camelize that leaves some keys snake still
 * resolves to the authored value.
 */
function fd(formData: unknown): Record<string, unknown> {
  const base =
    formData && typeof formData === 'object'
      ? (formData as Record<string, unknown>)
      : {};
  return new Proxy(base, {
    get(target, prop) {
      if (typeof prop !== 'string') return (target as any)[prop];
      if (prop in target) return (target as any)[prop];
      // Snake miss → try camelCase.
      if (prop.includes('_')) {
        const camel = toCamel(prop);
        if (camel in target) return (target as any)[camel];
      }
      return undefined;
    },
    has(target, prop) {
      if (typeof prop !== 'string') return prop in target;
      if (prop in target) return true;
      if (prop.includes('_')) {
        const camel = toCamel(prop);
        return camel in target;
      }
      return false;
    },
    ownKeys(target) {
      return Reflect.ownKeys(target);
    },
    getOwnPropertyDescriptor(target, prop) {
      return Object.getOwnPropertyDescriptor(target, prop);
    },
  });
}

export function readChartTitle(formData: FormData): {
  title: string;
  subtitle: string;
  align: 'left' | 'center' | 'right';
  colour: string | undefined;
} {
  const f = fd(formData);
  return {
    title: String(f[ENHANCED_FORM_KEYS.chartTitle] ?? '').trim(),
    subtitle: String(f[ENHANCED_FORM_KEYS.chartSubtitle] ?? '').trim(),
    align: (f[ENHANCED_FORM_KEYS.chartTitleAlign] as any) || 'center',
    colour: f[ENHANCED_FORM_KEYS.chartTitleColor] as string | undefined,
  };
}

export function readNullDisplay(formData: FormData): NullDisplay {
  const value = fd(formData)[ENHANCED_FORM_KEYS.nullDisplay];
  return (value as NullDisplay) || 'dash';
}

/** Render a possibly-null numeric value according to the author's choice. */
export function formatNullable(
  value: number | null | undefined,
  display: NullDisplay,
): string {
  if (value == null || !Number.isFinite(value)) {
    switch (display) {
      case 'zero':
        return '0';
      case 'empty':
        return '';
      case 'na':
        return 'N/A';
      case 'dash':
      default:
        return '—';
    }
  }
  return String(value);
}

export function readDensity(formData: FormData): Density {
  const value = fd(formData)[ENHANCED_FORM_KEYS.density];
  return (value as Density) || 'comfortable';
}

/**
 * Density → font-size / padding scalar. Multiply chart style numbers by
 * the returned factor to get a density-respecting value. Compact ≈ 0.85,
 * comfortable = 1.0, spacious ≈ 1.15.
 */
export function densityFactor(density: Density): number {
  switch (density) {
    case 'compact':
      return 0.85;
    case 'spacious':
      return 1.15;
    case 'comfortable':
    default:
      return 1;
  }
}

/**
 * OA-23 / FX-011 — single reader that merges the legacy target /
 * base line form keys into the unified ReferenceLine[] model.  The
 * audit requires one renderer for all three key families; callers
 * now consume `readAllReferenceLines` so target_line / base_line
 * flow through the same markLine pipeline as the generic reference
 * lines.
 *
 * Target lines default to value axis = y (vertical cartesian) with
 * a dashed style; base lines default to the same axis with a solid
 * style so they can be visually distinguished.  Authors who want
 * other styling use the generic `dhis2_fx_reference_lines` list
 * which already supports full customisation.
 *
 * IDs are stable: `__dhis2_target_line__`, `__dhis2_base_line__`,
 * `__dhis2_refline/<idx>__`.  The applier uses these to dedup
 * previously-installed markLines on repeated enhancement.
 */
export function readAllReferenceLines(formData: FormData): ReferenceLine[] {
  const generic = readReferenceLines(formData);
  const f = fd(formData);
  const out: ReferenceLine[] = [...generic];

  const rawTarget = f[ENHANCED_FORM_KEYS.targetLineValue];
  const targetValue =
    rawTarget == null || rawTarget === ''
      ? Number.NaN
      : Number(rawTarget);
  if (Number.isFinite(targetValue)) {
    const rawLabel = f[ENHANCED_FORM_KEYS.targetLineLabel];
    out.push({
      id: '__dhis2_target_line__',
      value: targetValue,
      label:
        typeof rawLabel === 'string' && rawLabel.trim().length > 0
          ? rawLabel
          : undefined,
      style: 'dashed',
      axis: 'y',
    } as ReferenceLine);
  }

  const rawBase = f[ENHANCED_FORM_KEYS.baseLineValue];
  const baseValue =
    rawBase == null || rawBase === ''
      ? Number.NaN
      : Number(rawBase);
  if (Number.isFinite(baseValue)) {
    const rawLabel = f[ENHANCED_FORM_KEYS.baseLineLabel];
    out.push({
      id: '__dhis2_base_line__',
      value: baseValue,
      label:
        typeof rawLabel === 'string' && rawLabel.trim().length > 0
          ? rawLabel
          : undefined,
      style: 'solid',
      axis: 'y',
    } as ReferenceLine);
  }

  return out;
}

export function readReferenceLines(formData: FormData): ReferenceLine[] {
  const raw = fd(formData)[ENHANCED_FORM_KEYS.referenceLines];
  if (!Array.isArray(raw)) return [];
  return raw
    .map(entry => {
      if (!entry || typeof entry !== 'object') return null;
      const e = entry as Record<string, unknown>;
      const value = Number(e.value);
      if (!Number.isFinite(value)) return null;
      return {
        id:
          typeof e.id === 'string' && e.id
            ? e.id
            : `ref-${value}-${e.label ?? ''}`,
        value,
        label: typeof e.label === 'string' ? e.label : undefined,
        colour: typeof e.colour === 'string' ? e.colour : undefined,
        style:
          e.style === 'solid' || e.style === 'dashed' || e.style === 'dotted'
            ? e.style
            : 'dashed',
        axis: e.axis === 'x' ? 'x' : 'y',
        // OA-27 / FX-015 — accept the authored axisIndex; default 0.
        axisIndex: e.axisIndex === 1 ? 1 : 0,
      } as ReferenceLine;
    })
    .filter((entry): entry is ReferenceLine => entry !== null);
}

export function readPerMetricFormatters(
  formData: FormData,
): PerMetricFormatter[] {
  const raw = fd(formData)[ENHANCED_FORM_KEYS.perMetricFormatters];
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (entry): entry is PerMetricFormatter =>
        !!entry &&
        typeof entry === 'object' &&
        typeof (entry as any).metricKey === 'string',
    )
    .map(entry => ({ ...entry }));
}

/** Return the formatter overrides for a specific metric key. */
export function perMetricFormatter(
  formData: FormData,
  metricKey: string,
): PerMetricFormatter | undefined {
  return readPerMetricFormatters(formData).find(
    entry => entry.metricKey === metricKey,
  );
}

export function readPerMetricColors(formData: FormData): PerMetricColor[] {
  const raw = fd(formData)[ENHANCED_FORM_KEYS.perMetricColors];
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (entry): entry is PerMetricColor =>
        !!entry &&
        typeof entry === 'object' &&
        typeof (entry as any).metricKey === 'string' &&
        (entry as any).metricKey.length > 0 &&
        typeof (entry as any).colour === 'string' &&
        (entry as any).colour.length > 0,
    )
    .map(entry => ({ ...entry }));
}

export function perMetricColor(
  formData: FormData,
  metricKey: string,
): string | undefined {
  return readPerMetricColors(formData).find(
    entry => entry.metricKey === metricKey,
  )?.colour;
}

export function readEnabledInteractions(formData: FormData): InteractionMode[] {
  const raw = fd(formData)[ENHANCED_FORM_KEYS.enabledInteractions];
  if (!Array.isArray(raw)) return ['tooltip', 'cross_filter'];
  const allowed: InteractionMode[] = [
    'tooltip',
    'click',
    'cross_filter',
    'drill',
  ];
  return raw.filter((m): m is InteractionMode =>
    allowed.includes(m as InteractionMode),
  );
}

export function readEnabledExports(formData: FormData): string[] {
  const raw = fd(formData)[ENHANCED_FORM_KEYS.enabledExports];
  if (!Array.isArray(raw)) return ['csv', 'png'];
  return raw.filter(
    (v): v is string => typeof v === 'string' && v.length > 0,
  );
}

export function readEnhancedOptions(formData: FormData): EnhancedOptions {
  const f = fd(formData);
  const title = readChartTitle(formData);
  return {
    chartTitle: title.title || undefined,
    chartSubtitle: title.subtitle || undefined,
    chartTitleAlign: title.align,
    chartTitleColor: title.colour,
    nullDisplay: readNullDisplay(formData),
    density: readDensity(formData),
    referenceLines: readReferenceLines(formData),
    perMetricFormatters: readPerMetricFormatters(formData),
    perMetricColors: readPerMetricColors(formData),
    enabledInteractions: readEnabledInteractions(formData),
    enabledExports: readEnabledExports(formData) as any,
    responsiveLegend:
      f[ENHANCED_FORM_KEYS.responsiveLegend] == null
        ? true
        : Boolean(f[ENHANCED_FORM_KEYS.responsiveLegend]),
    dataLabels:
      (f[ENHANCED_FORM_KEYS.dataLabels] as any) || 'none',
    logAxis: Boolean(f[ENHANCED_FORM_KEYS.logAxis]),
    sortDirection:
      (f[ENHANCED_FORM_KEYS.sortDirection] as any) || 'descending',
    seriesLimit:
      typeof f[ENHANCED_FORM_KEYS.seriesLimit] === 'number'
        ? (f[ENHANCED_FORM_KEYS.seriesLimit] as number)
        : undefined,
    regressionType: readRegressionType(formData),
  };
}

/**
 * OA-03 / FX-001 — resolve `dhis2_fx_regression_type` to a canonical
 * enum.  Undeclared / explicit null / 'none' all collapse to 'none';
 * anything else outside the enum is treated as 'none' so a stale
 * saved value never silently selects the wrong algorithm.
 */
export function readRegressionType(
  formData: FormData,
): 'none' | 'linear' | 'polynomial' | 'loess' {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.regressionType];
  if (raw === 'linear' || raw === 'polynomial' || raw === 'loess') return raw;
  return 'none';
}

/**
 * OA-04 — resolve `dhis2_fx_regression_polynomial_degree` to an
 * integer in `[2, MAX_POLYNOMIAL_DEGREE]`.  Defaults to 2 (quadratic);
 * out-of-range / non-integer values collapse to 2.
 */
export const MAX_POLYNOMIAL_DEGREE = 4;
export function readRegressionPolynomialDegree(formData: FormData): number {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.regressionPolynomialDegree];
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return 2;
  if (raw < 2 || raw > MAX_POLYNOMIAL_DEGREE) return 2;
  return raw;
}

/**
 * OA-05 — resolve `dhis2_fx_regression_loess_span` to a finite number
 * in `[0.1, 1.0]`.  Defaults to 0.5; out-of-range / non-finite values
 * collapse to the default.
 */
export function readRegressionLoessSpan(formData: FormData): number {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.regressionLoessSpan];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0.5;
  if (raw < 0.1 || raw > 1.0) return 0.5;
  return raw;
}

/**
 * Trendline overlay styling — line shape, thickness, and colour
 * override.  Defaults preserve the previous hard-coded appearance
 * (dashed, 1.5px, inherit parent colour).
 */
export function readRegressionLineStyle(
  formData: FormData,
): 'solid' | 'dashed' | 'dotted' {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.regressionLineStyle];
  if (raw === 'solid' || raw === 'dotted') return raw;
  return 'dashed';
}

export function readRegressionLineWidth(formData: FormData): number {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.regressionLineWidth];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1.5;
  if (raw <= 0 || raw > 10) return 1.5;
  return raw;
}

export function readRegressionLineColor(
  formData: FormData,
): string | undefined {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.regressionLineColor];
  return typeof raw === 'string' && raw.length > 0 ? raw : undefined;
}

/**
 * OA-08 / FX-003 — resolve `dhis2_fx_aggregation_type` to a canonical
 * enum.  'default' means pass through; the others map to uppercase
 * SQL aggregates in applyAggregationOverride.
 */
export function readAggregationType(
  formData: FormData,
):
  | 'default'
  | 'sum'
  | 'avg'
  | 'count'
  | 'min'
  | 'max'
  | 'stddev'
  | 'variance' {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.aggregationType];
  if (
    raw === 'sum' ||
    raw === 'avg' ||
    raw === 'count' ||
    raw === 'min' ||
    raw === 'max' ||
    raw === 'stddev' ||
    raw === 'variance'
  ) {
    return raw;
  }
  return 'default';
}

/**
 * OA-10 / FX-022 — resolve `dhis2_fx_top_limit` to a positive integer
 * or `undefined`.  Zero and non-finite values collapse to undefined
 * (no top-N applied).
 */
export function readTopLimit(formData: FormData): number | undefined {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.topLimit];
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return undefined;
  }
  return Math.floor(raw);
}

/**
 * OA-10 / FX-022 — resolve `dhis2_fx_series_limit` to a positive
 * integer or `undefined`.  Used by the shape-stage limiter to cap
 * the number of series shown after ranking.
 */
export function readSeriesLimit(formData: FormData): number | undefined {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.seriesLimit];
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return undefined;
  }
  return Math.floor(raw);
}

/**
 * OA-10 / FX-022 — resolve `dhis2_fx_sort_direction` to a canonical
 * enum.  'manual' (the control default) means "preserve the order
 * the upstream pipeline produced" — the applier is a no-op in that
 * case; 'ascending' / 'descending' rank series by their total value.
 */
export function readSortDirection(
  formData: FormData,
): 'ascending' | 'descending' | 'manual' {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.sortDirection];
  if (raw === 'ascending' || raw === 'descending') return raw;
  return 'manual';
}

/**
 * OA-22 / FX-010 — per-series axis-assignment reader.  Control is a
 * JSON TextArea storing `[{ metricKey: string, axis: 'primary' |
 * 'secondary' }]`.  Returns a parsed array; invalid / empty JSON
 * collapses to `[]` so callers never have to try/catch.
 */
export type PerSeriesAxisEntry = {
  metricKey: string;
  axis: 'primary' | 'secondary';
};

export function readPerSeriesAxis(formData: FormData): PerSeriesAxisEntry[] {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.perSeriesAxis];
  const parsed = parseJsonArray(raw);
  return parsed
    .map((entry): PerSeriesAxisEntry | null => {
      if (!entry || typeof entry !== 'object') return null;
      const metricKey = (entry as any).metricKey;
      const axis = (entry as any).axis;
      if (typeof metricKey !== 'string' || metricKey === '') return null;
      if (axis !== 'primary' && axis !== 'secondary') return null;
      return { metricKey, axis };
    })
    .filter((e): e is PerSeriesAxisEntry => e !== null);
}

/**
 * OA-22 / FX-010 — per-series type-override reader.  JSON array of
 * `{ metricKey, type: 'bar' | 'line' | 'area' }`.  Type is validated
 * at read time — stale saved form_data with legacy values collapses
 * harmlessly.
 */
export type PerSeriesTypeEntry = {
  metricKey: string;
  type: 'bar' | 'line' | 'area';
};

export function readPerSeriesType(formData: FormData): PerSeriesTypeEntry[] {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.perSeriesType];
  const parsed = parseJsonArray(raw);
  return parsed
    .map((entry): PerSeriesTypeEntry | null => {
      if (!entry || typeof entry !== 'object') return null;
      const metricKey = (entry as any).metricKey;
      const type = (entry as any).type;
      if (typeof metricKey !== 'string' || metricKey === '') return null;
      if (type !== 'bar' && type !== 'line' && type !== 'area') return null;
      return { metricKey, type };
    })
    .filter((e): e is PerSeriesTypeEntry => e !== null);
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
 * OA-28 / FX-016 — resolve `dhis2_fx_responsive_legend` to a
 * canonical tri-state: 'off' | 'on' | 'auto'.  Unset / undeclared
 * defaults to 'auto' so saved charts (which previously treated the
 * key as "scroll when long") keep the expected behaviour.  Legacy
 * boolean values are mapped: true → 'on', false → 'off'.  Unknown
 * strings collapse to 'auto'.
 */
export type ResponsiveLegendMode = 'off' | 'on' | 'auto';

export function readResponsiveLegend(
  formData: FormData,
): ResponsiveLegendMode {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.responsiveLegend];
  if (raw === false || raw === 'false' || raw === 'off') return 'off';
  if (raw === true || raw === 'true' || raw === 'on') return 'on';
  if (raw === 'auto' || raw == null || raw === '') return 'auto';
  return 'auto';
}

/**
 * OA-25 / FX-013 — resolve `dhis2_fx_data_labels` to a canonical
 * tri-state (really a five-state).  Distinguishes AUTHOR-UNSET
 * from AUTHOR-EXPLICIT-OFF so later defaulting cannot re-enable
 * labels a reader deliberately turned off.
 *
 *   'unset'   — key absent; applier is a no-op (plugin / default
 *               behaviour wins)
 *   'off'     — author explicitly disabled labels
 *   'value'   — show numeric value
 *   'percent' — show percentage of total
 *   'both'    — value + percent
 *
 * Legacy saved charts carry either 'none' | 'values' | 'percentages'
 * | 'both'; those are mapped to the canonical set.  Unknown strings
 * collapse to 'unset' so stale form_data never silently activates
 * a surprising mode.
 */
export type DataLabelsMode = 'unset' | 'off' | 'value' | 'percent' | 'both';

export function readDataLabels(formData: FormData): DataLabelsMode {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.dataLabels];
  if (raw == null || raw === '') return 'unset';
  if (raw === 'none' || raw === 'off') return 'off';
  if (raw === 'value' || raw === 'values') return 'value';
  if (raw === 'percent' || raw === 'percentages') return 'percent';
  if (raw === 'both') return 'both';
  return 'unset';
}

/**
 * OA-21 / FX-009 — resolve the range-axis + domain-axis range
 * overrides.  Each field is OPTIONAL — the applier treats
 * `undefined` as "use the native authored value, if any".  `null`
 * and empty string also collapse to `undefined` so an explicit
 * blank doesn't clobber a native min/max.
 */
export type RangeAxisOverrides = {
  min?: number;
  max?: number;
  secondaryMin?: number;
  secondaryMax?: number;
  steps?: number;
  decimals?: number;
  title?: string;
  titleMode?: 'auto' | 'custom' | 'hidden';
  secondaryEnabled?: boolean;
  domainTitle?: string;
};

function finiteNumber(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  return raw;
}

function positiveInteger(raw: unknown): number | undefined {
  const n = finiteNumber(raw);
  if (n === undefined || !Number.isInteger(n) || n <= 0) return undefined;
  return n;
}

function nonEmptyString(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const t = raw.trim();
  return t.length === 0 ? undefined : t;
}

export function readRangeAxisOverrides(
  formData: FormData,
): RangeAxisOverrides {
  const f = fd(formData);
  const titleMode = f[ENHANCED_FORM_KEYS.rangeAxisTitleMode];
  const resolvedTitleMode: RangeAxisOverrides['titleMode'] =
    titleMode === 'auto' || titleMode === 'custom' || titleMode === 'hidden'
      ? titleMode
      : undefined;
  return {
    min: finiteNumber(f[ENHANCED_FORM_KEYS.rangeAxisMin]),
    max: finiteNumber(f[ENHANCED_FORM_KEYS.rangeAxisMax]),
    secondaryMin: finiteNumber(
      f[ENHANCED_FORM_KEYS.rangeAxisSecondaryMin],
    ),
    secondaryMax: finiteNumber(
      f[ENHANCED_FORM_KEYS.rangeAxisSecondaryMax],
    ),
    steps: positiveInteger(f[ENHANCED_FORM_KEYS.rangeAxisSteps]),
    decimals: positiveInteger(f[ENHANCED_FORM_KEYS.rangeAxisDecimals]),
    title: nonEmptyString(f[ENHANCED_FORM_KEYS.rangeAxisTitle]),
    titleMode: resolvedTitleMode,
    secondaryEnabled: (() => {
      const raw = f[ENHANCED_FORM_KEYS.rangeAxisSecondary];
      if (raw === true || raw === 'true' || raw === 1) return true;
      if (raw === false || raw === 'false' || raw === 0 || raw == null) {
        return undefined;
      }
      return Boolean(raw);
    })(),
    domainTitle: nonEmptyString(f[ENHANCED_FORM_KEYS.domainAxisTitle]),
  };
}

/**
 * OA-18 / FX-005 — resolve `dhis2_fx_skip_rounding` to a boolean.
 * Audit §3 FX-005: "Skip rounding not read by shared reader; use
 * correct display precision policy, not query value mutation."  The
 * flag flips tooltip / label / export formatters from
 * compact-rounded to full-precision; it never touches the underlying
 * datum.
 */
export function readSkipRounding(formData: FormData): boolean {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.skipRounding];
  if (raw === false || raw === 'false' || raw === 0 || raw == null) return false;
  return Boolean(raw);
}

/**
 * OA-17 / FX-036 — resolve `dhis2_fx_outlier_analysis` to a
 * canonical algorithm string.  Unknown values fail CLOSED (→ 'none')
 * so stale saved form_data never silently activates the wrong
 * detector.
 */
export function readOutlierAlgorithm(
  formData: FormData,
): 'none' | 'iqr' | 'zscore' | 'mad' {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.outlierAnalysis];
  if (raw === 'iqr' || raw === 'zscore' || raw === 'mad' || raw === 'none') {
    return raw;
  }
  return 'none';
}

/**
 * OA-17 / FX-036 — resolve `dhis2_fx_outlier_threshold` to a finite
 * positive number.  Pass `undefined` so the detectors use their
 * algorithm-specific default (IQR=1.5, Z-score=3, MAD=3.5).  Audit
 * §3 FX-036 explicitly warned against the universal 1.5 default
 * that made sense only for IQR.
 */
export function readOutlierThreshold(
  formData: FormData,
): number | undefined {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.outlierThreshold];
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return undefined;
  }
  return raw;
}

/**
 * OA-09 / FX-004 — resolve `dhis2_fx_completed_only` to a boolean.
 * Only truthy values that are not the explicit "off" sentinels
 * (`false`, `'false'`, `0`, `null`, `undefined`) count as enabled.
 * The query wrapper separately verifies the dataset actually carries
 * a completion column before emitting a filter — the checkbox alone
 * never produces a filter against a dataset that lacks completion
 * metadata.
 */
export function readCompletedOnly(formData: FormData): boolean {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.completedOnly];
  if (raw === false || raw === 'false' || raw === 0 || raw == null) return false;
  return Boolean(raw);
}

/**
 * OA-07 / FX-002 — resolve `dhis2_fx_cumulative_values` to a boolean.
 * Running totals are a shape-stage transform: each eligible numeric
 * series' data is rewritten in-place to its running sum.  Default
 * false; any truthy value except explicit `false` / `'false'` /
 * `0` turns it on.
 */
export function readCumulativeValues(formData: FormData): boolean {
  const f = fd(formData);
  const raw = f[ENHANCED_FORM_KEYS.cumulativeValues];
  if (raw === false || raw === 'false' || raw === 0 || raw == null) return false;
  return Boolean(raw);
}
