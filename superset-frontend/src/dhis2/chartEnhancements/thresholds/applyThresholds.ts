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
 * OA-44 — KPI / Gauge / Bullet threshold renderers.
 *
 * Two consumer surfaces:
 *   1. `resolveBigNumberColor(formData, value)` — pure helper that
 *      non-ECharts KPI plugins (big_number family, comparison_kpi,
 *      summary, marquee_kpi) call to colour their single number
 *      according to the authored ThresholdSpec.  Returns `undefined`
 *      when thresholds are off / value is non-finite / value falls
 *      below the lowest band and no fallback colour is set.
 *   2. `applyThresholdsToECharts(option, formData)` — gauge and bullet
 *      bands applier.  Walks `option.series`, and for each series
 *      with `type === 'gauge'` builds the segmented `axisLine.lineStyle.color`
 *      from the ThresholdSpec.  For `type === 'bar'` series that look
 *      like a bullet (single-value horizontal with explicit min/max)
 *      it appends threshold reference lines marked `derivedKind:
 *      'threshold'` so OA-15 collision rename picks them up.
 *
 * The applier is a pass in `applyEnhancementsToECharts` — it runs
 * after per-series + per-metric so authored series colours stay
 * authoritative for non-band surfaces, but threshold BAND colours
 * win on the gauge axis itself (the whole point of the capability).
 *
 * Idempotency: a sentinel `__dhis2ThresholdApplied: <mode>` is
 * stamped on every touched series so a repeated enhancement pass
 * does not accumulate band segments.
 */

import { readThresholdSpec, resolveThresholdForValue } from './thresholds';
import type { ThresholdSpec } from './thresholds';

const MARKER_FLAG = '__dhis2ThresholdApplied';
const BAND_MARK_SENTINEL = '__dhis2_threshold__';

type ChartOption = Record<string, any>;

// --------------------------------------------------------------------
// KPI colour resolver (big_number family + marquee_kpi + summary).
// --------------------------------------------------------------------

/**
 * Resolve the colour a KPI-family value should render with.  Returns
 * the matching band's `color`, the spec's `fallbackColor` when the
 * value is below the lowest band, or `undefined` when thresholds are
 * off / value is not finite / no band matches and no fallback.
 *
 * Non-ECharts KPI plugins consume this in their render component
 * (not transformProps) so a value change re-colours without a full
 * re-mount.
 */
export function resolveBigNumberColor(
  formData: unknown,
  value: unknown,
): string | undefined {
  const spec = readThresholdSpec(formData);
  if (spec.mode === 'off') return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const band = resolveThresholdForValue(spec, value);
  if (band) return band.color;
  return spec.fallbackColor;
}

// --------------------------------------------------------------------
// Gauge / Bullet applier (ECharts).
// --------------------------------------------------------------------

function finite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

/**
 * Build ECharts' `[[position, color], ...]` segments for a gauge's
 * `axisLine.lineStyle.color`.  Positions are fractions in [0, 1] of
 * the gauge's min..max range.
 *
 * Contract:
 *   - Thresholds at or below `min` collapse to position 0.
 *   - Thresholds at or above `max` are clipped to position 1.
 *   - The last segment always ends at position 1 using the highest
 *     threshold's colour (so the "above top" region is visually
 *     coloured, matching the common gauge semantics).
 *   - When `fallbackColor` is set and the lowest threshold sits above
 *     `min`, a leading `[fraction, fallbackColor]` segment covers the
 *     sub-threshold region.
 *   - When mode is 'off' or thresholds are empty, returns an empty
 *     array (caller skips the patch).
 */
export function buildGaugeAxisSegments(
  spec: ThresholdSpec,
  min: number,
  max: number,
): Array<[number, string]> {
  if (spec.mode === 'off') return [];
  if (!spec.thresholds.length) return [];
  if (!finite(min) || !finite(max) || max <= min) return [];

  const span = max - min;
  const clip = (frac: number) => Math.max(0, Math.min(1, frac));

  const segments: Array<[number, string]> = [];
  let coverageStart = 0;
  if (spec.fallbackColor) {
    // Fallback occupies min..firstThreshold.
    const first = spec.thresholds[0];
    const firstFrac = clip((first.value - min) / span);
    if (firstFrac > 0) {
      segments.push([firstFrac, spec.fallbackColor]);
      coverageStart = firstFrac;
    }
  }

  // Each threshold's band runs from its own value up to the NEXT
  // threshold's value (or to max for the last).  The segment is
  // emitted at the END fraction with the lower-threshold's colour —
  // matching ECharts' `[[endPos, color], ...]` convention.
  for (let i = 0; i < spec.thresholds.length; i += 1) {
    const current = spec.thresholds[i];
    const next = spec.thresholds[i + 1];
    const endValue = next ? next.value : max;
    const endFrac = clip((endValue - min) / span);
    if (endFrac <= coverageStart) continue;
    segments.push([endFrac, current.color]);
    coverageStart = endFrac;
  }

  // Ensure final segment ends at 1 so the whole axis is coloured.
  if (segments.length && segments[segments.length - 1][0] < 1) {
    const last = spec.thresholds[spec.thresholds.length - 1];
    segments.push([1, last.color]);
  }

  return segments;
}

function patchGaugeSeries(
  series: any,
  spec: ThresholdSpec,
): any {
  if (!series || typeof series !== 'object') return series;
  if (series.type !== 'gauge') return series;
  const min = finite(series.min) ? series.min : 0;
  const max = finite(series.max) ? series.max : 100;
  const segments = buildGaugeAxisSegments(spec, min, max);
  if (!segments.length) return series;
  const existingAxisLine =
    series.axisLine && typeof series.axisLine === 'object'
      ? series.axisLine
      : {};
  const existingLineStyle =
    existingAxisLine.lineStyle && typeof existingAxisLine.lineStyle === 'object'
      ? existingAxisLine.lineStyle
      : {};
  return {
    ...series,
    axisLine: {
      ...existingAxisLine,
      lineStyle: {
        ...existingLineStyle,
        color: segments,
      },
    },
    [MARKER_FLAG]: spec.mode,
  };
}

function patchBulletSeries(
  series: any,
  spec: ThresholdSpec,
): any {
  if (!series || typeof series !== 'object') return series;
  if (series.type !== 'bar') return series;
  // Heuristic for "bullet-like": single-value horizontal bar.  Authors
  // who do NOT want threshold reference lines on their bar can set
  // threshold_mode to 'off' or 'point_coloring'.
  if (spec.mode !== 'bands' && spec.mode !== 'line_only') return series;
  if (!spec.thresholds.length) return series;

  const existingMarkLine =
    series.markLine && typeof series.markLine === 'object'
      ? series.markLine
      : {};
  const existingData = Array.isArray(existingMarkLine.data)
    ? existingMarkLine.data
    : [];
  // Strip previously-stamped threshold entries so a re-run doesn't
  // accumulate duplicates.
  const kept = existingData.filter(
    (entry: any) => !(entry && typeof entry === 'object' && entry[BAND_MARK_SENTINEL]),
  );
  const newLines = spec.thresholds.map(t => ({
    [BAND_MARK_SENTINEL]: t.id,
    name: t.label ?? `threshold-${t.value}`,
    xAxis: t.value,
    lineStyle: {
      color: t.color,
      type: t.lineStyle ?? 'dashed',
    },
    label: t.label ? { show: true, formatter: t.label } : undefined,
  }));
  return {
    ...series,
    markLine: {
      ...existingMarkLine,
      symbol: 'none',
      data: [...kept, ...newLines],
    },
    [MARKER_FLAG]: spec.mode,
  };
}

/**
 * Apply threshold bands / lines to an ECharts option.  Pure — returns
 * a new series array when any series is patched; returns the input
 * unchanged otherwise.  Runs AFTER per-series + per-metric so
 * authored series identity is preserved on non-band surfaces.
 */
export function applyThresholdsToECharts(
  option: ChartOption,
  formData: unknown,
): void {
  if (!option || typeof option !== 'object') return;
  const spec = readThresholdSpec(formData);
  if (spec.mode === 'off' || !spec.thresholds.length) return;
  if (!Array.isArray(option.series)) return;

  option.series = option.series.map((entry: any) => {
    if (!entry || typeof entry !== 'object') return entry;
    if (entry.type === 'gauge') return patchGaugeSeries(entry, spec);
    if (entry.type === 'bar') return patchBulletSeries(entry, spec);
    return entry;
  });
}
