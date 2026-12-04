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
 * OA-03 / FX-001 — linear-regression fit for the shared trend-line
 * control.
 *
 * `fitLinearOverXY` applies ordinary least squares to a list of
 * `(x, y)` pairs and returns `{slope, intercept}` or `null` when the
 * input cannot support a fit (fewer than two distinct finite x, or
 * every y non-finite).  The fit:
 *
 *   - ignores points where either coordinate is null, undefined or
 *     non-finite (so missing periods never throw the fit off);
 *   - preserves zero and negative values (they are valid observations);
 *   - never extrapolates — callers are responsible for emitting the
 *     fitted series only over the observed x-domain;
 *   - is numerically stable for the sizes we see in chart data (dozens
 *     of points, not millions).
 */

export type Pair = { x: number; y: number };

export type LinearFit = {
  slope: number;
  intercept: number;
  n: number;
  xMin: number;
  xMax: number;
};

function finite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

export function fitLinearOverXY(points: readonly Pair[]): LinearFit | null {
  const usable: Pair[] = [];
  for (const p of points) {
    if (!p) continue;
    if (!finite(p.x) || !finite(p.y)) continue;
    usable.push(p);
  }
  if (usable.length < 2) return null;

  // Require at least two distinct x — a single x value cannot
  // determine a slope regardless of how many y observations share it.
  const distinctX = new Set<number>();
  for (const { x } of usable) distinctX.add(x);
  if (distinctX.size < 2) return null;

  // Ordinary least squares: slope = Σ(x-x̄)(y-ȳ) / Σ(x-x̄)²
  let xSum = 0;
  let ySum = 0;
  for (const { x, y } of usable) {
    xSum += x;
    ySum += y;
  }
  const n = usable.length;
  const xMean = xSum / n;
  const yMean = ySum / n;

  let num = 0;
  let den = 0;
  for (const { x, y } of usable) {
    const dx = x - xMean;
    num += dx * (y - yMean);
    den += dx * dx;
  }

  // den = 0 would mean every x equals xMean — ruled out by the
  // distinctX guard above, but belt-and-braces: return the constant
  // mean line so callers always see a valid fit when they pass this
  // point.
  const slope = den === 0 ? 0 : num / den;
  const intercept = yMean - slope * xMean;

  let xMin = usable[0].x;
  let xMax = usable[0].x;
  for (const { x } of usable) {
    if (x < xMin) xMin = x;
    if (x > xMax) xMax = x;
  }

  return { slope, intercept, n, xMin, xMax };
}

/**
 * Apply a fit over its observed x-domain to produce a `(x, y_hat)`
 * list.  Caller passes the x-values it wants evaluated (typically the
 * original series' x coordinates in order).  Values outside
 * `[fit.xMin, fit.xMax]` are returned as `null` so ECharts renders a
 * gap rather than extrapolating into unknown territory.
 */
export function evalLinearAtXs(
  fit: LinearFit,
  xs: readonly number[],
): Array<number | null> {
  return xs.map(x => {
    if (!finite(x)) return null;
    if (x < fit.xMin || x > fit.xMax) return null;
    return fit.slope * x + fit.intercept;
  });
}
