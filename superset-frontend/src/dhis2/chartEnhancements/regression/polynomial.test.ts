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

import { evalPolynomialAtXs, fitPolynomialOverXY } from './polynomial';

/**
 * Pick an x range that keeps the Vandermonde matrix well-conditioned
 * (|x| <= ~5) so modified Gram-Schmidt stays numerically clean for
 * degree <= 4.  Centering/scaling would widen this range but is not
 * required for the small shapes we see in chart data.
 */

describe('fitPolynomialOverXY (OA-04 / FX-001)', () => {
  test('exact quadratic recovery — y = 2x^2 + 3x + 1', () => {
    const points = [-2, -1, 0, 1, 2, 3].map(x => ({ x, y: 2 * x * x + 3 * x + 1 }));
    const fit = fitPolynomialOverXY(points, 2)!;
    expect(fit.coefficients[0]).toBeCloseTo(1, 10);
    expect(fit.coefficients[1]).toBeCloseTo(3, 10);
    expect(fit.coefficients[2]).toBeCloseTo(2, 10);
    expect(fit.degree).toBe(2);
    expect(fit.n).toBe(6);
  });

  test('exact cubic recovery — y = x^3 - 2x^2 + x - 5', () => {
    const points = [-2, -1, 0, 1, 2, 3, 4].map(x => ({
      x,
      y: x * x * x - 2 * x * x + x - 5,
    }));
    const fit = fitPolynomialOverXY(points, 3)!;
    expect(fit.coefficients[0]).toBeCloseTo(-5, 8);
    expect(fit.coefficients[1]).toBeCloseTo(1, 8);
    expect(fit.coefficients[2]).toBeCloseTo(-2, 8);
    expect(fit.coefficients[3]).toBeCloseTo(1, 8);
  });

  test('exact quartic recovery — y = x^4', () => {
    const points = [-2, -1, 0, 1, 2, 3].map(x => ({ x, y: x ** 4 }));
    const fit = fitPolynomialOverXY(points, 4)!;
    expect(fit.coefficients[0]).toBeCloseTo(0, 6);
    expect(fit.coefficients[1]).toBeCloseTo(0, 6);
    expect(fit.coefficients[2]).toBeCloseTo(0, 6);
    expect(fit.coefficients[3]).toBeCloseTo(0, 6);
    expect(fit.coefficients[4]).toBeCloseTo(1, 6);
  });

  test('noisy quadratic — matches hand-computed normal-equations solution within 1e-6', () => {
    // Points: (-2,3.9), (-1,0.1), (0,-1), (1,0.2), (2,4.1), (3,10.2), (4,17.8)
    // Normal equations V^T V * c = V^T y with
    //   sum(1)=7, sum(x)=7, sum(x^2)=35, sum(x^3)=91, sum(x^4)=371
    //   sum(y)=35.3, sum(x*y)=102.3, sum(x^2*y)=408.9
    // Gaussian elimination:
    //   84 c2 = 98.4  → c2 = 1.17142857...
    //   28 c1 + 56 c2 = 67.0 → c1 = 0.05
    //   7 c0 + 7 c1 + 35 c2 = 35.3 → c0 = -0.86428571...
    const fit = fitPolynomialOverXY(
      [
        { x: -2, y: 3.9 },
        { x: -1, y: 0.1 },
        { x: 0, y: -1.0 },
        { x: 1, y: 0.2 },
        { x: 2, y: 4.1 },
        { x: 3, y: 10.2 },
        { x: 4, y: 17.8 },
      ],
      2,
    )!;
    expect(fit.coefficients[0]).toBeCloseTo(-0.86428571, 6);
    expect(fit.coefficients[1]).toBeCloseTo(0.05, 6);
    expect(fit.coefficients[2]).toBeCloseTo(1.17142857, 6);
  });

  test('< degree+1 distinct x → null (underdetermined)', () => {
    expect(fitPolynomialOverXY([{ x: 0, y: 1 }, { x: 1, y: 2 }], 2)).toBeNull();
    // 3 points but only 2 distinct x
    expect(
      fitPolynomialOverXY(
        [{ x: 0, y: 1 }, { x: 0, y: 2 }, { x: 1, y: 3 }],
        2,
      ),
    ).toBeNull();
  });

  test('exactly degree+1 distinct points — interpolates', () => {
    // 3 points determine a unique quadratic.
    const fit = fitPolynomialOverXY(
      [{ x: 0, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 5 }],
      2,
    )!;
    // y = x^2 + 0*x + 1
    expect(fit.coefficients[0]).toBeCloseTo(1, 8);
    expect(fit.coefficients[1]).toBeCloseTo(0, 8);
    expect(fit.coefficients[2]).toBeCloseTo(1, 8);
  });

  test('degree bounds: 0, 5, non-integer, negative → null', () => {
    const pts = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 4 }];
    expect(fitPolynomialOverXY(pts, 0)).toBeNull();
    expect(fitPolynomialOverXY(pts, 5)).toBeNull();
    expect(fitPolynomialOverXY(pts, 2.5)).toBeNull();
    expect(fitPolynomialOverXY(pts, -1)).toBeNull();
  });

  test('ignores null / non-finite points', () => {
    const points = [
      { x: 0, y: 1 },
      { x: 1, y: null as any },
      { x: NaN, y: 10 },
      { x: 2, y: 5 },
      { x: 3, y: 10 },
      { x: 4, y: 17 },
    ];
    const fit = fitPolynomialOverXY(points, 2)!;
    expect(fit.n).toBe(4);
    // y = x^2 + 1 on (0,1), (2,5), (3,10), (4,17)
    expect(fit.coefficients[0]).toBeCloseTo(1, 6);
    expect(fit.coefficients[1]).toBeCloseTo(0, 6);
    expect(fit.coefficients[2]).toBeCloseTo(1, 6);
  });
});

describe('evalPolynomialAtXs', () => {
  const fit = fitPolynomialOverXY(
    [{ x: 0, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 5 }, { x: 3, y: 10 }],
    2,
  )!;

  test('interpolates exactly on the fit points', () => {
    const vals = evalPolynomialAtXs(fit, [0, 1, 2, 3]);
    expect(vals[0]).toBeCloseTo(1, 8);
    expect(vals[1]).toBeCloseTo(2, 8);
    expect(vals[2]).toBeCloseTo(5, 8);
    expect(vals[3]).toBeCloseTo(10, 8);
  });

  test('null outside observed x-domain (no extrapolation)', () => {
    expect(evalPolynomialAtXs(fit, [-1, 4])).toEqual([null, null]);
  });

  test('null for non-finite x', () => {
    expect(evalPolynomialAtXs(fit, [NaN, Infinity, -Infinity])).toEqual([
      null,
      null,
      null,
    ]);
  });
});
