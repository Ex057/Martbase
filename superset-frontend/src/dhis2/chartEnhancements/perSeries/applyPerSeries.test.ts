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
import { DERIVED_KIND_MARKER } from '../derivedSeries';

function base(): any {
  return {
    xAxis: { type: 'category' },
    yAxis: { type: 'value' },
    series: [
      { id: 'A', name: 'A', type: 'bar', data: [[0, 10]] },
      { id: 'B', name: 'B', type: 'bar', data: [[0, 100]] },
    ],
  };
}

describe('applyPerSeries (OA-22 / FX-010)', () => {
  // ---- T15 anchor ------------------------------------------------
  test('T15 — A → primary bar, B → secondary line', () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_per_series_axis: JSON.stringify([
        { metricKey: 'A', axis: 'primary' },
        { metricKey: 'B', axis: 'secondary' },
      ]),
      dhis2_fx_per_series_type: JSON.stringify([
        { metricKey: 'A', type: 'bar' },
        { metricKey: 'B', type: 'line' },
      ]),
    });
    expect(after.series).toHaveLength(2);
    const a = after.series.find((s: any) => s.id === 'A');
    const b = after.series.find((s: any) => s.id === 'B');
    expect(a.yAxisIndex).toBe(0);
    expect(a.type).toBe('bar');
    expect(b.yAxisIndex).toBe(1);
    expect(b.type).toBe('line');
    // Dual axis promoted.
    expect(Array.isArray(after.yAxis)).toBe(true);
    expect(after.yAxis).toHaveLength(2);
  });

  // ---- Axis promotion --------------------------------------------
  test('secondary axis entry promotes yAxis to a 2-element array', () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_per_series_axis: JSON.stringify([
        { metricKey: 'B', axis: 'secondary' },
      ]),
    });
    expect(Array.isArray(after.yAxis)).toBe(true);
    expect(after.yAxis).toHaveLength(2);
  });

  test('dhis2_fx_range_axis_secondary_enabled alone promotes yAxis', () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_range_axis_secondary_enabled: true,
    });
    expect(Array.isArray(after.yAxis)).toBe(true);
    expect(after.yAxis).toHaveLength(2);
  });

  test('without any secondary request the yAxis stays scalar', () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_per_series_type: JSON.stringify([
        { metricKey: 'A', type: 'line' },
      ]),
    });
    expect(Array.isArray(after.yAxis)).toBe(false);
  });

  // ---- Type guard ------------------------------------------------
  test('invalid type values are ignored (stale saved form_data)', () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_per_series_type: JSON.stringify([
        { metricKey: 'A', type: 'scatter' }, // invalid for OA-22 guard
        { metricKey: 'B', type: 'line' },
      ]),
    });
    const a = after.series.find((s: any) => s.id === 'A');
    const b = after.series.find((s: any) => s.id === 'B');
    expect(a.type).toBe('bar'); // native unchanged
    expect(b.type).toBe('line');
  });

  test('empty / malformed JSON → no-op', () => {
    for (const raw of ['', '[]', 'not-json', '{}', null, undefined]) {
      const after = applyEnhancementsToECharts(base(), {
        dhis2_fx_per_series_axis: raw as any,
      });
      // No dual axis, no series type changes.
      expect(Array.isArray(after.yAxis)).toBe(false);
      expect(after.series[0].type).toBe('bar');
    }
  });

  // ---- Matching --------------------------------------------------
  test('match by series.name when id is absent', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ name: 'metric_a', type: 'bar', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_per_series_type: JSON.stringify([
        { metricKey: 'metric_a', type: 'line' },
      ]),
    });
    expect(after.series[0].type).toBe('line');
  });

  test('no-match series — unchanged', () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_per_series_type: JSON.stringify([
        { metricKey: 'Z', type: 'line' },
      ]),
    });
    expect(after.series[0].type).toBe('bar');
    expect(after.series[1].type).toBe('bar');
  });

  // ---- Derived series --------------------------------------------
  test('derived overlays are NOT patched (axis / type stay inherited)', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 10]] },
        {
          id: 'A-trend',
          name: 'A — Linear trend',
          type: 'line',
          [DERIVED_KIND_MARKER]: 'regression_linear',
          data: [[0, 10]],
          yAxisIndex: 0,
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_per_series_axis: JSON.stringify([
        { metricKey: 'A', axis: 'secondary' },
      ]),
    });
    const parent = after.series[0];
    const overlay = after.series[1];
    expect(parent.yAxisIndex).toBe(1);
    expect(overlay.yAxisIndex).toBe(0); // untouched
  });

  // ---- Horizontal orientation ------------------------------------
  test('horizontal — axis promotion targets xAxis, patch sets xAxisIndex', () => {
    const option = {
      xAxis: { type: 'value' },
      yAxis: { type: 'category' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[10, 0]] },
        { id: 'B', name: 'B', type: 'bar', data: [[100, 0]] },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_per_series_axis: JSON.stringify([
        { metricKey: 'B', axis: 'secondary' },
      ]),
    });
    expect(Array.isArray(after.xAxis)).toBe(true);
    expect(after.xAxis).toHaveLength(2);
    const b = after.series.find((s: any) => s.id === 'B');
    expect(b.xAxisIndex).toBe(1);
  });

  // ---- Idempotent ------------------------------------------------
  test('idempotent — second pass with same entries is a no-op', () => {
    const once = applyEnhancementsToECharts(base(), {
      dhis2_fx_per_series_axis: JSON.stringify([
        { metricKey: 'B', axis: 'secondary' },
      ]),
      dhis2_fx_per_series_type: JSON.stringify([
        { metricKey: 'B', type: 'line' },
      ]),
    });
    const twice = applyEnhancementsToECharts(once, {
      dhis2_fx_per_series_axis: JSON.stringify([
        { metricKey: 'B', axis: 'secondary' },
      ]),
      dhis2_fx_per_series_type: JSON.stringify([
        { metricKey: 'B', type: 'line' },
      ]),
    });
    expect(twice.yAxis).toHaveLength(2);
    expect(twice.series.find((s: any) => s.id === 'B').type).toBe('line');
  });

  // ---- Reader round-trip -----------------------------------------
  test('reader rejects entries missing metricKey or axis', async () => {
    const { readPerSeriesAxis } = await import('../readers');
    const entries = readPerSeriesAxis({
      dhis2_fx_per_series_axis: JSON.stringify([
        { metricKey: '', axis: 'secondary' },
        { metricKey: 'A', axis: 'primary' },
        { metricKey: 'B' }, // missing axis
        { axis: 'secondary' }, // missing metricKey
        { metricKey: 'C', axis: 'tertiary' }, // invalid axis
      ]),
    });
    expect(entries).toEqual([{ metricKey: 'A', axis: 'primary' }]);
  });
});
