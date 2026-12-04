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

function vertical(data: any[]): any {
  return {
    xAxis: { type: 'category' },
    yAxis: { type: 'value' },
    series: [{ id: 'A', name: 'A', type: 'bar', data }],
  };
}

describe('applyCumulativeValues (OA-07 / FX-002)', () => {
  test('T06 canonical fixture — A=[10,20,30], B=[3,4,5] → cumulative', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 10], [1, 20], [2, 30]] },
        { id: 'B', name: 'B', type: 'bar', data: [[0, 3], [1, 4], [2, 5]] },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_cumulative_values: true,
    });
    const a = after.series.find((s: any) => s.id === 'A')!;
    const b = after.series.find((s: any) => s.id === 'B')!;
    expect(a.data).toEqual([[0, 10], [1, 30], [2, 60]]);
    expect(b.data).toEqual([[0, 3], [1, 7], [2, 12]]);
    expect(a.__dhis2CumulativeApplied).toBe(true);
    expect(b.__dhis2CumulativeApplied).toBe(true);
  });

  test('disabled → data unchanged', () => {
    const option = vertical([[0, 10], [1, 20], [2, 30]]);
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_cumulative_values: false,
    });
    expect(after.series[0].data).toEqual([[0, 10], [1, 20], [2, 30]]);
    expect(after.series[0].__dhis2CumulativeApplied).toBeUndefined();
  });

  test('idempotent — repeated enhancement does not re-accumulate', () => {
    const once = applyEnhancementsToECharts(
      vertical([[0, 10], [1, 20], [2, 30]]),
      { dhis2_fx_cumulative_values: true },
    );
    const twice = applyEnhancementsToECharts(once, {
      dhis2_fx_cumulative_values: true,
    });
    expect(twice.series[0].data).toEqual([[0, 10], [1, 30], [2, 60]]);
  });

  test('scalar data format accumulates correctly', () => {
    const option = {
      xAxis: { type: 'category', data: ['J', 'F', 'M'] },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [10, 20, 30] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_cumulative_values: true,
    });
    expect(after.series[0].data).toEqual([10, 30, 60]);
  });

  test('null preserves a gap and keeps the accumulator unchanged', () => {
    const option = vertical([[0, 10], [1, null], [2, 20]]);
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_cumulative_values: true,
    });
    // Null stays null (gap); accumulator holds at 10 through the gap.
    expect(after.series[0].data).toEqual([[0, 10], [1, null], [2, 30]]);
  });

  test('horizontal — accumulator indexes the value slot (datum[0])', () => {
    const option = {
      xAxis: { type: 'value' },
      yAxis: { type: 'category', data: ['J', 'F', 'M'] },
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          // [value, category] for horizontal.
          data: [[10, 0], [20, 1], [30, 2]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_cumulative_values: true,
    });
    expect(after.series[0].data).toEqual([[10, 0], [30, 1], [60, 2]]);
  });

  test('pie / treemap are not eligible — unchanged', () => {
    const option = {
      series: [
        {
          id: 'p',
          name: 'p',
          type: 'pie',
          data: [{ name: 'a', value: 10 }, { name: 'b', value: 20 }],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_cumulative_values: true,
    });
    expect(after.series[0].data).toEqual([
      { name: 'a', value: 10 },
      { name: 'b', value: 20 },
    ]);
    expect(after.series[0].__dhis2CumulativeApplied).toBeUndefined();
  });

  test('forecast bands __yhat are excluded', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 10], [1, 20]] },
        { id: 'A-u', name: 'A__yhat_upper', type: 'line', data: [[0, 15], [1, 25]] },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_cumulative_values: true,
    });
    expect(after.series[0].data).toEqual([[0, 10], [1, 30]]);
    expect(after.series[1].data).toEqual([[0, 15], [1, 25]]);
  });

  test('derived overlays (trend lines) are not re-accumulated', () => {
    // Order matters: regression runs after cumulative in the pipeline,
    // so the trend overlay itself appears in the series AFTER
    // cumulative has already run.  Confirm cumulative skips anything
    // marked __dhis2DerivedKind if a future pass runs again.
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        {
          id: 'A',
          name: 'A — Linear trend',
          type: 'line',
          data: [[0, 10], [1, 20], [2, 30]],
          __dhis2DerivedKind: 'regression_linear',
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_cumulative_values: true,
    });
    expect(after.series[0].data).toEqual([[0, 10], [1, 20], [2, 30]]);
  });

  test('native rolling cumsum collision — cumulative short-circuits', () => {
    const option = vertical([[0, 10], [1, 20], [2, 30]]);
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_cumulative_values: true,
      rolling_type: 'cumsum',
    });
    expect(after.series[0].data).toEqual([[0, 10], [1, 20], [2, 30]]);
    expect(after.series[0].__dhis2CumulativeApplied).toBeUndefined();
  });

  test('combined with linear trend — fit runs on the cumulative values', () => {
    // Pipeline: cumulative BEFORE regression.  Linear fit against
    // the cumulative series should reflect the accumulated slope,
    // not the raw slope.
    const option = vertical([[0, 10], [1, 20], [2, 30]]);
    // Raw slope = 10; cumulative = [10, 30, 60], slope = 25.
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_cumulative_values: true,
      dhis2_fx_regression_type: 'linear',
    });
    const trend = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    )!;
    // Intercept + slope: mean(cumulative) = 100/3 ≈ 33.33;
    // slope = Σ(x-x̄)(y-ȳ) / Σ(x-x̄)² = 25; intercept = 33.33 - 25*1 = 8.33.
    // Fitted values at x=[0,1,2]: 8.33, 33.33, 58.33.
    expect(trend.data[0][1]).toBeCloseTo(8.333, 2);
    expect(trend.data[1][1]).toBeCloseTo(33.333, 2);
    expect(trend.data[2][1]).toBeCloseTo(58.333, 2);
  });
});
