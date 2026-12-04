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
 * OA-10 / FX-022 — shape-stage limiter and sorter.
 *
 * Audit §3: "Sort direction, series limit read but not executed by
 * common enhancement."  OA-01 captured
 * `dhis2_fx_sort_direction` and `dhis2_fx_series_limit` at the
 * DECLARED_NO_CONSUMER / READER_ONLY stages.
 *
 * This applier rewrites the ECharts `option.series` list in place:
 *
 *   1. Compute each series' total value (finite observations summed;
 *      nulls skipped).
 *   2. Rank by total, direction = sortDirection.
 *   3. If seriesLimit is set, keep the top N series by rank.
 *
 * Collision rules:
 *   - Derived overlays (`__dhis2DerivedKind`) do NOT participate in
 *     ranking.  They are kept in the output but preserve their
 *     position relative to the originals they derive from.
 *   - Forecast bands (`__yhat*`) likewise stay out of ranking.
 *   - Tie-breaking: when two series have equal totals, their
 *     original order is preserved (stable sort via Array.prototype
 *     .sort — tie policy documented).
 *   - `sortDirection === 'manual'` skips ranking; limit still
 *     applies (keep the first N originals in document order).
 *
 * Idempotency: a repeated enhancement pass with the same parameters
 * produces the same output (ranking is deterministic and the set is
 * a function of the series totals).
 */

import { kindOfSeries } from '../derivedSeries';

type Row = Record<string, unknown>;

/** OA-15 / FX-034 — any derived series (trend overlay, Prophet band,
 *  rolling, contribution, etc.) sits out of the ranking input. */
const isDerived = (s: any): boolean => kindOfSeries(s) !== null;

const isForecast = (s: any): boolean => {
  const kind = kindOfSeries(s);
  return (
    kind === 'forecast_prophet' ||
    kind === 'forecast_prophet_upper' ||
    kind === 'forecast_prophet_lower'
  );
};

/**
 * Sum the finite observations in a single series' data array.
 * Mirrors the orientation-aware pair extraction used elsewhere in
 * the apply pipeline.
 */
function seriesTotal(series: any, isHorizontal: boolean): number {
  if (!Array.isArray(series?.data)) return 0;
  let total = 0;
  for (const datum of series.data) {
    let obs: number | undefined;
    if (Array.isArray(datum) && datum.length >= 2) {
      const idx = isHorizontal ? 0 : 1;
      if (typeof datum[idx] === 'number' && Number.isFinite(datum[idx])) {
        obs = datum[idx];
      }
    } else if (
      datum &&
      typeof datum === 'object' &&
      Array.isArray((datum as any).value)
    ) {
      const v = (datum as any).value as any[];
      const idx = isHorizontal ? 0 : 1;
      if (typeof v[idx] === 'number' && Number.isFinite(v[idx])) obs = v[idx];
    } else if (typeof datum === 'number' && Number.isFinite(datum)) {
      obs = datum;
    }
    if (obs !== undefined) total += obs;
  }
  return total;
}

export function applySeriesLimitAndSort(
  option: Record<string, any>,
  opts: {
    seriesLimit?: number;
    sortDirection: 'ascending' | 'descending' | 'manual';
  },
): void {
  if (!Array.isArray(option.series) || option.series.length === 0) return;

  const { seriesLimit, sortDirection } = opts;
  const hasLimit =
    typeof seriesLimit === 'number' &&
    Number.isFinite(seriesLimit) &&
    seriesLimit > 0;
  const needsSort =
    sortDirection === 'ascending' || sortDirection === 'descending';

  if (!hasLimit && !needsSort) return;

  const axisIs = (axis: any): string | undefined => {
    const first = Array.isArray(axis) ? axis[0] : axis;
    return typeof first?.type === 'string' ? first.type : undefined;
  };
  const isHorizontal =
    (axisIs(option.yAxis) === 'category' || axisIs(option.yAxis) === 'time') &&
    axisIs(option.xAxis) === 'value';

  // Split into eligible originals vs sidecar series (derived / forecast)
  // so we preserve the sidecars unchanged and in their original
  // positions relative to the first original.
  const originals: Array<{ series: any; idx: number; total: number }> = [];
  const sidecars: Array<{ series: any; idx: number }> = [];
  option.series.forEach((series: any, idx: number) => {
    if (!series || typeof series !== 'object') {
      sidecars.push({ series, idx });
      return;
    }
    if (isDerived(series) || isForecast(series)) {
      sidecars.push({ series, idx });
      return;
    }
    originals.push({
      series,
      idx,
      total: seriesTotal(series, isHorizontal),
    });
  });

  // Rank originals.  Stable sort preserves tied-total order from
  // the input — document the tie policy.
  let rankedOriginals = originals.slice();
  if (needsSort) {
    rankedOriginals.sort((a, b) =>
      sortDirection === 'ascending' ? a.total - b.total : b.total - a.total,
    );
  }

  // Trim.
  if (hasLimit) {
    rankedOriginals = rankedOriginals.slice(0, seriesLimit as number);
  }

  // If no originals exist (e.g. a chart made entirely of derived
  // overlays), there's nothing to rank — preserve the input verbatim.
  if (originals.length === 0) return;

  // Keep only sidecars whose "parent" original survives — forecast
  // bands and trend overlays for dropped series are no longer
  // meaningful on the chart.  Match by name: an overlay is linked
  // to a series when its name contains the original name OR when
  // its id references it.
  const keptNames = new Set(
    rankedOriginals.map(o => (o.series?.name ?? o.series?.id ?? '') as string),
  );
  const keptSidecars = sidecars.filter(({ series }) => {
    if (!series || typeof series !== 'object') return true;
    // Branch by kind: forecast bands match their base series by
    // name-strip; overlays (regression_*) match by their id prefix
    // or "name — kind" pattern.  Both paths MUST stay distinct —
    // routing an overlay through the forecast base-strip would
    // match the wrong original.
    if (isForecast(series) && typeof series.name === 'string') {
      const base = series.name.replace(/__yhat(_upper|_lower)?$/, '');
      return keptNames.has(base);
    }
    if (isDerived(series)) {
      const parent =
        typeof series.id === 'string'
          ? series.id.replace(/^__dhis2_trend__\//, '').split('/')[0]
          : null;
      if (parent && keptNames.has(parent)) return true;
      // Match "<name> — <algo>" style overlay naming too.
      if (typeof series.name === 'string') {
        for (const kept of keptNames) {
          if (series.name.startsWith(`${kept} `)) return true;
        }
      }
      return false;
    }
    return true;
  });

  option.series = [
    ...rankedOriginals.map(o => o.series),
    ...keptSidecars.map(s => s.series),
  ];
}
