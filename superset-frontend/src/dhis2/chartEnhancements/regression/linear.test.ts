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

import { evalLinearAtXs, fitLinearOverXY } from './linear';

describe('fitLinearOverXY (FX-001)', () => {
  test('perfect positive slope — exact coefficients', () => {
    const fit = fitLinearOverXY([
      { x: 0, y: 10 },
      { x: 1, y: 20 },
      { x: 2, y: 30 },
      { x: 3, y: 40 },
      { x: 4, y: 50 },
    ])!;
    expect(fit.slope).toBeCloseTo(10, 10);
    expect(fit.intercept).toBeCloseTo(10, 10);
    expect(fit.n).toBe(5);
    expect(fit.xMin).toBe(0);
    expect(fit.xMax).toBe(4);
  });

  test('perfect negative slope — exact coefficients', () => {
    const fit = fitLinearOverXY([
      { x: 0, y: 50 },
      { x: 1, y: 40 },
      { x: 2, y: 30 },
      { x: 3, y: 20 },
      { x: 4, y: 10 },
    ])!;
    expect(fit.slope).toBeCloseTo(-10, 10);
    expect(fit.intercept).toBeCloseTo(50, 10);
  });

  test('noisy data — matches hand-computed OLS coefficients', () => {
    // Hand-computed reference:
    //   xMean = 3.5, yMean = 7.05
    //   Σ(x-x̄)(y-ȳ) = 34.95; Σ(x-x̄)² = 17.5
    //   slope = 34.95 / 17.5 = 1.9971428571...
    //   intercept = yMean - slope * xMean = 7.05 - 6.99 = 0.06
    const fit = fitLinearOverXY([
      { x: 1, y: 2.1 },
      { x: 2, y: 4.0 },
      { x: 3, y: 6.1 },
      { x: 4, y: 7.9 },
      { x: 5, y: 10.2 },
      { x: 6, y: 12.0 },
    ])!;
    expect(fit.slope).toBeCloseTo(1.9971428571, 8);
    expect(fit.intercept).toBeCloseTo(0.06, 8);
  });

  test('constant y — slope is 0, intercept is the constant', () => {
    const fit = fitLinearOverXY([
      { x: 0, y: 7 },
      { x: 1, y: 7 },
      { x: 2, y: 7 },
    ])!;
    expect(fit.slope).toBeCloseTo(0, 10);
    expect(fit.intercept).toBeCloseTo(7, 10);
  });

  test('ignores null, undefined and non-finite points', () => {
    const fit = fitLinearOverXY([
      { x: 0, y: 10 },
      { x: 1, y: null as any },
      { x: 2, y: 30 },
      { x: NaN, y: 0 },
      { x: Infinity, y: 100 },
      { x: 3, y: 40 },
      { x: 4, y: 50 },
    ])!;
    expect(fit.slope).toBeCloseTo(10, 10);
    expect(fit.intercept).toBeCloseTo(10, 10);
    expect(fit.n).toBe(4);
  });

  test('< 2 usable points → null', () => {
    expect(fitLinearOverXY([])).toBeNull();
    expect(fitLinearOverXY([{ x: 0, y: 10 }])).toBeNull();
    expect(
      fitLinearOverXY([
        { x: 0, y: NaN },
        { x: 1, y: Infinity },
      ]),
    ).toBeNull();
  });

  test('< 2 distinct x → null (no slope can be determined)', () => {
    expect(
      fitLinearOverXY([
        { x: 3, y: 10 },
        { x: 3, y: 20 },
        { x: 3, y: 30 },
      ]),
    ).toBeNull();
  });

  test('preserves negative y and zero y', () => {
    const fit = fitLinearOverXY([
      { x: 0, y: -10 },
      { x: 1, y: 0 },
      { x: 2, y: 10 },
    ])!;
    expect(fit.slope).toBeCloseTo(10, 10);
    expect(fit.intercept).toBeCloseTo(-10, 10);
  });
});

describe('evalLinearAtXs', () => {
  const fit = fitLinearOverXY([
    { x: 0, y: 10 },
    { x: 4, y: 50 },
  ])!;

  test('interpolates inside observed domain', () => {
    expect(evalLinearAtXs(fit, [0, 1, 2, 3, 4])).toEqual([10, 20, 30, 40, 50]);
  });

  test('returns null outside observed x-domain — no extrapolation', () => {
    expect(evalLinearAtXs(fit, [-1, 5])).toEqual([null, null]);
  });

  test('null for non-finite x', () => {
    expect(evalLinearAtXs(fit, [NaN, Infinity])).toEqual([null, null]);
  });
});
