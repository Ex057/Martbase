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
 * OA-17 / FX-036 — attach ECharts markPoints to each eligible series
 * at the indices the author's chosen outlier algorithm flagged.
 *
 * Runs at the render stage (applyEnhancementsToECharts).  For each
 * bar/line series that is NOT a derived series (per
 * derivedSeries.isDerivedSeries), extracts the observed-value array,
 * runs the chosen detector, and installs a markPoint entry per
 * detected index.
 *
 * Idempotent via a `__dhis2OutliersApplied` marker.  Setting the
 * algorithm to `'none'` clears previously-applied markers on the
 * next pipeline run.
 */

import { readOutlierAlgorithm, readOutlierThreshold } from '../readers';
import { isDerivedSeries } from '../derivedSeries';
import { detectOutliers } from './detect';

const MARKER_FLAG = '__dhis2OutliersApplied';

/**
 * Extract the observed-value array from an ECharts series regardless
 * of the datum format (array pair, {value: [x, y]}, scalar).
 * Orientation aware: in horizontal cartesian (yAxis category, xAxis
 * value), the observed value lives at datum[0].
 */
function extractValues(
  series: any,
  isHorizontal: boolean,
): Array<number | null> {
  if (!Array.isArray(series?.data)) return [];
  return series.data.map((datum: any) => {
    if (Array.isArray(datum) && datum.length >= 2) {
      const obs = isHorizontal ? datum[0] : datum[1];
      return typeof obs === 'number' && Number.isFinite(obs) ? obs : null;
    }
    if (
      datum &&
      typeof datum === 'object' &&
      Array.isArray((datum as any).value)
    ) {
      const v = (datum as any).value as any[];
      const obs = isHorizontal ? v[0] : v[1];
      return typeof obs === 'number' && Number.isFinite(obs) ? obs : null;
    }
    if (typeof datum === 'number' && Number.isFinite(datum)) return datum;
    return null;
  });
}

// Consumer of `dhis2_fx_outlier_analysis` and
// `dhis2_fx_outlier_threshold` (FX-036 / OA-17).  Literal snake keys
// kept in comment form so the static inventory scanner records this
// file as the shared_apply consumer.
export function applyOutlierMarkers(option: any, formData: any): void {
  const algorithm = readOutlierAlgorithm(formData);
  if (!Array.isArray(option.series) || option.series.length === 0) return;

  // Horizontal detection via axis types.
  const axisIs = (axis: any): string | undefined => {
    const first = Array.isArray(axis) ? axis[0] : axis;
    return typeof first?.type === 'string' ? first.type : undefined;
  };
  const isHorizontal =
    (axisIs(option.yAxis) === 'category' || axisIs(option.yAxis) === 'time') &&
    axisIs(option.xAxis) === 'value';

  const threshold = readOutlierThreshold(formData);

  option.series = option.series.map((series: any) => {
    if (!series || typeof series !== 'object') return series;
    // OA-34 / FX-024 — scatter is the canonical outlier-analysis
    // shape; include it alongside bar + line.  boxplot's own
    // outlier whiskers are a different render; its series.type
    // is 'boxplot' and we leave it to the plugin.
    if (
      series.type !== 'bar' &&
      series.type !== 'line' &&
      series.type !== 'scatter'
    ) {
      return series;
    }
    if (isDerivedSeries(series)) return series;
    if (!Array.isArray(series.data)) return series;

    // 'none' — clear previously installed markers.
    if (algorithm === 'none') {
      if (!series[MARKER_FLAG]) return series;
      const next = { ...series };
      delete next.markPoint;
      delete next[MARKER_FLAG];
      return next;
    }

    const values = extractValues(series, isHorizontal);
    const indices = detectOutliers(algorithm, values, threshold);
    if (indices.length === 0) {
      if (!series[MARKER_FLAG]) return series;
      // Previously installed markers on this series but current
      // detection flags nothing — clear them.
      const next = { ...series };
      delete next.markPoint;
      delete next[MARKER_FLAG];
      return next;
    }

    // Build markPoint entries from the flagged indices.  ECharts
    // accepts `{coord: [x, y], name}` entries; we use xAxis
    // category + value coord so the marker lands on the correct
    // datum regardless of data shape.
    const markData = indices
      .map(i => {
        const datum = series.data[i];
        let x: unknown;
        let y: unknown;
        if (Array.isArray(datum) && datum.length >= 2) {
          x = isHorizontal ? datum[1] : datum[0];
          y = isHorizontal ? datum[0] : datum[1];
        } else if (
          datum &&
          typeof datum === 'object' &&
          Array.isArray((datum as any).value)
        ) {
          const v = (datum as any).value as any[];
          x = isHorizontal ? v[1] : v[0];
          y = isHorizontal ? v[0] : v[1];
        } else if (typeof datum === 'number') {
          x = i;
          y = datum;
        } else {
          return null;
        }
        return {
          coord: isHorizontal ? [y, x] : [x, y],
          name: `outlier (${algorithm})`,
          value: isHorizontal ? x : y,
          itemStyle: { color: '#e53935' },
          symbol: 'circle',
          symbolSize: 10,
        };
      })
      .filter(Boolean);

    if (markData.length === 0) return series;

    return {
      ...series,
      markPoint: {
        ...(series.markPoint || {}),
        data: markData,
      },
      [MARKER_FLAG]: true,
    };
  });
}
