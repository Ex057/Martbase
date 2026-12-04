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

function bars(
  seriesList: Array<{ id: string; name: string; data: any[] }>,
): any {
  return {
    xAxis: { type: 'category' },
    yAxis: { type: 'value' },
    series: seriesList.map(s => ({ ...s, type: 'bar' })),
  };
}

describe('applySeriesLimitAndSort (OA-10 / FX-022)', () => {
  test('T11 canonical fixture — top-5 by descending metric total', () => {
    // 6 series with totals 60/50/40/30/20/10.  Limit to 5 → drop
    // the smallest; order descending.
    const option = bars([
      { id: 'A', name: 'A', data: [[0, 60]] },
      { id: 'B', name: 'B', data: [[0, 50]] },
      { id: 'C', name: 'C', data: [[0, 40]] },
      { id: 'D', name: 'D', data: [[0, 30]] },
      { id: 'E', name: 'E', data: [[0, 20]] },
      { id: 'F', name: 'F', data: [[0, 10]] },
    ]);
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_series_limit: 5,
      dhis2_fx_sort_direction: 'descending',
    });
    expect(after.series).toHaveLength(5);
    expect(after.series.map((s: any) => s.id)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'E',
    ]);
  });

  test('ascending order — smallest first', () => {
    const option = bars([
      { id: 'A', name: 'A', data: [[0, 60]] },
      { id: 'B', name: 'B', data: [[0, 10]] },
      { id: 'C', name: 'C', data: [[0, 30]] },
    ]);
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_sort_direction: 'ascending',
    });
    expect(after.series.map((s: any) => s.id)).toEqual(['B', 'C', 'A']);
  });

  test('manual direction — preserves input order, limit still trims', () => {
    const option = bars([
      { id: 'A', name: 'A', data: [[0, 10]] },
      { id: 'B', name: 'B', data: [[0, 60]] },
      { id: 'C', name: 'C', data: [[0, 30]] },
    ]);
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_sort_direction: 'manual',
      dhis2_fx_series_limit: 2,
    });
    expect(after.series.map((s: any) => s.id)).toEqual(['A', 'B']);
  });

  test('ties preserve input order (stable)', () => {
    const option = bars([
      { id: 'A', name: 'A', data: [[0, 20]] },
      { id: 'B', name: 'B', data: [[0, 20]] },
      { id: 'C', name: 'C', data: [[0, 10]] },
    ]);
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_sort_direction: 'descending',
    });
    expect(after.series.map((s: any) => s.id)).toEqual(['A', 'B', 'C']);
  });

  test('ignores nulls when ranking', () => {
    const option = bars([
      { id: 'A', name: 'A', data: [[0, 10], [1, null], [2, 20]] }, // total 30
      { id: 'B', name: 'B', data: [[0, null], [1, 50], [2, 50]] }, // total 100
    ]);
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_sort_direction: 'descending',
    });
    expect(after.series.map((s: any) => s.id)).toEqual(['B', 'A']);
  });

  test('horizontal orientation — ranks by value (datum[0])', () => {
    const option = {
      xAxis: { type: 'value' },
      yAxis: { type: 'category', data: ['J'] },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[10, 0]] },
        { id: 'B', name: 'B', type: 'bar', data: [[50, 0]] },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_sort_direction: 'descending',
    });
    expect(after.series.map((s: any) => s.id)).toEqual(['B', 'A']);
  });

  test('scalar data format — accumulates for ranking', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [10, 20, 30] },   // 60
        { id: 'B', name: 'B', type: 'bar', data: [1, 2, 3] },      // 6
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_sort_direction: 'descending',
    });
    expect(after.series.map((s: any) => s.id)).toEqual(['A', 'B']);
  });

  test('neither sort nor limit — pass-through', () => {
    const option = bars([
      { id: 'A', name: 'A', data: [[0, 10]] },
      { id: 'B', name: 'B', data: [[0, 60]] },
    ]);
    const after = applyEnhancementsToECharts(option, {});
    expect(after.series.map((s: any) => s.id)).toEqual(['A', 'B']);
  });

  test('derived overlays + forecast bands stay with their parent', () => {
    // Build an option with trend overlays by running regression
    // first.  Then apply series limit — the dropped series should
    // lose its overlay too.
    const option = bars([
      { id: 'A', name: 'A', data: [[0, 10], [1, 20], [2, 30]] },   // 60
      { id: 'B', name: 'B', data: [[0, 1], [1, 2], [2, 3]] },       // 6
    ]);
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
      dhis2_fx_series_limit: 1,
      dhis2_fx_sort_direction: 'descending',
    });
    // Only A survives as an original + its trend overlay.
    expect(after.series).toHaveLength(2);
    expect(after.series[0].id).toBe('A');
    expect(after.series[1].__dhis2DerivedKind).toBe('regression_linear');
    expect(after.series[1].id).toBe('__dhis2_trend__/A/linear');
  });

  test('forecast bands follow their base series through limit', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 100]] },
        {
          id: 'A-u',
          name: 'A__yhat_upper',
          type: 'line',
          data: [[0, 110]],
        },
        { id: 'B', name: 'B', type: 'bar', data: [[0, 10]] },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_series_limit: 1,
      dhis2_fx_sort_direction: 'descending',
    });
    // Keep A + its __yhat_upper; drop B.
    const names = after.series.map((s: any) => s.name);
    expect(names).toEqual(['A', 'A__yhat_upper']);
  });

  test('idempotent — a second pass with same params is a no-op', () => {
    const option = bars([
      { id: 'A', name: 'A', data: [[0, 60]] },
      { id: 'B', name: 'B', data: [[0, 10]] },
      { id: 'C', name: 'C', data: [[0, 30]] },
    ]);
    const once = applyEnhancementsToECharts(option, {
      dhis2_fx_sort_direction: 'descending',
      dhis2_fx_series_limit: 2,
    });
    const twice = applyEnhancementsToECharts(once, {
      dhis2_fx_sort_direction: 'descending',
      dhis2_fx_series_limit: 2,
    });
    expect(twice.series.map((s: any) => s.id)).toEqual(['A', 'C']);
  });

  test('empty series list — pass-through', () => {
    const after = applyEnhancementsToECharts(
      { xAxis: {}, yAxis: {}, series: [] },
      { dhis2_fx_sort_direction: 'descending', dhis2_fx_series_limit: 5 },
    );
    expect(after.series).toEqual([]);
  });
});
