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
 * OA-17 / FX-036 — algorithm-specific outlier defaults.
 *
 * Audit §3 FX-036: "Shared outlier default 1.5 is suitable as an IQR
 * multiplier but not a universal default for Z-score/MAD; define
 * algorithm-specific defaults."
 *
 * Canonical defaults with provenance:
 *   iqr     1.5   — Tukey (1977) "Exploratory Data Analysis"; 1.5×IQR
 *                   is the standard "outside the fences" criterion
 *                   that flags ~2.7% of a normal distribution's
 *                   observations as outliers.
 *   zscore  3     — three standard deviations above/below the mean
 *                   flags ~0.3% of a normal distribution.
 *   mad     3.5   — Iglewicz & Hoaglin (1993) "How to Detect and
 *                   Handle Outliers"; modified-z-score cutoff of 3.5
 *                   on MAD-scaled deviations is the recommended
 *                   threshold for non-normal data.
 *
 * All detectors ignore null / non-finite values (they can't be
 * outliers of the finite population).  They return the INDICES of
 * detected outliers in the original (pre-filter) array so callers
 * can mark the right points on the chart.
 */

export type OutlierAlgorithm = 'iqr' | 'zscore' | 'mad' | 'none';

export const ALGORITHM_DEFAULT_THRESHOLD: Record<
  Exclude<OutlierAlgorithm, 'none'>,
  number
> = {
  iqr: 1.5,
  zscore: 3,
  mad: 3.5,
};

function finite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

/** Linear-interpolation quantile over an already-sorted ascending array. */
function quantileSorted(sorted: number[], q: number): number {
  if (sorted.length === 0) return Number.NaN;
  if (sorted.length === 1) return sorted[0];
  const h = (sorted.length - 1) * q;
  const low = Math.floor(h);
  const high = Math.ceil(h);
  if (low === high) return sorted[low];
  return sorted[low] + (h - low) * (sorted[high] - sorted[low]);
}

function median(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  return quantileSorted(sorted, 0.5);
}

export function detectOutliersIQR(
  values: readonly (number | null | undefined)[],
  multiplier: number = ALGORITHM_DEFAULT_THRESHOLD.iqr,
): number[] {
  const finiteWithIdx = values
    .map((v, i) => ({ v, i }))
    .filter(e => finite(e.v)) as Array<{ v: number; i: number }>;
  if (finiteWithIdx.length < 4) return []; // need a stable Q1/Q3

  const sorted = finiteWithIdx.map(e => e.v).slice().sort((a, b) => a - b);
  const q1 = quantileSorted(sorted, 0.25);
  const q3 = quantileSorted(sorted, 0.75);
  const iqr = q3 - q1;
  if (!(iqr > 0)) return []; // degenerate: all-same

  const lower = q1 - multiplier * iqr;
  const upper = q3 + multiplier * iqr;
  const out: number[] = [];
  for (const { v, i } of finiteWithIdx) {
    if (v < lower || v > upper) out.push(i);
  }
  return out;
}

export function detectOutliersZScore(
  values: readonly (number | null | undefined)[],
  cutoff: number = ALGORITHM_DEFAULT_THRESHOLD.zscore,
): number[] {
  const finiteWithIdx = values
    .map((v, i) => ({ v, i }))
    .filter(e => finite(e.v)) as Array<{ v: number; i: number }>;
  const n = finiteWithIdx.length;
  if (n < 3) return [];

  let sum = 0;
  for (const { v } of finiteWithIdx) sum += v;
  const mean = sum / n;
  let sqSum = 0;
  for (const { v } of finiteWithIdx) sqSum += (v - mean) ** 2;
  // Sample standard deviation (matches the Z-score convention most
  // applied statistics texts use for outlier detection).
  const sd = Math.sqrt(sqSum / (n - 1));
  if (!(sd > 0)) return [];

  const out: number[] = [];
  for (const { v, i } of finiteWithIdx) {
    const z = (v - mean) / sd;
    if (Math.abs(z) > cutoff) out.push(i);
  }
  return out;
}

export function detectOutliersMAD(
  values: readonly (number | null | undefined)[],
  cutoff: number = ALGORITHM_DEFAULT_THRESHOLD.mad,
): number[] {
  const finiteWithIdx = values
    .map((v, i) => ({ v, i }))
    .filter(e => finite(e.v)) as Array<{ v: number; i: number }>;
  const n = finiteWithIdx.length;
  if (n < 3) return [];

  const vs = finiteWithIdx.map(e => e.v);
  const med = median(vs);
  const absDev = vs.map(v => Math.abs(v - med));
  const mad = median(absDev);
  if (!(mad > 0)) return [];

  // Iglewicz & Hoaglin (1993): modified z-score = 0.6745 × (x - median) / MAD
  const scale = 0.6745;
  const out: number[] = [];
  for (const { v, i } of finiteWithIdx) {
    const mz = (scale * (v - med)) / mad;
    if (Math.abs(mz) > cutoff) out.push(i);
  }
  return out;
}

/**
 * Dispatch helper.  `'none'` returns `[]` (no markers).  Unknown
 * algorithm strings also return `[]` so stale saved form_data never
 * silently activates the wrong detector.
 */
export function detectOutliers(
  algorithm: OutlierAlgorithm | string,
  values: readonly (number | null | undefined)[],
  threshold?: number,
): number[] {
  switch (algorithm) {
    case 'iqr':
      return detectOutliersIQR(values, threshold);
    case 'zscore':
      return detectOutliersZScore(values, threshold);
    case 'mad':
      return detectOutliersMAD(values, threshold);
    case 'none':
    default:
      return [];
  }
}
