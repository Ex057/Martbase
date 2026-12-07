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
 * OA-44 + OA-45 — threshold renderers.
 *
 * OA-44 surfaces:
 *   - `resolveBigNumberColor(formData, value)` — non-ECharts KPI
 *     plugins (big_number family, comparison_kpi, summary,
 *     marquee_kpi) colour their single number from the authored
 *     ThresholdSpec.
 *   - Gauge axisLine segmentation via `buildGaugeAxisSegments`.
 *   - Bullet / bar threshold reference lines.
 *
 * OA-45 surfaces (added here):
 *   - Orientation-aware threshold reference lines on every cartesian
 *     series type (bar / line / scatter / custom); the shared
 *     reference-line model is REUSED via the OA-23 markLine pattern
 *     but every entry is stamped `derivedKind: 'threshold'` + the
 *     `__dhis2_threshold__` sentinel so OA-15's collision rename
 *     treats them as derived.
 *   - Per-datum point coloring on scatter / line when `mode ===
 *     'point_coloring'`.
 *   - Per-slice / per-leaf colouring on pie / funnel / treemap /
 *     sunburst when `mode === 'bands' | 'point_coloring'`.
 *   - Heatmap: `visualMap` discrete-pieces override when
 *     `mode === 'bands'` (preserves the plugin's continuous visualMap
 *     under `__dhis2OriginalVisualMap` so a mode flip can restore it).
 *
 * All appliers are idempotent via `__dhis2ThresholdApplied: <mode>`
 * on each touched series / on the option root for chart-level patches
 * (heatmap).  Threshold markLines + visualMap pieces strip-then-
 * append on re-run.
 */

import { readThresholdSpec, resolveThresholdForValue } from './thresholds';
import type { ThresholdSpec } from './thresholds';

const MARKER_FLAG = '__dhis2ThresholdApplied';
const BAND_MARK_SENTINEL = '__dhis2_threshold__';
const VISUAL_MAP_SENTINEL = '__dhis2_threshold_visualmap__';
const DERIVED_KIND = '__dhis2DerivedKind';
const SLICE_CACHE_FLAG = '__dhis2ThresholdOriginalColor';
const VISUAL_MAP_CACHE = '__dhis2OriginalVisualMap';
const GAUGE_AXIS_COLOR_CACHE = '__dhis2OriginalAxisLineColor';

// Form-data keys that count as "threshold-authored" for OA-47's
// explicit-off cleanup contract.  Snake OR camel presence (even with
// a falsy value like 'off' or an empty array) means the author has
// touched the threshold capability and expects lifecycle restore.
const THRESHOLD_AUTHORED_KEYS: readonly string[] = [
  'dhis2_fx_threshold_mode',
  'dhis2FxThresholdMode',
  'dhis2_fx_thresholds',
  'dhis2FxThresholds',
  'dhis2_fx_threshold_direction',
  'dhis2FxThresholdDirection',
  'dhis2_fx_threshold_fallback_color',
  'dhis2FxThresholdFallbackColor',
];

function thresholdsExplicitlyAuthored(formData: unknown): boolean {
  if (!formData || typeof formData !== 'object') return false;
  const fd = formData as Record<string, unknown>;
  return THRESHOLD_AUTHORED_KEYS.some(key => key in fd);
}

type ChartOption = Record<string, any>;

// --------------------------------------------------------------------
// Shared helpers.
// --------------------------------------------------------------------

function finite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

/**
 * Detect cartesian orientation via axis types.  Horizontal =
 * yAxis(category|time) + xAxis(value).  Caller only invokes this
 * when a cartesian series exists.
 */
function isHorizontalCartesian(option: ChartOption): boolean {
  const axisType = (axis: any): string | undefined => {
    const first = Array.isArray(axis) ? axis[0] : axis;
    return typeof first?.type === 'string' ? first.type : undefined;
  };
  const yType = axisType(option.yAxis);
  const xType = axisType(option.xAxis);
  // 'log' counts as a value-axis indicator: applyLogAxis runs BEFORE
  // this applier in the shared pipeline and rewrites the value axis
  // type to 'log'.  Without this synonym every horizontal chart with
  // Log axis enabled is misdetected as vertical, and threshold
  // markLines land on the wrong axis (matching the regression fix).
  return (
    (yType === 'category' || yType === 'time') &&
    (xType === 'value' || xType === 'log')
  );
}

function stripThresholdMarkLineEntries(existing: unknown): any[] {
  if (!Array.isArray(existing)) return [];
  return existing.filter(
    (entry: any) =>
      !(entry && typeof entry === 'object' && entry[BAND_MARK_SENTINEL]),
  );
}

// --------------------------------------------------------------------
// KPI colour resolver (big_number family + marquee_kpi + summary).
// --------------------------------------------------------------------

/**
 * Resolve the colour a KPI-family value should render with.  Returns
 * the matching band's `color`, the spec's `fallbackColor` when the
 * value is below the lowest band, or `undefined` when thresholds are
 * off / value is not finite / no band matches and no fallback.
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
// Gauge applier.
// --------------------------------------------------------------------

/**
 * Build ECharts' `[[position, color], ...]` segments for a gauge's
 * `axisLine.lineStyle.color`.  Positions are fractions in [0, 1] of
 * the gauge's min..max range.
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
    const first = spec.thresholds[0];
    const firstFrac = clip((first.value - min) / span);
    if (firstFrac > 0) {
      segments.push([firstFrac, spec.fallbackColor]);
      coverageStart = firstFrac;
    }
  }

  for (let i = 0; i < spec.thresholds.length; i += 1) {
    const current = spec.thresholds[i];
    const next = spec.thresholds[i + 1];
    const endValue = next ? next.value : max;
    const endFrac = clip((endValue - min) / span);
    if (endFrac <= coverageStart) continue;
    segments.push([endFrac, current.color]);
    coverageStart = endFrac;
  }

  if (segments.length && segments[segments.length - 1][0] < 1) {
    const last = spec.thresholds[spec.thresholds.length - 1];
    segments.push([1, last.color]);
  }

  return segments;
}

function patchGaugeSeries(series: any, spec: ThresholdSpec): any {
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
  // OA-47 — cache the original axisLine.lineStyle.color ONCE on first
  // apply so cleanup can restore it when the author removes all
  // thresholds.  Only cache when the sentinel is not already set
  // (repeated applies MUST NOT overwrite the authored original with
  // our own segments array).
  const cachedOriginal =
    GAUGE_AXIS_COLOR_CACHE in series
      ? (series as any)[GAUGE_AXIS_COLOR_CACHE]
      : existingLineStyle.color;
  return {
    ...series,
    [GAUGE_AXIS_COLOR_CACHE]: cachedOriginal,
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

// --------------------------------------------------------------------
// Cartesian series: bar / line / scatter / custom.
// --------------------------------------------------------------------

function buildThresholdMarkLines(
  spec: ThresholdSpec,
  horizontal: boolean,
): any[] {
  const axisKey = horizontal ? 'xAxis' : 'yAxis';
  return spec.thresholds.map(t => ({
    [BAND_MARK_SENTINEL]: t.id,
    [DERIVED_KIND]: 'threshold',
    name: t.label ?? `threshold-${t.value}`,
    [axisKey]: t.value,
    lineStyle: {
      color: t.color,
      type: t.lineStyle ?? 'dashed',
    },
    label: t.label ? { show: true, formatter: t.label } : undefined,
  }));
}

function recolorCartesianDataPoints(
  series: any,
  spec: ThresholdSpec,
  horizontal: boolean,
): any {
  if (!Array.isArray(series.data)) return series;
  // Index of the observed (value) coordinate in a [a, b] tuple.
  // For vertical bar/line, data is [category, value] → idx 1.
  // For horizontal bar/line, data is [value, category] → idx 0.
  const obsIdx = horizontal ? 0 : 1;
  const nextData = series.data.map((datum: any) => {
    let obs: number | null = null;
    if (Array.isArray(datum) && datum.length >= 2) {
      const v = datum[obsIdx];
      if (typeof v === 'number' && Number.isFinite(v)) obs = v;
    } else if (typeof datum === 'number' && Number.isFinite(datum)) {
      obs = datum;
    } else if (
      datum &&
      typeof datum === 'object' &&
      !Array.isArray(datum) &&
      typeof (datum as any).value === 'number'
    ) {
      obs = (datum as any).value;
    }
    if (obs === null) return datum;
    const band = resolveThresholdForValue(spec, obs);
    const colour = band ? band.color : spec.fallbackColor;
    if (!colour) return datum;
    // Normalize to object form so itemStyle rides with the datum.
    const base =
      datum && typeof datum === 'object' && !Array.isArray(datum)
        ? { ...(datum as any) }
        : { value: datum };
    return {
      ...base,
      itemStyle: { ...(base.itemStyle || {}), color: colour },
    };
  });
  return { ...series, data: nextData };
}

function patchCartesianSeries(
  series: any,
  spec: ThresholdSpec,
  horizontal: boolean,
): any {
  const type = series.type;
  if (type !== 'bar' && type !== 'line' && type !== 'scatter' && type !== 'custom') {
    return series;
  }
  // Skip derived overlays (regression, cumulative, etc.) — they
  // inherit the parent's styling via OA-15.
  if ((series as any)[DERIVED_KIND]) return series;

  let next = series;

  if (spec.mode === 'point_coloring') {
    next = recolorCartesianDataPoints(next, spec, horizontal);
  } else if (spec.mode === 'bands' || spec.mode === 'line_only') {
    const existingMarkLine =
      next.markLine && typeof next.markLine === 'object' ? next.markLine : {};
    const kept = stripThresholdMarkLineEntries(existingMarkLine.data);
    const newLines = buildThresholdMarkLines(spec, horizontal);
    next = {
      ...next,
      markLine: {
        ...existingMarkLine,
        symbol: 'none',
        data: [...kept, ...newLines],
      },
    };
  }

  return { ...next, [MARKER_FLAG]: spec.mode };
}

// --------------------------------------------------------------------
// Pie / Funnel / Treemap / Sunburst slice & leaf colouring.
// --------------------------------------------------------------------

function sliceValue(entry: any): number | null {
  if (entry == null) return null;
  if (typeof entry === 'number' && Number.isFinite(entry)) return entry;
  if (typeof entry === 'object') {
    const v = (entry as any).value;
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return null;
}

function colourSliceData(
  entries: any[] | undefined,
  spec: ThresholdSpec,
): any[] | undefined {
  if (!Array.isArray(entries)) return entries;
  return entries.map(entry => {
    const v = sliceValue(entry);
    if (v === null) return entry;
    const band = resolveThresholdForValue(spec, v);
    const colour = band ? band.color : spec.fallbackColor;
    if (!colour) return entry;
    const base =
      entry && typeof entry === 'object' && !Array.isArray(entry)
        ? { ...(entry as any) }
        : { value: entry };
    return {
      ...base,
      [SLICE_CACHE_FLAG]: base.itemStyle?.color,
      itemStyle: { ...(base.itemStyle || {}), color: colour },
    };
  });
}

function colourTreemapChildren(
  nodes: any[] | undefined,
  spec: ThresholdSpec,
): any[] | undefined {
  if (!Array.isArray(nodes)) return nodes;
  return nodes.map(node => {
    const v = sliceValue(node);
    const band = v !== null ? resolveThresholdForValue(spec, v) : undefined;
    const colour = band ? band.color : v !== null ? spec.fallbackColor : undefined;
    const children = colourTreemapChildren(node?.children, spec);
    const next: any = { ...(node || {}) };
    if (colour) {
      next.itemStyle = { ...(next.itemStyle || {}), color: colour };
    }
    if (children) next.children = children;
    return next;
  });
}

function patchPieLikeSeries(series: any, spec: ThresholdSpec): any {
  const type = series.type;
  if (
    type !== 'pie' &&
    type !== 'funnel' &&
    type !== 'treemap' &&
    type !== 'sunburst'
  ) {
    return series;
  }
  // OA-43 assigned point_coloring as the mode for pie/funnel/
  // treemap/sunburst.  Honour 'bands' + 'point_coloring' identically
  // for these (both mean "colour each slice by its value's band").
  if (spec.mode !== 'bands' && spec.mode !== 'point_coloring') return series;
  if (type === 'treemap' || type === 'sunburst') {
    const nextChildren = colourTreemapChildren(series.data, spec);
    return {
      ...series,
      data: nextChildren,
      [MARKER_FLAG]: spec.mode,
    };
  }
  return {
    ...series,
    data: colourSliceData(series.data, spec),
    [MARKER_FLAG]: spec.mode,
  };
}

// --------------------------------------------------------------------
// Heatmap visualMap override.
// --------------------------------------------------------------------

function buildVisualMapPieces(
  spec: ThresholdSpec,
): Array<{ gte?: number; gt?: number; lt?: number; label?: string; color: string }> {
  const pieces: ReturnType<typeof buildVisualMapPieces> = [];
  // Below-lowest band.
  if (spec.fallbackColor) {
    pieces.push({
      lt: spec.thresholds[0].value,
      color: spec.fallbackColor,
      label: '< ' + spec.thresholds[0].value,
    });
  }
  // Each threshold → piece covering [value, nextValue).
  for (let i = 0; i < spec.thresholds.length; i += 1) {
    const current = spec.thresholds[i];
    const next = spec.thresholds[i + 1];
    const useGt = current.operator === '>';
    const piece: any = useGt
      ? { gt: current.value }
      : { gte: current.value };
    if (next) piece.lt = next.value;
    piece.color = current.color;
    piece.label = current.label ?? '>= ' + current.value;
    pieces.push(piece);
  }
  return pieces;
}

function patchHeatmap(option: ChartOption, spec: ThresholdSpec): void {
  if (!Array.isArray(option.series)) return;
  const hasHeatmap = option.series.some(
    (s: any) => s && typeof s === 'object' && s.type === 'heatmap',
  );
  if (!hasHeatmap) return;
  // Only bands mode overrides the continuous scale.  line_only /
  // point_coloring leave the heatmap's native visualMap alone.
  if (spec.mode !== 'bands') return;

  const pieces = buildVisualMapPieces(spec);
  if (!pieces.length) return;
  // Preserve original visualMap once so mode flips can restore it.
  if (option.visualMap && option[VISUAL_MAP_CACHE] === undefined) {
    option[VISUAL_MAP_CACHE] = option.visualMap;
  }
  option.visualMap = {
    [VISUAL_MAP_SENTINEL]: true,
    type: 'piecewise',
    pieces,
    orient: 'horizontal',
    bottom: 10,
    left: 'center',
  };
}

// --------------------------------------------------------------------
// Map choropleth / bubble (point_coloring for country_map / world_map
// / dhis2_map).  Maps expose their coloured regions via visualMap
// pieces too, but emit them only when the current chart carries
// a `__dhis2Map` sentinel (set by DHIS2 map plugins) or via option
// root heuristic.  We piggy-back on the same visualMap override as
// heatmap when `mode === 'point_coloring'` or `'bands'` AND the
// option's `series[0].type === 'map'` / 'effectScatter'.
// --------------------------------------------------------------------

function patchMapVisualMap(option: ChartOption, spec: ThresholdSpec): void {
  if (!Array.isArray(option.series)) return;
  const hasMap = option.series.some(
    (s: any) =>
      s &&
      typeof s === 'object' &&
      (s.type === 'map' || s.type === 'effectScatter'),
  );
  if (!hasMap) return;
  if (spec.mode !== 'bands' && spec.mode !== 'point_coloring') return;
  const pieces = buildVisualMapPieces(spec);
  if (!pieces.length) return;
  if (option.visualMap && option[VISUAL_MAP_CACHE] === undefined) {
    option[VISUAL_MAP_CACHE] = option.visualMap;
  }
  option.visualMap = {
    [VISUAL_MAP_SENTINEL]: true,
    type: 'piecewise',
    pieces,
    orient: 'horizontal',
    bottom: 10,
    left: 'center',
  };
}

// --------------------------------------------------------------------
// OA-47 — cleanup pass.
//
// Fires when the author has EXPLICITLY authored the threshold
// capability (keys present in form_data) but the effective spec is
// empty / mode=off.  Restores every previously-installed threshold
// artefact:
//   - Strip markLines with __dhis2_threshold__ sentinel.
//   - Restore gauge axisLine.lineStyle.color from cache.
//   - Restore pie/funnel slice colours from __dhis2ThresholdOriginalColor
//     cache (includes a special case for scalar-normalized entries).
//   - Restore option.visualMap from __dhis2OriginalVisualMap cache.
//   - Clear __dhis2ThresholdApplied sentinel.
//
// Cartesian point-coloring data is NOT restored (we never cached
// the raw per-datum tuple — the itemStyle rides with the data entry).
// This follows the OA-39 pattern: when raw-data mutation is the
// point of the applier, dashboard reload re-fetches the raw data
// and a fresh enhancement pass rebuilds the visual without colours.
// --------------------------------------------------------------------

function stripThresholdFromSeries(series: any): any {
  if (!series || typeof series !== 'object') return series;
  let next = series;
  // Strip threshold-stamped markLine entries.
  if (next.markLine && Array.isArray(next.markLine.data)) {
    const kept = stripThresholdMarkLineEntries(next.markLine.data);
    if (kept.length !== next.markLine.data.length) {
      next = {
        ...next,
        markLine: { ...next.markLine, data: kept },
      };
    }
  }
  // Gauge: restore axisLine.lineStyle.color from cache.
  if (next.type === 'gauge' && GAUGE_AXIS_COLOR_CACHE in next) {
    const original = next[GAUGE_AXIS_COLOR_CACHE];
    const nextAxisLine = { ...(next.axisLine || {}) };
    nextAxisLine.lineStyle = {
      ...(nextAxisLine.lineStyle || {}),
      color: original,
    };
    next = { ...next, axisLine: nextAxisLine };
    delete next[GAUGE_AXIS_COLOR_CACHE];
  }
  // Pie / funnel: restore per-slice itemStyle.color from cache.
  if (
    (next.type === 'pie' || next.type === 'funnel') &&
    Array.isArray(next.data)
  ) {
    const restored = next.data.map((entry: any) => {
      if (!entry || typeof entry !== 'object' || !(SLICE_CACHE_FLAG in entry)) {
        return entry;
      }
      const original = entry[SLICE_CACHE_FLAG];
      const copy = { ...entry };
      delete copy[SLICE_CACHE_FLAG];
      if (original === undefined) {
        if (copy.itemStyle) {
          const { color: _dropped, ...rest } = copy.itemStyle;
          copy.itemStyle = Object.keys(rest).length ? rest : undefined;
          if (!copy.itemStyle) delete copy.itemStyle;
        }
      } else {
        copy.itemStyle = { ...(copy.itemStyle || {}), color: original };
      }
      return copy;
    });
    next = { ...next, data: restored };
  }
  // Clear the applied marker.
  if (MARKER_FLAG in next) {
    const { [MARKER_FLAG]: _m, ...rest } = next;
    next = rest;
  }
  return next;
}

function cleanupThresholdsOnECharts(option: ChartOption): void {
  if (!option || typeof option !== 'object') return;
  if (Array.isArray(option.series)) {
    option.series = option.series.map(stripThresholdFromSeries);
  }
  // Restore original visualMap if we cached one.
  if (VISUAL_MAP_CACHE in option) {
    option.visualMap = option[VISUAL_MAP_CACHE];
    delete option[VISUAL_MAP_CACHE];
  } else if (
    option.visualMap &&
    typeof option.visualMap === 'object' &&
    (option.visualMap as any)[VISUAL_MAP_SENTINEL]
  ) {
    // We installed one with no prior visualMap — drop it entirely.
    delete option.visualMap;
  }
}

// --------------------------------------------------------------------
// Top-level applier.
// --------------------------------------------------------------------

export function applyThresholdsToECharts(
  option: ChartOption,
  formData: unknown,
): void {
  if (!option || typeof option !== 'object') return;
  const spec = readThresholdSpec(formData);
  const effectivelyOff = spec.mode === 'off' || !spec.thresholds.length;
  if (effectivelyOff) {
    // OA-47 — remove-all → baseline.  Cleanup only when the author
    // has explicitly authored the threshold capability (keys present
    // in form_data).  An UNSET state stays a no-op so plugins that
    // produce their own axisLine colour / visualMap are not clobbered.
    if (thresholdsExplicitlyAuthored(formData)) {
      cleanupThresholdsOnECharts(option);
    }
    return;
  }
  if (!Array.isArray(option.series)) return;

  const horizontal = isHorizontalCartesian(option);

  option.series = option.series.map((entry: any) => {
    if (!entry || typeof entry !== 'object') return entry;
    switch (entry.type) {
      case 'gauge':
        return patchGaugeSeries(entry, spec);
      case 'bar':
      case 'line':
      case 'scatter':
      case 'custom':
        return patchCartesianSeries(entry, spec, horizontal);
      case 'pie':
      case 'funnel':
      case 'treemap':
      case 'sunburst':
        return patchPieLikeSeries(entry, spec);
      default:
        return entry;
    }
  });

  patchHeatmap(option, spec);
  patchMapVisualMap(option, spec);
}
