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
 * OA-04 / FX-001 — polynomial regression fit for the shared trend
 * line control.
 *
 * Implementation: Vandermonde design matrix + modified Gram-Schmidt
 * QR decomposition + back-substitution.  The spec (§5 item 3) rejects
 * raw matrix inversion because Vandermonde matrices are notoriously
 * ill-conditioned for high degree; QR with Gram-Schmidt is stable
 * enough for the small shapes we see in chart data (20-100 points,
 * degree <= 4).
 *
 * Returns `null` when:
 *   - degree < 1 or degree > `MAX_DEGREE`
 *   - fewer than `degree + 1` distinct finite x values (underdetermined)
 *   - QR decomposition produces a zero diagonal entry (singular fit)
 */

export type Pair = { x: number; y: number };

export type PolynomialFit = {
  /** Coefficients lowest power first: c0 + c1*x + c2*x^2 + ... */
  coefficients: number[];
  degree: number;
  n: number;
  xMin: number;
  xMax: number;
};

export const MAX_DEGREE = 4;

function finite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

/**
 * Modified Gram-Schmidt QR on an m x k matrix stored as columns of
 * length m.  Returns `{ Q: columns[], R: k x k upper triangular }` or
 * `null` when the column rank is less than k.
 */
function modifiedGramSchmidt(columns: number[][]): {
  Q: number[][];
  R: number[][];
} | null {
  const k = columns.length;
  const m = columns[0].length;
  const Q: number[][] = Array.from({ length: k }, () => new Array(m).fill(0));
  const R: number[][] = Array.from({ length: k }, () => new Array(k).fill(0));
  // Deep-copy the column vectors so we can mutate them in place.
  const V = columns.map(col => col.slice());

  for (let j = 0; j < k; j += 1) {
    // ||v_j||
    let norm = 0;
    for (let i = 0; i < m; i += 1) norm += V[j][i] * V[j][i];
    norm = Math.sqrt(norm);
    if (!(norm > 1e-12)) return null; // rank-deficient
    R[j][j] = norm;
    for (let i = 0; i < m; i += 1) Q[j][i] = V[j][i] / norm;
    // Subtract projection of later columns on q_j
    for (let p = j + 1; p < k; p += 1) {
      let dot = 0;
      for (let i = 0; i < m; i += 1) dot += Q[j][i] * V[p][i];
      // R is stored column-major (R[col][row]).  The super-diagonal
      // entry (row j, col p) with p > j lives at R[p][j].
      R[p][j] = dot;
      for (let i = 0; i < m; i += 1) V[p][i] -= dot * Q[j][i];
    }
  }
  return { Q, R };
}

/**
 * Solve R * coeffs = b where R is upper triangular (k x k) via back
 * substitution.  R stored as columns; R[j][i] means row i, col j.
 */
function solveUpperTriangular(R: number[][], b: number[]): number[] | null {
  const k = R.length;
  const x = new Array(k).fill(0);
  for (let i = k - 1; i >= 0; i -= 1) {
    let s = b[i];
    for (let j = i + 1; j < k; j += 1) s -= R[j][i] * x[j];
    const diag = R[i][i];
    if (!(Math.abs(diag) > 1e-12)) return null;
    x[i] = s / diag;
  }
  return x;
}

export function fitPolynomialOverXY(
  points: readonly Pair[],
  degree: number,
): PolynomialFit | null {
  if (!Number.isInteger(degree) || degree < 1 || degree > MAX_DEGREE) return null;

  const usable: Pair[] = [];
  for (const p of points) {
    if (!p) continue;
    if (!finite(p.x) || !finite(p.y)) continue;
    usable.push(p);
  }
  const needed = degree + 1;
  if (usable.length < needed) return null;

  const distinctX = new Set<number>();
  for (const { x } of usable) distinctX.add(x);
  if (distinctX.size < needed) return null;

  // Build the Vandermonde design matrix as `degree+1` columns of
  // length n.  Column j is x^j for every observation.
  const n = usable.length;
  const cols: number[][] = [];
  for (let j = 0; j <= degree; j += 1) {
    const col = new Array(n);
    for (let i = 0; i < n; i += 1) col[i] = Math.pow(usable[i].x, j);
    cols.push(col);
  }

  const qr = modifiedGramSchmidt(cols);
  if (!qr) return null;

  // b = Q^T * y
  const y = usable.map(p => p.y);
  const b = new Array(degree + 1).fill(0);
  for (let j = 0; j <= degree; j += 1) {
    let s = 0;
    for (let i = 0; i < n; i += 1) s += qr.Q[j][i] * y[i];
    b[j] = s;
  }
  const coefficients = solveUpperTriangular(qr.R, b);
  if (!coefficients) return null;

  let xMin = usable[0].x;
  let xMax = usable[0].x;
  for (const { x } of usable) {
    if (x < xMin) xMin = x;
    if (x > xMax) xMax = x;
  }

  return { coefficients, degree, n, xMin, xMax };
}

/**
 * Evaluate the fitted polynomial over caller-supplied x values.
 * Returns `null` outside the observed x-domain so ECharts renders a
 * gap rather than extrapolating.
 */
export function evalPolynomialAtXs(
  fit: PolynomialFit,
  xs: readonly number[],
): Array<number | null> {
  return xs.map(x => {
    if (!finite(x)) return null;
    if (x < fit.xMin || x > fit.xMax) return null;
    // Horner's method for stability: evaluate left-to-right.
    let acc = 0;
    for (let j = fit.coefficients.length - 1; j >= 0; j -= 1) {
      acc = acc * x + fit.coefficients[j];
    }
    return acc;
  });
}
