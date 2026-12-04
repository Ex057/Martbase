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

import { fitLoess } from './loess';

describe('fitLoess (OA-05 / FX-001)', () => {
  test('perfectly linear data — LOESS recovers the line within tolerance', () => {
    // y = 2x + 1; a weighted linear fit over any subset of a line
    // returns the same line.
    const points = Array.from({ length: 11 }, (_, i) => ({
      x: i,
      y: 2 * i + 1,
    }));
    const smoother = fitLoess(points, 0.5)!;
    expect(smoother.neighbors).toBe(6); // ceil(0.5 * 11)
    const vals = smoother.evaluate(points.map(p => p.x));
    vals.forEach((v, i) => {
      expect(v).not.toBeNull();
      expect(v as number).toBeCloseTo(2 * i + 1, 8);
    });
  });

  test('constant y — every fitted value equals the constant', () => {
    const points = Array.from({ length: 10 }, (_, i) => ({ x: i, y: 7 }));
    const smoother = fitLoess(points, 0.5)!;
    const vals = smoother.evaluate([0, 3, 5, 9]);
    for (const v of vals) expect(v as number).toBeCloseTo(7, 10);
  });

  test('smooths heavy noise — total variation drops substantially', () => {
    // Zigzag noise on a flat line — pure smoothing case where the
    // raw signal zigzags up and down and the LOESS fit should flatten.
    // Total variation is the proper "smoothness" metric.
    const n = 20;
    const points: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < n; i += 1) {
      // Strong zigzag: alternate ±5 around y=10.
      points.push({ x: i, y: 10 + (i % 2 === 0 ? 5 : -5) });
    }
    const smoother = fitLoess(points, 0.5)!;
    const fitted = smoother.evaluate(points.map(p => p.x)) as number[];

    let tvRaw = 0;
    let tvFit = 0;
    for (let i = 1; i < n; i += 1) {
      tvRaw += Math.abs(points[i].y - points[i - 1].y);
      tvFit += Math.abs(fitted[i] - fitted[i - 1]);
    }
    // Raw TV = 19 * 10 = 190; fitted should be dramatically lower.
    expect(tvRaw).toBe(190);
    expect(tvFit).toBeLessThan(tvRaw * 0.2);
  });

  test('span affects neighborhood size', () => {
    const points = Array.from({ length: 20 }, (_, i) => ({ x: i, y: i }));
    const narrow = fitLoess(points, 0.1)!;
    const wide = fitLoess(points, 1.0)!;
    expect(narrow.neighbors).toBeLessThan(wide.neighbors);
    // MIN_NEIGHBORS floor: 0.1 * 20 = 2 → clamped to 3.
    expect(narrow.neighbors).toBe(3);
    expect(wide.neighbors).toBe(20);
  });

  test('returns null outside observed x-domain (no extrapolation)', () => {
    const points = Array.from({ length: 10 }, (_, i) => ({ x: i, y: i }));
    const smoother = fitLoess(points, 0.5)!;
    expect(smoother.evaluate([-1, 10, 100])).toEqual([null, null, null]);
  });

  test('returns null for non-finite query x', () => {
    const points = Array.from({ length: 10 }, (_, i) => ({ x: i, y: i }));
    const smoother = fitLoess(points, 0.5)!;
    expect(smoother.evaluate([NaN, Infinity])).toEqual([null, null]);
  });

  test('invalid span → null', () => {
    const points = Array.from({ length: 10 }, (_, i) => ({ x: i, y: i }));
    expect(fitLoess(points, 0)).toBeNull();
    expect(fitLoess(points, -0.5)).toBeNull();
    expect(fitLoess(points, 1.5)).toBeNull();
    expect(fitLoess(points, NaN)).toBeNull();
  });

  test('< MIN_NEIGHBORS usable points → null (adequate sample support §5.3)', () => {
    expect(fitLoess([], 0.5)).toBeNull();
    expect(fitLoess([{ x: 0, y: 1 }, { x: 1, y: 2 }], 0.5)).toBeNull();
  });

  test('ignores null / non-finite points', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 1, y: null as any },
      { x: NaN, y: 10 },
      { x: 2, y: 2 },
      { x: 3, y: 3 },
      { x: 4, y: 4 },
      { x: 5, y: 5 },
    ];
    const smoother = fitLoess(points, 0.5)!;
    expect(smoother.n).toBe(5);
    expect(smoother.xMin).toBe(0);
    expect(smoother.xMax).toBe(5);
  });

  test('handles duplicate x — weighted mean is the fallback', () => {
    // Three observations all at x=1 with different y's; one at x=2.
    // Querying at x=1 should fall back to the weighted mean of the
    // three.
    const points = [
      { x: 1, y: 10 },
      { x: 1, y: 20 },
      { x: 1, y: 30 },
      { x: 2, y: 5 },
    ];
    const smoother = fitLoess(points, 0.75)!;
    const at1 = smoother.evaluate([1])[0] as number;
    // With tricube weighting over the three-at-x=1 subset + one at
    // x=2, the fitted value at x=1 should be close to the mean of
    // the three (20) rather than nonsensically extrapolating.
    expect(at1).toBeGreaterThan(5);
    expect(at1).toBeLessThan(30);
  });

  test('points are sorted internally — accepts unsorted input', () => {
    const shuffled = [
      { x: 3, y: 9 },
      { x: 0, y: 0 },
      { x: 2, y: 4 },
      { x: 4, y: 16 },
      { x: 1, y: 1 },
      { x: 5, y: 25 },
    ];
    const smoother = fitLoess(shuffled, 0.5)!;
    expect(smoother.xMin).toBe(0);
    expect(smoother.xMax).toBe(5);
    expect(smoother.n).toBe(6);
  });
});
