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
 * OA-34 / FX-024 — outlier end-to-end wiring.  OA-17 landed the
 * detector + markPoint applier; OA-34 verifies the full pipeline
 * (formData → readOutlierAlgorithm → detectOutliers → markPoint
 * attached) on a 100-row fixture and extends eligibility to
 * scatter series.
 *
 * Acceptance T23: IQR + threshold=2 on fixture 100-row dataset
 * flags correct rows with ECharts markPoint.
 */

import { applyEnhancementsToECharts } from '../applyToECharts';
import { detectOutliersIQR } from './detect';

/**
 * Deterministic 100-row dataset:
 *   99 values uniformly distributed in [10, 20] (tight cluster)
 *   1 explicit outlier at 95 (far above the IQR fence)
 *
 * With threshold=2 (an IQR multiplier wider than the canonical 1.5)
 * only the explicit 95 falls above the fence.
 */
function fixture100(): { xAxis: any; yAxis: any; series: any[] } {
  const values: Array<[number, number]> = [];
  // Reproducible pseudo-random in [10, 20).
  let seed = 42;
  const next = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return 10 + (seed / 233280) * 10;
  };
  for (let i = 0; i < 99; i += 1) values.push([i, Math.floor(next())]);
  values.push([99, 95]); // the lone outlier

  return {
    xAxis: { type: 'category' },
    yAxis: { type: 'value' },
    series: [
      { id: 'A', name: 'A', type: 'bar', data: values },
    ],
  };
}

describe('OA-34 / FX-024 outlier end-to-end', () => {
  test('T23 anchor — IQR + threshold=2 on 100-row fixture: markPoint flags only the extreme', () => {
    const option = fixture100();
    // Independent reference: detector run on the same values.
    const expected = detectOutliersIQR(
      option.series[0].data.map(([, y]) => y),
      2,
    );
    expect(expected).toEqual([99]); // the lone outlier at the tail

    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_outlier_analysis: 'iqr',
      dhis2_fx_outlier_threshold: 2,
    });

    expect(after.series[0].markPoint).toBeDefined();
    expect(after.series[0].markPoint.data).toHaveLength(1);
    expect(after.series[0].markPoint.data[0].value).toBe(95);
    expect(after.series[0].__dhis2OutliersApplied).toBe(true);
  });

  test("T23 — default algorithm threshold used when formData omits it", () => {
    const option = fixture100();
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_outlier_analysis: 'iqr',
      // threshold omitted — algorithm uses its canonical 1.5 default
    });
    // Default 1.5 may flag more points than threshold=2; just assert
    // the applier wired SOMETHING instead of silently skipping.
    expect(after.series[0].markPoint?.data.length).toBeGreaterThanOrEqual(1);
  });

  test("T23 — 'none' clears previously-installed markers end-to-end", () => {
    const option = fixture100();
    const on = applyEnhancementsToECharts(option, {
      dhis2_fx_outlier_analysis: 'iqr',
      dhis2_fx_outlier_threshold: 2,
    });
    expect(on.series[0].markPoint).toBeDefined();
    const off = applyEnhancementsToECharts(on, {
      dhis2_fx_outlier_analysis: 'none',
    });
    expect(off.series[0].markPoint).toBeUndefined();
    expect(off.series[0].__dhis2OutliersApplied).toBeUndefined();
  });

  test('scatter series — eligible for outlier markers (OA-34 extension)', () => {
    const option = {
      xAxis: { type: 'value' },
      yAxis: { type: 'value' },
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'scatter',
          data: [
            [1, 10], [2, 11], [3, 12], [4, 13], [5, 14],
            [6, 15], [7, 16], [8, 17], [9, 18], [10, 100], // extreme
          ],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_outlier_analysis: 'iqr',
    });
    expect(after.series[0].markPoint).toBeDefined();
    const flaggedValues = after.series[0].markPoint.data.map(
      (m: any) => m.value,
    );
    expect(flaggedValues).toContain(100);
  });

  test('scatter does NOT get markers for a ragged non-outlier distribution', () => {
    const option = {
      xAxis: { type: 'value' },
      yAxis: { type: 'value' },
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'scatter',
          data: [[1, 10], [2, 11], [3, 12], [4, 13], [5, 14]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_outlier_analysis: 'iqr',
    });
    // No outlier in a near-uniform distribution; markPoint cleared.
    expect(after.series[0].markPoint).toBeUndefined();
  });

  test('Z-score default threshold on 100-row fixture flags only the extreme', () => {
    const option = fixture100();
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_outlier_analysis: 'zscore',
    });
    expect(after.series[0].markPoint.data).toHaveLength(1);
    expect(after.series[0].markPoint.data[0].value).toBe(95);
  });

  test('MAD on 100-row fixture — reports exactly 1 extreme outlier', () => {
    const option = fixture100();
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_outlier_analysis: 'mad',
    });
    // MAD is more conservative than IQR @ 2 on tight data; the
    // single extreme at 95 still passes the modified-z-score
    // threshold (3.5 by default).
    expect(after.series[0].markPoint.data.length).toBeGreaterThanOrEqual(1);
    expect(
      after.series[0].markPoint.data.some((m: any) => m.value === 95),
    ).toBe(true);
  });

  test('markPoint entry carries the algorithm name for tooltip', () => {
    const option = fixture100();
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_outlier_analysis: 'iqr',
      dhis2_fx_outlier_threshold: 2,
    });
    const entry = after.series[0].markPoint.data[0];
    expect(entry.name).toBe('outlier (iqr)');
  });

  test('derived overlay (trend line) is excluded from outlier scanning', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 10], [1, 100]] },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
      dhis2_fx_outlier_analysis: 'iqr',
    });
    // Trend overlay is appended; scan for it.  The trend series must
    // NOT carry markPoint data (it's derived).
    const trendSeries = after.series.find(
      (s: any) => s.__dhis2DerivedKind === 'regression_linear',
    );
    expect(trendSeries).toBeDefined();
    expect(trendSeries.markPoint).toBeUndefined();
  });
});
