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
 * OA-36 / FX-029 — per-panel enhancement.
 *
 * Audit §3 FX-029: "Faceting docs acknowledge pre-pivoted Cartesian
 * limitations; ensure enhancements apply independently within
 * panels and not only outer chart."
 *
 * The facet wrapper (`applyFacetedTransformProps`) runs the host
 * plugin's own transformProps ONCE PER FACET with partitioned
 * data.  Since each plugin's transformProps ends by calling
 * `applyEnhancementsToECharts`, the shared pipeline fires per
 * facet — trend lines fit each panel's observations
 * independently, cumulative resets per panel, reference lines
 * appear on every panel, outlier markers scan each panel.
 *
 * This test suite simulates the per-facet invocation directly so
 * we can pin the contract without the full plugin-runtime
 * dependency graph.
 */

import { applyEnhancementsToECharts } from './applyToECharts';
import { DERIVED_KIND_MARKER } from './derivedSeries';

/**
 * Build the "option that a plugin's transformProps would hand off
 * for a given facet" shape.  Each facet owns its own series list;
 * the facet wrapper gives each panel a disjoint slice.
 */
function panelOption(values: number[]): any {
  return {
    xAxis: { type: 'category' },
    yAxis: { type: 'value' },
    series: [
      {
        id: 'A',
        name: 'A',
        type: 'bar',
        data: values.map((v, i) => [i, v]),
      },
    ],
  };
}

describe('OA-36 / FX-029 per-panel enhancement', () => {
  // ---- Trend line fits each panel's data independently ------------
  test('T05 facet subset — regression fits per facet, not across facets', () => {
    const panels = [
      panelOption([10, 20, 30]),        // slope = 10
      panelOption([5, 5, 5]),           // slope = 0
      panelOption([100, 50, 0]),        // slope = -50
    ];
    const formData = { dhis2_fx_regression_type: 'linear' };
    const results = panels.map(p => applyEnhancementsToECharts(p, formData));

    // Each panel gets its own regression overlay — fitted slope
    // matches the panel's own data.
    for (let i = 0; i < 3; i += 1) {
      const trend = results[i].series.find(
        (s: any) => s[DERIVED_KIND_MARKER] === 'regression_linear',
      );
      expect(trend).toBeDefined();
    }
    // Panel 0: fitted y = 10 + 10x → data [[0,10],[1,20],[2,30]]
    const panel0Trend = results[0].series.find(
      (s: any) => s[DERIVED_KIND_MARKER] === 'regression_linear',
    );
    expect(panel0Trend.data).toEqual([
      [0, 10],
      [1, 20],
      [2, 30],
    ]);
    // Panel 1: flat → slope 0, intercept 5
    const panel1Trend = results[1].series.find(
      (s: any) => s[DERIVED_KIND_MARKER] === 'regression_linear',
    );
    expect(panel1Trend.data).toEqual([
      [0, 5],
      [1, 5],
      [2, 5],
    ]);
    // Panel 2: slope -50, intercept 100
    const panel2Trend = results[2].series.find(
      (s: any) => s[DERIVED_KIND_MARKER] === 'regression_linear',
    );
    expect(panel2Trend.data).toEqual([
      [0, 100],
      [1, 50],
      [2, 0],
    ]);
  });

  // ---- Reference lines appear on every panel ---------------------
  test('T05 — target line at y=50 lands on every panel', () => {
    const panels = [panelOption([10, 20, 30]), panelOption([40, 50, 60])];
    const formData = { dhis2_fx_target_line_value: 50 };
    const results = panels.map(p => applyEnhancementsToECharts(p, formData));
    for (const option of results) {
      const refs = option.series[0].markLine?.data ?? [];
      expect(refs).toHaveLength(1);
      expect(refs[0].yAxis).toBe(50);
    }
  });

  // ---- Cumulative resets per panel --------------------------------
  test('cumulative accumulates within each panel; no cross-panel carry', () => {
    const panels = [panelOption([10, 20, 30]), panelOption([5, 5, 5])];
    const formData = { dhis2_fx_cumulative_values: true };
    const results = panels.map(p => applyEnhancementsToECharts(p, formData));
    // Panel 0: [10, 20, 30] → [10, 30, 60]
    expect(results[0].series[0].data).toEqual([
      [0, 10],
      [1, 30],
      [2, 60],
    ]);
    // Panel 1: [5, 5, 5] → [5, 10, 15] — independent accumulator
    expect(results[1].series[0].data).toEqual([
      [0, 5],
      [1, 10],
      [2, 15],
    ]);
  });

  // ---- Outlier markers scan each panel independently -------------
  test('outlier IQR runs on each panel independently', () => {
    // Panel 0 has a clear outlier (data spread to give IQR > 0);
    // panel 1 is tight — no outlier.
    const panels = [
      panelOption([10, 11, 12, 13, 14, 15, 16, 17, 18, 95]),
      panelOption([10, 11, 12, 13, 14]),
    ];
    const formData = { dhis2_fx_outlier_analysis: 'iqr' };
    const results = panels.map(p => applyEnhancementsToECharts(p, formData));
    expect(results[0].series[0].markPoint?.data).toBeDefined();
    expect(
      results[0].series[0].markPoint.data.some((m: any) => m.value === 95),
    ).toBe(true);
    // Panel 1: no outlier → markPoint absent / empty.
    expect(results[1].series[0].markPoint).toBeUndefined();
  });

  // ---- Per-metric colors stable across panels --------------------
  test('per-metric colors stick by identity across all panels', () => {
    const panels = [panelOption([10, 20]), panelOption([30, 40])];
    const formData = {
      dhis2_fx_per_metric_colors: [{ metricKey: 'A', colour: '#e91e63' }],
    };
    const results = panels.map(p => applyEnhancementsToECharts(p, formData));
    for (const option of results) {
      expect(option.series[0].itemStyle.color).toBe('#e91e63');
    }
  });

  // ---- Series-limit applies within each panel --------------------
  test('series limit + sort runs within each panel', () => {
    // Each panel has 3 series of its own; limit to 2, descending.
    const panels = [
      {
        xAxis: { type: 'category' },
        yAxis: { type: 'value' },
        series: [
          { id: 'A1', name: 'A', type: 'bar', data: [[0, 10]] },
          { id: 'B1', name: 'B', type: 'bar', data: [[0, 30]] },
          { id: 'C1', name: 'C', type: 'bar', data: [[0, 5]] },
        ],
      },
      {
        xAxis: { type: 'category' },
        yAxis: { type: 'value' },
        series: [
          { id: 'A2', name: 'A', type: 'bar', data: [[0, 100]] },
          { id: 'B2', name: 'B', type: 'bar', data: [[0, 1]] },
          { id: 'C2', name: 'C', type: 'bar', data: [[0, 50]] },
        ],
      },
    ];
    const formData = {
      dhis2_fx_sort_direction: 'descending',
      dhis2_fx_series_limit: 2,
    };
    const results = panels.map(p => applyEnhancementsToECharts(p, formData));
    // Panel 0 top-2: B, A (30, 10 drop C=5)
    expect(results[0].series.map((s: any) => s.id)).toEqual(['B1', 'A1']);
    // Panel 1 top-2: A2, C2 (100, 50 drop B2=1)
    expect(results[1].series.map((s: any) => s.id)).toEqual(['A2', 'C2']);
  });

  // ---- Data labels off applies per panel -------------------------
  test('data labels off flips show=false on every panel', () => {
    const panels = [panelOption([10, 20]), panelOption([30])];
    const formData = { dhis2_fx_data_labels: 'off' };
    const results = panels.map(p => applyEnhancementsToECharts(p, formData));
    for (const option of results) {
      for (const s of option.series) expect(s.label.show).toBe(false);
    }
  });
});
