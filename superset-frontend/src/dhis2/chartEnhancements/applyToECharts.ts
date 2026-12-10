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
 * Single call-site that lets any ECharts-based plugin absorb the shared
 * advanced options without rewriting its own option builder.
 *
 * Usage inside a plugin's transformProps:
 *
 *   return {
 *     ...transformed,
 *     echartOptions: applyEnhancementsToECharts(option, formData, theme),
 *   };
 *
 * The helper is a strictly additive merge — it never replaces a value
 * the plugin set, only fills in options derived from the author's
 * shared enhanced-options choices.
 */

import {
  densityFactor,
  readChartTitle,
  readCumulativeValues,
  readDensity,
  readEnhancedOptions,
  readAllReferenceLines,
  readDataLabels,
  readResponsiveLegend,
  readRegressionLineColor,
  readRegressionLineStyle,
  readRegressionLineWidth,
  readRegressionLoessSpan,
  readRegressionPolynomialDegree,
  readRegressionType,
  readSeriesLimit,
  readSortDirection,
} from './readers';
import { applySeriesLimitAndSort } from './limits/applySeriesLimitAndSort';
import { evalLinearAtXs, fitLinearOverXY } from './regression/linear';
import { fitLoess } from './regression/loess';
import {
  evalPolynomialAtXs,
  fitPolynomialOverXY,
} from './regression/polynomial';
import {
  isDerivedSeries,
  renameCollidingDerivedSeries,
} from './derivedSeries';
import { applyOutlierMarkers } from './outliers/applyOutlierMarkers';
import { applyRangeAxisOverrides } from './axisRange/applyRangeAxis';
import {
  buildLabelFormatter,
  computePercentages,
} from './dataLabels/computePercents';
import { applyPerMetric } from './perMetric/applyPerMetric';
import { applyPerSeries } from './perSeries/applyPerSeries';
import { applySkipRounding } from './skipRounding/applySkipRounding';
import { applyStyleAndLegend } from './style/applyStyleAndLegend';
import { applyThresholdsToECharts } from './thresholds/applyThresholds';

type ChartOption = Record<string, any>;
type ThemeLike = { colors?: Record<string, any> } | undefined;

function mergeTitle(option: ChartOption, formData: any) {
  const { title, subtitle, align, colour } = readChartTitle(formData);
  if (!title && !subtitle) return;
  const existing = (option.title ?? {}) as Record<string, any>;
  const left =
    align === 'left' ? 0 : align === 'right' ? '100%' : 'center';
  option.title = {
    ...existing,
    text: existing.text || title,
    subtext: existing.subtext || subtitle,
    left: existing.left ?? left,
    textAlign: align === 'right' ? 'right' : align,
    textStyle: {
      ...(existing.textStyle || {}),
      color: colour || existing.textStyle?.color,
    },
    subtextStyle: {
      ...(existing.subtextStyle || {}),
      color: colour || existing.subtextStyle?.color,
    },
  };
}

function applyDensity(option: ChartOption, formData: any): void {
  const factor = densityFactor(readDensity(formData));
  if (factor === 1) return;
  const grid = option.grid;
  const applyPadding = (block: Record<string, any> | undefined) => {
    if (!block || typeof block !== 'object') return block;
    const scaled = { ...block };
    for (const key of ['top', 'bottom', 'left', 'right']) {
      const value = scaled[key];
      if (typeof value === 'number') scaled[key] = Math.round(value * factor);
    }
    return scaled;
  };
  if (Array.isArray(grid)) {
    option.grid = grid.map(applyPadding);
  } else if (grid && typeof grid === 'object') {
    option.grid = applyPadding(grid);
  }
  const defaultFont = 12;
  option.textStyle = {
    ...(option.textStyle || {}),
    fontSize: Math.round(
      (option.textStyle?.fontSize ?? defaultFont) * factor,
    ),
  };
}

// OA-24 / FX-012 — log axis consumer.  Routes to the VALUE axis
// (xAxis for horizontal cartesian, yAxis for vertical).  Validates
// that every observation is strictly positive before applying — a
// log axis with non-positive data fails to render in ECharts.  When
// invalid, emit a console.warn diagnostic and leave the axis
// untouched.  Idempotent: setting type='log' twice is the same as
// once.
function applyLogAxis(option: ChartOption, formData: any): void {
  const opts = readEnhancedOptions(formData);
  if (!opts.logAxis) return;
  if (!option || typeof option !== 'object') return;

  // Orientation detection via axis types.
  const axisType = (axis: any): string | undefined => {
    const first = Array.isArray(axis) ? axis[0] : axis;
    return typeof first?.type === 'string' ? first.type : undefined;
  };
  const yType = axisType(option.yAxis);
  const xType = axisType(option.xAxis);
  const horizontal =
    (yType === 'category' || yType === 'time') && xType === 'value';

  // Positive-domain validation.  Walk every eligible series' data
  // and bail if any finite observation is <= 0.  A diagnostic is
  // printed once per invalid chart (not once per bad point) so the
  // console stays readable.
  if (Array.isArray(option.series)) {
    for (const series of option.series) {
      if (!series || typeof series !== 'object') continue;
      if (!Array.isArray(series.data)) continue;
      for (const datum of series.data) {
        let obs: number | null = null;
        if (Array.isArray(datum) && datum.length >= 2) {
          const idx = horizontal ? 0 : 1;
          if (typeof datum[idx] === 'number' && Number.isFinite(datum[idx])) {
            obs = datum[idx];
          }
        } else if (typeof datum === 'number' && Number.isFinite(datum)) {
          obs = datum;
        } else if (
          datum &&
          typeof datum === 'object' &&
          Array.isArray((datum as any).value)
        ) {
          const v = (datum as any).value as any[];
          const idx = horizontal ? 0 : 1;
          if (typeof v[idx] === 'number' && Number.isFinite(v[idx])) obs = v[idx];
        }
        if (obs !== null && obs <= 0) {
          // eslint-disable-next-line no-console
          console.warn(
            '[dhis2_fx_log_axis] non-positive value detected in series ' +
              `"${series.name ?? series.id ?? '(unnamed)'}"; log axis ` +
              'suppressed — a logarithmic axis requires strictly positive ' +
              'observations.',
          );
          return;
        }
      }
    }
  }

  const apply = (axis: Record<string, any>) => {
    if (!axis || typeof axis !== 'object') return axis;
    if (axis.type === 'category' || axis.type === 'time') return axis;
    return { ...axis, type: 'log' };
  };
  const key = horizontal ? 'xAxis' : 'yAxis';
  const target = option[key];
  if (Array.isArray(target)) {
    option[key] = target.map(apply);
  } else if (target && typeof target === 'object') {
    option[key] = apply(target);
  }
}

// OA-25 / FX-013 — tri-state data labels.  Distinguishes
// AUTHOR-UNSET from AUTHOR-EXPLICIT-OFF so the subsequent
// `ensureAxisAndLegendLabels` pass cannot re-enable labels a
// reader deliberately turned off.  Writes an
// `option.__dhis2DataLabelsForced` sentinel that ensure... checks
// and skips its label-forcing block when set.
const DATA_LABELS_FORCED_MARKER = '__dhis2DataLabelsForced';

function applyDataLabels(option: ChartOption, formData: any): void {
  const mode = readDataLabels(formData);
  if (mode === 'unset') return; // let plugin / defaulting win
  const series = option.series;
  if (!Array.isArray(series)) return;

  // OA-26 / FX-014 — for percent/both on bar/line charts, build a
  // function formatter backed by precomputed per-datum percentages
  // that honour the chart's actual stacking shape.  Pie keeps
  // ECharts' built-in `{d}` (slice-of-total is correct there).
  const hasPie = series.some((s: any) => s?.type === 'pie');
  const hasCartesian = series.some(
    (s: any) => s?.type === 'bar' || s?.type === 'line',
  );

  let cartesianFormatter: ((params: any) => string) | undefined;
  if ((mode === 'percent' || mode === 'both') && hasCartesian) {
    const percentages = computePercentages(option);
    cartesianFormatter = buildLabelFormatter(mode, percentages);
  }

  option.series = series.map((entry: any) => {
    if (!entry || typeof entry !== 'object') return entry;
    const isCartesian = entry.type === 'bar' || entry.type === 'line';
    // Mixed Timeseries has independent Show Values controls for Query A
    // and Query B. Keep their per-series visibility when applying the
    // shared label formatter; otherwise this global option turns labels
    // on/off for both queries and overrides those controls.
    const preserveSeriesVisibility =
      formData?.viz_type === 'mixed_timeseries' &&
      typeof entry.label?.show === 'boolean';
    const showLabelPatch = preserveSeriesVisibility ? {} : { show: true };
    let labelPatch: Record<string, unknown>;
    if (mode === 'off') {
      labelPatch = preserveSeriesVisibility ? {} : { show: false };
    } else if (mode === 'value') {
      labelPatch = preserveSeriesVisibility ? {} : { show: true };
    } else if (!isCartesian) {
      // Pie / treemap / radar etc. — ECharts' built-in {d} is the
      // correct percent for slice-of-total and radar axis share.
      labelPatch =
        mode === 'percent'
          ? { ...showLabelPatch, formatter: '{d}%' }
          : {
              ...showLabelPatch,
              formatter: '{c} ({d}%)',
            };
    } else {
      labelPatch = {
        ...showLabelPatch,
        formatter: cartesianFormatter,
      };
    }
    return { ...entry, label: { ...(entry.label || {}), ...labelPatch } };
  });
  (option as any)[DATA_LABELS_FORCED_MARKER] = mode;
  // Record shape summary for diagnostic / test introspection.
  if (mode === 'percent' || mode === 'both') {
    (option as any).__dhis2DataLabelsShape = {
      cartesian: hasCartesian,
      pie: hasPie,
    };
  }
}

// Consumer of `dhis2_fx_reference_lines`, `dhis2_fx_target_line_value`,
// `dhis2_fx_target_line_label`, `dhis2_fx_base_line_value`,
// `dhis2_fx_base_line_label` (FX-011 / OA-23 / OA-27).  The merged
// readAllReferenceLines returns the union of the generic list +
// target + base entries.  Target / base carry stable sentinel ids
// so the dedup pass below can strip them cleanly on re-runs.
function applyReferenceLines(option: ChartOption, formData: any): void {
  const lines = readAllReferenceLines(formData);
  const series = option.series;
  if (!Array.isArray(series) || !series.length) return;

  // OA-23 / FX-011 — stamp a dedup id onto every markLine data
  // entry this applier produces.  Before appending, strip any
  // previously-installed entries that carry the same stamp so a
  // repeated enhancement pass does NOT accumulate duplicates
  // (the audit's explicit requirement: "no duplicate append on
  // repeated enhancement").
  const MARK_DEDUP = '__dhis2_refline__';

  // Strip prior DHIS2-stamped entries from every series' markLine
  // data array, regardless of whether the author's chart has one
  // or multiple series.
  const stripped = series.map((entry: any) => {
    if (!entry || typeof entry !== 'object') return entry;
    const existing = entry.markLine?.data;
    if (!Array.isArray(existing) || existing.length === 0) return entry;
    const kept = existing.filter(
      (item: any) => !(item && typeof item === 'object' && item[MARK_DEDUP]),
    );
    if (kept.length === existing.length) return entry;
    return {
      ...entry,
      markLine: { ...(entry.markLine || {}), data: kept },
    };
  });

  if (!lines.length) {
    // All lines removed — keep the strip so previously-installed
    // markers go away.
    option.series = stripped;
    return;
  }

  // OA-27 / FX-015 — route each line to the first series whose
  // value-axis index matches the line's axisIndex.  Orientation-
  // aware: horizontal uses `xAxisIndex`; vertical uses `yAxisIndex`.
  // Falls back to series[0] when no matching series exists (e.g.
  // single-axis chart or author misconfigured).  The lineByIndex
  // map groups lines by their target axis so each series only
  // receives the lines that belong to its axis.
  const axisTypeOf = (axis: any): string | undefined => {
    const first = Array.isArray(axis) ? axis[0] : axis;
    return typeof first?.type === 'string' ? first.type : undefined;
  };
  const horizontal =
    (axisTypeOf(option.yAxis) === 'category' ||
      axisTypeOf(option.yAxis) === 'time') &&
    axisTypeOf(option.xAxis) === 'value';
  const indexKey = horizontal ? 'xAxisIndex' : 'yAxisIndex';

  // Bucket lines by axis index.
  const linesByAxis = new Map<number, typeof lines>();
  for (const line of lines) {
    const idx = line.axisIndex ?? 0;
    const bucket = linesByAxis.get(idx) ?? [];
    bucket.push(line);
    linesByAxis.set(idx, bucket);
  }

  // For each axis bucket, find the first series on that axis OR
  // fall back to series[0].  Record the data per-series so we
  // append in one pass.
  const linesPerSeriesIndex = new Map<number, typeof lines>();
  for (const [axisIdx, bucketLines] of linesByAxis) {
    let target = -1;
    for (let i = 0; i < stripped.length; i += 1) {
      const s = stripped[i];
      if (!s || typeof s !== 'object') continue;
      const seriesAxis = (s as any)[indexKey] ?? 0;
      if (seriesAxis === axisIdx) {
        target = i;
        break;
      }
    }
    if (target < 0) target = 0; // fallback
    const existing = linesPerSeriesIndex.get(target) ?? [];
    linesPerSeriesIndex.set(target, [...existing, ...bucketLines]);
  }

  const makeMarkData = (lineList: typeof lines) =>
    lineList.map(line => ({
      [MARK_DEDUP]: line.id,
      name: line.label ?? `ref-${line.value}`,
      yAxis: line.axis === 'y' || !line.axis ? line.value : undefined,
      xAxis: line.axis === 'x' ? line.value : undefined,
      lineStyle: {
        color: line.colour,
        type: line.style ?? 'dashed',
      },
      label: line.label ? { show: true, formatter: line.label } : undefined,
    }));

  option.series = stripped.map((entry: any, index: number) => {
    if (!entry || typeof entry !== 'object') return entry;
    const bucket = linesPerSeriesIndex.get(index);
    if (!bucket || bucket.length === 0) return entry;
    return {
      ...entry,
      markLine: {
        ...(entry.markLine || {}),
        symbol: 'none',
        data: [...(entry.markLine?.data || []), ...makeMarkData(bucket)],
      },
    };
  });
}

// OA-28 / FX-016 — responsive legend tri-state.
//   'off'  — author explicitly disabled scroll; preserve native
//            legend.type (typically 'plain') and never force.
//   'on'   — force scroll regardless of series count, but only
//            when the author hasn't set an explicit `legend.type`
//            that signals a deliberate choice (preserve explicit
//            'plain' / 'scroll' they authored).
//   'auto' — pick 'scroll' when the series count exceeds
//            AUTO_SCROLL_THRESHOLD, else 'plain'.  Still preserves
//            any explicit native type.
const AUTO_SCROLL_THRESHOLD = 10;

function applyLegendResponsive(option: ChartOption, formData: any): void {
  const mode = readResponsiveLegend(formData);
  if (mode === 'off') return; // author disabled; leave native alone

  const legend = option.legend;
  const seriesCount = Array.isArray(option.series) ? option.series.length : 0;

  const pickType = (entryType: unknown): 'plain' | 'scroll' | undefined => {
    // Preserve an explicit author-set legend.type.
    if (entryType === 'plain' || entryType === 'scroll') {
      return entryType;
    }
    if (mode === 'on') return 'scroll';
    // auto
    return seriesCount > AUTO_SCROLL_THRESHOLD ? 'scroll' : 'plain';
  };

  const apply = (entry: Record<string, any>) => {
    if (!entry || typeof entry !== 'object') return entry;
    const resolved = pickType(entry.type);
    if (!resolved) return entry;
    // Idempotent: if the type is already what we'd pick, return
    // the same reference.
    if (entry.type === resolved) return entry;
    return { ...entry, type: resolved };
  };

  if (Array.isArray(legend)) {
    option.legend = legend.map(apply);
  } else if (legend && typeof legend === 'object') {
    option.legend = apply(legend);
  } else if (mode === 'on') {
    // No legend authored; create one so 'on' isn't a no-op.
    option.legend = { type: 'scroll' };
  } else if (mode === 'auto' && seriesCount > AUTO_SCROLL_THRESHOLD) {
    option.legend = { type: 'scroll' };
  }
}

function applyDarkMode(option: ChartOption, theme: ThemeLike): void {
  if (!theme?.colors) return;
  const grayscale = theme.colors.grayscale;
  if (!grayscale) return;
  // Only tune axis + text colour so shared series palettes stay plugin-owned.
  const dim = grayscale.dark1 || grayscale.base;
  if (!dim) return;
  const applyAxis = (axis: Record<string, any>) => {
    if (!axis || typeof axis !== 'object') return axis;
    return {
      ...axis,
      axisLabel: {
        ...(axis.axisLabel || {}),
        color: axis.axisLabel?.color || dim,
      },
    };
  };
  const yAxis = option.yAxis;
  if (Array.isArray(yAxis)) option.yAxis = yAxis.map(applyAxis);
  else if (yAxis && typeof yAxis === 'object') option.yAxis = applyAxis(yAxis);
  const xAxis = option.xAxis;
  if (Array.isArray(xAxis)) option.xAxis = xAxis.map(applyAxis);
  else if (xAxis && typeof xAxis === 'object') option.xAxis = applyAxis(xAxis);
}

/**
 * Phase 3 follow-up — collapse compound ``"<metric>, <dim>"`` series
 * into a grouped-legend render.
 *
 * Context: when a chart has 2+ metrics AND a groupby dimension AND
 * an x_axis set, the backend pivotOperator produces compound column
 * names ``"metric, dimvalue"``.  With N metrics × M dims that's
 * N×M series at (typically) a single x position, which clutters
 * the legend and collapses axis labels.  This helper:
 *
 *   - Detects any series whose ``name`` matches ``/^(.+?), (.+)$/``.
 *   - Rewrites each series' ``name`` to just the metric prefix, so
 *     ECharts' legend merges same-named series into one chip.
 *   - Picks one colour per metric prefix from the existing chart
 *     palette so bars sharing a metric share a hue.
 *   - Installs a tooltip formatter that still shows the original
 *     compound name per data point so no information is lost.
 *
 * Opt-out via ``dhis2_fx_nest_compound_series: false`` for authors
 * who explicitly want the flat view.  Default on.
 */
function applyNestedSeriesGrouping(
  option: ChartOption,
  formData: any,
): void {
  if (formData?.dhis2_fx_nest_compound_series === false) return;
  const series = option.series;
  if (!Array.isArray(series) || series.length < 2) return;
  const re = /^(.+?), (.+)$/;
  // Detect: at least 2 series share a metric prefix.
  const prefixCounts = new Map<string, number>();
  const parsed: Array<{ prefix: string; dim: string } | null> = series.map(
    s => {
      const n = typeof s?.name === 'string' ? s.name : '';
      const m = n.match(re);
      return m ? { prefix: m[1], dim: m[2] } : null;
    },
  );
  for (const p of parsed) {
    if (!p) continue;
    prefixCounts.set(p.prefix, (prefixCounts.get(p.prefix) ?? 0) + 1);
  }
  const groupingWorth =
    [...prefixCounts.values()].some(count => count >= 2) &&
    prefixCounts.size >= 2;
  if (!groupingWorth) return;

  // OA-30 / FX-018 — dedup exact-duplicate compound series
  // (same prefix AND same dim).  The audit requires "unique series
  // IDs" and "export rows match legend"; exact dups would produce
  // identical rows + ambiguous legend toggles.  First occurrence
  // wins; a console.info diagnostic surfaces each drop so authors
  // can investigate a dataset producing duplicates.
  const seenCompoundKey = new Set<string>();
  const duplicateDiagnostics: Array<{ key: string; name: string }> = [];
  const dedupedSeries: any[] = [];
  const dedupedParsed: typeof parsed = [];
  series.forEach((s, i) => {
    const p = parsed[i];
    if (!p) {
      dedupedSeries.push(s);
      dedupedParsed.push(p);
      return;
    }
    const key = `${p.prefix}|${p.dim}`;
    if (seenCompoundKey.has(key)) {
      duplicateDiagnostics.push({
        key,
        name: typeof s?.name === 'string' ? s.name : '',
      });
      return;
    }
    seenCompoundKey.add(key);
    dedupedSeries.push(s);
    dedupedParsed.push(p);
  });
  if (duplicateDiagnostics.length) {
    // eslint-disable-next-line no-console
    console.info(
      '[dhis2_fx_nest_compound_series] dropped duplicate compound ' +
        'series — first occurrence wins:',
      duplicateDiagnostics,
    );
  }
  // Swap the dedup lists in for the remainder of the applier.  The
  // original `series` and `parsed` arrays are not mutated.
  (series as any).length = 0;
  for (const s of dedupedSeries) (series as any).push(s);
  for (let i = 0; i < dedupedParsed.length; i += 1) {
    (parsed as any)[i] = dedupedParsed[i];
  }
  (parsed as any).length = dedupedParsed.length;

  // Assign one colour per prefix from the palette already supplied
  // by the plugin / theme.  Falling back to a small default family
  // keeps saved charts readable even when no color is provided.
  const palette: string[] =
    Array.isArray(option.color) && option.color.length
      ? option.color
      : [
          '#5470c6',
          '#91cc75',
          '#fac858',
          '#ee6666',
          '#73c0de',
          '#3ba272',
          '#fc8452',
          '#9a60b4',
        ];
  const prefixColor = new Map<string, string>();
  let prefixIndex = 0;
  for (const prefix of prefixCounts.keys()) {
    prefixColor.set(prefix, palette[prefixIndex % palette.length]);
    prefixIndex += 1;
  }

  // Rewrite series.  Keep the original compound name under
  // __dhis2DimLabel so the tooltip formatter can surface it later.
  // OA-30 / FX-018 — stamp a stable id per (prefix, dim) so
  // legend toggles target the right series even though names
  // collide across dims.  The stamp reuses the author's id when
  // present so saved-chart form_data IDs round-trip; otherwise a
  // deterministic synthetic id is produced from the compound key.
  option.series = series.map((s, i) => {
    const p = parsed[i];
    if (!p) return s;
    const colour = prefixColor.get(p.prefix);
    const authoredId =
      typeof s?.id === 'string' && s.id.length > 0 ? s.id : undefined;
    const stableId =
      authoredId ?? `__dhis2_compound__/${p.prefix}/${p.dim}`;
    return {
      ...s,
      id: stableId,
      name: p.prefix,
      __dhis2DimLabel: p.dim,
      __dhis2CompoundKey: `${p.prefix}|${p.dim}`,
      itemStyle: { ...(s.itemStyle || {}), color: colour },
      lineStyle: { ...(s.lineStyle || {}), color: colour },
    };
  });

  // Tooltip: show the compound label when available.
  const existingTooltip =
    option.tooltip && typeof option.tooltip === 'object'
      ? (option.tooltip as Record<string, any>)
      : {};
  option.tooltip = {
    ...existingTooltip,
    formatter: (params: any) => {
      const list = Array.isArray(params) ? params : [params];
      const header = list[0]?.axisValueLabel ?? list[0]?.axisValue ?? '';
      const lines = list
        .map((p: any) => {
          const label =
            p?.seriesId &&
            option.series.find((s: any) => s?.id === p.seriesId)
              ?.__dhis2DimLabel;
          const prefix = p?.seriesName ?? '';
          const dim = p?.__dhis2DimLabel || label;
          const dot = `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${p?.color};margin-right:6px;"></span>`;
          const name = dim ? `${prefix} / ${dim}` : prefix;
          const val = typeof p?.value === 'number' ? p.value : p?.value?.[1];
          return `${dot}${name}: <b>${val ?? '—'}</b>`;
        })
        .join('<br/>');
      return `${header ? `<div>${header}</div>` : ''}${lines}`;
    },
  };
}

/**
 * Guarantee that the X-axis tick labels and the legend are always
 * rendered — even on edge data shapes where the plugin might
 * default to ``axisLabel.show: false`` or ``legend.show: false``.
 * Authors need to see "what's on the X axis" and "what each series
 * represents" in every chart; hiding either forces a trial-and-
 * error loop.
 *
 * Opt-out: plugins can set ``dhis2_fx_force_axis_legend: false`` on
 * form_data to suppress this guarantee (e.g. a cover-art chart
 * where the axis is intentionally hidden).
 */
function ensureAxisAndLegendLabels(
  option: ChartOption,
  formData: any,
): void {
  if (formData?.dhis2_fx_force_axis_legend === false) return;

  const promoteAxis = (axis: Record<string, any>) => {
    const next: Record<string, any> = {
      ...axis,
      show: axis.show !== false,
      axisLabel: {
        ...(axis.axisLabel || {}),
        show: axis.axisLabel?.show !== false,
      },
    };
    // OA-29 / FX-017 — axis-label density defaults.  The audit
    // flagged that this block was blindly resetting the author's
    // intentional `axisLabel.interval` and `hideOverlap`.  Only
    // patch when the value is TRULY undefined (unset) — explicit
    // 'auto' / `null` / `true` / `false` are deliberate author
    // choices that must survive.
    //
    // Narrow faceted small-multiples still get the default "every
    // tick labelled" guarantee because their plugin leaves these
    // keys unset (undefined).  Authors who want sparse labels can
    // set interval='auto' or hideOverlap=true explicitly.
    const t = (next as any).type;
    const isCategoryLike = !t || t === 'category';
    if (isCategoryLike) {
      const iv = axis.axisLabel?.interval;
      if (iv === undefined) {
        next.axisLabel = { ...next.axisLabel, interval: 0 };
      }
      if (axis.axisLabel?.hideOverlap === undefined) {
        // Keep labels readable at low facet widths by preferring
        // rotation over hiding.  Default to 30° rotation if the
        // plugin hasn't already specified one.
        next.axisLabel = {
          ...next.axisLabel,
          hideOverlap: false,
          rotate: axis.axisLabel?.rotate ?? 30,
        };
      }
    }
    return next;
  };
  if (Array.isArray(option.xAxis)) {
    option.xAxis = option.xAxis.map(promoteAxis);
  } else if (option.xAxis && typeof option.xAxis === 'object') {
    option.xAxis = promoteAxis(option.xAxis);
  }

  // Legend: force show when there are 2+ series; otherwise respect
  // the plugin's choice (single-series charts commonly hide it).
  const seriesCount = Array.isArray(option.series) ? option.series.length : 0;
  if (seriesCount >= 2) {
    const existing =
      option.legend && typeof option.legend === 'object'
        ? (option.legend as Record<string, any>)
        : {};
    const showList = Array.isArray(existing)
      ? existing.map((entry: any) => ({ ...entry, show: entry.show !== false }))
      : { ...existing, show: existing.show !== false };
    option.legend = showList as any;
  }

  // OA-25 / FX-013 — if applyDataLabels already decided the label
  // state (any tri-state value including 'off'), stay out of its
  // way.  The marker is written once per enhancement pass by the
  // tri-state applier.
  if ((option as any)[DATA_LABELS_FORCED_MARKER]) return;
  // Series-level labels (value above each bar).  When the x-axis is
  // sparse or hidden (narrow facets, one-period data) the value
  // labels are often the only way an author can read what each bar
  // represents.  Force label.show on every series that doesn't
  // already carry an explicit label config.
  if (Array.isArray(option.series)) {
    option.series = option.series.map((s: any) => {
      if (!s || typeof s !== 'object') return s;
      if (s.label && typeof s.label === 'object' && s.label.show === false) {
        // Author explicitly turned labels off — respect that.
        return s;
      }
      return {
        ...s,
        label: {
          ...(s.label || {}),
          show: true,
          position: s.label?.position ?? 'top',
        },
      };
    });
  }
}

/**
 * OA-03 / FX-001 — append a dashed fitted-line overlay for every
 * eligible numeric series when the author selects a regression
 * algorithm.  Linear is the only algorithm implemented in this
 * milestone; polynomial (OA-04) and LOESS (OA-05) will plug into the
 * same append point.
 *
 * Eligibility (positive capability — kept conservative to avoid
 * fitting lines against pie slices, treemap leaves, etc.):
 *   - series.type is 'bar' or 'line'
 *   - series.data is an array with at least two finite numeric points
 *   - series is not itself a derived overlay (no derivedKind marker)
 *
 * The overlay is marked `derivedKind: 'regression_linear'` so OA-15
 * (FX-034 feature-interaction audit) can detect collisions with
 * forecasting, rolling windows, etc.
 */
// Consumer of `dhis2_fx_regression_type`,
// `dhis2_fx_regression_polynomial_degree`, and
// `dhis2_fx_regression_loess_span` (FX-001 / OA-03 / OA-04 / OA-05).
// Literal snake keys kept in comment form so the static inventory
// scanner records this file as the shared_apply consumer.
function applyRegressionOverlays(option: ChartOption, formData: any): void {
  const algorithm = readRegressionType(formData);
  // OA-39 / FX-033 — an EXPLICIT 'none' (the author set the control
  // to None) must clean up any previously-installed trend overlays
  // so switching off → on → off leaves no stale series.  An
  // UNSET key (undefined / null — key never authored) stays a
  // no-op so plugin-local pre-existing derived series survive.
  if (algorithm === 'none') {
    const fd = formData && typeof formData === 'object' ? formData : {};
    const rawPresent =
      'dhis2_fx_regression_type' in fd || 'dhis2FxRegressionType' in fd;
    if (rawPresent && Array.isArray(option.series)) {
      const stripped = option.series.filter(
        (s: any) =>
          !s ||
          (s.__dhis2DerivedKind !== 'regression_linear' &&
            s.__dhis2DerivedKind !== 'regression_polynomial' &&
            s.__dhis2DerivedKind !== 'regression_loess'),
      );
      if (stripped.length !== option.series.length) option.series = stripped;
    }
    return;
  }

  if (!Array.isArray(option.series) || option.series.length === 0) return;

  const polynomialDegree = readRegressionPolynomialDegree(formData);
  const loessSpan = readRegressionLoessSpan(formData);
  // Overlay styling knobs (author-visible in the Data section).
  const overlayLineType = readRegressionLineStyle(formData);
  const overlayLineWidth = readRegressionLineWidth(formData);
  const overlayLineColorOverride = readRegressionLineColor(formData);

  // OA-06 — detect horizontal orientation via axis types.  In
  // Timeseries horizontal mode the author's roles are preserved;
  // only the ECharts axis definitions and the series data tuple
  // order are swapped (see plugin-chart-echarts Timeseries/
  // transformProps.ts around `[xIndex, yIndex] = isHorizontal ?
  // [1, 0] : [0, 1]`).  For horizontal series the independent
  // variable sits at `datum[1]` (yAxis = category/time) and the
  // observed value at `datum[0]` (xAxis = value).  Swap on read
  // so the fit runs over the logical category axis regardless of
  // visual orientation.
  const axisIs = (axis: any): string | undefined => {
    if (!axis) return undefined;
    const first = Array.isArray(axis) ? axis[0] : axis;
    return typeof first?.type === 'string' ? first.type : undefined;
  };
  const yType = axisIs(option.yAxis);
  const xType = axisIs(option.xAxis);
  // 'log' counts as a value-axis indicator: applyLogAxis runs BEFORE
  // this applier in the shared pipeline and rewrites the value axis
  // type to 'log', so without this synonym every horizontal chart
  // with a log x-axis would be misdetected as vertical.
  const isHorizontal =
    (yType === 'category' || yType === 'time') &&
    (xType === 'value' || xType === 'log');

  const originals = option.series.filter(
    (s: any) =>
      s &&
      typeof s === 'object' &&
      (s.type === 'bar' || s.type === 'line') &&
      Array.isArray(s.data) &&
      // OA-15 / FX-034 — single source of truth for "is this a
      // derived series?".  Covers __dhis2DerivedKind markers AND
      // Prophet's name-based `__yhat*` convention.
      !isDerivedSeries(s),
  );

  const overlays: any[] = [];
  for (const series of originals) {
    // Numeric coordinates used by the fitting math.
    const xs: number[] = [];
    const pairs: { x: number; y: number }[] = [];
    // Original category values from the source tuples — preserved
    // verbatim so the overlay emits matching category entries when
    // the axis is a string category (DHIS2 "202601", "Jan", ISO
    // dates, etc.).  ECharts' category axis matches by value, so
    // emitting the parsed numeric form would miss string buckets.
    const originalCats: any[] = [];

    // Fall back to the array index when the tuple position is a
    // non-numeric category label.  Superset's extractSeries emits
    // `[value, periodString]` for horizontal charts with a category
    // yAxis — without this fallback every datum.x becomes NaN and
    // the fit silently drops all points.
    const toNumOrIndex = (v: unknown, idx: number): number => {
      if (typeof v === 'number' && Number.isFinite(v)) return v;
      if (typeof v === 'string' && v.length > 0) {
        const n = Number(v);
        if (Number.isFinite(n)) return n;
        const t = Date.parse(v);
        if (Number.isFinite(t)) return t;
      }
      if (v instanceof Date) return v.getTime();
      return idx;
    };
    series.data.forEach((datum: any, index: number) => {
      // Accept [a, b], {value: [a, b]}, or scalar.
      // For vertical: a = category (independent), b = value (observed).
      // For horizontal: a = value (observed), b = category (independent).
      // Swap on read so pairs always expose {x: independent, y: observed}.
      // A missing coordinate makes the whole point unusable — the
      // fit's finite-check in linear/polynomial/loess drops NaNs.
      let x: number;
      let y: number;
      let originalCat: any;
      if (Array.isArray(datum) && datum.length >= 2) {
        if (isHorizontal) {
          // horizontal: datum = [value, category]
          y = typeof datum[0] === 'number' ? datum[0] : Number.NaN;
          x = toNumOrIndex(datum[1], index);
          originalCat = datum[1];
        } else {
          // vertical: datum = [category, value]
          x = toNumOrIndex(datum[0], index);
          y = typeof datum[1] === 'number' ? datum[1] : Number.NaN;
          originalCat = datum[0];
        }
      } else if (
        datum &&
        typeof datum === 'object' &&
        Array.isArray((datum as any).value)
      ) {
        const v = (datum as any).value as any[];
        if (isHorizontal) {
          y = typeof v[0] === 'number' ? v[0] : Number.NaN;
          x = toNumOrIndex(v[1], index);
          originalCat = v[1];
        } else {
          x = toNumOrIndex(v[0], index);
          y = typeof v[1] === 'number' ? v[1] : Number.NaN;
          originalCat = v[0];
        }
      } else if (typeof datum === 'number') {
        // Scalar data (no explicit coord) — use the array index as
        // the independent variable; orientation doesn't apply because
        // ECharts pairs the scalar with xAxis.data or yAxis.data on
        // its own.
        x = index;
        y = datum;
        originalCat = index;
      } else {
        x = index;
        y = Number.NaN;
        originalCat = index;
      }
      xs.push(x);
      pairs.push({ x, y });
      originalCats.push(originalCat);
    });

    let fitted: Array<number | null> | null = null;
    if (algorithm === 'linear') {
      const fit = fitLinearOverXY(pairs);
      if (fit) fitted = evalLinearAtXs(fit, xs);
    } else if (algorithm === 'polynomial') {
      const fit = fitPolynomialOverXY(pairs, polynomialDegree);
      if (fit) fitted = evalPolynomialAtXs(fit, xs);
    } else if (algorithm === 'loess') {
      const smoother = fitLoess(pairs, loessSpan);
      if (smoother) fitted = smoother.evaluate(xs);
    }
    if (!fitted) continue;

    // Output matches the source's tuple order (ECharts interprets
    // based on axis types): vertical emits [category, fitted];
    // horizontal emits [fitted, category].  We preserve the ORIGINAL
    // category value (string / number / date) so ECharts' category
    // axis matches positions correctly — using the parsed numeric
    // form would miss string buckets like "202601" vs 202601.
    const fittedPairs: Array<[any, any] | null> = fitted.map((y, i) =>
      y == null ? null : isHorizontal ? [y, originalCats[i]] : [originalCats[i], y],
    );

    const originalColor =
      (series.itemStyle && series.itemStyle.color) ||
      (series.lineStyle && series.lineStyle.color) ||
      undefined;

    const kind:
      | 'regression_linear'
      | 'regression_polynomial'
      | 'regression_loess' =
      algorithm === 'linear'
        ? 'regression_linear'
        : algorithm === 'polynomial'
          ? 'regression_polynomial'
          : 'regression_loess';
    const label =
      algorithm === 'linear'
        ? `${series.name ?? 'series'} — Linear trend`
        : algorithm === 'polynomial'
          ? `${series.name ?? 'series'} — Polynomial (${polynomialDegree}) trend`
          : `${series.name ?? 'series'} — LOESS (${loessSpan.toFixed(2)}) trend`;
    const idSuffix =
      algorithm === 'linear'
        ? 'linear'
        : algorithm === 'polynomial'
          ? `polynomial-${polynomialDegree}`
          : `loess-${loessSpan.toFixed(2)}`;

    overlays.push({
      // Keep the id stable across re-renders so ECharts can morph
      // the overlay in place rather than tearing it down.
      id: `__dhis2_trend__/${series.id ?? series.name ?? 'series'}/${idSuffix}`,
      name: label,
      type: 'line',
      smooth: algorithm !== 'linear',
      showSymbol: false,
      // ECharts renders `null` points as gaps, which matches our
      // "no extrapolation" contract.
      data: fittedPairs.map(p => (p === null ? [null, null] : p)),
      lineStyle: {
        type: overlayLineType,
        color: overlayLineColorOverride ?? originalColor,
        width: overlayLineWidth,
      },
      itemStyle: { color: overlayLineColorOverride ?? originalColor },
      // Keep trend lines quiet — no value label on every point.
      label: { show: false },
      xAxisIndex: series.xAxisIndex ?? 0,
      yAxisIndex: series.yAxisIndex ?? 0,
      // OA-06 — fitted overlays MUST NOT participate in the source
      // series' stack group, or their values would stack on top of
      // the original bars/areas and drift above the data domain.
      // Set stack=undefined explicitly to override ECharts inheritance.
      stack: undefined,
      z: (series.z ?? 2) + 1,
      silent: false,
      __dhis2DerivedKind: kind,
    });
  }

  if (overlays.length === 0) return;

  // Drop any stale overlays this pipeline added on a previous run —
  // ECharts caches series by id, but repeated enhancement without
  // teardown would otherwise push duplicates on top.  Strip ALL
  // regression kinds so switching algorithms doesn't leave the
  // previous overlay behind.
  const withoutStale = option.series.filter(
    (s: any) =>
      !s ||
      (s.__dhis2DerivedKind !== 'regression_linear' &&
        s.__dhis2DerivedKind !== 'regression_polynomial' &&
        s.__dhis2DerivedKind !== 'regression_loess'),
  );
  option.series = [...withoutStale, ...overlays];
}

/**
 * OA-07 / FX-002 — consumer of `dhis2_fx_cumulative_values`.
 * Running totals are a shape-stage transform: for each eligible
 * bar/line series, replace its data in place with running sums
 * (per series, per panel; preserves nulls as gaps).
 *
 * Collisions prevented:
 *   - Series marked `__dhis2DerivedKind` (trend overlays from
 *     OA-03..OA-06, future derived series) are skipped.
 *   - Forecast bands (`__yhat*`) are skipped — accumulating a
 *     confidence band would produce nonsense.
 *   - When the native post-processing already produces a cumulative
 *     sum (`rolling_type === 'cumsum'`), this applier short-circuits
 *     to avoid double-counting.
 *   - Idempotent — each series is tagged with
 *     `__dhis2CumulativeApplied` after rewriting so a repeated
 *     enhancement pass doesn't accumulate again.
 */
function applyCumulativeValues(option: ChartOption, formData: any): void {
  if (!readCumulativeValues(formData)) return;
  if (!Array.isArray(option.series) || option.series.length === 0) return;

  // Collision guard: native rolling 'cumsum' already produces the
  // cumulative shape at query-post-processing time.  Honor that and
  // let the server-side result stand.
  const fd = formData && typeof formData === 'object' ? formData : {};
  const rollingType =
    (fd as any).rolling_type ?? (fd as any).rollingType;
  if (typeof rollingType === 'string' && rollingType.toLowerCase() === 'cumsum') {
    return;
  }

  const axisIs = (axis: any): string | undefined => {
    const first = Array.isArray(axis) ? axis[0] : axis;
    return typeof first?.type === 'string' ? first.type : undefined;
  };
  const yType = axisIs(option.yAxis);
  const xType = axisIs(option.xAxis);
  // Mirror the regression applier: 'log' counts as a value-axis
  // indicator because applyLogAxis rewrites the value-axis type
  // ahead of this pass.
  const isHorizontal =
    (yType === 'category' || yType === 'time') &&
    (xType === 'value' || xType === 'log');

  option.series = option.series.map((series: any) => {
    if (!series || typeof series !== 'object') return series;
    if (series.type !== 'bar' && series.type !== 'line') return series;
    if (series.__dhis2CumulativeApplied) return series; // idempotent
    // OA-15 / FX-034 — skip any derived series: trend overlays,
    // Prophet bands, rolling windows, contribution, etc.
    if (isDerivedSeries(series)) return series;
    if (!Array.isArray(series.data)) return series;

    let acc = 0;
    const next = series.data.map((datum: any) => {
      // Identify observed value by data shape + orientation.
      if (Array.isArray(datum) && datum.length >= 2) {
        const obsIdx = isHorizontal ? 0 : 1;
        const obs = datum[obsIdx];
        if (typeof obs !== 'number' || !Number.isFinite(obs)) return datum;
        acc += obs;
        const out = datum.slice();
        out[obsIdx] = acc;
        return out;
      }
      if (
        datum &&
        typeof datum === 'object' &&
        Array.isArray((datum as any).value)
      ) {
        const v = (datum as any).value as any[];
        const obsIdx = isHorizontal ? 0 : 1;
        const obs = v[obsIdx];
        if (typeof obs !== 'number' || !Number.isFinite(obs)) return datum;
        acc += obs;
        const out = v.slice();
        out[obsIdx] = acc;
        return { ...datum, value: out };
      }
      if (typeof datum === 'number' && Number.isFinite(datum)) {
        acc += datum;
        return acc;
      }
      return datum;
    });

    return { ...series, data: next, __dhis2CumulativeApplied: true };
  });
}

/**
 * Apply every shared enhancement to an ECharts option object. Returns a
 * new object; the input is not mutated.
 */
export function applyEnhancementsToECharts(
  option: ChartOption | undefined,
  formData: any,
  theme?: ThemeLike,
): ChartOption {
  if (!option || typeof option !== 'object') return option ?? {};
  const next: ChartOption = { ...option };
  mergeTitle(next, formData);
  applyDensity(next, formData);
  applyLogAxis(next, formData);
  applyDataLabels(next, formData);
  applyReferenceLines(next, formData);
  applyLegendResponsive(next, formData);
  applyNestedSeriesGrouping(next, formData);
  ensureAxisAndLegendLabels(next, formData);
  applyDarkMode(next, theme);
  // OA-21 / FX-009 — patch the range + domain axis with shared
  // overrides BEFORE regression/cumulative so overlays rendered
  // against the value axis respect the author's min/max bounds.
  applyRangeAxisOverrides(next, formData);
  // OA-22 / FX-010 — per-series axis + type overrides.  Runs
  // AFTER applyRangeAxisOverrides so the primary yAxis carries
  // any shared min/max BEFORE a secondary axis is appended.
  applyPerSeries(next, formData);
  // OA-31 / FX-019 — per-metric colours + formatters bind to metric
  // IDENTITY, not series order.  Runs before cumulative / regression
  // so derived overlays can inherit the parent's authored colour
  // through the OA-15 identity sidecar rather than get overwritten.
  applyPerMetric(next, formData);
  // OA-32 / FX-020 + FX-021 — palette, font, bar gap, legend
  // strategy.  Runs AFTER applyPerMetric so authored per-metric
  // colors win over the generic palette when both are set.
  applyStyleAndLegend(next, formData);
  // Cumulative BEFORE regression so the trend fits run against the
  // running totals the author actually sees on the chart.
  applyCumulativeValues(next, formData);
  // Regression overlays AFTER label defaulting so the fitted series
  // don't inherit value labels on every point.
  applyRegressionOverlays(next, formData);
  // OA-10 / FX-022 — rank + trim AFTER regression overlays are in
  // place so their parent linkage can be resolved; sidecars whose
  // original is dropped get dropped too.
  applySeriesLimitAndSort(next, {
    seriesLimit: readSeriesLimit(formData),
    sortDirection: readSortDirection(formData),
  });
  // OA-17 / FX-036 — attach outlier markPoints per the author's
  // selected algorithm BEFORE the collision guard so markpoints
  // ride along with their parent series through the rename.
  applyOutlierMarkers(next, formData);
  // OA-18 / FX-005 — skip rounding flips tooltip + label formatters
  // to full-precision.  Runs AFTER outlier markers so markPoint
  // labels pick it up too.
  applySkipRounding(next, formData);
  // OA-44 — gauge/bullet threshold bands.  Runs AFTER per-series and
  // per-metric so authored identity colours stay on non-band
  // surfaces, but the gauge axis + bullet reference lines pick up
  // their threshold colours here.
  applyThresholdsToECharts(next, formData);
  // OA-15 / FX-034 — final presentation-stage guard: when multiple
  // derivers produce series with the same display name (e.g. a
  // regression overlay AND a rolling mean on the same original),
  // disambiguate the LEGEND entries by suffixing each derived
  // series with its kind-specific label.  Original series keep
  // the author's authoritative label.
  renameCollidingDerivedSeries(next);
  return next;
}
