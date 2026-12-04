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
 * OA-26 / FX-014 — explicit percentage denominators per chart shape.
 *
 * Audit §3 FX-014: "Generic percentage labels use `{d}%` regardless
 * of series type; not a valid universal Cartesian percentage
 * contract.  Compute denominator explicitly by chart semantics."
 *
 * ECharts' built-in `{d}` percent is series-total for bar/line and
 * slice-of-total for pie.  Stacked bar authors expect
 * `slice / stack_total` (percent of the stack bar at that category)
 * — the built-in doesn't deliver that.  OA-26 pre-computes the
 * right denominator per chart shape and surfaces it via a formatter
 * closure.
 *
 * Shape detection (via options passed in, no form_data needed):
 *   - any bar/line series carrying a `stack: string` → stacked.
 *     Denominator at category i = Σ(obs) over all series in the
 *     same stack at index i.
 *   - otherwise cartesian → denominator = Σ(obs) for THAT series
 *     across all categories (same as ECharts' default).
 *   - pie / doughnut (series.type === 'pie') → not handled here;
 *     caller lets ECharts' built-in `{d}` govern (it is already
 *     slice-of-total).
 *
 * Orientation-aware: in horizontal cartesian the observed value is
 * `datum[0]` (value on xAxis); vertical uses `datum[1]`.
 */

type Row = Record<string, unknown>;

function finite(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function extractObs(datum: any, horizontal: boolean): number | null {
  if (Array.isArray(datum) && datum.length >= 2) {
    const idx = horizontal ? 0 : 1;
    return finite(datum[idx]) ? datum[idx] : null;
  }
  if (
    datum &&
    typeof datum === 'object' &&
    Array.isArray((datum as any).value)
  ) {
    const v = (datum as any).value as any[];
    const idx = horizontal ? 0 : 1;
    return finite(v[idx]) ? v[idx] : null;
  }
  if (finite(datum)) return datum as number;
  return null;
}

/**
 * Precompute per-series, per-datum percent values.  Returned map's
 * key is `${seriesIndex}:${dataIndex}` → percent (0-100 scaled).
 *
 * `null` entries represent "undefined" — either missing observation
 * or a denominator of 0; callers should render empty string for
 * those.
 */
export function computePercentages(
  option: Record<string, any>,
): Map<string, number | null> {
  const out = new Map<string, number | null>();
  const series = option?.series;
  if (!Array.isArray(series) || series.length === 0) return out;

  const axisIs = (axis: any): string | undefined => {
    const first = Array.isArray(axis) ? axis[0] : axis;
    return typeof first?.type === 'string' ? first.type : undefined;
  };
  const horizontal =
    (axisIs(option.yAxis) === 'category' || axisIs(option.yAxis) === 'time') &&
    axisIs(option.xAxis) === 'value';

  // Identify stack groups.  ECharts' `stack` is a string; series
  // with the same string stack together.
  const stackMembers = new Map<string, number[]>(); // stackKey → series indices
  const pointCount = new Map<number, number>(); // seriesIndex → len(data)

  series.forEach((s: any, idx: number) => {
    if (!s || typeof s !== 'object') return;
    if (s.type !== 'bar' && s.type !== 'line') return;
    if (!Array.isArray(s.data)) return;
    pointCount.set(idx, s.data.length);
    if (typeof s.stack === 'string' && s.stack.length > 0) {
      const existing = stackMembers.get(s.stack) ?? [];
      existing.push(idx);
      stackMembers.set(s.stack, existing);
    }
  });

  // For each stack: compute per-index totals, then % per member.
  for (const members of stackMembers.values()) {
    if (members.length === 0) continue;
    const maxLen = Math.max(
      ...members.map(i => pointCount.get(i) ?? 0),
    );
    for (let di = 0; di < maxLen; di += 1) {
      let total = 0;
      let anyFinite = false;
      for (const si of members) {
        const obs = extractObs(series[si].data[di], horizontal);
        if (obs !== null) {
          total += obs;
          anyFinite = true;
        }
      }
      for (const si of members) {
        const key = `${si}:${di}`;
        const obs = extractObs(series[si].data[di], horizontal);
        if (!anyFinite || total === 0 || obs === null) {
          out.set(key, null);
        } else {
          out.set(key, (obs / total) * 100);
        }
      }
    }
  }

  // For non-stacked series: % = obs / series total across indices.
  series.forEach((s: any, idx: number) => {
    if (!s || typeof s !== 'object') return;
    if (s.type !== 'bar' && s.type !== 'line') return;
    if (!Array.isArray(s.data)) return;
    if (typeof s.stack === 'string' && s.stack.length > 0) return; // handled

    let total = 0;
    const obsList: Array<number | null> = s.data.map((d: any) =>
      extractObs(d, horizontal),
    );
    for (const obs of obsList) {
      if (obs !== null) total += obs;
    }
    obsList.forEach((obs, di) => {
      const key = `${idx}:${di}`;
      if (obs === null || total === 0) out.set(key, null);
      else out.set(key, (obs / total) * 100);
    });
  });

  return out;
}

/**
 * Build a formatter function suitable for `series[].label.formatter`
 * that consults the precomputed percentages.  When the percent is
 * null (missing / zero denominator), returns `''` rather than a
 * misleading `0%`.
 *
 * `mode === 'percent'` → `"NN.N%"`
 * `mode === 'both'`    → `"<value> (NN.N%)"`
 */
export function buildLabelFormatter(
  mode: 'percent' | 'both',
  percentages: Map<string, number | null>,
): (params: any) => string {
  return function formatter(params: any): string {
    const seriesIndex =
      typeof params?.seriesIndex === 'number' ? params.seriesIndex : -1;
    const dataIndex =
      typeof params?.dataIndex === 'number' ? params.dataIndex : -1;
    const key = `${seriesIndex}:${dataIndex}`;
    const pct = percentages.get(key);
    if (pct == null) return '';
    const pctStr = `${pct.toFixed(1)}%`;
    if (mode === 'percent') return pctStr;
    // mode === 'both' — include the raw value.
    const raw =
      typeof params?.value === 'number'
        ? params.value
        : Array.isArray(params?.value) &&
            typeof params.value[1] === 'number'
          ? params.value[1]
          : null;
    const valStr = raw == null ? '' : String(raw);
    return `${valStr} (${pctStr})`;
  };
}
