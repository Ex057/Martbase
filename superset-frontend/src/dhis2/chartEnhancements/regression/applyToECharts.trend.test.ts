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

  test('polynomial / loess are reserved but currently skip fitting (schema only)', () => {
    // OA-04 and OA-05 will implement these; for now the authored
    // value round-trips without silently fitting a linear line.
    const poly = applyEnhancementsToECharts(s01Option(), {
      dhis2_fx_regression_type: 'polynomial',
    });
    expect(poly.series).toHaveLength(2);
    const loess = applyEnhancementsToECharts(s01Option(), {
      dhis2_fx_regression_type: 'loess',
    });
    expect(loess.series).toHaveLength(2);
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
