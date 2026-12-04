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
 * OA-15 / FX-034 — derived-series canonical metadata.
 *
 * Audit §3 FX-034: "Native forecasting, annotations, time
 * comparison, rolling windows, contribution and regression can
 * conflict; define ordering and distinct derived-series metadata."
 *
 * Every piece of code that invents a NEW ECharts series beyond the
 * author's authored metrics is a "derived" series.  The chart runtime
 * has to tell them apart to:
 *   - exclude them from statistics / aggregations that should run on
 *     original observations only (series-limit ranking, OA-10);
 *   - prevent a trend fit from running against a forecast band
 *     (OA-03 collision guard);
 *   - give the legend stable, non-colliding names when two derivers
 *     fire for the same source series.
 *
 * Canonical kinds (closed set — add here when introducing a new
 * deriver):
 *
 *   regression_linear      — linear least-squares trend (OA-03)
 *   regression_polynomial  — polynomial fit (OA-04)
 *   regression_loess       — LOESS smoother (OA-05)
 *   forecast_prophet       — Prophet forecast center (__yhat)
 *   forecast_prophet_upper — Prophet upper confidence band
 *   forecast_prophet_lower — Prophet lower confidence band
 *   rolling_mean           — moving average
 *   rolling_sum            — moving sum
 *   rolling_cumsum         — running total (server post-processing;
 *                            distinct from OA-07 shape-stage client
 *                            cumulative which modifies the ORIGINAL
 *                            series in place rather than emitting a
 *                            derived one)
 *   rolling_std            — moving standard deviation
 *   contribution           — contribution % operator
 *   time_compare           — offset time-compare series
 *
 * Pipeline ordering (documented contract):
 *
 *     query stage         (Superset post_processing operators)
 *       1. rolling_*       — operates on raw query result
 *       2. time_compare    — paired comparison series
 *       3. contribution    — % of total per bucket
 *       4. forecast_*      — Prophet, appends __yhat bands
 *
 *     shape stage         (src/dhis2/chartEnhancements/applyToECharts)
 *       5. cumulative      — in-place rewrite of original series
 *                            (does NOT emit a derived series)
 *       6. regression_*    — appends a dashed overlay per eligible
 *                            original (OA-03/04/05); excludes query-
 *                            stage derived series from the fit input
 *
 *     presentation stage  (applyToECharts tail)
 *       7. series-limit    — rank + trim original series; keep
 *                            derived sidecars for surviving parents
 *                            (OA-10)
 *       8. legend-collision guard — this module's
 *                            `renameCollidingDerivedSeries`
 */

export const DERIVED_KIND_MARKER = '__dhis2DerivedKind';

export type DerivedSeriesKind =
  | 'regression_linear'
  | 'regression_polynomial'
  | 'regression_loess'
  | 'forecast_prophet'
  | 'forecast_prophet_upper'
  | 'forecast_prophet_lower'
  | 'rolling_mean'
  | 'rolling_sum'
  | 'rolling_cumsum'
  | 'rolling_std'
  | 'contribution'
  | 'time_compare';

/**
 * Human-readable legend suffix for a given kind.  Used by the
 * collision guard to disambiguate when two derivers produce series
 * with the same name against the same original.
 */
export const DERIVED_KIND_LABEL: Record<DerivedSeriesKind, string> = {
  regression_linear: 'Linear trend',
  regression_polynomial: 'Polynomial trend',
  regression_loess: 'LOESS trend',
  forecast_prophet: 'Forecast',
  forecast_prophet_upper: 'Forecast upper',
  forecast_prophet_lower: 'Forecast lower',
  rolling_mean: 'Rolling mean',
  rolling_sum: 'Rolling sum',
  rolling_cumsum: 'Running total',
  rolling_std: 'Rolling std',
  contribution: 'Contribution %',
  time_compare: 'Compared period',
};

/**
 * Prophet forecast series are produced server-side and carry a
 * NAME-based marker (`__yhat`, `__yhat_upper`, `__yhat_lower`) that
 * predates the DERIVED_KIND_MARKER convention.  Map legacy names
 * onto the canonical kind set so a single `kindOfSeries(s)` call
 * tells the chart runtime what it's looking at.
 */
function classifyByName(name: string): DerivedSeriesKind | null {
  if (name.endsWith('__yhat_upper')) return 'forecast_prophet_upper';
  if (name.endsWith('__yhat_lower')) return 'forecast_prophet_lower';
  if (name.endsWith('__yhat')) return 'forecast_prophet';
  return null;
}

/**
 * Resolve a series' derived kind, if any.  Returns the canonical
 * kind string or `null` when the series is an original author-
 * observed series.
 */
export function kindOfSeries(series: any): DerivedSeriesKind | null {
  if (!series || typeof series !== 'object') return null;
  const marker = (series as any)[DERIVED_KIND_MARKER];
  if (typeof marker === 'string') return marker as DerivedSeriesKind;
  if (typeof series.name === 'string') return classifyByName(series.name);
  return null;
}

/**
 * Convenience predicate.  Equivalent to `kindOfSeries(s) !== null`.
 */
export function isDerivedSeries(series: any): boolean {
  return kindOfSeries(series) !== null;
}

/**
 * OA-15 — legend-collision guard.  Walks the option.series list and
 * when two or more derived series share the same `name`, suffixes
 * each with its kind-specific label so the legend renders
 * distinguishable entries.  Original (non-derived) series are never
 * renamed — the author's legend labels stay authoritative.
 *
 * Idempotent: a repeated pass compares names against the suffix
 * pattern and won't double-stamp.
 */
export function renameCollidingDerivedSeries(option: any): void {
  if (!option || !Array.isArray(option.series)) return;
  const nameCounts = new Map<string, number>();
  for (const s of option.series) {
    if (!s || typeof s !== 'object') continue;
    if (typeof s.name !== 'string') continue;
    nameCounts.set(s.name, (nameCounts.get(s.name) ?? 0) + 1);
  }
  option.series = option.series.map((s: any) => {
    if (!s || typeof s !== 'object') return s;
    if (typeof s.name !== 'string') return s;
    if ((nameCounts.get(s.name) ?? 0) < 2) return s;
    const kind = kindOfSeries(s);
    if (!kind) return s; // original series retains its author label
    const suffix = DERIVED_KIND_LABEL[kind];
    // Avoid double-stamping on repeated enhancement passes.
    if (s.name.endsWith(`— ${suffix}`)) return s;
    return { ...s, name: `${s.name} — ${suffix}` };
  });
}
