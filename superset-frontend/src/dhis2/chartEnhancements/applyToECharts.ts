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
  readDensity,
  readEnhancedOptions,
  readReferenceLines,
} from './readers';

type ChartOption = Record<string, any>;
type ThemeLike = { colors?: Record<string, any> } | undefined;

function mergeTitle(option: ChartOption, formData: unknown) {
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

function applyDensity(option: ChartOption, formData: unknown): void {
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

function applyLogAxis(option: ChartOption, formData: unknown): void {
  const opts = readEnhancedOptions(formData);
  if (!opts.logAxis) return;
  const yAxis = option.yAxis;
  const apply = (axis: Record<string, any>) => {
    if (!axis || typeof axis !== 'object') return axis;
    return { ...axis, type: axis.type === 'category' ? axis.type : 'log' };
  };
  if (Array.isArray(yAxis)) {
    option.yAxis = yAxis.map(apply);
  } else if (yAxis && typeof yAxis === 'object') {
    option.yAxis = apply(yAxis);
  }
}

function applyDataLabels(option: ChartOption, formData: unknown): void {
  const opts = readEnhancedOptions(formData);
  if (!opts.dataLabels || opts.dataLabels === 'none') return;
  const series = option.series;
  if (!Array.isArray(series)) return;
  const label =
    opts.dataLabels === 'percentages'
      ? { show: true, formatter: '{d}%' }
      : opts.dataLabels === 'both'
        ? { show: true, formatter: '{c} ({d}%)' }
        : { show: true };
  option.series = series.map((entry: any) =>
    entry && typeof entry === 'object'
      ? { ...entry, label: { ...(entry.label || {}), ...label } }
      : entry,
  );
}

function applyReferenceLines(option: ChartOption, formData: unknown): void {
  const lines = readReferenceLines(formData);
  if (!lines.length) return;
  const markLineData = lines.map(line => ({
    name: line.label ?? `ref-${line.value}`,
    yAxis: line.axis === 'y' || !line.axis ? line.value : undefined,
    xAxis: line.axis === 'x' ? line.value : undefined,
    lineStyle: {
      color: line.colour,
      type: line.style ?? 'dashed',
    },
    label: line.label ? { show: true, formatter: line.label } : undefined,
  }));

  const series = option.series;
  if (!Array.isArray(series) || !series.length) return;
  option.series = series.map((entry: any, index: number) => {
    if (!entry || typeof entry !== 'object') return entry;
    // Attach to the first series only; ECharts renders the markLine once.
    if (index !== 0) return entry;
    return {
      ...entry,
      markLine: {
        ...(entry.markLine || {}),
        symbol: 'none',
        data: [...(entry.markLine?.data || []), ...markLineData],
      },
    };
  });
}

function applyLegendResponsive(option: ChartOption, formData: unknown): void {
  const opts = readEnhancedOptions(formData);
  if (!opts.responsiveLegend) return;
  const legend = option.legend;
  const apply = (entry: Record<string, any>) => ({
    ...entry,
    type: entry.type ?? 'scroll',
  });
  if (Array.isArray(legend)) {
    option.legend = legend.map(apply);
  } else if (legend && typeof legend === 'object') {
    option.legend = apply(legend);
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
 * Apply every shared enhancement to an ECharts option object. Returns a
 * new object; the input is not mutated.
 */
export function applyEnhancementsToECharts(
  option: ChartOption | undefined,
  formData: unknown,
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
  applyDarkMode(next, theme);
  return next;
}
