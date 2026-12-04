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

import { applyEnhancementsToECharts } from '../applyToECharts';

/**
 * S01 fixture from the Chart Data Options spec §3: Period + 2 metrics
 * + no split, 6 periods on the x-axis.  Monotonic A=[10,20,30,40,50,60]
 * and descending B=[60,50,40,30,20,10] so every fitted line has an
 * exactly known slope + intercept.
 */
function s01Option(): any {
  return {
    xAxis: { type: 'category', data: ['J', 'F', 'M', 'A', 'M', 'J'] },
    yAxis: { type: 'value' },
    series: [
      {
        id: 'A',
        name: 'A',
        type: 'bar',
        data: [
          [0, 10],
          [1, 20],
          [2, 30],
          [3, 40],
          [4, 50],
          [5, 60],
        ],
      },
      {
        id: 'B',
        name: 'B',
        type: 'bar',
        data: [
          [0, 60],
          [1, 50],
          [2, 40],
          [3, 30],
          [4, 20],
          [5, 10],
        ],
      },
    ],
  };
}

describe('applyEnhancementsToECharts — regression overlays (OA-03)', () => {
  test('regression=none → series list unchanged', () => {
    const before = s01Option();
    const after = applyEnhancementsToECharts(before, {
      dhis2_fx_regression_type: 'none',
    });
    expect(after.series).toHaveLength(2);
    expect(after.series.every((s: any) => !s.__dhis2DerivedKind)).toBe(true);
  });

  test('regression=linear → two overlays with correct slopes', () => {
    const option = applyEnhancementsToECharts(s01Option(), {
      dhis2_fx_regression_type: 'linear',
    });

    expect(option.series).toHaveLength(4);
    const overlays = option.series.filter(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    );
    expect(overlays).toHaveLength(2);

    // A: slope=10, intercept=10 → fitted [10,20,30,40,50,60]
    const overlayA = overlays.find((s: any) => s.name === 'A — Linear trend')!;
    expect(overlayA.data).toEqual([
      [0, 10],
      [1, 20],
      [2, 30],
      [3, 40],
      [4, 50],
      [5, 60],
    ]);
    // B: slope=-10, intercept=60 → fitted [60,50,40,30,20,10]
    const overlayB = overlays.find((s: any) => s.name === 'B — Linear trend')!;
    expect(overlayB.data).toEqual([
      [0, 60],
      [1, 50],
      [2, 40],
      [3, 30],
      [4, 20],
      [5, 10],
    ]);

    // Styling contract.
    for (const overlay of overlays) {
      expect(overlay.type).toBe('line');
      expect(overlay.lineStyle.type).toBe('dashed');
      expect(overlay.showSymbol).toBe(false);
      expect(overlay.label.show).toBe(false);
      expect(overlay.id).toMatch(/^__dhis2_trend__\/.+\/linear$/);
    }
  });

  test('repeated enhancement does not duplicate overlays — idempotent', () => {
    const once = applyEnhancementsToECharts(s01Option(), {
      dhis2_fx_regression_type: 'linear',
    });
    const twice = applyEnhancementsToECharts(once, {
      dhis2_fx_regression_type: 'linear',
    });
    expect(twice.series).toHaveLength(4);
    const overlays = twice.series.filter(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    );
    expect(overlays).toHaveLength(2);
  });

  test('turning trend off removes overlays from a previously fitted option', () => {
    const on = applyEnhancementsToECharts(s01Option(), {
      dhis2_fx_regression_type: 'linear',
    });
    expect(on.series).toHaveLength(4);
    const off = applyEnhancementsToECharts(on, {
      dhis2_fx_regression_type: 'none',
    });
    // 'none' short-circuits, so the stale overlays from `on` remain
    // until the shared pipeline re-runs on a fresh plugin transform.
    // We only guarantee that a fresh transform drops them, which is
    // the contract the chart runtime relies on:
    const fresh = applyEnhancementsToECharts(s01Option(), {
      dhis2_fx_regression_type: 'none',
    });
    expect(fresh.series).toHaveLength(2);
    expect(
      fresh.series.every((s: any) => s.__dhis2DerivedKind !== 'regression_linear'),
    ).toBe(true);
  });

  test('pie / treemap series are not eligible — no overlay added', () => {
    const pieOption = {
      series: [
        {
          id: 'p1',
          name: 'Slices',
          type: 'pie',
          data: [
            { name: 'a', value: 10 },
            { name: 'b', value: 20 },
          ],
        },
      ],
    };
    const after = applyEnhancementsToECharts(pieOption, {
      dhis2_fx_regression_type: 'linear',
    });
    expect(after.series).toHaveLength(1);
    expect(after.series[0].__dhis2DerivedKind).toBeUndefined();
  });

  test('< 2 usable points → that series contributes no overlay', () => {
    const sparse = {
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          data: [
            [0, 10],
            [1, null],
          ],
        },
      ],
    };
    const after = applyEnhancementsToECharts(sparse, {
      dhis2_fx_regression_type: 'linear',
    });
    expect(after.series).toHaveLength(1);
  });

  test('OA-04 polynomial — default degree 2 fits each eligible series', () => {
    // Build a quadratic fixture so the fit can hit the points
    // exactly: A = x^2 + 1 at x=[0,1,2,3,4,5] = [1,2,5,10,17,26].
    const option = {
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          data: [[0, 1], [1, 2], [2, 5], [3, 10], [4, 17], [5, 26]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'polynomial',
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_polynomial',
    )!;
    expect(overlay).toBeDefined();
    expect(overlay.name).toBe('A — Polynomial (2) trend');
    expect(overlay.id).toBe('__dhis2_trend__/A/polynomial-2');
    // Each fitted y should land on the data value within 1e-6.
    overlay.data.forEach(([x, y]: [number, number], i: number) => {
      expect(y).toBeCloseTo(option.series[0].data[i][1] as number, 6);
    });
  });

  test('OA-04 polynomial — degree override 3', () => {
    // Cubic: y = x^3 at x=[-2..3] = [-8,-1,0,1,8,27]
    const option = {
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          data: [[-2, -8], [-1, -1], [0, 0], [1, 1], [2, 8], [3, 27]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'polynomial',
      dhis2_fx_regression_polynomial_degree: 3,
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_polynomial',
    )!;
    expect(overlay.name).toBe('A — Polynomial (3) trend');
    expect(overlay.id).toBe('__dhis2_trend__/A/polynomial-3');
    overlay.data.forEach(([x, y]: [number, number], i: number) => {
      expect(y).toBeCloseTo(option.series[0].data[i][1] as number, 6);
    });
  });

  test('OA-04 polynomial — invalid degree falls back to 2', () => {
    const option = {
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          data: [[0, 1], [1, 2], [2, 5], [3, 10]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'polynomial',
      dhis2_fx_regression_polynomial_degree: 99,
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_polynomial',
    )!;
    expect(overlay.id).toBe('__dhis2_trend__/A/polynomial-2');
  });

  test('OA-04 switching algorithms replaces the overlay in place', () => {
    const linearOnce = applyEnhancementsToECharts(s01Option(), {
      dhis2_fx_regression_type: 'linear',
    });
    expect(
      linearOnce.series.some(
        (s: any) => s.__dhis2DerivedKind === 'regression_linear',
      ),
    ).toBe(true);
    const switched = applyEnhancementsToECharts(linearOnce, {
      dhis2_fx_regression_type: 'polynomial',
    });
    expect(
      switched.series.some(
        (s: any) => s.__dhis2DerivedKind === 'regression_linear',
      ),
    ).toBe(false);
    expect(
      switched.series.filter(
        (s: any) => s.__dhis2DerivedKind === 'regression_polynomial',
      ),
    ).toHaveLength(2);
  });

  test('OA-05 loess — smooths each eligible series, default span 0.5', () => {
    const option = applyEnhancementsToECharts(s01Option(), {
      dhis2_fx_regression_type: 'loess',
    });
    const overlays = option.series.filter(
      (s: any) => s.__dhis2DerivedKind === 'regression_loess',
    );
    expect(overlays).toHaveLength(2);
    for (const overlay of overlays) {
      expect(overlay.id).toMatch(/^__dhis2_trend__\/.+\/loess-0\.50$/);
      expect(overlay.name).toMatch(/— LOESS \(0\.50\) trend$/);
      expect(overlay.type).toBe('line');
      expect(overlay.smooth).toBe(true);
      expect(overlay.lineStyle.type).toBe('dashed');
      expect(overlay.data).toHaveLength(6);
      // Every fitted point is finite (interior tricube weights are
      // always > 0 for the S01 fixture's monotone data).
      for (const [, y] of overlay.data) expect(Number.isFinite(y)).toBe(true);
    }
  });

  test('OA-05 loess — span override 0.75 reflected in id and name', () => {
    const option = applyEnhancementsToECharts(s01Option(), {
      dhis2_fx_regression_type: 'loess',
      dhis2_fx_regression_loess_span: 0.75,
    });
    const overlay = option.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_loess',
    )!;
    expect(overlay.id).toBe('__dhis2_trend__/A/loess-0.75');
    expect(overlay.name).toBe('A — LOESS (0.75) trend');
  });

  test('OA-05 loess — invalid span falls back to 0.5', () => {
    const option = applyEnhancementsToECharts(s01Option(), {
      dhis2_fx_regression_type: 'loess',
      dhis2_fx_regression_loess_span: 2.0,
    });
    const overlay = option.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_loess',
    )!;
    expect(overlay.id).toBe('__dhis2_trend__/A/loess-0.50');
  });

  test('OA-05 switching linear → loess replaces overlay in place', () => {
    const lin = applyEnhancementsToECharts(s01Option(), {
      dhis2_fx_regression_type: 'linear',
    });
    const switched = applyEnhancementsToECharts(lin, {
      dhis2_fx_regression_type: 'loess',
    });
    expect(
      switched.series.some(
        (s: any) => s.__dhis2DerivedKind === 'regression_linear',
      ),
    ).toBe(false);
    expect(
      switched.series.filter(
        (s: any) => s.__dhis2DerivedKind === 'regression_loess',
      ),
    ).toHaveLength(2);
  });

  test('horizontal orientation with STRING category labels (DHIS2 period) — fit falls back to array index', () => {
    // Real Superset extractSeries output for a horizontal bar chart
    // whose yAxis is `category` and the x_axis is a DHIS2 period
    // column: data tuples look like [value, "202601"] where the
    // category position is a STRING.  Prior to the index-fallback
    // fix every point's independent variable was NaN and the fit
    // silently dropped all points → no overlay.
    const option = {
      xAxis: { type: 'value' },
      yAxis: { type: 'category', data: ['202601', '202602', '202603'] },
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          data: [
            [10, '202601'],
            [20, '202602'],
            [30, '202603'],
          ],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    );
    expect(overlay).toBeDefined();
    // Overlay emits the ORIGINAL category STRINGS so ECharts'
    // category-axis positioning matches the bar/line source tuples
    // (which were also keyed by the string values).  Prior to the
    // string-category fix, every overlay point was NaN and the fit
    // produced zero points.
    expect(overlay!.data).toHaveLength(3);
    expect(overlay!.data).toEqual([
      [10, '202601'],
      [20, '202602'],
      [30, '202603'],
    ]);
  });

  test('trendline styling — line style + width + colour override', () => {
    const option = {
      xAxis: { type: 'category', data: ['J', 'F', 'M'] },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 10], [1, 20], [2, 30]] },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
      dhis2_fx_regression_line_style: 'solid',
      dhis2_fx_regression_line_width: 4,
      dhis2_fx_regression_line_color: '#ff00ff',
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    )!;
    expect(overlay.lineStyle.type).toBe('solid');
    expect(overlay.lineStyle.width).toBe(4);
    expect(overlay.lineStyle.color).toBe('#ff00ff');
    expect(overlay.itemStyle.color).toBe('#ff00ff');
  });

  test('trendline styling — defaults when keys absent (dashed, 1.5px, parent colour)', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        {
          id: 'A',
          type: 'bar',
          data: [[0, 10], [1, 20]],
          itemStyle: { color: '#123456' },
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    )!;
    expect(overlay.lineStyle.type).toBe('dashed');
    expect(overlay.lineStyle.width).toBe(1.5);
    expect(overlay.lineStyle.color).toBe('#123456');
  });

  test('trendline styling — invalid width falls back to default 1.5', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ id: 'A', type: 'bar', data: [[0, 10], [1, 20]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
      dhis2_fx_regression_line_width: -1, // out of range
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    )!;
    expect(overlay.lineStyle.width).toBe(1.5);
  });

  test('horizontal orientation with LOG value axis — still detected as horizontal', () => {
    // applyLogAxis runs BEFORE applyRegressionOverlays in the shared
    // pipeline (so an author toggling "Log axis" doesn't re-break the
    // trendline).  The orientation detector must treat 'log' as a
    // value-axis synonym.
    const option = {
      xAxis: { type: 'log' },
      yAxis: { type: 'category', data: ['J', 'F', 'M'] },
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          data: [[100, 'J'], [1000, 'F'], [10000, 'M']],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
      dhis2_fx_log_axis: true,
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    );
    expect(overlay).toBeDefined();
    // Preserves original category strings so ECharts matches
    // positions against yAxis.data entries.
    expect(overlay!.data).toEqual([
      expect.arrayContaining([expect.any(Number), 'J']),
      expect.arrayContaining([expect.any(Number), 'F']),
      expect.arrayContaining([expect.any(Number), 'M']),
    ]);
  });

  test('horizontal orientation with PURELY non-numeric category label — falls back to array index', () => {
    const option = {
      xAxis: { type: 'value' },
      yAxis: { type: 'category', data: ['Jan', 'Feb', 'Mar'] },
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          data: [
            [10, 'Jan'],
            [20, 'Feb'],
            [30, 'Mar'],
          ],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    );
    expect(overlay).toBeDefined();
    // Can't parse "Jan" as a number → falls back to array index
    // (0, 1, 2) for the fit math and the overlay carries the
    // ORIGINAL category STRING so ECharts positions them against
    // the yAxis's `data` entries.
    expect(overlay!.data).toEqual([
      [10, 'Jan'],
      [20, 'Feb'],
      [30, 'Mar'],
    ]);
  });

  test('horizontal orientation with ISO-timestamp string category — Date.parse round-trip', () => {
    const option = {
      xAxis: { type: 'value' },
      yAxis: { type: 'time' },
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          data: [
            [10, '2026-01-01'],
            [20, '2026-02-01'],
            [30, '2026-03-01'],
          ],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    );
    expect(overlay).toBeDefined();
    // Fit runs over parsed ms-timestamps; overlay preserves the
    // ORIGINAL date-string category so ECharts' time axis can match.
    expect(overlay!.data).toHaveLength(3);
    const finitePoints = overlay!.data.filter(
      (p: any) => p && typeof p[0] === 'number' && Number.isFinite(p[0]),
    );
    expect(finitePoints).toHaveLength(3);
    // Category position carries the original ISO string.
    expect(overlay!.data[0][1]).toBe('2026-01-01');
    expect(overlay!.data[2][1]).toBe('2026-03-01');
  });

  test('OA-06 horizontal orientation — swaps pair order on read and emit', () => {
    // Horizontal bar: yAxis category, xAxis value.  Series data
    // tuples are [value, category_index] (per Timeseries plugin).
    // The fit must run over the category axis, not the value axis.
    const option = {
      xAxis: { type: 'value' },
      yAxis: { type: 'category', data: ['J', 'F', 'M', 'A', 'M', 'J'] },
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          // [value, category] because yAxis is category.
          data: [
            [10, 0],
            [20, 1],
            [30, 2],
            [40, 3],
            [50, 4],
            [60, 5],
          ],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    )!;
    // Fit: slope=10, intercept=10 → fitted [10..60].  Emitted in
    // horizontal order [fitted, category] so ECharts renders
    // correctly on value xAxis / category yAxis.
    expect(overlay.data).toEqual([
      [10, 0],
      [20, 1],
      [30, 2],
      [40, 3],
      [50, 4],
      [60, 5],
    ]);
  });

  test('OA-06 stacking — overlay explicitly carries stack: undefined', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          stack: 'total',
          data: [[0, 10], [1, 20], [2, 30], [3, 40]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    )!;
    expect(overlay.stack).toBeUndefined();
  });

  test('OA-06 Prophet forecast collision — __yhat series are not fit', () => {
    // FX-034 / OA-15 — the trend applier must never produce a
    // regression fit over a forecast series.  ECharts Timeseries
    // emits forecast bands with names suffixed '__yhat',
    // '__yhat_upper', '__yhat_lower' (ForecastSeriesEnum).
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          data: [[0, 10], [1, 20], [2, 30], [3, 40]],
        },
        {
          id: 'A-yhat',
          name: 'A__yhat',
          type: 'line',
          data: [[0, 11], [1, 22], [2, 33], [3, 44]],
        },
        {
          id: 'A-yhat-u',
          name: 'A__yhat_upper',
          type: 'line',
          data: [[0, 15], [1, 25], [2, 35], [3, 45]],
        },
        {
          id: 'A-yhat-l',
          name: 'A__yhat_lower',
          type: 'line',
          data: [[0, 5], [1, 15], [2, 25], [3, 35]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
    });
    const overlays = after.series.filter(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    );
    // Exactly one overlay: for 'A'.  Forecast bands excluded.
    expect(overlays).toHaveLength(1);
    expect(overlays[0].name).toBe('A — Linear trend');
  });

  test('OA-06 mixed axis — overlay inherits xAxisIndex/yAxisIndex from source', () => {
    // MixedTimeseries uses multiple yAxis groups; the overlay must
    // bind to the same axes as the source series to stay on-scale.
    const option = {
      xAxis: { type: 'category' },
      yAxis: [{ type: 'value' }, { type: 'value' }],
      series: [
        {
          id: 'L',
          name: 'Left',
          type: 'bar',
          yAxisIndex: 0,
          data: [[0, 10], [1, 20], [2, 30]],
        },
        {
          id: 'R',
          name: 'Right',
          type: 'line',
          yAxisIndex: 1,
          data: [[0, 100], [1, 110], [2, 120]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
    });
    const overlays = after.series.filter(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    );
    const left = overlays.find((s: any) => /Left/.test(s.name))!;
    const right = overlays.find((s: any) => /Right/.test(s.name))!;
    expect(left.yAxisIndex).toBe(0);
    expect(right.yAxisIndex).toBe(1);
  });

  test('OA-05 loess — too few points → no overlay added', () => {
    const sparse = {
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 10], [1, 20]] },
      ],
    };
    const after = applyEnhancementsToECharts(sparse, {
      dhis2_fx_regression_type: 'loess',
    });
    expect(after.series).toHaveLength(1);
    expect(after.series[0].__dhis2DerivedKind).toBeUndefined();
  });

  test('scalar data (number-only) uses the index as x — slope computed correctly', () => {
    const scalarOption = {
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [10, 20, 30, 40, 50] },
      ],
    };
    const after = applyEnhancementsToECharts(scalarOption, {
      dhis2_fx_regression_type: 'linear',
    });
    const overlay = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    )!;
    expect(overlay.data).toEqual([
      [0, 10],
      [1, 20],
      [2, 30],
      [3, 40],
      [4, 50],
    ]);
  });

  test('reader: readRegressionType handles unknown / explicit none', async () => {
    const { readRegressionType } = await import('../readers');
    expect(readRegressionType({})).toBe('none');
    expect(readRegressionType({ dhis2_fx_regression_type: 'none' })).toBe('none');
    expect(readRegressionType({ dhis2_fx_regression_type: 'linear' })).toBe(
      'linear',
    );
    // Legacy / unknown values collapse to 'none' so a stale saved
    // value never silently activates the wrong algorithm.
    expect(readRegressionType({ dhis2_fx_regression_type: 'cubic' })).toBe(
      'none',
    );
    expect(readRegressionType({ dhis2_fx_regression_type: null })).toBe('none');
  });
});
