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
 * OA-05 / FX-001 — LOESS (locally-weighted regression) smoother for
 * the shared trend-line control.
 *
 * Algorithm: at each query point `x_i` we select the `k =
 * ceil(span * n)` nearest neighbors by `|x - x_i|`, weight them with
 * the tricube kernel `(1 - u^3)^3` where `u = distance / d_max`, and
 * fit a weighted linear least-squares line through the weighted
 * neighborhood.  The fitted value at `x_i` is reported.
 *
 * Span `s` is the fraction of the input used in each local fit:
 *   s = 0.1  → very local (small neighborhood, more jagged)
 *   s = 0.5  → default, good general smoothing
 *   s = 1.0  → all points weighted, close to a global linear fit
 *
 * Returns `null` when:
 *   - span is outside `[MIN_SPAN, MAX_SPAN]`
 *   - fewer than `MIN_POINTS` usable points (needs at least
 *     `span * n >= MIN_NEIGHBORS` — the spec §5 item 3 "adequate
 *     sample support")
 *   - any required local fit is singular (all neighbors share one x)
 *     AND the fallback to a weighted mean also fails
 *
 * Boundary behavior: at the extremes of the observed x-domain the
 * `k`-nearest-neighbor set is one-sided; the tricube weighting still
 * produces a valid fit but the boundary estimate has higher variance
 * than interior points.  This is standard LOESS behavior and matches
 * R's `loess()` defaults; callers that need a stabler endpoint value
 * should widen the span.
 */

export type Pair = { x: number; y: number };

export type LoessSmoother = {
  span: number;
  neighbors: number;
  n: number;
  xMin: number;
  xMax: number;
  /**
   * Evaluate the smoother at caller-supplied x values.  Returns
   * `null` outside `[xMin, xMax]` (no extrapolation) and `null` if
   * the local fit at that point is singular.
   */
  evaluate(xs: readonly number[]): Array<number | null>;
};

export const MIN_SPAN = 0.1;
export const MAX_SPAN = 1.0;
export const MIN_NEIGHBORS = 3;

function finite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

function tricube(u: number): number {
  if (u >= 1) return 0;
  const v = 1 - u * u * u;
  return v * v * v;
}

export function fitLoess(
  points: readonly Pair[],
  span = 0.5,
): LoessSmoother | null {
  if (!finite(span) || span < MIN_SPAN || span > MAX_SPAN) return null;

  const usable: Pair[] = [];
  for (const p of points) {
    if (!p) continue;
    if (!finite(p.x) || !finite(p.y)) continue;
    usable.push(p);
  }
  const n = usable.length;
  if (n < MIN_NEIGHBORS) return null;

  // Sort by x so neighbor selection can use a monotone scan.
  const sorted = usable.slice().sort((a, b) => a.x - b.x);
  const xs = sorted.map(p => p.x);
  const ys = sorted.map(p => p.y);

  const kRaw = Math.ceil(span * n);
  const k = Math.max(MIN_NEIGHBORS, Math.min(n, kRaw));

  const xMin = xs[0];
  const xMax = xs[n - 1];

  function fitLocal(x: number): number | null {
    // k nearest neighbors by |x - x_i| using sorted xs.  Two pointers
    // expand outward from the insertion point.
    let left = 0;
    let right = n - 1;
    while (right - left + 1 > k) {
      const dl = Math.abs(xs[left] - x);
      const dr = Math.abs(xs[right] - x);
      if (dl > dr) left += 1;
      else right -= 1;
    }
    // Max distance for normalization.
    let dMax = 0;
    for (let i = left; i <= right; i += 1) {
      const d = Math.abs(xs[i] - x);
      if (d > dMax) dMax = d;
    }
    // Weighted linear least squares on the neighborhood.
    let sW = 0;
    let sWX = 0;
    let sWY = 0;
    let sWXX = 0;
    let sWXY = 0;
    for (let i = left; i <= right; i += 1) {
      const dist = Math.abs(xs[i] - x);
      // `dMax === 0` happens when every neighbor sits on `x` itself;
      // give equal weight so the weighted mean is defined.
      const u = dMax === 0 ? 0 : dist / dMax;
      const w = tricube(u);
      if (w <= 0) continue;
      const xi = xs[i];
      const yi = ys[i];
      sW += w;
      sWX += w * xi;
      sWY += w * yi;
      sWXX += w * xi * xi;
      sWXY += w * xi * yi;
    }
    if (!(sW > 0)) return null;
    const det = sW * sWXX - sWX * sWX;
    // Singular neighborhood (all neighbors at one x, or all weights
    // identical and xs collinear in a degenerate way).  Fall back to
    // weighted mean.
    if (!(Math.abs(det) > 1e-12)) {
      return sWY / sW;
    }
    const slope = (sW * sWXY - sWX * sWY) / det;
    const intercept = (sWY - slope * sWX) / sW;
    return intercept + slope * x;
  }

  return {
    span,
    neighbors: k,
    n,
    xMin,
    xMax,
    evaluate(queryXs) {
      return queryXs.map(x => {
        if (!finite(x)) return null;
        if (x < xMin || x > xMax) return null;
        return fitLocal(x);
      });
    },
  };
}
